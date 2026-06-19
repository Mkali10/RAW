from pydantic_settings import BaseSettings, SettingsConfigDict
from functools import lru_cache
from typing import List


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # App
    APP_NAME: str = "GetKhojo"
    APP_VERSION: str = "2.0.0"
    DEBUG: bool = False
    ENVIRONMENT: str = "production"

    # Server
    HOST: str = "127.0.0.1"
    PORT: int = 47821
    WORKERS: int = 4

    # Database
    DATABASE_URL: str = "postgresql+asyncpg://aegisuser:AegisSecure2026@localhost/getkhojo_db"
    DATABASE_POOL_SIZE: int = 20
    DATABASE_MAX_OVERFLOW: int = 40

    # Redis
    REDIS_URL: str = "redis://localhost:6379/0"
    CACHE_TTL_SEARCH: int = 300        # 5 min
    CACHE_TTL_SUGGESTIONS: int = 60    # 1 min
    CACHE_TTL_TRENDING: int = 900      # 15 min

    # Auth / JWT
    SECRET_KEY: str = "change-me-in-production-use-256bit-random"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    REFRESH_TOKEN_EXPIRE_DAYS: int = 30

    # Admin
    ADMIN_EMAIL: str = "admin@getkhojo.com"
    ADMIN_PASSWORD: str = "change-me"

    # Rate limiting
    RATE_LIMIT_SEARCH: str = "60/minute"
    RATE_LIMIT_SUGGEST: str = "120/minute"
    RATE_LIMIT_GLOBAL: str = "300/minute"

    # Crawler
    CRAWLER_MAX_CONCURRENT: int = 10
    CRAWLER_REQUEST_TIMEOUT: int = 15
    CRAWLER_DELAY_PER_DOMAIN: float = 1.0   # seconds between requests to same domain
    CRAWLER_USER_AGENT: str = "GetKhojoBot/2.0 (+https://getkhojo.com/bot)"
    CRAWLER_MAX_PAGE_SIZE: int = 5_000_000  # 5 MB

    # Search
    SEARCH_RESULTS_PER_PAGE: int = 10
    SEARCH_MAX_PAGE: int = 100
    SEARCH_MIN_QUERY_LEN: int = 2
    SEARCH_MAX_QUERY_LEN: int = 512

    # CORS
    CORS_ORIGINS: List[str] = [
        "https://getkhojo.com",
        "https://www.getkhojo.com",
        "https://aegis.getkhojo.com",
        "http://localhost:3000",
    ]

    # Security
    SECURE_HEADERS: bool = True
    HSTS_MAX_AGE: int = 31536000

    # Celery
    CELERY_BROKER_URL: str = "redis://localhost:6379/1"
    CELERY_RESULT_BACKEND: str = "redis://localhost:6379/2"

    # Logging
    LOG_LEVEL: str = "INFO"
    LOG_JSON: bool = True

    # SMTP (for future)
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
