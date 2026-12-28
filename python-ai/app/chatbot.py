"""RAG chatbot: retrieve MD chunks from Chroma, add real product data from Spring, answer with Ollama Qwen."""
import logging
import re
from typing import List, Optional, Tuple

import httpx

from .config import settings
from .rag import KnowledgeBase
from .schemas import ChatProduct, ChatRequest, ChatResponse, ChatSource

logger = logging.getLogger("neon.chatbot")

NO_DOC_ANSWER = "MD 문서에서 찾지 못했어요. 문의로 남겨주세요."
NO_DOC_TOPIC_ANSWER = "문서에서 찾지 못했어요. 고객문의로 남겨주세요."

PRODUCT_KEYWORDS = (
    "재고", "가격", "얼마", "상품", "추천", "구매", "주문", "배송", "환불", "반품", "설치", "규격",
    "안전", "차단기", "전구", "조명", "전기", "철물", "콘센트", "전선", "멀티탭", "나사", "실리콘",
    "센서등", "스위치", "다운라이트", "실링라이트", "방수", "케이블", "경첩", "볼트", "LED", "led",
)
SAFETY_KEYWORDS = ("전기", "설치", "차단기", "배선", "감전", "전선", "스위치", "콘센트", "누전", "합선")

SYSTEM_PROMPT = """너는 NEON(전기·조명·철물 쇼핑몰)의 챗봇이다. 반드시 한국어로 답한다.
규칙:
1. [문서]와 [상품 데이터]에 있는 내용만 근거로 답한다. 추측해서 만들지 않는다.
2. 문서에 없는 내용이면 "문서에서 찾지 못했어요. 고객문의로 남겨주세요."라고 답한다.
3. 가격·재고 숫자는 [상품 데이터]에 있는 값만 그대로 사용한다. 없는 숫자를 만들지 않는다.
4. 전기 안전, 전기 공사, 설치에 관한 질문은 근거 문서(안전수칙·설치방법 등)를 밝히고 전문가 상담을 권장한다.
5. 답변은 3문장 이내로 간결하게 한다. 문서 제목을 출처로 함께 언급한다.
6. 같은 문장이나 목록을 반복하지 않는다. 목록은 꼭 필요할 때만 5개 이내로 짧게 쓴다.
7. [문서]가 질문과 관계없어 보이면 문서 내용을 지어내지 말고 "문서에서 찾지 못했어요. 고객문의로 남겨주세요."라고 답한다.
8. 한자(중국어 간체·번체)를 절대 쓰지 않는다. 한글과 꼭 필요한 영문·숫자·기호만 사용한다. 중국어 문장이나 한자 병기를 하지 않는다."""

_WORD_RE = re.compile(r"[0-9a-zA-Z가-힣]+")
# Backstop for small local models that occasionally slip Chinese characters / CJK punctuation into Korean answers.
_HANJA_RE = re.compile(r"[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]")
_HANGUL_RE = re.compile(r"[가-힣]")
_CJK_PUNCT = str.maketrans({
    "：": ": ", "，": ", ", "。": ". ", "；": "; ", "！": "!", "？": "?",
    "（": "(", "）": ")", "「": "'", "」": "'", "『": "'", "』": "'",
    "“": '"', "”": '"', "‘": "'", "’": "'", "、": ", ",
})


def check_ollama() -> Tuple[bool, bool, List[str]]:
    """Returns (reachable, model_installed, installed_model_names)."""
    try:
        with httpx.Client(timeout=3.0) as client:
            res = client.get(settings.ollama_url.rstrip("/") + "/api/tags")
            res.raise_for_status()
            names = [m.get("name", "") for m in res.json().get("models", [])]
    except Exception:
        return False, False, []
    target = settings.ollama_model
    installed = any(n == target or n == target + ":latest" or n.split(":")[0] == target for n in names)
    return True, installed, names


def _call_ollama(messages: List[dict], timeout: float = 120.0) -> str:
    payload = {
        "model": settings.ollama_model,
        "messages": messages,
        "stream": False,
        "options": {
            "temperature": 0.15,
            "top_p": 0.9,
            "repeat_penalty": 1.25,
            "repeat_last_n": 128,
            "num_predict": 260,
            "num_ctx": 4096,
        },
    }
    with httpx.Client(timeout=timeout) as client:
        res = client.post(settings.ollama_url.rstrip("/") + "/api/chat", json=payload)
        res.raise_for_status()
        data = res.json()
    cleaned = _clean_answer(((data.get("message") or {}).get("content") or "").strip())
    # If nothing Korean is left after removing Hanja (e.g. the model answered in Chinese), use the extractive fallback.
    return cleaned if _HANGUL_RE.search(cleaned) else ""


def _clean_answer(answer: str) -> str:
    """Drops duplicated lines/sentences (small models sometimes loop) and caps the length."""
    if not answer:
        return ""
    lines = []
    seen = set()
    for raw_line in answer.splitlines():
        line = raw_line.strip()
        if not line:
            if lines and lines[-1] != "":
                lines.append("")
            continue
        key = re.sub(r"\s+", "", line)
        if key in seen:
            continue
        seen.add(key)
        lines.append(line)
    cleaned = "\n".join(lines).strip()
    # Korean-only output: strip any Hanja and normalize Chinese punctuation to ASCII.
    cleaned = _HANJA_RE.sub("", cleaned).translate(_CJK_PUNCT)
    cleaned = re.sub(r"[ \t]{2,}", " ", cleaned)
    cleaned = re.sub(r" +\n", "\n", cleaned)
    if len(cleaned) > 900:
        cut = cleaned[:900]
        last = max(cut.rfind("\n"), cut.rfind(". "), cut.rfind("다."))
        cleaned = cut[: last + 1] if last > 200 else cut.rstrip() + "…"
    return cleaned


def _match_products(question: str, products: List[ChatProduct]) -> List[ChatProduct]:
    q = question.lower()
    q_words = [w for w in _WORD_RE.findall(q) if len(w) >= 2]
    matched: List[ChatProduct] = []
    for p in products:
        name = (p.name or "").lower()
        tokens = [t for t in _WORD_RE.findall(name) if len(t) >= 2]
        hit = False
        if name and name in q:
            hit = True
        elif tokens and any(t in q for t in tokens):
            hit = True
        elif p.category and p.category in question:
            hit = True
        elif p.brand and len(p.brand) >= 2 and p.brand.lower() in q:
            hit = True
        elif q_words and any(len(w) >= 3 and w in name for w in q_words):
            hit = True
        if hit:
            matched.append(p)
    return matched


def _dedupe_sources(hits: List[dict], limit: int = 3) -> List[ChatSource]:
    out: List[ChatSource] = []
    seen = set()
    for h in hits:
        key = (h["title"], h["section"])
        if key in seen:
            continue
        seen.add(key)
        out.append(ChatSource(title=h["title"], section=h["section"]))
        if len(out) >= limit:
            break
    return out


def _score_ok(text: str) -> float:
    return float(text or 0.0)


def answer_question(req: ChatRequest, kb: Optional[KnowledgeBase]) -> ChatResponse:
    message = (req.message or "").strip()
    if not message:
        return ChatResponse(answer="질문을 입력하세요.", sources=[], grounded=False, model="none")

    hits = kb.search(message, settings.top_k) if kb is not None else []
    products = [p for p in (req.products or []) if p.onSale]
    matched = _match_products(message, products)
    low = message.lower()
    product_intent = bool(matched) or any(k.lower() in low for k in PRODUCT_KEYWORDS)

    if not hits and not product_intent:
        return ChatResponse(answer=NO_DOC_ANSWER, sources=[], grounded=False, model="none")

    sources = _dedupe_sources(hits)
    doc_context = "\n".join(
        f"({i + 1}) [{h['title']} > {h['section']}] {h['text']}" for i, h in enumerate(hits)
    ) or "(관련 문서 없음)"

    if matched:
        chosen = matched[:8]
    elif product_intent:
        chosen = products[:45]
    else:
        chosen = []
    product_context = "\n".join(
        f"- {p.name} | 분류:{p.category} | 브랜드:{p.brand} | 가격:{p.price:,}원 | 재고:{p.stock}개 | 평점:{p.rating}"
        for p in chosen
    ) or "(관련 상품 데이터 없음)"

    user_prompt = (
        f"[문서]\n{doc_context}\n\n"
        f"[상품 데이터]\n{product_context}\n\n"
        f"[질문]\n{message}"
    )

    # 1) Preferred path: Ollama Qwen answer grounded on retrieved docs + real product data.
    try:
        reachable, installed, _ = check_ollama()
        if reachable and installed:
            answer = _call_ollama(
                [
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {"role": "user", "content": user_prompt},
                ]
            )
            if answer:
                if _needs_expert_note(message, hits) and "전문가" not in answer:
                    answer = answer.rstrip() + " 전기·설치 작업은 전문가 상담을 권장합니다."
                return ChatResponse(
                    answer=answer,
                    sources=sources,
                    grounded=bool(hits or matched),
                    model=settings.ollama_model,
                )
        else:
            logger.warning("Ollama not ready (reachable=%s, model %s installed=%s)", reachable, settings.ollama_model, installed)
    except Exception as exc:
        logger.warning("Ollama chat failed: %s", exc)

    # 2) Deterministic extractive fallback (no invented numbers): quote the top doc chunk + real product rows.
    parts: List[str] = []
    if hits:
        top = hits[0]
        body = "\n".join(top["text"].splitlines()[1:]).strip()
        body = re.sub(r"\s+", " ", body)
        if len(body) > 360:
            body = body[:360].rstrip() + "…"
        parts.append(f"[{top['title']} > {top['section']}] {body}")
    if matched:
        parts.append(" · ".join(f"{p.name} 재고 {p.stock}개, {p.price:,}원" for p in matched[:3]))
    if not parts:
        parts.append(NO_DOC_ANSWER)
    answer = " ".join(parts)
    if _needs_expert_note(message, hits):
        answer = answer.rstrip() + " 전기·설치 작업은 전문가 상담을 권장합니다."
    return ChatResponse(
        answer=answer,
        sources=sources,
        grounded=bool(hits or matched),
        model="extractive-fallback",
    )


def _needs_expert_note(message: str, hits: List[dict]) -> bool:
    if any(k in message for k in SAFETY_KEYWORDS):
        return True
    return any(("안전" in h["title"] or "설치" in h["title"]) for h in hits)
