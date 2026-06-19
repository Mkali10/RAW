# GetKhojo — System Architecture

> **Security-as-a-Service platform** — website scanner, SIP tester, and bug bounty tooling across three branded subdomains.

---

## Infrastructure at a Glance

| Layer | Detail |
|---|---|
| **Server** | AWS EC2 Mumbai · `52.66.71.128` · Ubuntu 22.04 · 957 MB RAM |
| **Backend** | FastAPI on `127.0.0.1:47821` via `systemd aegis.service` |
| **Frontend** | React SPA — three builds served by Nginx from `/var/www/` |
| **Database** | PostgreSQL · `aegisdb` · user `aegisuser` |
| **Reverse proxy** | Nginx (SSL termination, CSP/HSTS headers, `/api/` proxy) |

---

## Subdomains

| Subdomain | Purpose | Build path |
|---|---|---|
| `aegis.getkhojo.com` | Website security scanner | `/var/www/aegis/` |
| `sip.getkhojo.com` | SIP tools + dialplan AI | `/var/www/sip/` |
| `debug.getkhojo.com` | Bug bounty / BugScout | `/var/www/debug/` |
| `getkhojo.com` | Landing umbrella | `/var/www/getkhojo/` |

---

## Directory Structure

```
/home/aegis/
├── backend/
│   ├── main.py                    # FastAPI entry — all router registration
│   ├── .env                       # SMTP, DB, Groq, Razorpay secrets
│   ├── requirements.txt
│   │
│   ├── db/
│   │   └── database.py            # SQLAlchemy session factory
│   │
│   ├── models/
│   │   ├── user.py                # User + PlanType enum
│   │   ├── scan.py                # Scan results
│   │   ├── login_event.py         # Login tracking
│   │   ├── page_visit.py          # Presence tracking
│   │   └── kyc.py                 # KYC submissions
│   │
│   ├── routes/
│   │   ├── auth.py                # Register / Login / Email verify
│   │   ├── scan.py                # Scan trigger + risk scoring
│   │   ├── reports.py             # PDF / HTML report generation
│   │   ├── master_admin.py        # Admin: ban / upgrade / credits
│   │   ├── presence.py            # Heartbeat + idle tracking
│   │   ├── sip_test.py            # SIP tools + dialplan AI explain
│   │   ├── razorpay_routes.py     # Payment orders + webhook
│   │   ├── kyc.py                 # KYC upload + status
│   │   └── agency.py              # Agency team: invite / list / remove
│   │
│   ├── services/
│   │   ├── auth_service.py        # Code generation + verification
│   │   ├── email_service.py       # SMTP (branded per subdomain)
│   │   ├── scanner_engine.py      # Headers / DNS / CAA / DNSSEC / Cookies / SSL
│   │   ├── cve_service.py         # CVE lookup
│   │   ├── waf_service.py         # WAF detection
│   │   ├── tech_stack_service.py  # Technology fingerprinting
│   │   ├── subdomain_service.py   # Subdomain enumeration
│   │   ├── credits_service.py     # Pay-per-scan wallet
│   │   ├── report_service.py      # ReportLab PDF/HTML generator
│   │   ├── ai_service.py          # Groq llama-3.3-70b-versatile
│   │   └── ai_providers/
│   │       ├── base.py
│   │       └── rule_based.py      # Fallback when Groq is down
│   │
│   ├── middleware/
│   │   └── auth_guard.py          # JWT verify + user injection
│   │
│   └── backups/                   # Timestamped rollback snapshots
│
├── frontend/
│   ├── package.json
│   ├── public/
│   │   ├── index.html             # Canonical meta, no bfcache script
│   │   ├── sitemap.xml            # 10 URLs across subdomains
│   │   └── robots.txt
│   │
│   └── src/
│       ├── api.js                 # Axios + sessionStorage JWT interceptor
│       ├── App.jsx                # Subdomain router (isAegis/isSip/isDebug)
│       │
│       ├── utils/
│       │   ├── tokenStorage.js    # getToken / clearToken (sessionStorage)
│       │   ├── branding.js        # Per-subdomain colors + brand name
│       │   └── legalContent.js    # T&C, privacy policy text
│       │
│       ├── hooks/
│       │   ├── usePresenceHeartbeat.js
│       │   └── useIdleTimeout.js
│       │
│       ├── components/
│       │   ├── Footer.jsx
│       │   ├── ProfileMenu.jsx
│       │   ├── IdleWarningModal.jsx
│       │   └── sip/
│       │       └── DialplanEditor.jsx
│       │
│       └── pages/
│           ├── Landing.jsx / Dashboard.jsx / Scanner.jsx
│           ├── Register.jsx / Login.jsx
│           ├── RegisterSip.jsx / LoginSip.jsx
│           ├── RegisterDebug.jsx / LoginDebug.jsx
│           ├── Wallet.jsx / KYC.jsx / TeamPage.jsx
│           ├── SipLanding.jsx / SipTester.jsx / SipDialplanPage.jsx
│           ├── BugScoutLanding.jsx / BugTester.jsx
│           ├── master/
│           │   ├── MasterLogin.jsx       # Route: /mascop-2k26
│           │   ├── MasterDashboard.jsx
│           │   └── UserDetail.jsx        # Ban / plan / credits / email modals
│           ├── legal/
│           │   └── Terms / Privacy / Refund / AUP / Security
│           └── company/
│               └── About / Blog / APIDocs / Contact
│
└── backups/                       # All timestamped rollback snapshots
```

---

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                      User Browser                           │
│         aegis.*   ·   sip.*   ·   debug.*                   │
└─────────────────────────┬───────────────────────────────────┘
                          │ HTTPS :443
                          ▼
┌─────────────────────────────────────────────────────────────┐
│                   Nginx Reverse Proxy                        │
│            SSL termination · aegis-security.conf            │
│         CSP · HSTS · X-Frame-Options · Referrer-Policy      │
│                                                             │
│   GET /          → static /var/www/{aegis|sip|debug}/       │
│   /api/*         → 127.0.0.1:47821                          │
└──────────┬──────────────────────────────┬───────────────────┘
           │ static files                 │ /api/*
           ▼                              ▼
┌──────────────────┐        ┌─────────────────────────────────┐
│  React SPA       │        │       FastAPI  :47821            │
│  App.jsx         │        │       main.py                    │
│  Subdomain route │        │                                  │
│  api.js (Axios)  │        │  Routes:                         │
│  sessionStorage  │        │  ├─ auth.py                      │
│  JWT             │        │  ├─ scan.py ◄── core revenue     │
└──────────────────┘        │  ├─ razorpay_routes.py           │
                            │  ├─ sip_test.py                  │
                            │  ├─ agency.py                    │
                            │  ├─ kyc.py                       │
                            │  ├─ reports.py                   │
                            │  ├─ presence.py                  │
                            │  └─ master_admin.py              │
                            │                                  │
                            │  Middleware:                      │
                            │  └─ auth_guard.py (JWT)          │
                            │                                  │
                            │  Services:                       │
                            │  ├─ scanner_engine.py            │
                            │  ├─ ai_service.py                │
                            │  ├─ email_service.py             │
                            │  ├─ report_service.py            │
                            │  ├─ cve_service.py               │
                            │  ├─ waf_service.py               │
                            │  └─ credits_service.py           │
                            └──────────┬──────────────────────┘
                                       │
              ┌───────────────┬─────────┴────────┬────────────┐
              ▼               ▼                  ▼            ▼
       ┌────────────┐  ┌─────────────┐  ┌──────────────┐  ┌──────┐
       │ PostgreSQL │  │  Groq API   │  │  Razorpay    │  │ SMTP │
       │  aegisdb   │  │ llama-3.3   │  │  Payments    │  │      │
       │            │  │ -70b        │  │              │  │      │
       │ users      │  └─────────────┘  └──────────────┘  └──────┘
       │ scans      │
       │ auth_codes │
       │ kyc        │
       │ login_evts │
       │ page_visits│
       │ transactions│
       └────────────┘
```

---

## Data Flows

### 1 — Scan Request

```
Browser
  → Nginx (/api/scan)
    → scan.py
      → auth_guard.py          verify JWT, inject user
      → check_daily_limit()    enforce PLAN_DAILY_LIMITS
      → scanner_engine.py      headers · DNS · CAA · DNSSEC · cookies · SSL
      → cve_service.py         CVE lookup on detected stack
      → waf_service.py         WAF fingerprint
      → ai_service.py          Groq analysis (rule_based.py fallback)
      → calculate_risk_breakdown()
      → report_service.py      generate PDF
      → DB insert (scans table)
  ← JSON response + PDF link
```

### 2 — Razorpay Payment

```
Wallet.jsx
  → POST /api/razorpay/create-order
    → Razorpay SDK → order_id returned
  → Razorpay modal opens in browser
  → User completes payment
  → Razorpay webhook → POST /api/razorpay/webhook
    → verify HMAC signature
    → UPDATE user SET plan = 'PRO'   (amount ₹8299 → PRO)
    → INSERT transaction row
```

### 3 — Agency Invite

```
TeamPage.jsx
  → POST /api/agency/invite  { email }
    → auth_guard.py           verify inviter is AGENCY plan
    → secrets.token_urlsafe() generate temp password
    → INSERT user (parent_user_id = agency.id, plan = AGENCY)
    → email_service.py        send branded invite email via SMTP
  ← 201 Created
  → Invitee receives email → logs in with temp password
```

---

## Plan Tiers

| Plan | Daily Scans | Key Features |
|---|---|---|
| `FREE` | Limited | Basic headers check |
| `PAY_SCAN` | Wallet-gated | Pay per scan via credits |
| `STARTER` | Moderate | Full scanner, no PDF |
| `PRO` | High | PDF reports, CVE lookup (₹8299) |
| `PRO_PLUS` | Higher | WAF + subdomain enum |
| `AGENCY` | Pooled | Team members, parent/child accounts |

---

## Database Schema (summary)

| Table | Key columns |
|---|---|
| `users` | `id, email, plan, credits, parent_user_id, is_banned` |
| `scans` | `id, user_id, target, risk_score, created_at` |
| `auth_codes` | `email, code, expires_at` |
| `transactions` | `id, user_id, razorpay_order_id, plan, amount` |
| `kyc_submissions` | `user_id, doc_type, status` |
| `login_events` | `user_id, ip, user_agent, created_at` |
| `page_visits` | `user_id, path, last_seen` |

---

## Nginx Config Layout

```
/etc/nginx/
├── sites-enabled/
│   ├── aegis          aegis.getkhojo.com   → /var/www/aegis/
│   ├── sip            sip.getkhojo.com     → /var/www/sip/
│   ├── debug          debug.getkhojo.com   → /var/www/debug/
│   └── getkhojo       getkhojo.com         → /var/www/getkhojo/
└── snippets/
    └── aegis-security.conf   CSP · HSTS · security headers
```

All four configs share: `location /api/ { proxy_pass http://127.0.0.1:47821; }`

---

## Ops Runbook

### Health check
```bash
sudo systemctl status aegis
sudo journalctl -u aegis -n 30 --no-pager
curl -s http://localhost:47821/api/health
```

### Critical invariant checks
```bash
# Must be 0 — no bfcache bypass in production build
sudo grep -c 'location.replace' /var/www/aegis/index.html

# Must be 1 — PRO price pinned at ₹8299
sudo grep '"PRO":' /home/aegis/backend/routes/razorpay_routes.py | head -1 | grep -c 8299
```

### Database access
```bash
PGPASSWORD=AegisSecure2026 psql -h localhost -U aegisuser -d aegisdb
```

### Rebuild and deploy frontend
```bash
cd /home/aegis/frontend
rm -rf build/
npm run build
sudo find /var/www/{aegis,sip,debug}/static -name "main.*" -delete
sudo cp -r build/* /var/www/aegis/
sudo cp -r build/* /var/www/sip/
sudo cp -r build/* /var/www/debug/
```

### Rollback
```bash
ls -lht /home/aegis/backups/ | head -10
# restore desired snapshot then restart
sudo systemctl restart aegis
```

---

## Top 3 Debug Entry Points

| Priority | File | Why |
|---|---|---|
| 1 | `backend/main.py` | Every route, middleware, and CORS rule in one place |
| 2 | `frontend/src/App.jsx` | Subdomain routing — `isAegis / isSip / isDebug` flags |
| 3 | `backend/routes/scan.py` | Risk scoring, daily limits, plan gates — most product bugs land here |
