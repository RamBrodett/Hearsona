"""API Dependency Injection Module.

Provides FastAPI dependency functions for injecting shared services
into route handlers.
"""

from fastapi import Depends, Request
from app.services.hearsona_service import HearsonaService

async def get_hearsona_service(request: Request) -> HearsonaService:
    """Retrieve the shared HearsonaService instance from application state.

    Intended for use as a FastAPI ``Depends(...)`` dependency so that
    endpoint handlers receive the pre-initialized service singleton.

    Args:
        request (Request): The incoming FastAPI request object, used to
            access ``app.state``.

    Returns:
        HearsonaService: The initialized HearsonaService instance that
            was created during application startup.
    """
    return request.app.state.hearsona_service
