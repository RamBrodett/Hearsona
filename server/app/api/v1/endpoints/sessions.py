"""Session Management Endpoint Module.

Provides endpoints for exporting chat history, creating new user
sessions, and restarting the current session context.
"""

from fastapi import APIRouter, Depends, HTTPException
from app.models.requests import ExportChatRequest
from app.models.responses import BaseResponse
from app.services.hearsona_service import HearsonaService
from app.api.dependencies import get_hearsona_service

router = APIRouter()

@router.post("/export", response_model=BaseResponse)
async def export_chat_endpoint(
    request: ExportChatRequest,
    hearsona_service: HearsonaService = Depends(get_hearsona_service)
):
    """Export the current chat history to a text file.

    Persists the conversation log to disk using the provided session
    identifier.

    Args:
        request (ExportChatRequest): Request body containing ``id_input``,
            the session identifier used for the export filename.
        hearsona_service (HearsonaService): Injected service instance.

    Returns:
        BaseResponse: ``{"status": "success"}`` on successful export.

    Raises:
        HTTPException: 500 if an unexpected error occurs.
    """
    try:
        if hearsona_service.export_chat(id=request.id_input):
            return BaseResponse(status='success')
        return BaseResponse(success=False, message="Export failed")
    except Exception as e:
        raise HTTPException(status_code=500, detail="Internal server error")
    
@router.post("/new")
async def new_user_session(
    hearsona_service: HearsonaService = Depends(get_hearsona_service)
):
    """Start a new user session.

    Exports the current chat history, then resets all conversation
    state for a fresh session.

    Args:
        hearsona_service (HearsonaService): Injected service instance.

    Returns:
        dict: ``{"status": "success"}`` on successful session reset.

    Raises:
        HTTPException: 500 if an unexpected error occurs.
    """
    try:
        hearsona_service.change_user()
        return {"status": "success"}
    except Exception as e:
        raise HTTPException(status_code=500, detail="Internal server error")
    
@router.post("/restart")
async def restart_session(
    hearsona_service: HearsonaService = Depends(get_hearsona_service)
):
    """Restart the current session context without changing the user.

    Clears the active conversation history and audio state while
    preserving the parent history for reference.

    Args:
        hearsona_service (HearsonaService): Injected service instance.

    Returns:
        dict: ``{"status": "success"}`` on successful context restart.

    Raises:
        HTTPException: 500 if an unexpected error occurs.
    """
    try:
        hearsona_service.start_over_context()
        return {"status": "success"}
    except Exception as e:
        raise HTTPException(status_code=500, detail="Internal server error")