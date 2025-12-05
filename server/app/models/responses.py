from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime
from fastapi.responses import JSONResponse, StreamingResponse
import io

class BaseResponse(BaseModel):
    status: str
    message: Optional[str] = None

class QueryResponse(BaseResponse):
    audio_base64: Optional[str] = None

class StatusResponse(BaseResponse):
    status: str

class AbortionResponse(BaseResponse):
    status: str

class MissingAudioResponse(JSONResponse):
    def __init__(self):
        super().__init__({"error": "no audio available"}, status_code=404)

class AudioStreamResponse(StreamingResponse):
    def __init__(self, audio_bytes: bytes):
        buffer = io.BytesIO(audio_bytes)
        buffer.seek(0) 
        super().__init__(buffer, media_type="audio/wav", headers={
        "Content-Length": str(len(audio_bytes))
    })
