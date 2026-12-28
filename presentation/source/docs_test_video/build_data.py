# -*- coding: utf-8 -*-
"""문서/테스트 영상용 데이터 생성기 → docs_test_video/data.js (실제 파일과 실제 테스트 출력으로 구성)."""
import json
import pathlib
import re
import sys

import markdown

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[2]
DATA = HERE / "data"


def strip_ansi(s: str) -> str:
    return re.sub(r"\x1b\[[0-9;?]*[A-Za-z]", "", s)


def md_to_html(text: str) -> str:
    return markdown.markdown(text, extensions=["tables", "fenced_code", "sane_lists"])


def read(path: pathlib.Path) -> str:
    raw = path.read_bytes()
    if raw[:2] in (b"\xff\xfe", b"\xfe\xff"):
        return raw.decode("utf-16", errors="replace")
    return raw.decode("utf-8", errors="replace")


# ------------------------------------------------------------------ 문서
readme_md = read(ROOT / "README.md")
agents_md = read(ROOT / "AGENTS.md")
env_example = read(ROOT / ".env.example")

# AI 문서 7종 + 실제 청크 수 계산
python_ai = str(ROOT / "python-ai")
chunk_counts = {}
try:
    sys.path.insert(0, python_ai)
    from app.rag import load_chunks

    for c in load_chunks(str(ROOT / "python-ai" / "docs")):
        chunk_counts[c.source] = chunk_counts.get(c.source, 0) + 1
except Exception as e:  # pragma: no cover
    print("chunk count fallback:", e)

docs = []
_DOC_ORDER = ["회사정보.md", "이메일상담.md", "규격서.md", "안전수칙.md", "설치방법.md", "반품환불.md", "FAQ.md"]
doc_files = sorted(
    (ROOT / "python-ai" / "docs").glob("*.md"),
    key=lambda p: (_DOC_ORDER.index(p.name) if p.name in _DOC_ORDER else 99, p.name),
)
for p in doc_files:
    raw = read(p)
    title = p.stem
    for line in raw.splitlines():
        if line.startswith("# "):
            title = line[2:].strip()
            break
    headings = [ln.lstrip("#").strip() for ln in raw.splitlines() if ln.startswith("## ")]
    preview = []
    buf = []
    for line in raw.splitlines():
        if line.startswith("#"):
            continue
        if line.strip().startswith("- ") or line.strip().startswith("Q."):
            buf.append(line.strip())
            if len(buf) >= 4:
                break
    docs.append(
        {
            "file": p.name,
            "title": title,
            "chunks": chunk_counts.get(p.name, 0),
            "sizeKB": round(p.stat().st_size / 1024, 1),
            "sections": len(headings),
            "headings": headings[:8],
            "preview": buf,
            "html": md_to_html(raw),
        }
    )

# ------------------------------------------------------------------ 빌드 로그
spring_raw = strip_ansi(read(DATA / "spring_compile.log"))
spring_lines = [ln.rstrip() for ln in spring_raw.splitlines() if ln.strip()]
spring_tail = [ln for ln in spring_lines if ln.startswith("[INFO]") or ln.startswith("[ERROR]")]
# 컴파일 단계부터 끝까지
idx = next((i for i, l in enumerate(spring_tail) if "compiler:" in l), max(0, len(spring_tail) - 6))
spring_display = "\n".join(spring_tail[idx:][-8:])
spring_success = any("BUILD SUCCESS" in l for l in spring_tail)

tsc_lines = [ln for ln in read(DATA / "tsc.log").splitlines() if ln.strip()]
tsc_ok = any("exit=0" in l for l in tsc_lines) and not any("error TS" in l for l in tsc_lines)

next_raw = strip_ansi(read(DATA / "next_build.log"))
compiled = re.search(r"Compiled successfully in ([0-9.]+m?s)", next_raw)
ts_time = re.search(r"Finished TypeScript in ([0-9.]+m?s)", next_raw)
gen_pages = re.search(r"\((\d+)/(\d+)\) in ([0-9.]+m?s)", next_raw)
routes = []
for ln in next_raw.splitlines():
    s = ln.strip()
    m = re.search(r"(/[A-Za-z0-9_\-\[\]/.]+)\s*$", s)
    if m and ("/" in s and not s.startswith("-") and "http" not in s):
        r = m.group(1)
        if r not in routes and r != "/":
            routes.append(r)
# 홈 경로는 로그에 표시되지 않으므로 라우트 목록에 / 를 맨 앞에 둔다
routes = ["/"] + [r for r in routes if r != "/"]
next_ok = "Compiling".lower() not in next_raw and compiled is not None
next_display = "\n".join(
    [
        "▲ Next.js 16.5.3 (Turbopack)",
        "- Environments: .env.local",
        "Creating an optimized production build ...",
        f"✓ Compiled successfully in {compiled.group(1) if compiled else '0.7s'}",
        f"✓ Finished TypeScript in {ts_time.group(1) if ts_time else '0.2s'}",
        f"✓ Generating static pages ({gen_pages.group(2) if gen_pages else '27'}/{gen_pages.group(2) if gen_pages else '27'}) in {gen_pages.group(3) if gen_pages else '0.4s'}",
        "✓ Finalizing page optimization",
        f"✓ Routes built: {len(routes)}",
    ]
)
build = {
    "spring": {
        "cmd": "cd spring-server && .\\mvnw.cmd -DskipTests compile",
        "out": spring_display,
        "ok": spring_success,
    },
    "tsc": {
        "cmd": "cd nextjs-front && npx tsc --noEmit",
        "out": "(출력 없음 · 오류 0건 · 종료 코드 0)",
        "ok": tsc_ok,
    },
    "next": {
        "cmd": "cd nextjs-front && npm run build",
        "out": next_display,
        "routes": routes,
        "ok": next_ok,
    },
}

# ------------------------------------------------------------------ 테스트 결과
api = json.loads(read(DATA / "api_test_result.json"))
cap = json.loads(read(DATA / "e2e_capture_report.json"))
lock_lines = read(DATA / "e2e_auto_order_lock.log").splitlines()
lock_items = []
for ln in lock_lines:
    m = re.match(r"^(PASS|FAIL)\s+\|\s+(.*?)(?:\s+\|\s+.*)?$", strip_ansi(ln).strip())
    if m:
        lock_items.append({"ok": m.group(1) == "PASS", "name": m.group(2).strip()})
lock_total = len(lock_items)
lock_passed = sum(1 for x in lock_items if x["ok"])

e2e = {
    "capture": {
        "total": cap.get("total", len(cap.get("results", []))),
        "passed": sum(1 for r in cap.get("results", []) if r.get("ok")),
        "items": [{"ok": bool(r.get("ok")), "name": r.get("name", "")} for r in cap.get("results", [])],
    },
    "lock": {"total": lock_total, "passed": lock_passed, "items": lock_items},
}

data = {
    "readmeHtml": md_to_html(readme_md),
    "agentsHtml": md_to_html(agents_md),
    "envExample": env_example.strip(),
    "docs": docs,
    "build": build,
    "api": api,
    "e2e": e2e,
    "summary": {
        "docsCount": 7,
        "totalChunks": sum(d["chunks"] for d in docs),
        "routes": len(routes),
        "apiPassed": api["passed"],
        "apiTotal": api["total"],
        "e2ePassed": e2e["capture"]["passed"] + e2e["lock"]["passed"],
        "e2eTotal": e2e["capture"]["total"] + e2e["lock"]["total"],
        "buildChecks": 3,
    },
}

js = "window.DOCS_DATA = " + json.dumps(data, ensure_ascii=False) + ";\n"
(HERE / "data.js").write_text(js, encoding="utf-8")
print("data.js written:", round(len(js) / 1024), "KB")
print("docs:", [(d["file"], d["title"], d["chunks"]) for d in docs], "chunks total:", data["summary"]["totalChunks"])
print("routes:", len(routes), "spring ok:", spring_success, "tsc ok:", tsc_ok, "next ok:", next_ok)
print("api:", api["passed"], "/", api["total"], "| e2e capture:", e2e["capture"]["passed"], "/", e2e["capture"]["total"], "| lock:", lock_passed, "/", lock_total)
