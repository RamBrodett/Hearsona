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
    hearsona_service: HearsonaService = websocket.app.state.hearsona_service
    
    await websocket.accept()
    loop = asyncio.get_event_loop()

    generation_task: asyncio.Task = None

    def send_progress_sync(percent: int):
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

"""
@router.post("/query", response_model=QueryResponse)
async def query_endpoint(
    request: QueryRequest,
    hearsona_service: HearsonaService = Depends(get_hearsona_service)
):
    try:
        generation_result, assistant_reply = await hearsona_service.prompt_process(
            request.user_input,
            request.settings
        )

        error_messages = [
            "Audio generation failed. Please Try again.",
            "Generation aborted before it began.",
            "Audio generation was cancelled.",
            "Audio generation failed: Invalid arguments for gen()."
        ]

        if assistant_reply in error_messages or generation_result is None:
            return QueryResponse(status="error", message=assistant_reply)
        
        return QueryResponse(
            status="success",
            message=assistant_reply,
            audio_base64=generation_result
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail="Internal server error")
    
@router.post("/interrupt", response_model=AbortionResponse)
async def interruption_endpoint(hearsona_service: HearsonaService = Depends(get_hearsona_service)):
    try:
        ## Wait for the generation stops then  return successfull
        status = await hearsona_service.abort()
        if status:  return AbortionResponse(status="success")
        else: return AbortionResponse(status="unsuccessful")

    except Exception as e:
        raise HTTPException(status_code=500, detail="Internal server error")"""
