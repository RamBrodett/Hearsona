"""Chat WebSocket Endpoint Module.

Handles real-time bidirectional communication for audio generation,
including prompt processing, progress streaming, and abort handling.
"""

import asyncio
from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect
from app.models.requests import QueryRequest
from app.models.responses import QueryResponse
from app.models.responses import AbortionResponse
from app.services.hearsona_service import HearsonaService
from app.api.dependencies import get_hearsona_service

router = APIRouter()

@router.websocket("/ws")
async def websocket_endpoint(
    websocket: WebSocket,
):
    """Handle a persistent WebSocket connection for audio generation.

    Accepts JSON messages with the following ``type`` values:

    - ``"generate"``: Start audio generation from ``user_input`` and optional
      ``settings``. Streams progress updates and returns the result.
    - ``"abort"``: Cancel the in-progress generation and return abort status.

    Sends JSON responses with types: ``"progress"``, ``"complete"``,
    ``"error"``, or ``"abort_status"``.

    Args:
        websocket (WebSocket): The active WebSocket connection.
    """
    hearsona_service: HearsonaService = websocket.app.state.hearsona_service
    
    await websocket.accept()
    loop = asyncio.get_event_loop()

    generation_task: asyncio.Task = None

    def send_progress_sync(percent: int):
        """Send a progress update to the client from a synchronous context.

        Schedules a coroutine on the event loop to push a JSON progress
        message over the WebSocket.

        Args:
            percent (int): Generation progress percentage (0–100).
        """
        message = {"type": "progress", "percent": percent}
        asyncio.run_coroutine_threadsafe(websocket.send_json(message), loop)


    try:
        while True:
            data = await websocket.receive_json()
            msg_type = data.get("type")

            if msg_type == "generate":
               
                if generation_task and not generation_task.done():
                    await websocket.send_json({
                        "type": "error",
                        "message": "A generation is already in progress."
                    })
                    continue

                user_input = data.get("user_input")
                settings = data.get("settings", {})

                async def _run_generation():
                    """Execute the audio generation pipeline asynchronously.

                    Calls the HearsonaService prompt processor, then sends
                    either a ``"complete"`` or ``"error"`` message over the
                    WebSocket depending on the outcome.

                    Raises:
                        asyncio.CancelledError: If the task is cancelled
                            via an abort request.
                    """
                    try:
                        generation_result, assistant_reply = await hearsona_service.prompt_process(
                            user_input,
                            settings,
                            progress_callback=send_progress_sync
                        )

                        if assistant_reply in [
                            "Audio generation failed. Please Try again.",
                            "Generation aborted before it began.",
                            "Audio generation was cancelled."
                        ] or generation_result is None:
                            await websocket.send_json({
                                "type": "error",
                                "message": assistant_reply
                            })
                        else:
                            await websocket.send_json({
                                "type": "complete",
                                "message": assistant_reply,
                                "audio_base64": generation_result
                            })
                    except asyncio.CancelledError:
                       
                        print("Generation task was explicitly cancelled.")
                        await websocket.send_json({
                            "type": "error",
                            "message": "Audio generation was cancelled."
                        })
                    except Exception as e:
                        print(f"WebSocket Error during generation: {e}")
                        await websocket.send_json({"type": "error", "message": str(e)})

            
                generation_task = asyncio.create_task(_run_generation())

            elif msg_type == "abort":
                status = False
                if generation_task and not generation_task.done():
                
                    status = await hearsona_service.abort_current_process()
                    
                    generation_task.cancel()
                    status = True 

                await websocket.send_json({
                    "type": "abort_status",
                    "status": "success" if status else "unsuccessful"
                })
                
    except WebSocketDisconnect:
        print("WebSocket disconnected")
        if generation_task and not generation_task.done():
            generation_task.cancel()
    except Exception as e:
        print(f"WebSocket Error: {e}")
        try:
            await websocket.send_json({"type": "error", "message": str(e)})
        except:
            pass 

