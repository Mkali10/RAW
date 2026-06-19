from fastapi import APIRouter, Depends, HTTPException, Query, BackgroundTasks, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, text
from typing import List, Optional
from app.db.database import get_db
from app.models.page import Page, CrawlQueue
from app.models.user import User
from app.schemas.search import IndexRequest
from app.services.crawler import crawl_url
from app.middleware.auth_guard import get_current_admin
from app.middleware.rate_limit import limiter

router = APIRouter(prefix="/admin", tags=["Admin"])


@router.get("/stats")
async def get_stats(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    pages_total = await db.execute(text("SELECT COUNT(*) FROM pages"))
    pages_indexed = await db.execute(text("SELECT COUNT(*) FROM pages WHERE is_indexed = true"))
    queries_24h = await db.execute(
        text("SELECT COUNT(*) FROM search_queries WHERE created_at >= NOW() - INTERVAL '24 hours'")
    )
    queue_pending = await db.execute(
        text("SELECT COUNT(*) FROM crawl_queue WHERE status = 'pending'")
    )
    return {
        "pages_total": pages_total.scalar(),
        "pages_indexed": pages_indexed.scalar(),
        "queries_24h": queries_24h.scalar(),
        "queue_pending": queue_pending.scalar(),
    }


@router.post("/index", status_code=202)
@limiter.limit("10/minute")
async def submit_url(
    request: Request,
    body: IndexRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    background_tasks.add_task(crawl_url, db, body.url)
    return {"ok": True, "message": f"URL queued for indexing: {body.url}"}


@router.delete("/page/{page_id}")
async def remove_page(
    page_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    result = await db.execute(select(Page).where(Page.id == page_id))
    page = result.scalar_one_or_none()
    if not page:
        raise HTTPException(status_code=404, detail="Page not found")
    page.is_active = False
    page.is_indexed = False
    return {"ok": True}


@router.get("/pages")
async def list_pages(
    page: int = Query(default=1, ge=1),
    per_page: int = Query(default=50, ge=1, le=100),
    domain: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    offset = (page - 1) * per_page
    stmt = select(Page).where(Page.is_active == True)
    if domain:
        stmt = stmt.where(Page.domain == domain)
    stmt = stmt.order_by(Page.rank_score.desc()).limit(per_page).offset(offset)
    result = await db.execute(stmt)
    pages = result.scalars().all()
    return [{"id": p.id, "url": p.url, "title": p.title, "domain": p.domain,
             "rank_score": p.rank_score, "is_indexed": p.is_indexed,
             "last_crawled_at": p.last_crawled_at} for p in pages]


@router.get("/users")
async def list_users(
    page: int = Query(default=1, ge=1),
    per_page: int = Query(default=50, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    offset = (page - 1) * per_page
    stmt = select(User).order_by(User.created_at.desc()).limit(per_page).offset(offset)
    result = await db.execute(stmt)
    users = result.scalars().all()
    return [{"id": u.id, "email": u.email, "role": u.role, "is_active": u.is_active,
             "total_searches": u.total_searches, "created_at": u.created_at} for u in users]


@router.patch("/users/{user_id}/role")
async def change_user_role(
    user_id: int,
    role: str = Query(..., pattern="^(user|admin)$"),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.role = role
    return {"ok": True}


@router.post("/reindex")
async def trigger_reindex(
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    background_tasks.add_task(_reindex_all, db)
    return {"ok": True, "message": "Full reindex triggered in background"}


async def _reindex_all(db: AsyncSession):
    await db.execute(text("""
        UPDATE pages SET
            search_vector = setweight(to_tsvector('english', COALESCE(title, '')), 'A')
                         || setweight(to_tsvector('english', COALESCE(description, '')), 'B')
                         || setweight(to_tsvector('english', COALESCE(content, '')), 'C'),
            is_indexed = true,
            indexed_at = NOW()
        WHERE is_active = true
    """))
