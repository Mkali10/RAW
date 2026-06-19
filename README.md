# GetKhojo v2.0 — Modern Search Engine Platform

> Production-grade search engine rebuilt from the ground up. Fast, scalable, secure.

---

## What Changed vs v1

| Problem (v1) | Fix (v2) |
|---|---|
| Poor, outdated UI | Rebuilt with Tailwind + Framer Motion. Dark/light/system themes. Mobile-first. |
| Slow search | PostgreSQL FTS with GiST index + Redis cache. Sub-100ms for cached queries. |
| Weak relevance | Multi-factor ranking: relevance × 0.45 + authority × 0.25 + freshness × 0.15 + content × 0.10 + CTR × 0.05 |
| No autocomplete | Debounced suggestions from pre-computed table + live query history fallback |
| Bad crawler | Full robots.txt compliance, per-domain rate limiting, duplicate detection (SHA256), incremental re-indexing |
| No pagination | Clean paginator with ellipsis on results page |
| Inconsistent layouts | Single layout component, one design system across all pages |
| No mobile support | Mobile-first responsive grid, collapsible nav |
| No error handling | Global FastAPI exception handler + React error boundary + typed error pages |
| Weak security | Rate limiting (slowapi), HSTS, CSP, input sanitisation (bleach), JWT with refresh rotation |
| No admin panel | Full admin dashboard: stats, top queries, zero-result queries, performance percentiles, page/user management |
| Limited scalability | Async SQLAlchemy, connection pooling, Redis cache, CDN-ready static builds, Celery worker-ready |

---

## Architecture

```
Browser
  │ HTTPS
  ▼
Nginx  ──── /static/ ────► /var/www/getkhojo/  (React SPA build)
  │
  └── /api/ ──────────────► FastAPI :47821
                                │
                    ┌───────────┼───────────────┐
                    ▼           ▼               ▼
                PostgreSQL    Redis          Celery
                (FTS+idx)    (cache,        (crawler
                             rate limit)     workers)
```

### Backend (FastAPI)

```
backend/app/
├── main.py              FastAPI app, middleware, routers
├── config.py            Pydantic settings (env-driven)
├── db/database.py       Async SQLAlchemy engine + session
├── models/
│   ├── page.py          Page, PageLink, CrawlQueue
│   ├── query.py         SearchQuery, TrendingQuery, SearchSuggestion, PageClick
│   └── user.py          User, UserSearchHistory, RefreshToken
├── schemas/
│   ├── search.py        Request/response Pydantic models
│   └── auth.py          Auth schemas with password validation
├── routes/
│   ├── search.py        GET /search, /suggest, /trending, POST /click
│   ├── auth.py          Register, login, refresh, logout, me, preferences
│   ├── admin.py         Stats, index URL, list pages/users, reindex
│   └── analytics.py    Top queries, zero results, volume, performance
├── services/
│   ├── search_engine.py FTS query builder, multi-factor ranking, caching
│   ├── crawler.py       Async crawler, robots.txt, dedup, metadata extraction
│   ├── cache.py         Redis get/set/incr helpers
│   └── auth.py          JWT, bcrypt, token management
└── middleware/
    ├── auth_guard.py    JWT verification, optional auth
    └── rate_limit.py   slowapi limiter + 429 handler
```

### Frontend (React + TypeScript + Tailwind)

```
frontend/src/
├── App.tsx              Router, QueryClient, theme init
├── types/index.ts       Shared TypeScript interfaces
├── utils/api.ts         Axios client, auto-refresh interceptor
├── store/searchStore.ts Zustand: theme, query, filters, history, session
├── hooks/
│   ├── useSearch.ts     React Query wrappers for search/suggest/trending
│   └── useDebounce.ts   Debounce hook for suggestion triggers
├── components/
│   ├── SearchBar/       Autocomplete dropdown, keyboard nav, clear button
│   ├── SearchResults/   ResultCard with CTR tracking, skeleton loaders
│   └── Navbar/          Sticky, backdrop blur, theme picker, mobile menu
└── pages/
    ├── Home/            Hero, search bar, features strip, trending
    ├── Search/          Results, filters, sort, smart pagination
    ├── Admin/           Stats cards, perf metrics, query tables, URL indexer
    └── Error/           404/500 with back navigation
```

---

## Search Engine — Ranking Formula

```
final_score =
  ts_rank_cd(search_vector, tsquery)  × 0.45   ← FTS relevance (title A, desc B, content C)
  + authority_score                   × 0.25   ← inbound link count (normalised)
  + freshness_score                   × 0.15   ← decays with age; 1.0 at crawl time
  + content_score                     × 0.10   ← content quality heuristics
  + click_score                       × 0.05   ← CTR boost (+0.01 per click, max 1.0)
```

**Query processing:**
1. Normalize: lowercase, strip punctuation
2. Remove stop words
3. Suffix last token with `:*` for prefix search (autocomplete feel)
4. Build `to_tsquery('english', …)`
5. Run FTS + ranking; fall back to ILIKE on parse error

**Indexing:**
- `search_vector` is a weighted `tsvector`: title (`'A'`), description (`'B'`), content (`'C'`)
- GIN index on `search_vector` for fast FTS
- `is_indexed` / `is_active` / `robots_noindex` gates control what appears in results
- Content hash (SHA-256) prevents re-indexing unchanged pages

---

## Crawler Design

- **robots.txt**: fetched once per domain, cached in-process
- **Rate limiting**: 1 req/sec per domain (configurable)
- **User agent**: `GetKhojoBot/2.0 (+https://getkhojo.com/bot)`
- **Dedup**: URL normalized (strip tracking params, lowercase) → SHA-256 hash
- **Incremental**: content hash compared; only pages with changed content are re-indexed
- **Link extraction**: enqueues up to 100 outbound links per page at `depth+1`
- **Safety**: `robots_noindex`, `max_page_size (5MB)`, `max_redirects (5)`

---

## Security

| Layer | Measure |
|---|---|
| Transport | HSTS + TLS 1.2/1.3 only (Nginx) |
| Headers | CSP, X-Frame-Options DENY, X-Content-Type-Options, Referrer-Policy |
| Rate limiting | 60/min search, 120/min suggest, 300/min global (per-IP) |
| Auth | bcrypt passwords, JWT (HS256), refresh token rotation + revocation |
| Input | Pydantic validators + bleach.clean() on search queries |
| SQL | SQLAlchemy ORM + parameterized raw SQL only (no string interpolation) |
| Secrets | All via `.env` (never in code) |

---

## Performance

| Metric | Target | How |
|---|---|---|
| Cached search | <100ms | Redis TTL 5min |
| FTS search | <500ms | GIN index + connection pool (20) |
| Page load | <2s | Gzip, long-cache for `/static/`, lazy-loaded pages |
| API cold start | <1s | Uvicorn 4 workers, async SQLAlchemy |
| Search suggestions | <50ms | Redis TTL 1min, 2-char minimum debounce |

---

## Database Schema

| Table | Key columns | Index |
|---|---|---|
| `pages` | url, url_hash, domain, title, description, content, search_vector, rank_score, authority_score, freshness_score, click_score, is_indexed | GIN(search_vector), rank_score DESC, is_indexed+is_active |
| `page_links` | source_id, target_id, anchor_text, is_nofollow | source_id, target_id |
| `crawl_queue` | url, domain, priority, depth, status, next_crawl_at | status+priority+next_crawl_at |
| `search_queries` | query, query_normalized, results_count, duration_ms, created_at | query_normalized+created_at |
| `trending_queries` | query, search_count, period, rank | rank |
| `search_suggestions` | prefix, suggestion, score, language | prefix+language |
| `page_clicks` | page_id, query, position, session_id | page_id+created_at |
| `users` | email, hashed_password, role, theme, language, total_searches | email |
| `refresh_tokens` | user_id, token_hash, expires_at, revoked | token_hash |

---

## API Reference

### Search
```
GET  /api/search?q=<query>&page=1&per_page=10&sort=relevance&lang=en&safe=true
GET  /api/search/suggest?q=<prefix>&lang=en
GET  /api/search/trending?period=24h
POST /api/search/click   { page_id, query, position, session_id }
```

### Auth
```
POST  /api/auth/register     { email, password, full_name }
POST  /api/auth/login        { email, password }
POST  /api/auth/refresh?refresh_token=<token>
POST  /api/auth/logout?refresh_token=<token>
GET   /api/auth/me
PATCH /api/auth/preferences  { theme, language, safe_search }
```

### Admin (JWT required, role=admin)
```
GET  /api/admin/stats
GET  /api/admin/pages?page=1&domain=example.com
GET  /api/admin/users?page=1
POST /api/admin/index        { url, priority }
DEL  /api/admin/page/:id
POST /api/admin/reindex
```

### Analytics (JWT required, role=admin)
```
GET  /api/analytics/queries/top?period=24h&limit=20
GET  /api/analytics/queries/zero-results?period=24h
GET  /api/analytics/volume?period=24h
GET  /api/analytics/performance
```

---

## Setup & Deployment

### Prerequisites
```bash
# Server requirements
sudo apt install postgresql redis-server nginx python3.11 python3.11-venv nodejs npm
```

### Backend
```bash
cd /home/aegis/backend
python3.11 -m venv ~/.venv
~/.venv/bin/pip install -r requirements.txt

# Create DB
createdb getkhojo_db -U aegisuser

# Configure
cp .env.example .env
# Edit .env — set DATABASE_URL, SECRET_KEY, etc.

# Start
sudo cp infra/aegis.service /etc/systemd/system/
sudo systemctl enable --now aegis
```

### Frontend
```bash
cd /home/aegis/frontend
npm ci
REACT_APP_API_URL=/api npm run build
sudo cp -r build/* /var/www/getkhojo/
```

### Nginx
```bash
sudo cp infra/nginx.conf /etc/nginx/sites-enabled/getkhojo
sudo nginx -t && sudo systemctl reload nginx
```

### Deploy script
```bash
chmod +x infra/deploy.sh
./infra/deploy.sh all        # full deploy
./infra/deploy.sh backend    # backend only
./infra/deploy.sh frontend   # frontend only
```

---

## Health & Ops

```bash
# Status
sudo systemctl status aegis
sudo journalctl -u aegis -n 50 --no-pager
curl http://localhost:47821/api/health

# Invariant checks
grep -c 'location\.replace' /var/www/getkhojo/index.html  # must be 0
curl -sf http://localhost:47821/api/health | python3 -c "import sys,json; print(json.load(sys.stdin)['status'])"  # must be "ok"

# DB
PGPASSWORD=AegisSecure2026 psql -h localhost -U aegisuser -d getkhojo_db

# Cache flush
redis-cli FLUSHDB

# Rollback
ls -lht /home/aegis/backups/
tar -xzf /home/aegis/backups/backend_YYYYMMDD_HHMMSS.tar.gz -C /home/aegis/
sudo systemctl restart aegis
```

---

## Future Roadmap

| Feature | Notes |
|---|---|
| Elasticsearch / MeiliSearch | Drop-in swap for `search_engine.py` service |
| AI-powered summaries | Groq/Gemini answer generation for top result |
| Image search | Separate crawler + image model endpoint |
| News search | RSS + sitemap-priority crawler path |
| Multi-language FTS | PostgreSQL dictionaries per language |
| Celery crawler workers | Horizontal scale with flower dashboard |
| Prometheus + Grafana | `/metrics` already exposed, wire to Grafana |
| CDN (Cloudflare) | Point CNAME — static assets already cache-controlled |
| User saved searches | `user_search_history` table already in schema |
| Email verification | SMTP already configured in `.env` |
