from sqlalchemy import (
    Column, Integer, String, Text, Float, Boolean,
    DateTime, Index, BigInteger, ForeignKey, JSON
)
from sqlalchemy.dialects.postgresql import TSVECTOR, ARRAY
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.db.database import Base


class Page(Base):
    __tablename__ = "pages"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    url = Column(String(2048), unique=True, nullable=False, index=True)
    url_hash = Column(String(64), unique=True, nullable=False, index=True)  # SHA256
    canonical_url = Column(String(2048), nullable=True)

    # Content
    title = Column(String(1024), nullable=True)
    description = Column(Text, nullable=True)
    content = Column(Text, nullable=True)
    language = Column(String(10), nullable=True, default="en")

    # Metadata
    domain = Column(String(253), nullable=False, index=True)
    favicon_url = Column(String(2048), nullable=True)
    og_image = Column(String(2048), nullable=True)
    structured_data = Column(JSON, nullable=True)

    # FTS index — updated by trigger
    search_vector = Column(TSVECTOR, nullable=True)

    # Scoring
    rank_score = Column(Float, default=0.0, index=True)
    authority_score = Column(Float, default=0.0)      # inbound links
    content_score = Column(Float, default=0.0)        # content quality
    freshness_score = Column(Float, default=0.0)      # how recently crawled
    click_score = Column(Float, default=0.0)          # CTR boost

    # Crawl state
    http_status = Column(Integer, nullable=True)
    is_indexed = Column(Boolean, default=False, index=True)
    is_active = Column(Boolean, default=True, index=True)
    robots_noindex = Column(Boolean, default=False)
    content_hash = Column(String(64), nullable=True)  # detect changes
    crawl_error = Column(Text, nullable=True)

    # Timestamps
    first_crawled_at = Column(DateTime(timezone=True), server_default=func.now())
    last_crawled_at = Column(DateTime(timezone=True), onupdate=func.now())
    last_modified_at = Column(DateTime(timezone=True), nullable=True)
    indexed_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    # Relationships
    inbound_links = relationship("PageLink", foreign_keys="PageLink.target_id", back_populates="target")
    outbound_links = relationship("PageLink", foreign_keys="PageLink.source_id", back_populates="source")

    __table_args__ = (
        Index("ix_pages_search_vector", "search_vector", postgresql_using="gin"),
        Index("ix_pages_domain_active", "domain", "is_active"),
        Index("ix_pages_rank_score", "rank_score", postgresql_ops={"rank_score": "DESC"}),
        Index("ix_pages_is_indexed_active", "is_indexed", "is_active"),
    )

    def __repr__(self):
        return f"<Page id={self.id} url={self.url[:60]}>"


class PageLink(Base):
    """Tracks links between indexed pages for authority scoring."""
    __tablename__ = "page_links"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    source_id = Column(BigInteger, ForeignKey("pages.id", ondelete="CASCADE"), nullable=False)
    target_id = Column(BigInteger, ForeignKey("pages.id", ondelete="CASCADE"), nullable=False)
    anchor_text = Column(String(512), nullable=True)
    is_nofollow = Column(Boolean, default=False)
    discovered_at = Column(DateTime(timezone=True), server_default=func.now())

    source = relationship("Page", foreign_keys=[source_id], back_populates="outbound_links")
    target = relationship("Page", foreign_keys=[target_id], back_populates="inbound_links")

    __table_args__ = (
        Index("ix_page_links_target", "target_id"),
        Index("ix_page_links_source", "source_id"),
    )


class CrawlQueue(Base):
    """URLs waiting to be crawled."""
    __tablename__ = "crawl_queue"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    url = Column(String(2048), unique=True, nullable=False)
    domain = Column(String(253), nullable=False, index=True)
    priority = Column(Integer, default=5, index=True)   # 1 (high) – 10 (low)
    depth = Column(Integer, default=0)
    source_url = Column(String(2048), nullable=True)
    status = Column(String(20), default="pending", index=True)  # pending / processing / done / error
    retry_count = Column(Integer, default=0)
    next_crawl_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    __table_args__ = (
        Index("ix_crawl_queue_pending", "status", "priority", "next_crawl_at"),
    )
