"""
Agent Pro — FastAPI Backend Server
===================================
Sits between the Next.js UI and the Python ClaudeRuntime.

Endpoints
---------
POST  /api/execute          — run a prompt for a named agent
POST  /api/execute/batch    — submit 100+ agent prompts at once
GET   /api/jobs             — all job snapshots
GET   /api/jobs/{job_id}    — single job
DELETE /api/jobs/{job_id}   — cancel a job
GET   /api/agents           — registered agent registry
POST  /api/agents           — register / upsert an agent
GET   /api/queue            — queue stats
DELETE /api/queue           — clear pending jobs
GET   /api/health           — runtime health report
WS    /ws                   — real-time push for all job events

Run with:
    python server/api_server.py
    # or
    uvicorn server.api_server:app --host 0.0.0.0 --port 8000 --reload
"""

from __future__ import annotations

import asyncio
import json
import sys
import time
import threading
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional

import uvicorn
from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

# ── path setup ───────────────────────────────────────────────────────────────
ROOT = Path(__file__).parent.parent
sys.path.insert(0, str(ROOT))
from runtime import ClaudeRuntime

# ── FastAPI app ───────────────────────────────────────────────────────────────
CONFIG_PATH = str(ROOT / "config" / "claude_runtime.json")
runtime: ClaudeRuntime


@asynccontextmanager
async def lifespan(app: FastAPI):
    global runtime
    runtime = ClaudeRuntime(CONFIG_PATH)
    runtime.connect()
    print("✓ ClaudeRuntime connected — server ready")
    yield
    runtime.disconnect()
    print("✗ ClaudeRuntime disconnected")


app = FastAPI(
    title="Agent Pro API",
    description="Multi-agent Claude CLI backend",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],          # tighten in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── In-memory agent registry ──────────────────────────────────────────────────
class AgentRecord:
    def __init__(self, name: str, description: str = "", tags: list[str] = None):
        self.name        = name
        self.description = description
        self.tags        = tags or []
        self.registered  = datetime.now(timezone.utc).isoformat()
        self.job_count   = 0
        self.last_active: Optional[str] = None

    def to_dict(self) -> dict:
        return {
            "name":        self.name,
            "description": self.description,
            "tags":        self.tags,
            "registered":  self.registered,
            "job_count":   self.job_count,
            "last_active": self.last_active,
        }


_agent_registry: dict[str, AgentRecord] = {}
_registry_lock = threading.Lock()


# ── WebSocket manager ─────────────────────────────────────────────────────────
class ConnectionManager:
    def __init__(self):
        self._clients: list[WebSocket] = []
        self._lock = asyncio.Lock()

    async def connect(self, ws: WebSocket):
        await ws.accept()
        async with self._lock:
            self._clients.append(ws)

    async def disconnect(self, ws: WebSocket):
        async with self._lock:
            self._clients = [c for c in self._clients if c is not ws]

    async def broadcast(self, event: str, data: dict):
        msg = json.dumps({"event": event, "data": data, "ts": time.time()})
        dead = []
        async with self._lock:
            clients = list(self._clients)
        for ws in clients:
            try:
                await ws.send_text(msg)
            except Exception:
                dead.append(ws)
        for ws in dead:
            await self.disconnect(ws)


ws_manager = ConnectionManager()


# ── Pydantic schemas ──────────────────────────────────────────────────────────
class ExecuteRequest(BaseModel):
    agent_name: str = Field(..., description="Unique agent identifier")
    prompt:     str = Field(..., description="Prompt to send to Claude")
    model:      str = Field("", description="Override model (optional)")
    stream:     bool = Field(False)
    priority:   int  = Field(0, description="Higher = processed sooner (future)")


class BatchExecuteRequest(BaseModel):
    jobs: list[ExecuteRequest] = Field(..., description="Up to 500 agent jobs")


class AgentRegisterRequest(BaseModel):
    name:        str       = Field(..., description="Unique agent name")
    description: str       = Field("")
    tags:        list[str] = Field(default_factory=list)


# ── Helpers ───────────────────────────────────────────────────────────────────
def _register_agent(name: str, description: str = "", tags: list[str] = None) -> AgentRecord:
    with _registry_lock:
        if name not in _agent_registry:
            _agent_registry[name] = AgentRecord(name, description, tags or [])
        rec = _agent_registry[name]
        rec.job_count  += 1
        rec.last_active = datetime.now(timezone.utc).isoformat()
    return rec


def _submit_and_notify(req: ExecuteRequest) -> dict:
    """Submit a single job to the runtime and broadcast WS events."""
    _register_agent(req.agent_name)

    # Fire WS event in a thread-safe way using the event loop
    def _broadcast(event: str, data: dict):
        try:
            loop = asyncio.get_event_loop()
            if loop.is_running():
                asyncio.run_coroutine_threadsafe(ws_manager.broadcast(event, data), loop)
        except Exception:
            pass

    result = runtime.execute(
        agent_name=req.agent_name,
        prompt=req.prompt,
        model=req.model or "",
        stream=req.stream,
    )

    _broadcast("job_completed", {
        "agent_name": req.agent_name,
        "job_id":     result.get("job_id", ""),
        "success":    result.get("success"),
        "duration":   result.get("duration"),
        "tokens":     result.get("tokens"),
        "preview":    (result.get("response") or "")[:200],
        "error":      result.get("error"),
    })

    return result


# ── Routes ────────────────────────────────────────────────────────────────────

@app.get("/api/health")
def health():
    return runtime.health(force=False)


@app.post("/api/execute")
async def execute(req: ExecuteRequest, background: BackgroundTasks):
    """
    Submit one agent prompt. Returns immediately with job_id.
    Full result is pushed via WebSocket when done.
    """
    _register_agent(req.agent_name)

    await ws_manager.broadcast("job_queued", {
        "agent_name": req.agent_name,
        "prompt_len": len(req.prompt),
    })

    # Run in thread pool so endpoint returns fast
    loop = asyncio.get_event_loop()
    result = await loop.run_in_executor(None, _submit_and_notify, req)
    return result


@app.post("/api/execute/batch")
async def execute_batch(batch: BatchExecuteRequest):
    """
    Submit up to 500 jobs at once. Each is queued on the runtime thread pool.
    Returns job_ids immediately; results arrive via WebSocket.
    """
    if len(batch.jobs) > 500:
        raise HTTPException(400, "Max 500 jobs per batch")

    submitted = []
    loop = asyncio.get_event_loop()

    for req in batch.jobs:
        _register_agent(req.agent_name)
        await ws_manager.broadcast("job_queued", {"agent_name": req.agent_name})
        # submit non-blocking — runtime queues internally
        asyncio.ensure_future(
            loop.run_in_executor(None, _submit_and_notify, req)
        )
        submitted.append({"agent_name": req.agent_name, "queued": True})

    return {
        "queued": len(submitted),
        "agents": submitted,
        "message": f"{len(submitted)} jobs submitted to the runtime queue",
    }


@app.get("/api/jobs")
def list_jobs():
    return {"jobs": runtime.queue(), "stats": runtime.queue_stats()}


@app.get("/api/jobs/{job_id}")
def get_job(job_id: str):
    job = runtime.get_job(job_id)
    if not job:
        raise HTTPException(404, f"Job {job_id!r} not found")
    return job


@app.delete("/api/jobs/{job_id}")
def cancel_job(job_id: str):
    return runtime.cancel(job_id)


@app.get("/api/queue")
def queue_stats():
    return runtime.queue_stats()


@app.delete("/api/queue")
def clear_queue():
    return runtime.clear_queue()


@app.get("/api/agents")
def list_agents():
    with _registry_lock:
        return {"agents": [a.to_dict() for a in _agent_registry.values()]}


@app.post("/api/agents")
def register_agent(req: AgentRegisterRequest):
    rec = _register_agent(req.name, req.description, req.tags)
    return rec.to_dict()


# ── WebSocket ─────────────────────────────────────────────────────────────────

@app.websocket("/ws")
async def websocket_endpoint(ws: WebSocket):
    await ws_manager.connect(ws)
    try:
        # Send current queue state on connect
        await ws.send_text(json.dumps({
            "event": "connected",
            "data":  {
                "queue_stats": runtime.queue_stats(),
                "agent_count": len(_agent_registry),
                "max_parallel": 20,
            },
            "ts": time.time(),
        }))

        # Keep alive — listen for client pings
        while True:
            try:
                msg = await asyncio.wait_for(ws.receive_text(), timeout=30)
                if msg == "ping":
                    await ws.send_text(json.dumps({"event": "pong", "ts": time.time()}))
            except asyncio.TimeoutError:
                await ws.send_text(json.dumps({"event": "heartbeat", "ts": time.time()}))
    except WebSocketDisconnect:
        await ws_manager.disconnect(ws)


# ── Entry point ───────────────────────────────────────────────────────────────
if __name__ == "__main__":
    uvicorn.run(
        "api_server:app",
        host="0.0.0.0",
        port=8000,
        reload=False,
        log_level="info",
    )
