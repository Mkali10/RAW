from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, BigInteger, JSON, Index
from sqlalchemy.sql import func
from app.db.database import Base


class SearchQuery(Base):
    """Every search query logged for analytics and trending."""
    __tablename__ = "search_queries"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    query = Column(String(512), nullable=False, index=True)
    query_normalized = Column(String(512), nullable=False, index=True)
    session_id = Column(String(64), nullable=True, index=True)
    user_id = Column(BigInteger, nullable=True, index=True)
    ip_hash = Column(String(64), nullable=True)   # hashed for privacy
    results_count = Column(Integer, default=0)
    clicked_position = Column(Integer, nullable=True)
    clicked_url = Column(String(2048), nullable=True)
    filters = Column(JSON, nullable=True)
    language = Column(String(10), nullable=True)
    duration_ms = Column(Integer, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)

    __table_args__ = (
        Index("ix_search_queries_normalized_date", "query_normalized", "created_at"),
    )


class TrendingQuery(Base):
    """Aggregated trending queries, refreshed periodically."""
    __tablename__ = "trending_queries"

    id = Column(Integer, primary_key=True, autoincrement=True)
    query = Column(String(512), nullable=False, unique=True)
    search_count = Column(BigInteger, default=0)
    period = Column(String(20), default="24h")   # 1h / 24h / 7d
    rank = Column(Integer, default=0, index=True)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class SearchSuggestion(Base):
    """Pre-computed search suggestions (autocomplete)."""
    __tablename__ = "search_suggestions"

    id = Column(Integer, primary_key=True, autoincrement=True)
    prefix = Column(String(128), nullable=False, index=True)
    suggestion = Column(String(512), nullable=False)
    score = Column(Float, default=0.0)
    source = Column(String(20), default="query")   # query / editorial / title
    language = Column(String(10), default="en")
    is_active = Column(Boolean, default=True)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    __table_args__ = (
        Index("ix_suggestions_prefix_lang", "prefix", "language"),
    )


class PageClick(Base):
    """Records clicks on search results for CTR-based ranking."""
    __tablename__ = "page_clicks"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    page_id = Column(BigInteger, nullable=False, index=True)
    query = Column(String(512), nullable=False)
    position = Column(Integer, nullable=False)
    session_id = Column(String(64), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)

    __table_args__ = (
        Index("ix_page_clicks_page_date", "page_id", "created_at"),
    )
