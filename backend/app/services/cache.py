import redis.asyncio as aioredis
import orjson
from typing import Any, Optional
from app.config import settings
import structlog

log = structlog.get_logger()
_redis: Optional[aioredis.Redis] = None


async def get_redis() -> aioredis.Redis:
    global _redis
    if _redis is None:
        _redis = aioredis.from_url(
            settings.REDIS_URL,
            encoding="utf-8",
            decode_responses=False,
            max_connections=20,
        )
    return _redis


async def cache_get(key: str) -> Optional[Any]:
    try:
        r = await get_redis()
        raw = await r.get(key)
        if raw is None:
            return None
        return orjson.loads(raw)
    except Exception as exc:
        log.warning("cache.get_error", key=key, error=str(exc))
        return None


async def cache_set(key: str, value: Any, ttl: int = 300) -> bool:
    try:
        r = await get_redis()
        await r.setex(key, ttl, orjson.dumps(value))
        return True
    except Exception as exc:
        log.warning("cache.set_error", key=key, error=str(exc))
        return False


async def cache_delete(key: str) -> bool:
    try:
        r = await get_redis()
        await r.delete(key)
        return True
    except Exception as exc:
        log.warning("cache.delete_error", key=key, error=str(exc))
        return False


async def cache_incr(key: str, ttl: int = 60) -> int:
    try:
        r = await get_redis()
        pipe = r.pipeline()
        await pipe.incr(key)
        await pipe.expire(key, ttl)
        results = await pipe.execute()
        return results[0]
    except Exception as exc:
        log.warning("cache.incr_error", key=key, error=str(exc))
        return 0


def search_cache_key(query: str, page: int, per_page: int, lang: str, sort: str, domain: str) -> str:
    return f"search:v2:{query}:{page}:{per_page}:{lang}:{sort}:{domain}"


def suggest_cache_key(prefix: str, lang: str) -> str:
    return f"suggest:v2:{lang}:{prefix}"


def trending_cache_key(period: str) -> str:
    return f"trending:v2:{period}"
