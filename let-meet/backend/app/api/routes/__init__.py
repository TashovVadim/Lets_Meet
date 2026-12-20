"""API routers package."""

from fastapi import APIRouter

from app.api.routes import auth, geocode, health, meetings, users

api_router = APIRouter(prefix="/api")
api_router.include_router(auth.router)
api_router.include_router(geocode.router)
api_router.include_router(health.router)
api_router.include_router(meetings.router)
api_router.include_router(users.router)
