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
    audio_bytes = base64.b64decode(request.sound_data)
    latest_audio["audio"] = audio_bytes
    latest_audio["status"] = "ready"
    return {"status": "ready"}

@router.get("/status")
async def get_status():
    print("Getting status:", latest_audio["status"])
    return StatusResponse(status=latest_audio["status"])

@router.get("/audio.wav")
async def get_audio():
    if latest_audio["audio"] is None:
        return MissingAudioResponse()

    audio_bytes = latest_audio["audio"]
    latest_audio["status"] = "picked_up"

    return AudioStreamResponse(audio_bytes)