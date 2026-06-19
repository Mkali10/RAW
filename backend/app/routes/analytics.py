from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
from app.db.database import get_db
from app.middleware.auth_guard import get_current_admin
from app.models.user import User

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get("/queries/top")
async def top_queries(
    period: str = Query(default="24h", pattern="^(1h|24h|7d|30d)$"),
    limit: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    interval_map = {"1h": "1 hour", "24h": "24 hours", "7d": "7 days", "30d": "30 days"}
    interval = interval_map[period]
    result = await db.execute(text(f"""
        SELECT query_normalized, COUNT(*) AS cnt, AVG(results_count) AS avg_results,
               AVG(duration_ms) AS avg_duration_ms
        FROM search_queries
        WHERE created_at >= NOW() - INTERVAL '{interval}'
        GROUP BY query_normalized
        ORDER BY cnt DESC
        LIMIT :limit
    """), {"limit": limit})
    rows = result.mappings().all()
    return [dict(r) for r in rows]


@router.get("/queries/zero-results")
async def zero_result_queries(
    period: str = Query(default="24h", pattern="^(1h|24h|7d|30d)$"),
    limit: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    interval_map = {"1h": "1 hour", "24h": "24 hours", "7d": "7 days", "30d": "30 days"}
    interval = interval_map[period]
    result = await db.execute(text(f"""
        SELECT query_normalized, COUNT(*) AS cnt
        FROM search_queries
        WHERE created_at >= NOW() - INTERVAL '{interval}'
          AND results_count = 0
        GROUP BY query_normalized
        ORDER BY cnt DESC
        LIMIT :limit
    """), {"limit": limit})
    return [dict(r) for r in result.mappings().all()]


@router.get("/volume")
async def query_volume(
    period: str = Query(default="24h", pattern="^(1h|24h|7d|30d)$"),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    interval_map = {"1h": "1 hour", "24h": "24 hours", "7d": "7 days", "30d": "30 days"}
    bucket_map = {"1h": "5 minutes", "24h": "1 hour", "7d": "6 hours", "30d": "1 day"}
    interval = interval_map[period]
    bucket = bucket_map[period]
    result = await db.execute(text(f"""
        SELECT DATE_TRUNC('{bucket}', created_at) AS ts, COUNT(*) AS count
        FROM search_queries
        WHERE created_at >= NOW() - INTERVAL '{interval}'
        GROUP BY ts
        ORDER BY ts
    """))
    return [{"ts": str(r[0]), "count": r[1]} for r in result.all()]


@router.get("/performance")
async def search_performance(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    result = await db.execute(text("""
        SELECT
            PERCENTILE_CONT(0.50) WITHIN GROUP (ORDER BY duration_ms) AS p50_ms,
            PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY duration_ms) AS p95_ms,
            PERCENTILE_CONT(0.99) WITHIN GROUP (ORDER BY duration_ms) AS p99_ms,
            AVG(duration_ms) AS avg_ms,
            COUNT(*) AS total_queries
        FROM search_queries
        WHERE created_at >= NOW() - INTERVAL '24 hours'
    """))
    row = result.mappings().one()
    return dict(row)
