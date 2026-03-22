"""Response Models Module.

Defines Pydantic response schemas and custom FastAPI response classes
for standardized API output.
"""

from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime
from fastapi.responses import JSONResponse, StreamingResponse
import io

class BaseResponse(BaseModel):
    """Base schema for all API responses.

    Attributes:
        status (str): Result status string (e.g. ``"success"``, ``"error"``).
        message (Optional[str]): Optional human-readable detail message.
    """
    status: str
    message: Optional[str] = None

class QueryResponse(BaseResponse):
    """Response schema for audio generation endpoints.

    Attributes:
        audio_base64 (Optional[str]): The generated audio encoded as a
            base64 WAV string, or ``None`` if generation failed.
    """
    audio_base64: Optional[str] = None

class StatusResponse(BaseResponse):
    """Response schema for the export status endpoint.

    Attributes:
        status (str): Current export buffer status — one of
            ``"empty"``, ``"ready"``, or ``"picked_up"``.
    """
    status: str

class AbortionResponse(BaseResponse):
    """Response schema for the generation abort endpoint.

    Attributes:
        status (str): Abort outcome — ``"success"`` or ``"unsuccessful"``.
    """
    status: str

class MissingAudioResponse(JSONResponse):
    """JSON error response returned when no audio is available for download.

    Returns a 404 status code with ``{"error": "no audio available"}``.
    """
    def __init__(self):
        """Initialize a 404 JSON response for missing audio."""
        super().__init__({"error": "no audio available"}, status_code=404)

class AudioStreamResponse(StreamingResponse):
    """Streaming WAV response that serves in-memory audio bytes.

    Wraps raw audio bytes in a ``BytesIO`` buffer and streams them
    with the ``audio/wav`` media type and ``Content-Length`` header.
    """
    def __init__(self, audio_bytes: bytes):
        """Initialize the streaming response with raw audio data.

        Args:
            audio_bytes (bytes): Raw WAV audio data to stream.
        """
        buffer = io.BytesIO(audio_bytes)
        buffer.seek(0) 
        super().__init__(buffer, media_type="audio/wav", headers={
        "Content-Length": str(len(audio_bytes))
    })
