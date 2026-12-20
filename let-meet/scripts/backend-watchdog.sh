#!/bin/bash
# Let's Meet watchdog: поддерживает бэкенд (FastAPI :8000) и веб (Next.js :3000).
# Вызывается по расписанию (cron). Безопасно запускать повторно — идемпотентен.
#
# Устойчивость: процессы запускаются через setsid (своя сессия/process group),
# чтобы переживать завершение сессии агента; веб-экспорт восстанавливается
# из бэкапа, если песочница стёрла public/.

LOG=/tmp/watchdog.log
ts() { date '+%Y-%m-%d %H:%m:%S'; }

BACKUP=/home/z/letsmeet-build/public-web-backup

# ---------- Backend ----------
if ! curl -sf --max-time 5 http://127.0.0.1:8000/api/ping >/dev/null 2>&1; then
  echo "[$(ts)] backend down — restoring" >> "$LOG"

  # 1. venv (песочница может стереть его)
  if [ ! -x /home/z/letsmeet-build/backend-venv/bin/uvicorn ]; then
    echo "[$(ts)] venv missing — recreating" >> "$LOG"
    rm -rf /home/z/letsmeet-build/backend-venv
    python3 -m venv /home/z/letsmeet-build/backend-venv >> "$LOG" 2>&1
    /home/z/letsmeet-build/backend-venv/bin/pip install -q \
      fastapi==0.115.6 "uvicorn[standard]==0.34.0" "sqlalchemy[asyncio]==2.0.36" \
      asyncpg==0.30.0 alembic==1.14.0 pydantic==2.10.4 pydantic-settings==2.7.0 \
      greenlet==3.1.1 passlib==1.7.4 "python-jose[cryptography]==3.3.0" \
      aiosqlite httpx >> "$LOG" 2>&1
  fi

  # 2. убрать мёртвые процессы и стартовать через setsid
  pkill -f "uvicorn app.main:app" 2>/dev/null; sleep 1
  cd /home/z/my-project/let-meet/backend
  DATABASE_URL="sqlite+aiosqlite:///./verify.db" \
    setsid nohup /home/z/letsmeet-build/backend-venv/bin/python -m uvicorn app.main:app \
    --host 0.0.0.0 --port 8000 >> /tmp/backend.log 2>&1 < /dev/null &
  sleep 6
  if curl -sf --max-time 5 http://127.0.0.1:8000/api/ping >/dev/null 2>&1; then
    echo "[$(ts)] backend restored OK" >> "$LOG"
  else
    echo "[$(ts)] backend restore FAILED" >> "$LOG"
  fi
fi

# ---------- Веб-экспорт (public/) ----------
# Если песочница стёрла статический экспорт Expo — восстанавливаем из бэкапа.
if [ ! -f /home/z/my-project/public/index.html ]; then
  echo "[$(ts)] public/index.html missing — restoring from backup" >> "$LOG"
  if [ -d "$BACKUP" ] && [ -f "$BACKUP/index.html" ]; then
    cp -rf "$BACKUP"/. /home/z/my-project/public/
    echo "[$(ts)] public restored from backup" >> "$LOG"
  else
    echo "[$(ts)] backup missing — cannot restore public/" >> "$LOG"
  fi
fi

# ---------- Web (Next.js) ----------
if ! curl -sf --max-time 5 -o /dev/null http://127.0.0.1:3000/ 2>&1; then
  echo "[$(ts)] web down — restoring" >> "$LOG"
  if [ ! -d /home/z/my-project/node_modules/next ]; then
    (cd /home/z/my-project && bun install >> "$LOG" 2>&1)
  fi
  pkill -f "next dev" 2>/dev/null; sleep 1
  cd /home/z/my-project
  setsid nohup bun run dev > dev.log 2>&1 < /dev/null &
  sleep 12
  if curl -sf --max-time 5 -o /dev/null http://127.0.0.1:3000/; then
    echo "[$(ts)] web restored OK" >> "$LOG"
  else
    echo "[$(ts)] web restore FAILED" >> "$LOG"
  fi
fi

exit 0
