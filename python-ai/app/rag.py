"""Markdown knowledge base: docs/*.md -> chunks -> embeddings -> Chroma ("neon_docs" collection)."""
import logging
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, List

from .config import settings
from .vectorstore import VectorStore, embed

logger = logging.getLogger("neon.rag")

MAX_CHUNK_CHARS = 1200


@dataclass
class Chunk:
    id: str
    text: str
    title: str
    section: str
    source: str


def load_chunks(docs_dir: str) -> List[Chunk]:
    chunks: List[Chunk] = []
    base = Path(docs_dir)
    if not base.exists():
        return chunks
    for path in sorted(base.glob("*.md")):
        raw = path.read_text(encoding="utf-8")
        doc_title = path.stem
        section = "개요"
        buf: List[str] = []
        parts: List[tuple] = []

        def flush() -> None:
            nonlocal buf
            content = "\n".join(buf).strip()
            buf = []
            if len(content) >= 10:
                parts.append((section, content))

        for line in raw.splitlines():
            if line.startswith("## ") or line.startswith("### "):
                flush()
                section = line.lstrip("#").strip() or "개요"
            elif line.startswith("# "):
                flush()
                doc_title = line[2:].strip() or doc_title
            else:
                buf.append(line)
        flush()

        for section_name, content in parts:
            pieces = _split_long(content, MAX_CHUNK_CHARS)
            for idx, piece in enumerate(pieces):
                suffix = "" if len(pieces) == 1 else f" ({idx + 1})"
                text = f"{doc_title} — {section_name}{suffix}\n{piece}"
                chunks.append(
                    Chunk(
                        id=f"{path.name}::{len(chunks)}",
                        text=text,
                        title=doc_title,
                        section=section_name,
                        source=path.name,
                    )
                )
    return chunks


def _split_long(content: str, limit: int) -> List[str]:
    if len(content) <= limit:
        return [content]
    pieces: List[str] = []
    remaining = content
    while len(remaining) > limit:
        cut = remaining.rfind("\n", 0, limit)
        if cut < limit // 3:
            cut = limit
        pieces.append(remaining[:cut].strip())
        remaining = remaining[cut:].strip()
    if remaining:
        pieces.append(remaining)
    return [p for p in pieces if p]


class KnowledgeBase:
    COLLECTION = "neon_docs"

    def __init__(self, store: VectorStore) -> None:
        self.store = store
        self.chunks: List[Chunk] = []
        self._by_id: Dict[str, Chunk] = {}

    def rebuild(self) -> None:
        self.chunks = load_chunks(settings.docs_dir)
        self._by_id = {c.id: c for c in self.chunks}
        self.store.reset(self.COLLECTION)
        if self.chunks:
            self.store.upsert(
                self.COLLECTION,
                ids=[c.id for c in self.chunks],
                documents=[c.text for c in self.chunks],
                metadatas=[{"title": c.title, "section": c.section, "source": c.source} for c in self.chunks],
                embeddings=[embed(c.text) for c in self.chunks],
            )
        logger.info("Knowledge base rebuilt: %d chunks from %s", len(self.chunks), settings.docs_dir)

    def search(self, question: str, top_k: int | None = None, threshold: float | None = None) -> List[Dict[str, Any]]:
        """Hybrid retrieval: vector cosine similarity + lexical overlap bonus (Korean tokens, particle tolerant)."""
        k = top_k or settings.top_k
        th = settings.similarity_threshold if threshold is None else threshold
        q_tokens = _query_tokens(question)
        rows = self.store.query(self.COLLECTION, embed(question), min(max(k * 10, 30), 80))
        scored: List[Dict[str, Any]] = []
        for row in rows:
            chunk = self._by_id.get(row["id"])
            meta = row.get("metadata") or {}
            text = chunk.text if chunk else row.get("document", "")
            lowered = (text or "").lower()
            overlap = (sum(_token_overlap(t, lowered) for t in q_tokens) / len(q_tokens)) if q_tokens else 0.0
            cosine_score = float(row["score"])
            score = cosine_score * 0.7 + 0.6 * overlap
            if score < th:
                continue
            scored.append(
                {
                    "id": row["id"],
                    "score": score,
                    "cosine": cosine_score,
                    "title": (chunk.title if chunk else meta.get("title")) or "",
                    "section": (chunk.section if chunk else meta.get("section")) or "",
                    "text": text,
                    "source": (chunk.source if chunk else meta.get("source")) or "",
                }
            )
        scored.sort(key=lambda r: r["score"], reverse=True)
        return scored[:k]

    def document_summary(self) -> List[Dict[str, Any]]:
        counts: Dict[str, int] = {}
        for c in self.chunks:
            counts[c.title] = counts.get(c.title, 0) + 1
        return [{"title": t, "chunks": n} for t, n in counts.items()]


_STOPWORDS = {
    "어떻게", "하나요", "해요", "인가요", "되나요", "있나요", "알려줘", "알려주세요", "무엇", "뭐예요", "뭔가요",
    "궁금해요", "궁금합니다", "그리고", "그러면", "하면", "에서", "으로", "하는", "있는", "없는", "이거", "저거",
    "제가", "저는", "저희", "나요", "까요", "대해", "관련", "좀", "좀요", "부탁", "부탁해요", "please",
}
_PARTICLES = (
    "에서는", "으로는", "이라는", "에서", "으로", "에게", "한테", "까지", "부터", "보다", "처럼", "하고", "이나",
    "은", "는", "이", "가", "을", "를", "에", "의", "도", "만", "와", "과", "로", "요",
)
_TOKEN_RE = re.compile(r"[0-9a-zA-Z가-힣]+")


def _query_tokens(question: str) -> List[str]:
    out: List[str] = []
    for raw in _TOKEN_RE.findall((question or "").lower()):
        if len(raw) < 2 or raw in _STOPWORDS:
            continue
        token = raw
        for p in _PARTICLES:
            if token.endswith(p) and len(token) - len(p) >= 2:
                token = token[: -len(p)]
                break
        if token not in out and token not in _STOPWORDS:
            out.append(token)
    return out


def _token_overlap(token: str, lowered_doc: str) -> float:
    if token in lowered_doc:
        return 1.0
    if len(token) >= 3 and token[:2] in lowered_doc:
        return 0.6
    return 0.0
