"""
Core search engine: PostgreSQL FTS + multi-factor ranking.

Ranking formula (weighted sum):
  final_score = ts_rank (relevance) * 0.45
              + authority_score    * 0.25
              + freshness_score    * 0.15
              + content_score      * 0.10
              + click_score        * 0.05
"""

import time
import hashlib
import re
from typing import List, Optional, Tuple, Dict, Any
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text, select, func
from app.models.page import Page
from app.models.query import SearchQuery, SearchSuggestion, TrendingQuery, PageClick
from app.schemas.search import SearchResultItem, SearchResponse, SuggestResponse
from app.services.cache import (
    cache_get, cache_set,
    search_cache_key, suggest_cache_key, trending_cache_key,
)
from app.config import settings
import structlog

log = structlog.get_logger()

# Stop words stripped before FTS parsing
STOP_WORDS = frozenset([
    "a", "an", "the", "and", "or", "but", "in", "on", "at", "to", "for",
    "of", "is", "it", "this", "that", "was", "are", "be", "by", "from",
])


def _normalize_query(q: str) -> str:
    """Lowercase, strip punctuation, collapse whitespace."""
    q = q.lower().strip()
    q = re.sub(r"[^\w\s]", " ", q)
    q = re.sub(r"\s+", " ", q).strip()
    return q


def _build_tsquery(q: str) -> str:
    """Convert a user query to a robust PostgreSQL tsquery string.

    Strategy:
    1. Try phrase search first (using <->).
    2. Fall back to AND of all non-stop-words.
    3. Append :* to last token for prefix matching (autocomplete effect).
    """
    tokens = [t for t in _normalize_query(q).split() if t not in STOP_WORDS]
    if not tokens:
        tokens = q.lower().split()[:8]
    # Prefix the final token for prefix search
    if tokens:
        tokens[-1] = tokens[-1] + ":*"
    return " & ".join(tokens)


async def search(
    db: AsyncSession,
    q: str,
    page: int = 1,
    per_page: int = 10,
    lang: Optional[str] = None,
    sort: str = "relevance",
    domain: Optional[str] = None,
    after: Optional[str] = None,
    before: Optional[str] = None,
) -> SearchResponse:
    start = time.perf_counter()
    q_normalized = _normalize_query(q)
    cache_key = search_cache_key(q_normalized, page, per_page, lang or "", sort, domain or "")

    # Serve from cache if available
    cached = await cache_get(cache_key)
    if cached:
        cached["duration_ms"] = int((time.perf_counter() - start) * 1000)
        return SearchResponse(**cached)

    tsquery = _build_tsquery(q)
    offset = (page - 1) * per_page

    # Build WHERE clauses
    filters = ["p.is_indexed = true", "p.is_active = true", "p.robots_noindex = false"]
    params: Dict[str, Any] = {"tsquery": tsquery, "limit": per_page, "offset": offset}

    if lang:
        filters.append("p.language = :lang")
        params["lang"] = lang

    if domain:
        filters.append("p.domain = :domain")
        params["domain"] = domain

    if after:
        filters.append("p.last_modified_at >= :after")
        params["after"] = after

    if before:
        filters.append("p.last_modified_at <= :before")
        params["before"] = before

    where_clause = " AND ".join(filters)

    # Sort strategy
    if sort == "date":
        order_clause = "p.last_modified_at DESC NULLS LAST"
    elif sort == "authority":
        order_clause = "p.authority_score DESC"
    else:
        order_clause = "final_score DESC"

    sql = text(f"""
        WITH ranked AS (
            SELECT
                p.id,
                p.url,
                p.title,
                p.description,
                p.domain,
                p.favicon_url,
                p.og_image,
                p.language,
                p.rank_score,
                p.last_crawled_at,
                p.last_modified_at,
                p.search_vector,
                ts_rank_cd(p.search_vector, to_tsquery('english', :tsquery)) AS ts_rank,
                (
                    ts_rank_cd(p.search_vector, to_tsquery('english', :tsquery)) * 0.45
                    + p.authority_score * 0.25
                    + p.freshness_score * 0.15
                    + p.content_score   * 0.10
                    + p.click_score     * 0.05
                ) AS final_score,
                ts_headline(
                    'english',
                    COALESCE(p.content, p.description, ''),
                    to_tsquery('english', :tsquery),
                    'MaxWords=35, MinWords=15, ShortWord=3, HighlightAll=false, MaxFragments=2'
                ) AS snippet,
                COUNT(*) OVER() AS total_count
            FROM pages p
            WHERE {where_clause}
              AND p.search_vector @@ to_tsquery('english', :tsquery)
        )
        SELECT * FROM ranked
        ORDER BY {order_clause}
        LIMIT :limit OFFSET :offset
    """)

    try:
        result = await db.execute(sql, params)
        rows = result.mappings().all()
    except Exception as exc:
        log.error("search.query_error", error=str(exc), query=q)
        # Fallback: fuzzy ILIKE search
        rows = await _fallback_search(db, q, per_page, offset, filters, params)

    total = rows[0]["total_count"] if rows else 0

    items = [
        SearchResultItem(
            id=r["id"],
            url=r["url"],
            title=r["title"] or r["url"],
            description=r["description"],
            domain=r["domain"],
            favicon_url=r["favicon_url"],
            og_image=r["og_image"],
            language=r["language"],
            rank_score=float(r.get("final_score", 0) or 0),
            last_crawled_at=r["last_crawled_at"],
            last_modified_at=r["last_modified_at"],
            snippet=r.get("snippet"),
        )
        for r in rows
    ]

    total_pages = max(1, -(-total // per_page))  # ceiling division
    duration_ms = int((time.perf_counter() - start) * 1000)

    related = await _get_related_searches(db, q_normalized)

    response = SearchResponse(
        query=q,
        total=total,
        page=page,
        per_page=per_page,
        total_pages=total_pages,
        duration_ms=duration_ms,
        results=items,
        related_searches=related,
    )

    # Log the query
    await _log_query(db, q, q_normalized, total, duration_ms)

    # Cache result
    await cache_set(cache_key, response.model_dump(mode="json"), ttl=settings.CACHE_TTL_SEARCH)

    return response


async def _fallback_search(db: AsyncSession, q: str, limit: int, offset: int,
                           extra_filters: list, params: dict):
    """Simple ILIKE fallback when FTS fails (e.g., unsupported characters)."""
    like_q = f"%{q[:100]}%"
    sql = text("""
        SELECT *, COUNT(*) OVER() AS total_count,
               0.0 AS final_score,
               NULL AS snippet
        FROM pages p
        WHERE is_indexed = true AND is_active = true
          AND (title ILIKE :q OR description ILIKE :q)
        ORDER BY rank_score DESC
        LIMIT :limit OFFSET :offset
    """)
    result = await db.execute(sql, {"q": like_q, "limit": limit, "offset": offset})
    return result.mappings().all()


async def _log_query(db: AsyncSession, q: str, q_norm: str, results_count: int, duration_ms: int):
    try:
        db.add(SearchQuery(
            query=q,
            query_normalized=q_norm,
            results_count=results_count,
            duration_ms=duration_ms,
        ))
        await db.flush()
    except Exception:
        pass  # Never fail a search because of logging


async def _get_related_searches(db: AsyncSession, q_norm: str, limit: int = 5) -> List[str]:
    try:
        words = q_norm.split()
        if not words:
            return []
        first_word = words[0]
        stmt = (
            select(SearchQuery.query_normalized)
            .where(
                SearchQuery.query_normalized.ilike(f"{first_word}%"),
                SearchQuery.query_normalized != q_norm,
            )
            .group_by(SearchQuery.query_normalized)
            .order_by(func.count().desc())
            .limit(limit)
        )
        result = await db.execute(stmt)
        return [r[0] for r in result.all()]
    except Exception:
        return []


async def get_suggestions(db: AsyncSession, prefix: str, lang: str = "en", limit: int = 8) -> List[str]:
    prefix = prefix.strip().lower()
    if len(prefix) < 2:
        return []

    cache_key = suggest_cache_key(prefix, lang)
    cached = await cache_get(cache_key)
    if cached:
        return cached

    # 1. Pre-computed suggestions table
    stmt = (
        select(SearchSuggestion.suggestion)
        .where(
            SearchSuggestion.prefix == prefix[:32],
            SearchSuggestion.language == lang,
            SearchSuggestion.is_active == True,
        )
        .order_by(SearchSuggestion.score.desc())
        .limit(limit)
    )
    result = await db.execute(stmt)
    suggestions = [r[0] for r in result.all()]

    # 2. Fall back to query history
    if len(suggestions) < limit:
        needed = limit - len(suggestions)
        stmt2 = (
            select(SearchQuery.query)
            .where(SearchQuery.query_normalized.ilike(f"{prefix}%"))
            .group_by(SearchQuery.query)
            .order_by(func.count().desc())
            .limit(needed)
        )
        result2 = await db.execute(stmt2)
        extra = [r[0] for r in result2.all() if r[0] not in suggestions]
        suggestions.extend(extra)

    await cache_set(cache_key, suggestions, ttl=settings.CACHE_TTL_SUGGESTIONS)
    return suggestions[:limit]


async def get_trending(db: AsyncSession, period: str = "24h", limit: int = 10) -> List[str]:
    cache_key = trending_cache_key(period)
    cached = await cache_get(cache_key)
    if cached:
        return cached

    stmt = (
        select(TrendingQuery.query)
        .where(TrendingQuery.period == period)
        .order_by(TrendingQuery.rank)
        .limit(limit)
    )
    result = await db.execute(stmt)
    queries = [r[0] for r in result.all()]

    if not queries:
        # Compute on the fly from raw query logs
        interval_map = {"1h": "1 hour", "24h": "24 hours", "7d": "7 days"}
        interval = interval_map.get(period, "24 hours")
        sql = text(f"""
            SELECT query_normalized, COUNT(*) AS cnt
            FROM search_queries
            WHERE created_at >= NOW() - INTERVAL '{interval}'
              AND LENGTH(query_normalized) > 3
            GROUP BY query_normalized
            ORDER BY cnt DESC
            LIMIT :limit
        """)
        result2 = await db.execute(sql, {"limit": limit})
        queries = [r[0] for r in result2.all()]

    await cache_set(cache_key, queries, ttl=settings.CACHE_TTL_TRENDING)
    return queries


async def record_click(db: AsyncSession, page_id: int, query: str, position: int, session_id: Optional[str]):
    try:
        db.add(PageClick(page_id=page_id, query=query, position=position, session_id=session_id))
        # Boost click_score on the page
        await db.execute(
            text("UPDATE pages SET click_score = LEAST(click_score + 0.01, 1.0) WHERE id = :id"),
            {"id": page_id},
        )
    except Exception as exc:
        log.warning("search.click_record_error", error=str(exc))
