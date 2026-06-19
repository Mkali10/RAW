from fastapi import APIRouter, Depends, Query, Request, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional
from app.db.database import get_db
from app.schemas.search import (
    SearchResponse, SuggestResponse, TrendingResponse,
    ClickRequest, IndexRequest
)
from app.services import search_engine
from app.middleware.rate_limit import limiter
from app.middleware.auth_guard import get_optional_user
from app.config import settings

router = APIRouter(prefix="/search", tags=["Search"])


@router.get("", response_model=SearchResponse)
@limiter.limit(settings.RATE_LIMIT_SEARCH)
async def search(
    request: Request,
    q: str = Query(..., min_length=1, max_length=512, description="Search query"),
    page: int = Query(default=1, ge=1, le=100),
    per_page: int = Query(default=10, ge=1, le=50),
    lang: Optional[str] = Query(default=None),
    safe: bool = Query(default=True),
    sort: str = Query(default="relevance", pattern="^(relevance|date|authority)$"),
    domain: Optional[str] = Query(default=None),
    after: Optional[str] = Query(default=None),
    before: Optional[str] = Query(default=None),
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_optional_user),
):
    return await search_engine.search(
        db=db, q=q, page=page, per_page=per_page,
        lang=lang, sort=sort, domain=domain,
        after=after, before=before,
    )


@router.get("/suggest", response_model=SuggestResponse)
@limiter.limit(settings.RATE_LIMIT_SUGGEST)
async def suggest(
    request: Request,
    q: str = Query(..., min_length=1, max_length=128),
    lang: str = Query(default="en"),
    limit: int = Query(default=8, ge=1, le=15),
    db: AsyncSession = Depends(get_db),
):
    suggestions = await search_engine.get_suggestions(db, q, lang, limit)
    return SuggestResponse(query=q, suggestions=suggestions)


@router.get("/trending", response_model=TrendingResponse)
@limiter.limit("30/minute")
async def trending(
    request: Request,
    period: str = Query(default="24h", pattern="^(1h|24h|7d)$"),
    limit: int = Query(default=10, ge=1, le=20),
    db: AsyncSession = Depends(get_db),
):
    queries = await search_engine.get_trending(db, period, limit)
    return TrendingResponse(period=period, queries=queries)


@router.post("/click")
@limiter.limit("120/minute")
async def record_click(
    request: Request,
    body: ClickRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
):
    background_tasks.add_task(
        search_engine.record_click, db, body.page_id, body.query, body.position, body.session_id
    )
    return {"ok": True}
