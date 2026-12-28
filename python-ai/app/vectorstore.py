"""Chroma-backed vector store with a deterministic hashed n-gram embedding.

We compute embeddings ourselves (character 2/3-grams + word tokens hashed into 384 dims, L2-normalized)
and pass them to Chroma explicitly, so no embedding model download is needed. If Chroma cannot be
initialized, a tiny in-memory cosine store with the same interface is used instead.
"""
import hashlib
import math
import os
import re
import threading
from typing import Any, Dict, Iterable, List

from .config import settings

DIM = 384
_TOKEN_RE = re.compile(r"[0-9a-zA-Z가-힣]+")
_WORD_WEIGHT = 1.6
_COSINE_SPACE_METADATA = {"hnsw:space": "cosine"}


def embed(text: str) -> List[float]:
    vec = [0.0] * DIM
    tokens: List[str] = []
    for word in _TOKEN_RE.findall((text or "").lower()):
        tokens.append("w:" + word)
        if len(word) >= 2:
            for n in (2, 3):
                for i in range(len(word) - n + 1):
                    tokens.append(f"c{n}:{word[i:i + n]}")
    if not tokens:
        return vec
    for tok in tokens:
        digest = hashlib.md5(tok.encode("utf-8")).digest()
        idx = int.from_bytes(digest[:4], "little") % DIM
        sign = 1.0 if (digest[4] & 1) else -1.0
        vec[idx] += sign * (_WORD_WEIGHT if tok.startswith("w:") else 1.0)
    norm = math.sqrt(sum(v * v for v in vec))
    if norm > 0:
        vec = [v / norm for v in vec]
    return vec


def cosine(a: List[float], b: List[float]) -> float:
    return float(sum(x * y for x, y in zip(a, b)))


class VectorStore:
    def __init__(self) -> None:
        self._lock = threading.RLock()
        self._mem: Dict[str, Dict[str, Dict[str, Any]]] = {}
        self._collections: Dict[str, Any] = {}
        self._client: Any = None
        self._chromadb: Any = None
        self.backend = "memory"
        self.error: str | None = None
        try:
            import chromadb
            from chromadb.config import Settings as ChromaSettings

            self._chromadb = chromadb
            os.makedirs(settings.chroma_dir, exist_ok=True)
            self._client = chromadb.PersistentClient(
                path=settings.chroma_dir,
                settings=ChromaSettings(anonymized_telemetry=False),
            )
            self.backend = "chroma"
        except Exception as exc:  # pragma: no cover - depends on local install
            self.error = f"{type(exc).__name__}: {exc}"
            self._client = None

    # ------------------------------------------------------------- helpers
    def _collection(self, name: str):
        if name in self._collections:
            return self._collections[name]
        try:
            col = self._client.get_or_create_collection(name=name, metadata=dict(_COSINE_SPACE_METADATA))
        except Exception:
            # Newer Chroma builds may reject legacy metadata keys -> fall back to defaults.
            col = self._client.get_or_create_collection(name=name)
        self._collections[name] = col
        return col

    # ---------------------------------------------------------- public API
    def reset(self, name: str) -> None:
        with self._lock:
            if self.backend == "chroma" and self._client is not None:
                try:
                    if name in self._collections:
                        self._collections.pop(name, None)
                    self._client.delete_collection(name=name)
                except Exception:
                    pass
                try:
                    self._collections[name] = self._client.create_collection(
                        name=name, metadata=dict(_COSINE_SPACE_METADATA)
                    )
                except Exception:
                    self._collections.pop(name, None)
                    self._collection(name)
            self._mem[name] = {}

    def upsert(
        self,
        name: str,
        ids: Iterable[str],
        documents: Iterable[str],
        metadatas: Iterable[Dict[str, Any]],
        embeddings: Iterable[List[float]],
    ) -> None:
        ids = [str(i) for i in ids]
        documents = [d if d is not None else "" for d in documents]
        metadatas = [dict(m or {}) for m in metadatas]
        embeddings = [list(map(float, e)) for e in embeddings]
        if not ids:
            return
        with self._lock:
            if self.backend == "chroma" and self._client is not None:
                try:
                    col = self._collection(name)
                    col.upsert(ids=ids, documents=documents, metadatas=metadatas, embeddings=embeddings)
                    return
                except Exception as exc:
                    self.error = f"upsert failed: {type(exc).__name__}: {exc}"
                    self.backend = "memory"
                    self._collections.pop(name, None)
            bucket = self._mem.setdefault(name, {})
            for i, d, m, e in zip(ids, documents, metadatas, embeddings):
                bucket[i] = {"document": d, "metadata": m, "embedding": e}

    def query(self, name: str, embedding: List[float], top_k: int = 5) -> List[Dict[str, Any]]:
        top_k = max(1, int(top_k))
        with self._lock:
            if self.backend == "chroma" and self._client is not None:
                try:
                    col = self._collection(name)
                    count = col.count()
                    if count == 0:
                        return []
                    n = min(top_k, count)
                    res = col.query(
                        query_embeddings=[embedding],
                        n_results=n,
                        include=["documents", "metadatas", "distances"],
                    )
                    ids = (res.get("ids") or [[]])[0]
                    docs = (res.get("documents") or [[]])[0]
                    metas = (res.get("metadatas") or [[]])[0]
                    dists = (res.get("distances") or [[]])[0]
                    out: List[Dict[str, Any]] = []
                    for idx, doc_id in enumerate(ids):
                        distance = float(dists[idx]) if idx < len(dists) and dists[idx] is not None else 1.0
                        out.append(
                            {
                                "id": str(doc_id),
                                "document": docs[idx] if idx < len(docs) else "",
                                "metadata": metas[idx] if idx < len(metas) and metas[idx] else {},
                                "score": 1.0 - distance,
                            }
                        )
                    return out
                except Exception as exc:
                    self.error = f"query failed: {type(exc).__name__}: {exc}"
            bucket = self._mem.get(name, {})
            scored = [
                {
                    "id": doc_id,
                    "document": entry["document"],
                    "metadata": entry["metadata"],
                    "score": cosine(embedding, entry["embedding"]),
                }
                for doc_id, entry in bucket.items()
            ]
            scored.sort(key=lambda r: r["score"], reverse=True)
            return scored[:top_k]

    def count(self, name: str) -> int:
        with self._lock:
            if self.backend == "chroma" and self._client is not None:
                try:
                    return int(self._collection(name).count())
                except Exception:
                    pass
            return len(self._mem.get(name, {}))


_store: VectorStore | None = None
_store_lock = threading.Lock()


def get_store() -> VectorStore:
    global _store
    if _store is None:
        with _store_lock:
            if _store is None:
                _store = VectorStore()
    return _store
