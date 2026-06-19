from sqlalchemy import Column, Integer, String, Boolean, DateTime, JSON, BigInteger, Text, Index
from sqlalchemy.sql import func
from app.db.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    email = Column(String(320), unique=True, nullable=False, index=True)
    username = Column(String(64), unique=True, nullable=True, index=True)
    hashed_password = Column(String(128), nullable=False)
    full_name = Column(String(128), nullable=True)
    avatar_url = Column(String(2048), nullable=True)

    # Roles: user / admin / superadmin
    role = Column(String(20), default="user", nullable=False, index=True)
    is_active = Column(Boolean, default=True)
    is_verified = Column(Boolean, default=False)

    # Preferences
    theme = Column(String(10), default="system")    # light / dark / system
    language = Column(String(10), default="en")
    safe_search = Column(Boolean, default=True)
    search_history_enabled = Column(Boolean, default=True)

    # Stats
    total_searches = Column(BigInteger, default=0)
    last_search_at = Column(DateTime(timezone=True), nullable=True)
    last_login_at = Column(DateTime(timezone=True), nullable=True)

    # Timestamps
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class UserSearchHistory(Base):
    __tablename__ = "user_search_history"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    user_id = Column(BigInteger, nullable=False, index=True)
    query = Column(String(512), nullable=False)
    filters = Column(JSON, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)

    __table_args__ = (
        Index("ix_user_history_user_date", "user_id", "created_at"),
    )


class RefreshToken(Base):
    __tablename__ = "refresh_tokens"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    user_id = Column(BigInteger, nullable=False, index=True)
    token_hash = Column(String(64), unique=True, nullable=False, index=True)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    revoked = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
