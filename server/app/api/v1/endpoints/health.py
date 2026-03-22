"""Health Check Endpoint Module.

Provides a simple liveness probe for monitoring and load balancers.
"""

from fastapi import APIRouter

router = APIRouter()

@router.get("/")
async def health_check():
    """Check if the API server is alive and responsive.

    Returns:
        dict: A JSON object with ``{"status": "healthy"}`` indicating
            the server is operational.
    """
    return {"status": "healthy"}