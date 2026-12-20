#!/usr/bin/env bash
# Helper: starts backend (API + E2E static) on :8000 and keeps it alive
# for the duration of the calling command.
set -e
pkill -f "uvicorn app.main:app" 2>/dev/null || true
sleep 0.5
cd /home/z/my-project/let-meet/backend
DATABASE_URL="sqlite+aiosqlite:///./verify.db" \
CORS_ORIGINS="http://localhost:8081,http://10.0.2.2:8081" \
PYTHONPATH=. \
E2E_STATIC_DIR=/home/z/my-project/let-meet/mobile/dist \
nohup /home/z/.venv/bin/python3 -m uvicorn app.main:app --host 127.0.0.1 --port 8000 \
  > /tmp/uvicorn.log 2>&1 < /dev/null &
for i in $(seq 1 30); do
  if curl -s -o /dev/null http://127.0.0.1:8000/health; then break; fi
  sleep 0.5
done
echo "backend up"
