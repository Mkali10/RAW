from pydantic import BaseModel, Field, HttpUrl, field_validator
from typing import Optional, List, Dict, Any
from datetime import datetime
import bleach


class SearchRequest(BaseModel):
    q: str = Field(..., min_length=1, max_length=512, description="Search query")
    page: int = Field(default=1, ge=1, le=100)
    per_page: int = Field(default=10, ge=1, le=50)
    lang: Optional[str] = Field(default=None, max_length=10)
    safe: bool = Field(default=True)
    type: str = Field(default="web", pattern="^(web|image|news)$")
    sort: str = Field(default="relevance", pattern="^(relevance|date|authority)$")
    domain: Optional[str] = Field(default=None, max_length=253)
    after: Optional[str] = Field(default=None, description="ISO date filter")
    before: Optional[str] = Field(default=None, description="ISO date filter")

    @field_validator("q")
    @classmethod
    def sanitize_query(cls, v: str) -> str:
        return bleach.clean(v.strip(), tags=[], strip=True)


class SearchResultItem(BaseModel):
    id: int
    url: str
    title: str
    description: Optional[str]
    domain: str
    favicon_url: Optional[str]
    og_image: Optional[str]
    language: Optional[str]
    rank_score: float
    last_crawled_at: Optional[datetime]
    last_modified_at: Optional[datetime]
    snippet: Optional[str] = None        # highlighted excerpt

    class Config:
        from_attributes = True


class SearchResponse(BaseModel):
    query: str
    total: int
    page: int
    per_page: int
    total_pages: int
    duration_ms: int
    results: List[SearchResultItem]
    related_searches: List[str] = []
    spell_suggestion: Optional[str] = None


class SuggestResponse(BaseModel):
    query: str
    suggestions: List[str]


class TrendingResponse(BaseModel):
    period: str
    queries: List[str]


class ClickRequest(BaseModel):
    query: str
    page_id: int
    position: int
    session_id: Optional[str] = None


class IndexRequest(BaseModel):
    url: str = Field(..., max_length=2048)
    priority: int = Field(default=5, ge=1, le=10)

    @field_validator("url")
    @classmethod
    def validate_url(cls, v: str) -> str:
        v = v.strip()
        if not v.startswith(("http://", "https://")):
            raise ValueError("URL must start with http:// or https://")
        return v
