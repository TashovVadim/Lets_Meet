#!/usr/bin/env sh
# Apply database migrations, then start uvicorn.
# Extra args (e.g. --reload) are passed through to uvicorn.

set -e

echo "==> Applying database migrations (alembic upgrade head)..."
alembic upgrade head

echo "==> Starting uvicorn..."
exec uvicorn app.main:app --host 0.0.0.0 --port 8000 "$@"
