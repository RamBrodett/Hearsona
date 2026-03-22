"""Request Models Module.

Defines Pydantic request schemas for API endpoint validation
and serialization.
"""

from pydantic import BaseModel, Field
from typing import Optional, Dict, Any

class QueryRequest(BaseModel):
    """Request schema for the audio generation prompt endpoint.

    Attributes:
        user_input (str): The user's natural-language prompt describing
            the desired audio. Must be 1–1000 characters.
        settings (Dict[str, Any]): Optional generation settings such as
            duration, pitch, and loudness overrides.
    """
    user_input: str = Field(..., min_length=1, max_length=1000)
    settings: Dict[str, Any] = Field(default_factory=dict)

class ExportChatRequest(BaseModel):
    """Request schema for the chat export endpoint.

    Attributes:
        id_input (str): A unique session identifier used as the export
            filename. Must be at least 1 character.
    """
    id_input: str = Field(..., min_length=1)

class SoundExportRequest(BaseModel):
    """Request schema for the sound export endpoint.

    Attributes:
        sound_data (str): The generated audio encoded as a base64 string.
    """
    sound_data: str = Field(..., description="Base64 encoded sound data")