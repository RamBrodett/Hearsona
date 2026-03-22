"""Audio Export Endpoint Module.

Provides endpoints for receiving generated audio from the client,
checking export status, and streaming the audio as a WAV download.
"""

from fastapi import APIRouter
from app.models.responses import MissingAudioResponse
from app.models.responses import StatusResponse
from app.models.responses import AudioStreamResponse
from app.models.requests import SoundExportRequest
import base64, io


router = APIRouter()

latest_audio = {
    "status": "empty",
    "audio": None
}

@router.post("/")
async def export_audio(
    request: SoundExportRequest):
    """Receive and store base64-encoded audio for later retrieval.

    Decodes the incoming base64 audio payload and holds it in memory
    until it is picked up via the ``GET /audio.wav`` endpoint.

    Args:
        request (SoundExportRequest): Request body containing the
            base64-encoded WAV audio data.

    Returns:
        dict: ``{"status": "ready"}`` on successful storage.
    """
    audio_bytes = base64.b64decode(request.sound_data)
    latest_audio["audio"] = audio_bytes
    latest_audio["status"] = "ready"
    return {"status": "ready"}

@router.get("/status")
async def get_status():
    """Check the current status of the exported audio buffer.

    Returns:
        StatusResponse: A response with ``status`` set to one of
            ``"empty"``, ``"ready"``, or ``"picked_up"``.
    """
    print("Getting status:", latest_audio["status"])
    return StatusResponse(status=latest_audio["status"])

@router.get("/audio.wav")
async def get_audio():
    """Stream the stored audio as a WAV file download.

    Returns the buffered audio bytes as a streaming response with
    ``audio/wav`` content type. Marks the buffer as ``"picked_up"``
    after serving.

    Returns:
        AudioStreamResponse: A streaming WAV response with the audio data.
        MissingAudioResponse: A 404 JSON response if no audio is available.
    """
    if latest_audio["audio"] is None:
        return MissingAudioResponse()

    audio_bytes = latest_audio["audio"]
    latest_audio["status"] = "picked_up"

    return AudioStreamResponse(audio_bytes)