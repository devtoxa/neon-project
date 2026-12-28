"""Product recommendation by vector similarity (spec/description/reviews text) using Chroma."""
import logging
from typing import List

from .schemas import RecommendItem, RecommendRequest, RecommendResponse
from .vectorstore import embed, get_store

logger = logging.getLogger("neon.recommend")

COLLECTION = "neon_products"
BASE_CATEGORIES = ("조명", "전기", "철물")


def _base_category(text: str) -> str:
    for cat in BASE_CATEGORIES:
        if cat in (text or ""):
            return cat
    return ""


def recommend(req: RecommendRequest) -> RecommendResponse:
    store = get_store()
    candidates = {str(c.productId): c for c in req.candidates}
    if not candidates:
        return RecommendResponse(items=[], source=store.backend)

    base_cat = _base_category(req.text)
    ids = [str(req.productId)] + list(candidates.keys())
    docs = [req.text or ""] + [(c.text or c.name) for c in req.candidates]
    metas = [{"kind": "base", "category": base_cat}] + [
        {"kind": "candidate", "category": c.category, "name": c.name} for c in req.candidates
    ]
    embeddings = [embed(d) for d in docs]

    try:
        store.upsert(COLLECTION, ids=ids, documents=docs, metadatas=metas, embeddings=embeddings)
        rows = store.query(COLLECTION, embeddings[0], min(len(ids) + 8, 80))
    except Exception as exc:  # pragma: no cover
        logger.warning("recommend query failed: %s", exc)
        return RecommendResponse(items=[], source=store.backend)

    items: List[RecommendItem] = []
    seen = set()
    limit = max(1, min(int(req.limit or 5), 10))
    for row in rows:
        pid = str(row["id"])
        if pid == str(req.productId) or pid not in candidates or pid in seen:
            continue
        cand = candidates[pid]
        score = max(0.0, min(1.0, float(row["score"])))
        if cand.category and cand.category == base_cat:
            reason = f"같은 {cand.category} 카테고리"
        else:
            reason = "설명·리뷰가 비슷한 상품"
        if score > 0:
            reason += f" · 유사도 {int(round(score * 100))}%"
        items.append(RecommendItem(productId=cand.productId, score=round(score, 4), reason=reason))
        seen.add(pid)
        if len(items) >= limit:
            break
    return RecommendResponse(items=items, source=store.backend)
