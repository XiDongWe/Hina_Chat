"""
小奈 Web Server — FastAPI backend with SSE streaming.
"""

import json
import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.responses import StreamingResponse, JSONResponse, FileResponse
from pathlib import Path

STATIC_DIR = Path(__file__).resolve().parent / "static"
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware

from core.chat import ChatSession
from core.personality import EmotionState

# Global session (single-user for now)
session: ChatSession | None = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    global session
    session = ChatSession()
    yield


app = FastAPI(title="小奈 AI", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
app.mount("/static", StaticFiles(directory="static"), name="static")


# ── Frontend ──────────────────────────────────────────────────


@app.get("/")
async def index():
    return FileResponse(STATIC_DIR / "index.html")


# ── API ──────────────────────────────────────────────────────


@app.get("/api/status")
async def get_status():
    """Return current session metadata."""
    return JSONResponse({
        "name": session.character.name,
        "mood": session.emotion.summary(),
        "emotion": {
            "happiness": round(session.emotion.happiness, 2),
            "energy": round(session.emotion.energy, 2),
            "curiosity": round(session.emotion.curiosity, 2),
            "playfulness": round(session.emotion.playfulness, 2),
        },
        "character": {
            "age": session.character.age,
            "traits": session.character.traits,
            "likes": session.character.likes,
        },
        "message_count": len(session.messages),
    })


@app.post("/api/chat")
async def chat(request: Request):
    """Send a message (optionally with an image) and receive a streaming SSE response."""
    body = await request.json()
    user_msg = body.get("message", "").strip()
    image = body.get("image", "")

    if not user_msg and not image:
        return JSONResponse({"error": "消息不能为空"}, status_code=400)

    async def event_stream():
        try:
            async for chunk in _stream_chunks(user_msg, image):
                yield f"data: {json.dumps({'text': chunk})}\n\n"
                await asyncio.sleep(0)
            yield f"data: {json.dumps({'done': True})}\n\n"
        except Exception as e:
            yield f"data: {json.dumps({'error': str(e)})}\n\n"

    return StreamingResponse(event_stream(), media_type="text/event-stream")


async def _stream_chunks(user_msg: str, image: str = ""):
    """Generator that yields text chunks from the LLM."""
    collected = []
    for chunk in session.say_stream(user_msg, image):
        collected.append(chunk)
        yield chunk
    # Update emotion after each exchange (simple heuristic)
    session.update_emotion(
        happiness=max(0.3, min(1.0, session.emotion.happiness + 0.02)),
        energy=max(0.2, min(1.0, session.emotion.energy - 0.01)),
    )


@app.post("/api/reset")
async def reset():
    session.reset()
    return JSONResponse({"status": "ok"})


@app.post("/api/emotion")
async def set_emotion(request: Request):
    body = await request.json()
    try:
        session.update_emotion(**body)
        return JSONResponse({"status": "ok", "emotion": {
            k: round(getattr(session.emotion, k), 2)
            for k in EmotionState.__dataclass_fields__
        }})
    except (ValueError, TypeError) as e:
        return JSONResponse({"error": str(e)}, status_code=400)


# ── Entry ────────────────────────────────────────────────────

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app:app", host="0.0.0.0", port=8000, reload=True)
