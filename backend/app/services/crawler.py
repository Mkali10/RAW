"""
Async web crawler with:
- robots.txt compliance
- per-domain rate limiting
- duplicate detection (URL normalisation + content hash)
- incremental indexing (only re-index if content changed)
- sitemap parsing
- structured data extraction
"""

import asyncio
import hashlib
import re
import time
from datetime import datetime, timezone
from typing import Optional, Dict, List, Tuple, Set
from urllib.parse import urljoin, urlparse, urlunparse
from urllib.robotparser import RobotFileParser
from io import StringIO

import httpx
from bs4 import BeautifulSoup
import tldextract
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text, select

from app.models.page import Page, CrawlQueue, PageLink
from app.config import settings
import structlog

log = structlog.get_logger()

# Per-domain crawl timestamps (in-memory, resets on restart)
_domain_last_crawl: Dict[str, float] = {}
_robots_cache: Dict[str, RobotFileParser] = {}


def _normalize_url(url: str) -> str:
    """Remove fragment, normalize scheme, strip tracking params."""
    parsed = urlparse(url.strip())
    # Drop fragment
    normalized = parsed._replace(fragment="")
    # Force lowercase scheme + netloc
    normalized = normalized._replace(scheme=parsed.scheme.lower(), netloc=parsed.netloc.lower())
    # Remove common tracking params
    tracking = {"utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "fbclid", "gclid"}
    if parsed.query:
        params = [p for p in parsed.query.split("&") if p.split("=")[0] not in tracking]
        normalized = normalized._replace(query="&".join(params))
    return urlunparse(normalized)


def _url_hash(url: str) -> str:
    return hashlib.sha256(url.encode()).hexdigest()


def _content_hash(content: str) -> str:
    return hashlib.sha256(content.encode()).hexdigest()


def _extract_domain(url: str) -> str:
    ext = tldextract.extract(url)
    return f"{ext.domain}.{ext.suffix}" if ext.suffix else ext.domain


async def _get_robots(client: httpx.AsyncClient, domain: str, scheme: str) -> RobotFileParser:
    if domain in _robots_cache:
        return _robots_cache[domain]
    rp = RobotFileParser()
    robots_url = f"{scheme}://{domain}/robots.txt"
    try:
        resp = await client.get(robots_url, timeout=10, follow_redirects=True)
        if resp.status_code == 200:
            rp.parse(resp.text.splitlines())
    except Exception:
        pass
    _robots_cache[domain] = rp
    return rp


async def _respect_rate_limit(domain: str):
    last = _domain_last_crawl.get(domain, 0)
    wait = settings.CRAWLER_DELAY_PER_DOMAIN - (time.time() - last)
    if wait > 0:
        await asyncio.sleep(wait)
    _domain_last_crawl[domain] = time.time()


def _extract_metadata(soup: BeautifulSoup, url: str) -> Dict:
    def meta(name=None, prop=None, attr="content"):
        tag = None
        if name:
            tag = soup.find("meta", attrs={"name": name})
        if prop and not tag:
            tag = soup.find("meta", attrs={"property": prop})
        return (tag.get(attr, "").strip() if tag else "")[:2048] or None

    title = soup.find("title")
    title_text = title.get_text(strip=True)[:1024] if title else None
    og_title = meta(prop="og:title")

    description = (
        meta(name="description")
        or meta(prop="og:description")
        or ""
    )[:2048] or None

    og_image = meta(prop="og:image")
    language = soup.find("html", attrs={"lang": True})
    lang = language.get("lang", "en")[:10] if language else "en"

    # Favicon
    favicon = None
    for rel in ["shortcut icon", "icon", "apple-touch-icon"]:
        link = soup.find("link", rel=rel)
        if link and link.get("href"):
            favicon = urljoin(url, link["href"])
            break
    if not favicon:
        parsed = urlparse(url)
        favicon = f"{parsed.scheme}://{parsed.netloc}/favicon.ico"

    # Body text (strip scripts/styles)
    for tag in soup(["script", "style", "nav", "footer", "header", "aside"]):
        tag.decompose()
    body_text = " ".join(soup.get_text(separator=" ").split())[:100_000]

    # Canonical URL
    canonical_tag = soup.find("link", rel="canonical")
    canonical = canonical_tag.get("href", "").strip()[:2048] if canonical_tag else None

    # Robots meta
    robots_meta = meta(name="robots") or ""
    noindex = "noindex" in robots_meta.lower()

    # Outbound links
    links: List[Tuple[str, str]] = []
    for a in soup.find_all("a", href=True):
        href = a.get("href", "").strip()
        if not href or href.startswith(("#", "mailto:", "tel:", "javascript:")):
            continue
        abs_url = urljoin(url, href)
        anchor = a.get_text(strip=True)[:512]
        nofollow = "nofollow" in (a.get("rel") or [])
        links.append((abs_url, anchor, nofollow))

    return {
        "title": og_title or title_text,
        "description": description,
        "og_image": og_image,
        "language": lang,
        "favicon_url": favicon,
        "canonical_url": canonical,
        "robots_noindex": noindex,
        "content": body_text,
        "links": links,
    }


async def crawl_url(db: AsyncSession, url: str, depth: int = 0, max_depth: int = 3) -> Optional[Page]:
    url = _normalize_url(url)
    parsed = urlparse(url)
    domain = _extract_domain(url)

    if parsed.scheme not in ("http", "https"):
        return None

    async with httpx.AsyncClient(
        headers={"User-Agent": settings.CRAWLER_USER_AGENT},
        timeout=settings.CRAWLER_REQUEST_TIMEOUT,
        follow_redirects=True,
        max_redirects=5,
    ) as client:
        # robots.txt check
        rp = await _get_robots(client, parsed.netloc, parsed.scheme)
        if not rp.can_fetch(settings.CRAWLER_USER_AGENT, url):
            log.info("crawler.robots_disallowed", url=url)
            return None

        await _respect_rate_limit(domain)

        try:
            resp = await client.get(url)
        except httpx.TimeoutException:
            log.warning("crawler.timeout", url=url)
            await _mark_error(db, url, "timeout")
            return None
        except Exception as exc:
            log.warning("crawler.fetch_error", url=url, error=str(exc))
            await _mark_error(db, url, str(exc)[:256])
            return None

        if resp.status_code == 429:
            log.warning("crawler.rate_limited", url=url)
            return None

        content_type = resp.headers.get("content-type", "")
        if "text/html" not in content_type:
            return None

        if len(resp.content) > settings.CRAWLER_MAX_PAGE_SIZE:
            log.warning("crawler.page_too_large", url=url)
            return None

        soup = BeautifulSoup(resp.text, "lxml")
        meta = _extract_metadata(soup, url)

        if meta["robots_noindex"]:
            log.info("crawler.noindex", url=url)
            return None

        url_h = _url_hash(url)
        c_hash = _content_hash(meta["content"])

        # Check for existing page
        stmt = select(Page).where(Page.url_hash == url_h)
        result = await db.execute(stmt)
        page = result.scalar_one_or_none()

        now = datetime.now(timezone.utc)

        if page:
            if page.content_hash == c_hash:
                page.last_crawled_at = now
                log.info("crawler.unchanged", url=url)
                return page
            # Content changed — update
            page.title = meta["title"]
            page.description = meta["description"]
            page.content = meta["content"]
            page.og_image = meta["og_image"]
            page.language = meta["language"]
            page.favicon_url = meta["favicon_url"]
            page.canonical_url = meta["canonical_url"]
            page.content_hash = c_hash
            page.http_status = resp.status_code
            page.last_crawled_at = now
            page.is_indexed = False   # re-index needed
            page.freshness_score = 1.0
        else:
            page = Page(
                url=url,
                url_hash=url_h,
                domain=domain,
                title=meta["title"],
                description=meta["description"],
                content=meta["content"],
                og_image=meta["og_image"],
                language=meta["language"],
                favicon_url=meta["favicon_url"],
                canonical_url=meta["canonical_url"],
                content_hash=c_hash,
                http_status=resp.status_code,
                is_indexed=False,
                first_crawled_at=now,
                last_crawled_at=now,
                freshness_score=1.0,
            )
            db.add(page)

        await db.flush()

        # Update FTS vector
        await db.execute(
            text("""
                UPDATE pages SET
                    search_vector = setweight(to_tsvector('english', COALESCE(title, '')), 'A')
                                 || setweight(to_tsvector('english', COALESCE(description, '')), 'B')
                                 || setweight(to_tsvector('english', COALESCE(content, '')), 'C'),
                    is_indexed = true,
                    indexed_at = NOW()
                WHERE id = :id
            """),
            {"id": page.id},
        )

        # Enqueue outbound links for future crawling
        if depth < max_depth:
            await _enqueue_links(db, meta["links"], page.id, depth + 1)

        log.info("crawler.indexed", url=url, title=meta["title"])
        return page


async def _enqueue_links(db: AsyncSession, links: List[Tuple], source_id: int, depth: int):
    for abs_url, anchor, nofollow in links[:100]:
        try:
            norm = _normalize_url(abs_url)
            parsed = urlparse(norm)
            if parsed.scheme not in ("http", "https"):
                continue
            domain = _extract_domain(norm)
            url_h = _url_hash(norm)

            # Check if already in queue or indexed
            existing_q = await db.execute(
                text("SELECT 1 FROM crawl_queue WHERE url = :url LIMIT 1"), {"url": norm}
            )
            existing_p = await db.execute(
                text("SELECT id FROM pages WHERE url_hash = :h LIMIT 1"), {"h": url_h}
            )
            if not existing_q.scalar() and not existing_p.scalar():
                db.add(CrawlQueue(
                    url=norm,
                    domain=domain,
                    priority=min(depth + 3, 10),
                    depth=depth,
                    source_url=str(source_id),
                    status="pending",
                ))
        except Exception:
            continue


async def _mark_error(db: AsyncSession, url: str, error: str):
    url_h = _url_hash(url)
    await db.execute(
        text("""
            INSERT INTO pages (url, url_hash, domain, crawl_error, is_indexed, is_active, http_status)
            VALUES (:url, :h, :domain, :err, false, false, 0)
            ON CONFLICT (url_hash) DO UPDATE SET crawl_error = :err, is_active = false
        """),
        {"url": url, "h": url_h, "domain": _extract_domain(url), "err": error},
    )
