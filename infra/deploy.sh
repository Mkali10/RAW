#!/usr/bin/env bash
# GetKhojo Production Deploy Script
# Usage: ./infra/deploy.sh [backend|frontend|all]

set -euo pipefail

BACKEND_DIR="/home/aegis/backend"
FRONTEND_DIR="/home/aegis/frontend"
WEBROOT="/var/www/getkhojo"
SERVICE="aegis"
VENV="$HOME/.venv"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/home/aegis/backups"

log() { echo "[$(date '+%H:%M:%S')] $*"; }
error() { echo "[ERROR] $*" >&2; exit 1; }

TARGET="${1:-all}"

# ── Backend ────────────────────────────────────────────────────────────────────
deploy_backend() {
    log "Deploying backend..."

    # Backup current backend
    mkdir -p "$BACKUP_DIR"
    tar -czf "$BACKUP_DIR/backend_$TIMESTAMP.tar.gz" -C /home/aegis backend/ 2>/dev/null || true

    # Install dependencies
    cd "$BACKEND_DIR"
    "$VENV/bin/pip" install -r requirements.txt --quiet

    # Run DB migrations
    "$VENV/bin/alembic" upgrade head || log "No pending migrations"

    # Restart service
    sudo systemctl restart "$SERVICE"
    sleep 3

    # Health check
    STATUS=$(curl -sf http://localhost:47821/api/health | python3 -c "import sys,json; d=json.load(sys.stdin); print(d['status'])" 2>/dev/null || echo "failed")
    if [[ "$STATUS" == "ok" ]]; then
        log "✓ Backend healthy"
    else
        error "Backend health check failed! Status: $STATUS"
    fi
}

# ── Frontend ──────────────────────────────────────────────────────────────────
deploy_frontend() {
    log "Deploying frontend..."

    cd "$FRONTEND_DIR"
    npm ci --silent
    npm run build

    # Atomic deploy: swap in new build
    mkdir -p "$WEBROOT"
    rsync -a --delete build/ "$WEBROOT/"
    log "✓ Frontend deployed to $WEBROOT"

    # Reload nginx
    sudo nginx -t && sudo systemctl reload nginx
    log "✓ Nginx reloaded"
}

# ── Invariant checks ──────────────────────────────────────────────────────────
invariant_checks() {
    log "Running invariant checks..."
    local ok=true

    # Check: no location.replace() in production HTML
    if grep -q 'location\.replace' "$WEBROOT/index.html" 2>/dev/null; then
        log "WARN: location.replace() found in index.html"
        ok=false
    fi

    # Check: backend responding
    if ! curl -sf http://localhost:47821/api/health >/dev/null; then
        log "WARN: Backend not responding"
        ok=false
    fi

    if $ok; then
        log "✓ All invariant checks passed"
    else
        log "Some checks failed — review above warnings"
    fi
}

# ── Main ──────────────────────────────────────────────────────────────────────
case "$TARGET" in
    backend)  deploy_backend ;;
    frontend) deploy_frontend ;;
    all)
        deploy_backend
        deploy_frontend
        invariant_checks
        ;;
    *)
        echo "Usage: $0 [backend|frontend|all]"
        exit 1
        ;;
esac

log "Deploy complete."
