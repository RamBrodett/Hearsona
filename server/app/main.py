"""Application Entrypoint Module.

Creates and configures the FastAPI application with CORS middleware,
lifespan events for model initialization/cleanup, and API routing.
"""

from fastapi import FastAPI as fAPI
from contextlib import asynccontextmanager as aCM
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import get_settings
from app.services.hearsona_service import HearsonaService
from app.api.v1.router import api_router

@aCM
async def lifespan(app: fAPI):
    """Manage application startup and shutdown lifecycle.

    On startup: instantiates and initializes the HearsonaService
    (loads ML models into memory). On shutdown: cleans up resources.

    Args:
        app (FastAPI): The FastAPI application instance.

    Yields:
        None: Control is yielded to the application after startup completes.
    """
    hearsona_service = HearsonaService()
    await hearsona_service.initialize()
    app.state.hearsona_service = hearsona_service
    print("[Startup] Hearsona backend started successfully")

    yield

    hearsona_service.cleanup()
    print("[Shutdown] Hearsona backend shutdown complete")


def create_app() -> fAPI:
    """Create and configure the FastAPI application instance.

    Applies application metadata from settings, registers CORS middleware,
    and includes the versioned API router under the ``/api/v1`` prefix.

    Returns:
        FastAPI: A fully configured FastAPI application ready to serve.
    """
    settings = get_settings()

    app = fAPI(
        title=settings.app_name,
        description=settings.app_description,
        version=settings.api_version,
        lifespan=lifespan,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins= settings.cors_origins,
        allow_credentials=True,
        allow_methods=settings.cors_methods,
        allow_headers=settings.cors_headers
    )
    
    app.include_router(api_router, prefix="/api/v1")

    return app

app = create_app()
