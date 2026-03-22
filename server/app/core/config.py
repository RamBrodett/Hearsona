"""Application Settings Module.

Defines the Pydantic-based application settings with sensible defaults
for CORS, API metadata, and request timeouts.
"""

from pydantic_settings import BaseSettings
from pathlib import Path
from typing import List

class Settings(BaseSettings):
    """Application-wide configuration settings.

    Loaded from environment variables with fallback defaults.
    Used by the FastAPI application factory to configure the server.

    Attributes:
        app_name (str): Display name of the API.
        api_version (str): Semantic version string for the API.
        app_description (str): Human-readable description shown in docs.
        debug (bool): Enable debug mode for verbose logging.
        cors_origins (List[str]): Allowed CORS origin URLs.
        cors_methods (List[str]): Allowed HTTP methods for CORS.
        cors_headers (List[str]): Allowed HTTP headers for CORS.
        request_timeout (int): Maximum request timeout in seconds.
    """
    app_name: str = "Hearsona API"
    api_version: str = "v1.0"
    app_description: str = "AI-powered audio generation API with conversational interface"
    debug: bool = False
    cors_origins: List[str] = ["http://localhost:5173"]
    cors_methods: List[str] = ["*"]
    cors_headers: List[str] = ["*"]

    request_timeout: int = 300


def get_settings() -> Settings:
    """Create and return a new Settings instance.

    Returns:
        Settings: Application settings populated from environment
            variables with fallback defaults.
    """
    return Settings()
