from fastapi import APIRouter, HTTPException, WebSocket, WebSocketDisconnect, status
from pydantic import BaseModel, Field

from app.services.git_sandbox import execute_sandbox_command, reset_sandbox

router = APIRouter(prefix="/sandbox", tags=["sandbox"])


class SandboxExecRequest(BaseModel):
    session_id: str = Field(default="default-sandbox", pattern=r"^[a-zA-Z0-9_-]{1,48}$")
    command: str = Field(min_length=1, max_length=500)


class SandboxExecResponse(BaseModel):
    ok: bool
    exit_code: int
    stdout: str
    stderr: str
    isolation_mode: str


@router.post("/exec", response_model=SandboxExecResponse)
def exec_sandbox(payload: SandboxExecRequest):
    try:
        res = execute_sandbox_command(payload.session_id, payload.command)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    return SandboxExecResponse(
        ok=res.ok,
        exit_code=res.exit_code,
        stdout=res.stdout,
        stderr=res.stderr,
        isolation_mode=res.isolation_mode,
    )


@router.post("/reset")
def reset_sandbox_session(session_id: str = "default-sandbox"):
    try:
        reset_sandbox(session_id)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    return {"status": "reset", "session_id": session_id}


@router.websocket("/ws/{session_id}")
async def sandbox_ws(websocket: WebSocket, session_id: str):
    await websocket.accept()
    try:
        while True:
            command = await websocket.receive_text()
            if len(command) > 500:
                await websocket.send_json({"ok": False, "stderr": "Command too long (max 500 chars)"})
                continue
            res = execute_sandbox_command(session_id, command)
            await websocket.send_json(
                {
                    "ok": res.ok,
                    "exit_code": res.exit_code,
                    "stdout": res.stdout,
                    "stderr": res.stderr,
                    "isolation_mode": res.isolation_mode,
                }
            )
    except WebSocketDisconnect:
        return
