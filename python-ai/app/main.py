"""NEON AI server (FastAPI :8001, internal).

Only spring-server may call these endpoints (shared secret header X-Internal-Token).
- POST /ai/forecast/batch : moving-average / exponential-smoothing demand forecast + order recommendation
- POST /ai/recommend       : vector similarity product recommendation (Chroma)
- POST /ai/chat            : RAG chatbot (Chroma docs + product data from Spring + Ollama Qwen)
- POST /ai/reindex         : rebuild the Markdown knowledge index
- GET  /health             : service status (no auth, local only)
"""
import hmac
import logging
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Header, HTTPException

from .chatbot import answer_question, check_ollama
from .config import settings
from .forecast import forecast_batch
from .rag import KnowledgeBase
from .recommend import recommend
from .schemas import (
    ChatRequest,
    ChatResponse,
    ForecastBatchRequest,
    ForecastBatchResponse,
    RecommendRequest,
    RecommendResponse,
)
from .vectorstore import get_store

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s [%(name)s] %(message)s")
log = logging.getLogger("neon.ai")


@asynccontextmanager
async def lifespan(app: FastAPI):
    store = get_store()
    kb = KnowledgeBase(store)
    try:
        kb.rebuild()
    except Exception as exc:  # pragma: no cover
        log.exception("Failed to build knowledge index: %s", exc)
    app.state.kb = kb
    reachable, installed, _ = check_ollama()
    log.info(
        "python-ai ready: vector backend=%s docs=%d chunks=%d ollama=%s model=%s installed=%s",
        store.backend, len(kb.document_summary()), len(kb.chunks), reachable, settings.ollama_model, installed,
    )
    yield


app = FastAPI(title="NEON AI Server", version="1.0.0", lifespan=lifespan)


def verify_internal(x_internal_token: str | None = Header(default=None, alias="X-Internal-Token")) -> None:
    expected = settings.internal_token
    if not expected:
        raise HTTPException(status_code=500, detail="INTERNAL_TOKEN is not configured")
    if not x_internal_token or not hmac.compare_digest(x_internal_token, expected):
        raise HTTPException(status_code=401, detail="invalid internal token")


@app.get("/health")
def health() -> dict:
    store = get_store()
    kb: KnowledgeBase = app.state.kb
    reachable, installed, names = check_ollama()
    try:
        import chromadb

        chroma_version = chromadb.__version__
    except Exception:
        chroma_version = None
    return {
        "status": "ok",
        "service": "python-ai",
        "vector": {"backend": store.backend, "chromaVersion": chroma_version, "dir": settings.chroma_dir, "error": store.error},
        "docs": kb.document_summary(),
        "chunks": len(kb.chunks),
        "ollama": {"url": settings.ollama_url, "model": settings.ollama_model, "reachable": reachable, "modelInstalled": installed, "installed": names},
    }


@app.post("/ai/forecast/batch", response_model=ForecastBatchResponse, dependencies=[Depends(verify_internal)])
def ai_forecast_batch(req: ForecastBatchRequest) -> ForecastBatchResponse:
    return forecast_batch(req)


@app.post("/ai/recommend", response_model=RecommendResponse, dependencies=[Depends(verify_internal)])
def ai_recommend(req: RecommendRequest) -> RecommendResponse:
    return recommend(req)


@app.post("/ai/chat", response_model=ChatResponse, dependencies=[Depends(verify_internal)])
def ai_chat(req: ChatRequest) -> ChatResponse:
    return answer_question(req, app.state.kb)


@app.post("/ai/reindex", dependencies=[Depends(verify_internal)])
def ai_reindex() -> dict:
    kb: KnowledgeBase = app.state.kb
    kb.rebuild()
    return {"ok": True, "chunks": len(kb.chunks), "docs": kb.document_summary()}
