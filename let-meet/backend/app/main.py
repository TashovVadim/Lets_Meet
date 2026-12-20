"""Let's Meet API entry point."""

import logging
import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.api.routes import api_router
from app.core.config import settings

logging.basicConfig(level=settings.log_level.upper())
logger = logging.getLogger(__name__)


class SPAStaticFiles(StaticFiles):
    """Static files with SPA fallback: unknown paths serve index.html."""

    async def get_response(self, path: str, scope):
        try:
            response = await super().get_response(path, scope)
        except StarletteHTTPException as exc:
            if exc.status_code != 404:
                raise exc
            return await super().get_response("index.html", scope)
        if response.status_code == 404:
            response = await super().get_response("index.html", scope)
        return response


def create_app() -> FastAPI:
    app = FastAPI(
        title=settings.app_name,
        version="0.1.0",
        description="API для планирования встреч с голосованием за место и время.",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        # Dev-friendly: also allow any http(s) origin (LAN IP of expo web,
        # tunneled dev servers). Native apps are not affected by CORS at all.
        allow_origin_regex=r"https?://.*",
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(api_router)

    # Dev convenience: serve the exported mobile-web build (E2E testing)
    # from the same origin as the API. Enabled with E2E_STATIC_DIR env var.
    static_dir = os.environ.get("E2E_STATIC_DIR")
    if static_dir and os.path.isdir(static_dir):
        app.mount("/", SPAStaticFiles(directory=static_dir, html=True), name="web")

    return app


app = create_app()


@app.on_event("startup")
async def on_startup() -> None:
    logger.info("%s started", settings.app_name)
