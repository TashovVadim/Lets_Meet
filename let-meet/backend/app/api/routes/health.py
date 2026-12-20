"""Health / liveness / readiness endpoints."""

import logging

from fastapi import APIRouter
from sqlalchemy import text

from app.core.config import settings
from app.db.session import engine

logger = logging.getLogger(__name__)

router = APIRouter()


@router.get("/ping")
async def ping() -> dict:
    """Simple liveness probe — no database involved."""
    return {"status": "ok", "app": settings.app_name}


@router.get("/health/db")
async def health_db() -> dict:
    """Readiness probe — verifies PostgreSQL connectivity."""
    try:
        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
        return {"status": "ok", "database": "up"}
    except Exception as exc:  # pragma: no cover - depends on real DB
        logger.warning("Database health check failed: %s", exc)
        return {"status": "error", "database": "down"}
