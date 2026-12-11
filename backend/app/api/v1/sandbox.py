from fastapi import APIRouter, HTTPException, Query, WebSocket, WebSocketDisconnect, status
from pydantic import BaseModel, Field

from app.services.git_sandbox import (
    execute_sandbox_command,
    list_sandbox_files,
    read_sandbox_file,
    reset_sandbox,
    write_sandbox_file,
)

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


class SandboxFileWriteRequest(BaseModel):
    session_id: str = Field(default="default-sandbox", pattern=r"^[a-zA-Z0-9_-]{1,48}$")
    path: str = Field(min_length=1, max_length=200)
    content: str = Field(max_length=131072)


@router.get("/files")
def sandbox_list_files(session_id: str = Query(default="default-sandbox", pattern=r"^[a-zA-Z0-9_-]{1,48}$")):
    try:
        return {"session_id": session_id, "files": list_sandbox_files(session_id)}
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.get("/file")
def sandbox_read_file(
    session_id: str = Query(default="default-sandbox", pattern=r"^[a-zA-Z0-9_-]{1,48}$"),
    path: str = Query(min_length=1, max_length=200),
):
    try:
        return {"path": path, "content": read_sandbox_file(session_id, path)}
    except FileNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.post("/file")
def sandbox_write_file(payload: SandboxFileWriteRequest):
    try:
        size = write_sandbox_file(payload.session_id, payload.path, payload.content)
        return {"status": "saved", "path": payload.path, "size": size}
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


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
