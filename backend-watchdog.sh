#!/usr/bin/env bash
# Idempotent watchdog for Let's Meet: backend :8000 + web :3000.
# Safe to run any number of times: starts a service only if it is down.
# NB: lives inside /home/z/my-project so it survives sandbox recycles.
set -u
LOG=/tmp/watchdog.log
mkdir -p "$(dirname "$LOG")"
log() { echo "[$(date '+%F %T')] $*" | tee -a "$LOG"; }

port_up() { ss -tln 2>/dev/null | grep -q ":$1 "; }

# --- Web (Next.js, :3000) ---
if port_up 3000; then
  log "web :3000 ok"
else
  log "web :3000 down — starting"
  cd /home/z/my-project || { log "FATAL: /home/z/my-project missing"; exit 1; }
  if [ ! -d node_modules ]; then
    log "node_modules missing — bun install"
    bun install >>"$LOG" 2>&1
  fi
  nohup bun run dev >/home/z/my-project/dev.log 2>&1 &
  log "web start issued"
fi

# --- Backend (FastAPI, :8000) ---
if port_up 8000; then
  log "backend :8000 ok"
else
  log "backend :8000 down — starting"
  VENV=/home/z/letsmeet-build/backend-venv
  if [ ! -x "$VENV/bin/python" ]; then
    log "venv missing — recreating"
    mkdir -p /home/z/letsmeet-build
    python3 -m venv "$VENV" >>"$LOG" 2>&1 || { log "FATAL: venv creation failed"; exit 1; }
    "$VENV/bin/pip" install -q fastapi==0.115.6 "uvicorn[standard]==0.34.0" \
      "sqlalchemy[asyncio]==2.0.36" asyncpg==0.30.0 alembic==1.14.0 \
      pydantic==2.10.4 pydantic-settings==2.7.0 greenlet==3.1.1 \
      passlib==1.7.4 "python-jose[cryptography]==3.3.0" aiosqlite httpx pytest==8.3.4 \
      >>"$LOG" 2>&1
  fi
  cd /home/z/my-project/let-meet/backend || { log "FATAL: backend dir missing"; exit 1; }
  DATABASE_URL="sqlite+aiosqlite:///./verify.db" "$VENV/bin/alembic" upgrade head >>"$LOG" 2>&1
  DATABASE_URL="sqlite+aiosqlite:///./verify.db" \
    nohup "$VENV/bin/python" -m uvicorn app.main:app --host 0.0.0.0 --port 8000 \
    >/tmp/backend.log 2>&1 &
  log "backend start issued"
fi

exit 0
