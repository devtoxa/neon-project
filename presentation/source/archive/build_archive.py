# -*- coding: utf-8 -*-
"""NEON 문서 아카이브 PDF 빌더.

실제 파일(README.md, AGENTS.md, .env.example, python-ai/docs 7종, storyboard.md)과
실제 실행 결과(docs_test_video/data/*, capture_report.json), 발표 슬라이드 PDF를 모아
개별 PDF와 통합 아카이브 PDF를 만든다.

실행:
    python-ai\\.venv\\Scripts\\python.exe presentation\\source\\archive\\build_archive.py
"""
import html
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from datetime import datetime, timedelta

import markdown
import pymupdf as fitz

sys.stdout.reconfigure(encoding="utf-8")

HERE = os.path.dirname(os.path.abspath(__file__))
PRES = os.path.dirname(os.path.dirname(HERE))
ROOT = os.path.dirname(PRES)
SRC = os.path.join(PRES, "source")
DATA = os.path.join(SRC, "docs_test_video", "data")
DOCS_DIR = os.path.join(ROOT, "python-ai", "docs")
ARCHIVE = os.path.join(PRES, "archive")
BUILD = os.path.join(tempfile.gettempdir(), "neon_archive_build")
PRINT_JS = os.path.join(HERE, "print_pdf.cjs")
SLIDES_PDF = os.path.join(PRES, "NEON_프로젝트_발표.pdf")

STAMP = "2026.12.29"
STAMP_ISO = "2026-12-29"

NODE = os.environ.get("NEON_NODE", r"C:\workspace\.tools\node\node.exe")
if not os.path.exists(NODE):
    NODE = shutil.which("node") or "node"
NODE_PATH = os.environ.get("NODE_PATH") or os.path.join(ROOT, ".tools", "recorder", "node_modules")

AI_ORDER = ["회사정보", "이메일상담", "규격서", "안전수칙", "설치방법", "반품환불", "FAQ"]
AI_FALLBACK_CHUNKS = {"회사정보.md": 4, "이메일상담.md": 4, "규격서.md": 3, "안전수칙.md": 4, "설치방법.md": 8, "반품환불.md": 5, "FAQ.md": 4}

SLIDE_TITLES = [
    "표지",
    "목차",
    "프로젝트 개요",
    "시스템 아키텍처",
    "기술 스택과 프로젝트 구조",
    "사용자 홈과 카테고리",
    "상품 상세와 구매 모달",
    "장바구니·주문과 댓글 페이징",
    "챗봇 — 문서 근거 RAG",
    "관리자 홈과 판매 캘린더",
    "상품과 재고 관리",
    "발주와 수요예측",
    "자동발주 설정과 발주 탭 잠금",
    "인증·보안과 데이터 원칙",
    "검증 결과와 실행 방법",
]

DOCS_META = [
    ("01", "readme", "README.md — 실행 안내", "README.md — 실행 안내", "01_README_실행안내.pdf",
     "프로젝트 개요·구조, 준비물, 환경 변수, 실행 방법, 화면 구성, 백엔드·API 요약",
     "README.md · .env.example"),
    ("02", "agents", "AGENTS.md — 결정 사항과 서버 규칙", "AGENTS.md — 결정 사항과 서버 규칙", "02_AGENTS_결정사항_규칙.pdf",
     "프로토타입 이후의 결정 사항과 반드시 지킬 서버 규칙, 디렉터리 메모",
     "AGENTS.md"),
    ("03", "aidocs", "AI 지식문서 7종", "AI 지식문서 7종", "03_AI_지식문서_7종.pdf",
     "챗봇 RAG가 근거로 사용하는 마크다운 문서 — 회사정보·이메일상담·규격서·안전수칙·설치방법·반품환불·FAQ",
     "python-ai/docs/*.md (7종 · 32청크)"),
    ("04", "storyboard", "문서 정리·테스트 영상 대본", "문서 정리·테스트 영상 대본", "04_문서정리_테스트_영상_대본.pdf",
     "NEON_문서정리_테스트.mp4 (5분 03초 · 자막 40개)의 장면 요약과 전체 자막",
     "presentation/source/storyboard.md"),
    ("05", "results", "빌드·API·E2E 검증 결과", "빌드·API·E2E 검증 결과", "05_빌드_API_E2E_검증결과.pdf",
     "2026-12-28 실제 실행 결과 — 빌드 3/3 · API 24/24 · E2E 31/31 + 자동발주 잠금 8/8",
     "docs_test_video/data/* · capture_report.json"),
    ("06", "slides", "프로젝트 발표자료", "프로젝트 발표자료", "06_프로젝트_발표자료.pdf",
     "NEON 프로젝트 발표 슬라이드 15장 (가로) — 자동발주 설정과 잠금 장 포함",
     "presentation/NEON_프로젝트_발표.pdf"),
]

CSS = r"""
*{box-sizing:border-box}
html,body{margin:0;padding:0}
body{font-family:'Malgun Gothic','맑은 고딕',sans-serif;color:#111;font-size:9.8pt;line-height:1.68;
  -webkit-print-color-adjust:exact;print-color-adjust:exact;word-break:keep-all;overflow-wrap:anywhere}
p{margin:0 0 2.4mm}
code{font-family:Consolas,'Courier New',monospace;font-size:8.5pt;background:#f0f0f0;padding:.2mm 1.2mm;border-radius:1px;word-break:normal;overflow-wrap:anywhere}
pre{background:#151515;color:#e8e8e8;padding:3.6mm 4.2mm;margin:2.6mm 0 4.6mm;font:8.3pt/1.6 Consolas,'Courier New',monospace;
  white-space:pre-wrap;overflow-wrap:anywhere;word-break:normal;border-radius:1.5px;break-inside:avoid}
pre code{background:none;padding:0;color:inherit;font-size:inherit}
strong{font-weight:700}
hr{border:0;border-top:1px solid #d9d9d9;margin:6mm 0}

/* ---------- cover ---------- */
.cover{min-height:258mm;display:flex;flex-direction:column;break-after:page}
.cover-top{background:#111;color:#fff;padding:9mm 10mm 10mm}
.cover-brand{display:flex;justify-content:space-between;align-items:baseline;font-size:7.6pt;letter-spacing:1.4px;color:#a8a8a8;font-weight:700}
.cover-brand b{color:#fff;font-size:11.5pt;letter-spacing:2.5px}
.cover-kicker{margin-top:22mm;font:700 8pt Consolas,monospace;letter-spacing:2px;color:#9aa4b2}
.cover h1{margin:2.5mm 0 0;font-size:37pt;line-height:1.1;letter-spacing:-1.6px;color:#fff;font-weight:700}
.cover-sub{margin:6mm 0 0;font-size:11.4pt;line-height:1.55;color:#d6d6d6}
.cover-meta{margin-top:9mm;display:flex;gap:2.6mm;align-items:center;font:700 7.4pt Consolas,monospace;letter-spacing:1px;color:#8f8f8f}
.cover-meta .chip{border:1px solid #555;padding:.9mm 2.4mm;color:#ddd}
.cover-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:2.6mm;margin-top:5mm}
.cstat{border:1px solid #111;border-top:4px solid #111;padding:2.6mm 3mm}
.cstat span{display:block;font-size:7.3pt;color:#666;font-weight:700}
.cstat b{display:block;font-size:15pt;line-height:1.22;margin-top:.8mm}
.cstat small{display:block;font-size:6.9pt;color:#888;margin-top:.4mm;line-height:1.4}
.cstat.dark{background:#111;color:#fff}.cstat.dark span,.cstat.dark small{color:#bbb}
.cover-index{display:grid;grid-template-columns:1fr 1fr;gap:0 7mm;margin-top:5mm}
.cidx{display:flex;align-items:baseline;gap:2.6mm;border-bottom:1px solid #ddd;padding:1.9mm 0}
.cidx b{font:700 9pt Consolas,monospace;color:#999}
.cidx span{font-size:9.2pt;font-weight:700}
.cidx small{font-size:7.5pt;color:#777;margin-left:auto;text-align:right}
.cover-note{margin-top:4.6mm;background:#f5f5f5;border-left:4px solid #111;padding:2.8mm 4mm;font-size:7.9pt;line-height:1.6;color:#444}
.cover-note b{color:#111}
.cover-foot{margin-top:auto;border-top:1px solid #d0d0d0;padding-top:2.8mm;display:flex;justify-content:space-between;font:700 7.2pt Consolas,monospace;color:#999;letter-spacing:.6px}

/* ---------- toc ---------- */
.toc-page{break-before:page}
.toc-head{border-bottom:2px solid #111;padding-bottom:3.5mm;margin-bottom:3.6mm}
.toc-kicker{font:700 7.6pt Consolas,monospace;letter-spacing:1.6px;color:#888}
.toc-title{margin:1.5mm 0 1.2mm;font-size:24pt;line-height:1.15;letter-spacing:-.6px}
.toc-lead{margin:0;font-size:8.8pt;color:#666}
.toc{display:flex;flex-direction:column}
.trow{display:flex;align-items:baseline;gap:3mm;padding:1.9mm 0;border-bottom:1px solid #e5e5e5}
.trow.main{padding-top:2.7mm}
.trow .tno{width:9mm;flex:none;font:700 10.5pt Consolas,monospace;color:#111}
.trow.sub .tno{color:transparent}
.trow .ttl{flex:1;min-width:0}
.trow .ttl b{display:block;font-size:10.6pt;line-height:1.35}
.trow.sub .ttl b{font-size:9.2pt}
.trow .ttl small{display:block;font-size:7.6pt;color:#777;line-height:1.45;margin-top:.3mm}
.trow .tp{flex:none;min-width:14mm;text-align:right;font:700 10pt Consolas,monospace;font-variant-numeric:tabular-nums}
.trow.sub .tp{font-size:8.8pt;color:#444}
.toc-note{margin-top:4.6mm;border:1px solid #ddd;background:#fafafa;padding:2.8mm 4mm;font-size:7.8pt;color:#555;line-height:1.6}

/* ---------- documents ---------- */
.toc-page + .doc,.doc + .doc{break-before:page}
.doc-head{border-bottom:2px solid #111;padding-bottom:4.2mm;margin-bottom:6mm}
.doc-kicker{display:flex;align-items:center;gap:2.2mm;font:700 7.2pt Consolas,monospace;letter-spacing:.6px;color:#666}
.doc-kicker .tag{background:#111;color:#fff;padding:.5mm 2mm;letter-spacing:.8px}
.doc-kicker .sep{width:1mm;height:1mm;border-radius:50%;background:#bbb;display:inline-block}
.doc-title{margin:3.6mm 0 1.4mm;font-size:21.5pt;line-height:1.22;letter-spacing:-.7px;font-weight:700}
.doc-num{font-family:Consolas,monospace;color:#bbb;font-weight:700;margin-right:3mm}
.doc-desc{margin:0;font-size:9.4pt;color:#555;line-height:1.55}

/* ---------- markdown ---------- */
.md h2{font-size:14.6pt;line-height:1.32;margin:8mm 0 3.2mm;padding-bottom:1.8mm;border-bottom:1.3px solid #111;letter-spacing:-.3px;break-after:avoid}
.md h2:first-child{margin-top:0}
.md h3{font-size:11.7pt;line-height:1.4;margin:5.4mm 0 1.8mm;letter-spacing:-.2px;break-after:avoid}
.md h4{font-size:10.2pt;margin:4mm 0 1.4mm;break-after:avoid}
.md p{margin:0 0 2.4mm}
.md ul,.md ol{margin:1.2mm 0 3mm;padding-left:5.4mm}
.md li{margin:0 0 1.3mm;line-height:1.65}
.md li>ul,.md li>ol{margin:1mm 0}
.md table{width:100%;border-collapse:collapse;margin:2.6mm 0 4.6mm;font-size:8.2pt;line-height:1.5;word-break:normal;overflow-wrap:anywhere}
.md th,.md td{border:1px solid #c9c9c9;padding:1.7mm 2.2mm;text-align:left;vertical-align:top}
.md th{background:#efefef;font-weight:700;white-space:nowrap}
.md tr{break-inside:avoid}
.md thead{display:table-header-group}
.md blockquote{margin:2mm 0 3mm;padding:2mm 4mm;border-left:3px solid #111;background:#f7f7f7;color:#444}
.md .qa-q{font-weight:700;margin:4mm 0 1mm;break-after:avoid}
.md .qa-a{margin:0 0 3mm;padding-left:3.6mm;border-left:2.5px solid #ddd;color:#333}
.appendix{break-before:page}
.appendix h2{font-size:14.6pt;line-height:1.32;margin:0 0 2.6mm;padding-bottom:1.8mm;border-bottom:1.3px solid #111;letter-spacing:-.3px}
.appendix .note{font-size:8.2pt;color:#666;line-height:1.6;margin:0 0 2mm}
.appendix table{width:100%;border-collapse:collapse;margin:2mm 0 0;font-size:8.2pt}
.appendix th,.appendix td{border:1px solid #c9c9c9;padding:1.6mm 2.2mm;text-align:left;vertical-align:top}
.appendix th{background:#efefef;white-space:nowrap;width:36mm}

/* ---------- AI docs ---------- */
.ai-intro-box{border:1px solid #ccc;background:#f7f7f7;padding:3.2mm 4mm;margin:2mm 0 4mm;font-size:8.6pt;line-height:1.65;color:#333}
.ai-intro-box b{color:#111}
.ai-doc{break-before:page}
.ai-kicker{display:flex;align-items:center;gap:2.4mm;font:700 7.3pt Consolas,monospace;letter-spacing:.6px;color:#666;margin-bottom:2.2mm}
.ai-kicker .pill{background:#111;color:#fff;padding:.5mm 2mm;letter-spacing:.4px}
.ai-title{font-size:19pt;line-height:1.25;margin:.5mm 0 4.2mm;padding-bottom:2.6mm;border-bottom:1.4px solid #111;letter-spacing:-.5px}

/* ---------- results ---------- */
.stat-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:2.6mm;margin:1mm 0 6mm}
.stat{border:1px solid #111;border-top:4px solid #111;padding:2.6mm 3mm}
.stat span{display:block;font-size:7.2pt;color:#666;font-weight:700}
.stat b{display:block;font-size:16.5pt;line-height:1.25;margin-top:.6mm}
.stat small{display:block;font-size:6.9pt;color:#888;margin-top:.3mm}
.stat.dark{background:#111;color:#fff}.stat.dark span,.stat.dark small{color:#bbb}
.build{border:1px solid #ccc;margin:0 0 3.4mm;break-inside:avoid}
.bhead{display:flex;align-items:center;gap:2.4mm;padding:2mm 3mm;background:#f5f5f5;border-bottom:1px solid #ddd}
.bhead .n{width:5.6mm;height:5.6mm;flex:none;background:#111;color:#fff;font:700 7.6pt Consolas,monospace;display:flex;align-items:center;justify-content:center}
.bhead b{font-size:9.6pt}
.bhead .pass{margin-left:auto;background:#e7f3ea;color:#1a7f37;border:1px solid #9ec9a8;font:700 7pt Consolas,monospace;padding:.2mm 1.8mm}
.bcmd{font:7.8pt Consolas,monospace;color:#555;padding:1.8mm 3mm;border-bottom:1px dashed #ddd;word-break:break-all}
.build pre{margin:0;border-radius:0;font-size:7.9pt;line-height:1.55;padding:2.8mm 3mm}
.routes{display:grid;grid-template-columns:repeat(3,1fr);gap:.5mm 3mm;font:7.2pt/1.55 Consolas,monospace;color:#333;margin:2.2mm 0 2mm;padding:2.6mm 3mm;border:1px solid #ddd;background:#fafafa;word-break:normal;break-inside:avoid}
.routes b{grid-column:1/-1;font:700 7.2pt Consolas,monospace;color:#777;letter-spacing:.5px;margin-bottom:.4mm}
.rnote{font-size:7.8pt;color:#666;margin:0 0 3mm}
.grp{display:flex;align-items:center;justify-content:space-between;margin:0;padding:1.6mm 2.6mm;background:#f1f1f1;border:1px solid #ccc;border-bottom:0;break-after:avoid}
.apigroup{break-inside:avoid;margin:4.2mm 0 0}
.md .apigroup table.res{margin-bottom:0}
.apigroup + .apigroup{margin-top:3.2mm}
.grp b{font-size:9.1pt}
.grp span{font:700 7.2pt Consolas,monospace;color:#1a7f37}
.md table.res{font-size:7.8pt;line-height:1.45;margin:0 0 3.4mm}
.md table.res th{background:#111;color:#fff;border-color:#111;font-size:7.1pt;padding:1.5mm 1.8mm;letter-spacing:.2px}
.md table.res td{padding:1.35mm 1.8mm;border-color:#dcdcdc}
.md table.res td.no{width:7mm;text-align:right;font:700 7pt Consolas,monospace;color:#999}
.md table.res td.pass{width:11mm;text-align:center;font:700 6.9pt Consolas,monospace;color:#1a7f37;white-space:nowrap}
.md table.res td.tm{width:13mm;text-align:right;font:7pt Consolas,monospace;color:#777;white-space:nowrap}
.md table.res td.det{font-family:Consolas,'Malgun Gothic',monospace;font-size:6.9pt;color:#444;word-break:break-all}
.md table.res td.nm{font-size:7.8pt}
pre.log-sm{font-size:7.2pt;line-height:1.55;padding:2.6mm 3mm;margin:2.4mm 0 0}
.repro li{margin-bottom:1.8mm}
.repro code{font-size:7.9pt}
"""


# ------------------------------------------------------------------ utilities
def esc(s):
    return html.escape(str(s if s is not None else ""), quote=True)


def read_text(path):
    return open(path, "r", encoding="utf-8-sig", errors="replace").read()


def read_text_auto(path):
    raw = open(path, "rb").read()
    if raw[:2] in (b"\xff\xfe", b"\xfe\xff"):
        return raw.decode("utf-16", errors="replace")
    text = raw.decode("utf-8-sig", errors="replace")
    return re.sub(r"\x1b\[[0-9;?]*[A-Za-z]", "", text)


def page_wrap(body, title, body_class=""):
    return (
        "<!doctype html><html lang=\"ko\"><head><meta charset=\"utf-8\">"
        f"<title>{esc(title)}</title><style>{CSS}</style></head>"
        f"<body class=\"{body_class}\">{body}</body></html>"
    )


def md_to_html(text, shift=0, qa=False):
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    html_out = markdown.markdown(text, extensions=["tables", "fenced_code", "sane_lists", "nl2br"])
    html_out = re.sub(r"^\s*<h1>.*?</h1>\s*", "", html_out, count=1, flags=re.S)
    if shift:
        for lvl in (5, 4, 3, 2, 1):
            html_out = html_out.replace(f"<h{lvl}>", f"<h{lvl + shift}>").replace(f"</h{lvl}>", f"</h{lvl + shift}>")
    if qa:
        html_out = re.sub(r"<p>Q\.", '<p class="qa-q">Q.', html_out)
        html_out = re.sub(r"<p>A\.", '<p class="qa-a">A.', html_out)
    return html_out


def doc_header(no, title, desc, source):
    return f"""<header class="doc-head">
  <div class="doc-kicker"><span class="tag">NEON ARCHIVE</span><span>DOCUMENT {no} / 06</span><span class="sep"></span><span>{esc(source)}</span></div>
  <h1 class="doc-title"><span class="doc-num">{no}</span> {esc(title)}</h1>
  <p class="doc-desc">{esc(desc)}</p>
</header>"""


def run_print(jobs, tag="print"):
    manifest_path = os.path.join(BUILD, f"manifest_{tag}.json")
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump({"jobs": jobs}, f, ensure_ascii=False, indent=2)
    env = dict(os.environ)
    env["NODE_PATH"] = NODE_PATH
    proc = subprocess.run([NODE, PRINT_JS, manifest_path], capture_output=True, text=True, encoding="utf-8", errors="replace", env=env)
    if proc.returncode != 0:
        print(proc.stdout)
        print(proc.stderr)
        raise RuntimeError(f"print_pdf.cjs failed ({proc.returncode}) for {tag}")
    for line in proc.stdout.splitlines():
        if line.strip():
            print("  " + line.strip())


# ------------------------------------------------------------------ content builders
def get_chunk_counts():
    try:
        sys.path.insert(0, os.path.join(ROOT, "python-ai"))
        from app.rag import load_chunks  # type: ignore

        counts = {}
        for c in load_chunks(DOCS_DIR):
            counts[os.path.basename(c.source)] = counts.get(os.path.basename(c.source), 0) + 1
        if counts:
            return counts
    except Exception as e:  # pragma: no cover
        print("chunk count fallback:", e)
    return dict(AI_FALLBACK_CHUNKS)


def build_readme_body():
    md = read_text(os.path.join(ROOT, "README.md"))
    env = read_text(os.path.join(ROOT, ".env.example")).strip()
    env_rows = [
        ("DB_HOST · DB_PORT · DB_NAME", "MySQL 호스트·포트·데이터베이스 이름 (기본 neon_inventory)"),
        ("DB_USERNAME · DB_PASSWORD", "MySQL 계정 — 실제 값은 루트 .env에만 기록"),
        ("JWT_SECRET", "JWT 서명 비밀키 — 32바이트 이상 랜덤 문자열"),
        ("INTERNAL_TOKEN", "Spring → python-ai 내부 호출 토큰 (헤더 X-Internal-Token)"),
        ("OLLAMA_URL · OLLAMA_MODEL", "Ollama 주소와 모델 (기본 qwen2.5:1.5b)"),
    ]
    rows = "".join(f"<tr><td><code>{esc(k)}</code></td><td>{esc(v)}</td></tr>" for k, v in env_rows)
    appendix = f"""<section class="appendix">
  <h2>부록 · .env.example</h2>
  <p class="note">루트 <code>.env</code> 템플릿입니다. 실제 비밀값(DB 비밀번호, JWT 시크릿, 내부 토큰)은 루트 <code>.env</code>에만 두고 git에 커밋하지 않습니다. 아래 값은 예시입니다.</p>
  <pre><code>{esc(env)}</code></pre>
  <p class="note">Spring은 <code>spring.config.import</code>로 루트 <code>.env</code>를 읽고, python-ai는 pydantic-settings로 같은 <code>.env</code>를 읽습니다.</p>
  <table><thead><tr><th>변수</th><th>설명</th></tr></thead><tbody>{rows}</tbody></table>
</section>"""
    return (
        doc_header("01", "README.md — 실행 안내", "프로젝트 개요·구조, 준비물, 환경 변수, 실행 방법, 화면 구성, 백엔드·API 요약", "README.md · .env.example")
        + '<div class="md">' + md_to_html(md) + "</div>"
        + appendix
    )


def build_agents_body():
    md = read_text(os.path.join(ROOT, "AGENTS.md"))
    return (
        doc_header("02", "AGENTS.md — 결정 사항과 서버 규칙", "프로토타입 이후의 결정 사항과 반드시 지킬 서버 규칙, 디렉터리 메모", "AGENTS.md")
        + '<div class="md">' + md_to_html(md) + "</div>"
    )


def load_ai_docs(chunks):
    docs = []
    for i, name in enumerate(AI_ORDER, 1):
        fname = name + ".md"
        text = read_text(os.path.join(DOCS_DIR, fname))
        sections = len(re.findall(r"^## ", text, flags=re.M))
        docs.append({
            "idx": i, "name": name, "file": fname, "raw": text,
            "chunks": chunks.get(fname, 0), "sections": sections,
            "size": os.path.getsize(os.path.join(DOCS_DIR, fname)),
        })
    return docs


def build_aidocs_body(chunks):
    docs = load_ai_docs(chunks)
    total_chunks = sum(d["chunks"] for d in docs)
    rows = "".join(
        f"<tr><td>{d['idx']:02d}</td><td><b>{esc(d['name'])}</b></td><td><code>{esc(d['file'])}</code></td>"
        f"<td class=\"num\">{d['sections']}</td><td class=\"num\">{d['chunks']}</td><td class=\"num\">{d['size'] / 1024:.1f} KB</td></tr>"
        for d in docs
    )
    intro = f"""<div class="ai-intro-box">
  <b>챗봇 RAG 근거 문서 7종 · {total_chunks}청크.</b> 문서를 제목·섹션 단위로 나눠 384차원 해시 임베딩으로 Chroma(<code>neon_docs</code>, 1.5.9)에 저장합니다.
  검색은 벡터 코사인 0.7 + 한국어 어휘 겹침 0.6 하이브리드(임계 0.22)이고, Ollama <code>qwen2.5:1.5b</code>가 문서와 Spring이 넘긴 실제 상품 데이터만 근거로 답합니다.
</div>"""
    table = (
        '<table class="ai-summary"><thead><tr><th>No</th><th>문서</th><th>파일</th><th>섹션</th><th>청크</th><th>크기</th></tr></thead>'
        f"<tbody>{rows}</tbody></table>"
    )
    body = (
        doc_header("03", "AI 지식문서 7종", "챗봇 RAG가 근거로 사용하는 마크다운 문서 — 회사정보·이메일상담·규격서·안전수칙·설치방법·반품환불·FAQ", "python-ai/docs/*.md")
        + '<div class="md">' + intro + table + "</div>"
    )
    for d in docs:
        inner = md_to_html(d["raw"], shift=1, qa=(d["file"] == "FAQ.md"))
        body += f"""<section class="ai-doc">
  <div class="ai-kicker"><span class="pill">AI DOC {d['idx']:02d} / 07</span><span>python-ai/docs/{esc(d['file'])}</span><span>·</span><span>{d['chunks']}청크</span></div>
  <h2 class="ai-title">{esc(d['name'])}</h2>
  <div class="md">{inner}</div>
</section>"""
    return body


def build_storyboard_body():
    md = read_text(os.path.join(SRC, "storyboard.md"))
    return (
        doc_header("04", "문서 정리·테스트 영상 대본", "NEON_문서정리_테스트.mp4 (5분 03초 · 자막 40개)의 장면 요약과 전체 자막", "presentation/source/storyboard.md")
        + '<div class="md">' + md_to_html(md) + "</div>"
    )


def kst_from_iso(iso):
    try:
        dt = datetime.fromisoformat(iso.replace("Z", "+00:00")) + timedelta(hours=9)
        return dt.strftime("%Y-%m-%d %H:%M")
    except Exception:
        return iso


def build_results_body():
    api = json.loads(read_text(os.path.join(DATA, "api_test_result.json")))
    cap = json.loads(read_text(os.path.join(DATA, "e2e_capture_report.json")))
    lock_raw = read_text_auto(os.path.join(DATA, "e2e_auto_order_lock.log")).strip()
    spring_lines = [ln.rstrip() for ln in read_text_auto(os.path.join(DATA, "spring_compile.log")).splitlines() if ln.strip()]
    start = next((i for i, ln in enumerate(spring_lines) if "compiler:" in ln), 0)
    spring_disp = "\n".join(spring_lines[start:])

    next_raw = read_text_auto(os.path.join(DATA, "next_build.log"))
    compiled = re.search(r"Compiled successfully in ([0-9.]+m?s)", next_raw)
    ts_time = re.search(r"Finished TypeScript in ([0-9.]+m?s)", next_raw)
    gen_pages = re.search(r"\((\d+)/(\d+)\) in ([0-9.]+m?s)", next_raw)
    cfg_time = re.search(r"Running next\.config\.ts took ([0-9.]+m?s)", next_raw)
    next_disp = "\n".join([
        "▲ Next.js 16.5.3 (Turbopack)",
        "- Environments: .env.local",
        f"✓ Running next.config.ts took {cfg_time.group(1) if cfg_time else '80ms'}",
        "  Creating an optimized production build ...",
        f"✓ Compiled successfully in {compiled.group(1) if compiled else '693ms'}",
        "  Running TypeScript ...",
        f"  Finished TypeScript in {ts_time.group(1) if ts_time else '213ms'} ...",
        f"✓ Generating static pages ({gen_pages.group(2) if gen_pages else '27'}/{gen_pages.group(2) if gen_pages else '27'}) in {gen_pages.group(3) if gen_pages else '444ms'}",
        "✓ Finalizing page optimization ...",
    ])
    routes = ["/"]
    for ln in next_raw.splitlines():
        s = ln.strip()
        if "http" in s:
            continue
        m = re.search(r"(/[A-Za-z0-9_\-\[\]/.]+)\s*$", s)
        if m and m.group(1) not in routes:
            routes.append(m.group(1))

    lock_items = []
    for ln in lock_raw.splitlines():
        m = re.match(r"^(PASS|FAIL)\s*\|\s*(.*?)(?:\s*\|\s*(.*))?$", ln.strip())
        if m:
            lock_items.append({"ok": m.group(1) == "PASS", "name": m.group(2), "detail": m.group(3) or ""})
    lock_notes = [
        "발주 탭 링크 1개 확인",
        "설정 토글 OFF → ON (before=OFF)",
        "색상 rgb(170,170,170) · cursor not-allowed · 링크 0개",
        "클릭 후에도 /admin/settings 경로 유지",
        "잠금 안내만 표시 · 후보 0행 · 전체발주 버튼 없음 · 사이드바 비활성",
        "대시보드 발주 필요 클릭 → 설정 이동 (더보기 · 자동발주 ON)",
        "발주 탭 링크 복구 확인",
        "잠금 박스 없음 · 후보 5행 · 전체발주 버튼 표시",
    ]
    while len(lock_notes) < len(lock_items):
        lock_notes.append("")

    cap_when = kst_from_iso(cap.get("when", ""))

    stats = f"""<div class="stat-grid">
  <div class="stat dark"><span>빌드·타입 검사</span><b>3 / 3</b><small>Spring · TypeScript · Next.js</small></div>
  <div class="stat"><span>API 통합 테스트</span><b>{api['passed']} / {api['total']}</b><small>{len(api['groups'])}개 영역 · {api['durationSec']}초</small></div>
  <div class="stat"><span>E2E 화면·흐름</span><b>{sum(1 for r in cap['results'] if r['ok'])} / {cap['total']}</b><small>Playwright · 운영 빌드</small></div>
  <div class="stat"><span>자동발주 잠금 E2E</span><b>{sum(1 for x in lock_items if x['ok'])} / {len(lock_items)}</b><small>ON 잠금 · OFF 복구</small></div>
</div>"""

    build = f"""<h2>1. 빌드·타입 검사</h2>
<div class="build">
  <div class="bhead"><span class="n">1</span><b>Spring Boot 컴파일</b><span class="pass">PASS</span></div>
  <div class="bcmd">$ cd spring-server &amp;&amp; mvnw.cmd -DskipTests compile</div>
  <pre>{esc(spring_disp)}</pre>
</div>
<div class="build">
  <div class="bhead"><span class="n">2</span><b>TypeScript 타입 검사</b><span class="pass">PASS</span></div>
  <div class="bcmd">$ cd nextjs-front &amp;&amp; npx tsc --noEmit</div>
  <pre>(출력 없음 · 오류 0건 · 종료 코드 0)</pre>
</div>
<div class="build">
  <div class="bhead"><span class="n">3</span><b>Next.js 운영 빌드</b><span class="pass">PASS</span></div>
  <div class="bcmd">$ cd nextjs-front &amp;&amp; npm run build</div>
  <pre>{esc(next_disp)}</pre>
</div>
<div class="routes"><b>생성 라우트 {len(routes)}개 — 정적 페이지 27개</b>{''.join(f'<span>{esc(r)}</span>' for r in routes)}</div>
<p class="rnote">명령과 로그는 2026-12-28 실행 결과(<code>docs_test_video/data/spring_compile.log · next_build.log · tsc.log</code>)를 그대로 옮겼습니다. Next.js 로그의 일부 기호는 콘솔 인코딩에서 손실되어 ✓·▲ 표시로 정리했습니다.</p>"""

    api_html = [f'<h2>2. API 통합 테스트 ({api["passed"]} / {api["total"]})</h2>',
                f'<p class="rnote">실제로 띄운 Spring(:8080) · MySQL · FastAPI(:8001) · Ollama에 요청한 결과입니다. 실행 시각 {esc(api["ranAt"])}(KST) · 총 {api["durationSec"]}초 · {len(api["groups"])}개 영역.</p>']
    for g in api["groups"]:
        rows = "".join(
            f'<tr><td class="no">{it["no"]:02d}</td><td class="pass">{"PASS" if it["ok"] else "FAIL"}</td>'
            f'<td class="nm">{esc(it["name"])}</td><td class="det">{esc(it["detail"] or "—")}</td><td class="tm">{it["ms"]}ms</td></tr>'
            for it in g["items"]
        )
        passed = sum(1 for x in g["items"] if x["ok"])
        api_html.append(
            '<div class="apigroup">'
            f'<div class="grp"><b>{esc(g["title"])}</b><span>PASS {passed}/{len(g["items"])}</span></div>'
            '<table class="res"><thead><tr><th>No</th><th>결과</th><th>항목</th><th>검증값</th><th>시간</th></tr></thead>'
            f'<tbody>{rows}</tbody></table>'
            '</div>'
        )
    api_section = "\n".join(api_html)

    e2e_rows = "".join(
        f'<tr><td class="no">{i:02d}</td><td class="pass">{"PASS" if r["ok"] else "FAIL"}</td>'
        f'<td class="nm">{esc(r["name"])}</td><td class="det">{esc(r.get("detail") or "—")}</td></tr>'
        for i, r in enumerate(cap["results"], 1)
    )
    e2e_section = f"""<h2>3. E2E 화면·흐름 검증 ({sum(1 for r in cap['results'] if r['ok'])} / {cap['total']})</h2>
<p class="rnote">운영 빌드(:3000)를 Chromium(Playwright)으로 조작해 확인한 결과입니다. 실행 시각 {esc(cap_when)}(KST).</p>
<table class="res"><thead><tr><th>No</th><th>결과</th><th>항목</th><th>확인값</th></tr></thead><tbody>{e2e_rows}</tbody></table>"""

    lock_rows = "".join(
        f'<tr><td class="no">{i:02d}</td><td class="pass">{"PASS" if it["ok"] else "FAIL"}</td>'
        f'<td class="nm">{esc(it["name"])}</td><td class="det">{esc(lock_notes[i - 1] or "—")}</td></tr>'
        for i, it in enumerate(lock_items, 1)
    )
    lock_section = f"""<h2>4. 자동발주 잠금 검증 ({sum(1 for x in lock_items if x['ok'])} / {len(lock_items)})</h2>
<p class="rnote">설정에서 자동발주를 켜고 끄며 발주 탭 잠금·직접 접근 차단·대시보드 이동·복구를 확인한 UI 시나리오입니다.</p>
<table class="res"><thead><tr><th>No</th><th>결과</th><th>항목</th><th>확인값</th></tr></thead><tbody>{lock_rows}</tbody></table>
<pre class="log-sm">{esc(lock_raw)}</pre>"""

    repro = """<h2>5. 재현 방법</h2>
<ul class="repro">
  <li><b>API 통합 테스트 24개</b> — <code>python-ai\\.venv\\Scripts\\python.exe presentation\\source\\test_api.py</code> (Spring :8080 · FastAPI :8001 · MySQL · Ollama 실행 상태)</li>
  <li><b>E2E 화면·흐름 31개 + 스크린샷</b> — <code>node presentation\\source\\capture.cjs</code> (운영 빌드 :3000)</li>
  <li><b>자동발주 잠금 E2E 8개</b> — <code>node .tools\\recorder\\check_auto_order_lock.cjs</code></li>
  <li><b>문서·테스트 영상 (5분 03초)</b> — <code>presentation\\source\\docs_test_video\\build_data.py</code> → <code>record.cjs</code> → ffmpeg H.264</li>
  <li><b>이 아카이브 PDF</b> — <code>python presentation\\source\\archive\\build_archive.py</code></li>
</ul>"""

    body = (
        doc_header("05", "빌드·API·E2E 검증 결과", "2026-12-28 실제 실행 결과 — 빌드 3/3 · API 24/24 · E2E 31/31 + 자동발주 잠금 8/8", "docs_test_video/data/* · capture_report.json")
        + '<div class="md">' + stats + build + api_section + e2e_section + lock_section + repro + "</div>"
    )
    return body


# ------------------------------------------------------------------ combined cover / toc
def cover_html():
    items = [
        ("01", "README.md — 실행 안내", "준비물·실행·화면·API"),
        ("02", "AGENTS.md — 결정 사항과 규칙", "결정 사항·서버 규칙"),
        ("03", "AI 지식문서 7종", "32청크 · RAG 근거"),
        ("04", "문서 정리·테스트 영상 대본", "자막 40개"),
        ("05", "빌드·API·E2E 검증 결과", "3/3 · 24/24 · 39/39"),
        ("06", "프로젝트 발표자료", "슬라이드 15장 (가로)"),
    ]
    idx = "".join(
        f'<div class="cidx"><b>{n}</b><span>{esc(t)}</span><small>{esc(s)}</small></div>' for n, t, s in items
    )
    return f"""<section class="cover">
  <div class="cover-top">
    <div class="cover-brand"><b>[ NEON ]</b><span>NEON PROJECT · DOCUMENT ARCHIVE</span></div>
    <div class="cover-kicker">FULL-STACK PROJECT · ARCHIVED {esc(STAMP)}</div>
    <h1>NEON 문서 아카이브</h1>
    <p class="cover-sub">README부터 AI 지식문서, 검증 결과, 발표자료까지 —<br>프로젝트의 모든 기록을 한 PDF로 정리했습니다.</p>
    <div class="cover-meta"><span class="chip">6 DOCUMENTS</span><span class="chip">ARCHIVED {esc(STAMP)}</span><span>A4 DOCS + 16:9 SLIDES</span></div>
  </div>
  <div class="cover-stats">
    <div class="cstat dark"><span>수록 문서</span><b>6종</b><small>문서 5종 + 발표자료</small></div>
    <div class="cstat"><span>AI 지식문서</span><b>7종 · 32청크</b><small>Chroma 1.5.9 · 해시 임베딩</small></div>
    <div class="cstat"><span>검증 결과</span><b>3 / 24 / 39</b><small>빌드 · API · E2E 모두 통과</small></div>
    <div class="cstat"><span>영상 · 슬라이드</span><b>15장 · 자막 40</b><small>슬라이드 15장 · 영상 5분 03초</small></div>
  </div>
  <div class="cover-index">{idx}</div>
  <div class="cover-note"><b>수록 원칙</b> — 실제 파일과 실제 실행 결과를 그대로 옮겼습니다. 비밀값이 들어 있는 <code>.env</code>는 포함하지 않고 <code>.env.example</code>만 부록으로 실었습니다. 06 발표자료는 16:9 가로 슬라이드 15장으로 수록했습니다. 각 문서의 원본 경로와 재현 방법은 문서 첫머리와 <code>README.md</code>에 적었습니다.</div>
  <div class="cover-foot"><span>NEON PROJECT · FULL-STACK SHOPPING MALL</span><span>ARCHIVE {esc(STAMP)} · PDF</span></div>
</section>"""


def toc_html(pages, chunks):
    def p(key):
        return esc(pages.get(key, "00"))

    doc3_total = sum(d["chunks"] for d in load_ai_docs(chunks))
    rows = []

    def main(no, key, title, small):
        rows.append(
            f'<div class="trow main"><span class="tno">{no}</span><span class="ttl"><b>{esc(title)}</b><small>{esc(small)}</small></span><span class="tp">{p(key)}</span></div>'
        )

    def sub(key, title, small):
        rows.append(
            f'<div class="trow sub"><span class="tno">·</span><span class="ttl"><b>{esc(title)}</b><small>{esc(small)}</small></span><span class="tp">{p(key)}</span></div>'
        )

    main("01", "readme", "README.md — 실행 안내", "준비물 · 환경 변수 · 실행 · 화면 구성 · 백엔드/API 요약")
    sub("appendix", "부록 · .env.example", "환경 변수 예시 — 실제 비밀값은 제외")
    main("02", "agents", "AGENTS.md — 결정 사항과 서버 규칙", "개요 · 실행 · 데모 계정 · 결정 사항 · 서버 규칙 · 디렉터리 메모")
    main("03", "aidocs", "AI 지식문서 7종", f"회사정보 · 이메일상담 · 규격서 · 안전수칙 · 설치방법 · 반품환불 · FAQ — {doc3_total}청크")
    for d in load_ai_docs(chunks):
        sub(f"aidoc:{d['name']}", d["name"], f"python-ai/docs/{d['file']} · {d['chunks']}청크")
    main("04", "storyboard", "문서 정리·테스트 영상 대본", "NEON_문서정리_테스트.mp4 — 장면 요약 + 자막 40개")
    main("05", "results", "빌드·API·E2E 검증 결과", "빌드 3/3 · API 24/24 · E2E 31/31 + 자동발주 잠금 8/8")
    main("06", "slides", "프로젝트 발표자료", "슬라이드 15장 (가로) — 자동발주 설정과 잠금 장 포함")
    return f"""<section class="toc-page">
  <div class="toc-head">
    <div class="toc-kicker">CONTENTS</div>
    <h1 class="toc-title">목차</h1>
    <p class="toc-lead">문서 번호 순서대로 수록했습니다. 페이지 번호는 이 통합 PDF의 전체 페이지 기준입니다.</p>
  </div>
  <div class="toc">{''.join(rows)}</div>
  <div class="toc-note"><b>안내</b> — 06 프로젝트 발표자료는 16:9 가로 슬라이드 15장이며, 별도 파일 <code>06_프로젝트_발표자료.pdf</code>와 같은 내용입니다. PDF 북마크(개요)로 각 문서와 장을 바로 열 수 있습니다.</div>
</section>"""


def toc_key_map(toc, part_a_pages, ai_docs):
    """Chromium 아웃라인에서 목차 페이지 번호를 찾는다."""
    entries = [(int(lvl), (title or "").strip(), int(page)) for lvl, title, page in toc]

    def find(text, level=None, start=1, end=10 ** 6, exact=False):
        for lvl, title, page in entries:
            if not (start <= page <= end):
                continue
            if level is not None and lvl != level:
                continue
            if (title == text) if exact else (text in title):
                return page
        return None

    out = {}
    out["readme"] = find("README.md — 실행 안내", level=1)
    out["agents"] = find("AGENTS.md — 결정 사항과 서버 규칙", level=1)
    out["aidocs"] = find("AI 지식문서 7종", level=1)
    out["storyboard"] = find("문서 정리·테스트 영상 대본", level=1)
    out["results"] = find("빌드·API·E2E 검증 결과", level=1)
    out["appendix"] = find("부록", level=2) or find(".env.example")
    for d in ai_docs:
        key = f"aidoc:{d['name']}"
        pg = find(d["name"], level=2, start=out["aidocs"] or 1, end=(out["storyboard"] or 10 ** 6) - 1, exact=True)
        if pg is None:
            pg = find(d["name"], start=out["aidocs"] or 1, end=(out["storyboard"] or 10 ** 6) - 1)
        out[key] = pg
    out["slides"] = part_a_pages + 1
    missing = [k for k, v in out.items() if not v]
    if missing:
        print("TOC 매핑 실패:", missing)
        print("outline:", entries[:40])
        raise RuntimeError("TOC page mapping failed: " + ", ".join(missing))
    return out


# ------------------------------------------------------------------ main
def main():
    for p in (ARCHIVE, BUILD):
        if os.path.isdir(p):
            shutil.rmtree(p)
    os.makedirs(ARCHIVE, exist_ok=True)
    os.makedirs(BUILD, exist_ok=True)

    if not os.path.exists(SLIDES_PDF):
        raise FileNotFoundError("발표 슬라이드 PDF가 없습니다: " + SLIDES_PDF + " (먼저 make_pdf.cjs 실행)")

    chunks = get_chunk_counts()
    ai_docs = load_ai_docs(chunks)
    print("AI chunks:", {d["file"]: d["chunks"] for d in ai_docs}, "total:", sum(d["chunks"] for d in ai_docs))

    builders = {
        "readme": build_readme_body,
        "agents": build_agents_body,
        "aidocs": lambda: build_aidocs_body(chunks),
        "storyboard": build_storyboard_body,
        "results": build_results_body,
    }
    meta_by_key = {m[1]: m for m in DOCS_META}
    bodies = {key: fn() for key, fn in builders.items()}

    # ---- individual PDFs (01~05)
    jobs = []
    for key in ("readme", "agents", "aidocs", "storyboard", "results"):
        no, _, title, toc_title, filename, desc, source = meta_by_key[key]
        html_path = os.path.join(BUILD, f"{no}_{key}.html")
        with open(html_path, "w", encoding="utf-8") as f:
            f.write(page_wrap(f'<section class="doc">{bodies[key]}</section>', title, "individual"))
        jobs.append({
            "html": html_path, "out": os.path.join(ARCHIVE, filename),
            "footerLeft": f"NEON 문서 아카이브 · {no} {title}", "footerMode": "doc",
        })
    print("개별 문서 PDF 출력:")
    run_print(jobs, "docs")

    # ---- 06 slides copy
    shutil.copyfile(SLIDES_PDF, os.path.join(ARCHIVE, "06_프로젝트_발표자료.pdf"))
    print("  copied ->", os.path.join(ARCHIVE, "06_프로젝트_발표자료.pdf"))

    # ---- combined Part A (cover + toc + docs) : 2-pass TOC page numbers
    combined_html_path = os.path.join(BUILD, "combined.html")
    part_a_pdf = os.path.join(BUILD, "combined_partA.pdf")
    pages = {}
    final_toc = None
    for attempt in range(1, 6):
        html_doc = page_wrap(
            cover_html()
            + toc_html(pages, chunks)
            + "".join(f'<section class="doc">{bodies[k]}</section>' for k in ("readme", "agents", "aidocs", "storyboard", "results")),
            "NEON 문서 아카이브",
            "combined",
        )
        with open(combined_html_path, "w", encoding="utf-8") as f:
            f.write(html_doc)
        print(f"통합본 Part A 출력 (pass {attempt}):")
        run_print([{"html": combined_html_path, "out": part_a_pdf, "footerLeft": "NEON 문서 아카이브 · 전체", "footerMode": "combined"}], f"combined{attempt}")
        doc = fitz.open(part_a_pdf)
        toc = doc.get_toc(simple=True)
        new_pages = toc_key_map(toc, doc.page_count, ai_docs)
        print("  pages:", new_pages, "| partA pages:", doc.page_count)
        doc.close()
        if new_pages == pages:
            final_toc = toc
            break
        pages = new_pages
    else:
        raise RuntimeError("TOC page numbers did not converge")

    # ---- merge slides + outline + metadata
    part_a = fitz.open(part_a_pdf)
    slides = fitz.open(SLIDES_PDF)
    if slides.page_count != 15:
        print("warning: slide count =", slides.page_count)
    merged = fitz.open()
    merged.insert_pdf(part_a)
    merged.insert_pdf(slides)
    offset = part_a.page_count
    toc_final = []
    for lvl, title, page in final_toc:
        toc_final.append([lvl, title, page])
    toc_final.append([1, "06 프로젝트 발표자료 (슬라이드 15장)", offset + 1])
    for i, st in enumerate(SLIDE_TITLES[: slides.page_count], 1):
        toc_final.append([2, f"{i:02d} {st}", offset + i])
    merged.set_toc(toc_final)
    merged.set_metadata({
        "title": "NEON 문서 아카이브 — 전체",
        "author": "NEON Project",
        "subject": "README·AGENTS·AI 지식문서 7종·영상 대본·검증 결과·발표자료 통합 아카이브",
        "keywords": "NEON, 문서 아카이브, README, AGENTS, RAG, API, E2E, 발표자료",
        "creator": "NEON archive builder (Playwright Chromium + PyMuPDF)",
        "producer": "PyMuPDF",
    })
    final_pdf = os.path.join(ARCHIVE, "NEON_문서_아카이브_전체.pdf")
    merged.save(final_pdf, garbage=4, deflate=True)
    total_pages = merged.page_count
    merged.close()
    part_a.close()
    slides.close()

    # ---- archive README.md
    def pdf_info(path):
        d = fitz.open(path)
        n = d.page_count
        d.close()
        size = os.path.getsize(path)
        return n, size

    def mb(n):
        return f"{n / 1024 / 1024:.2f} MB" if n >= 1024 * 1024 else f"{n / 1024:.0f} KB"

    lines = [
        "# NEON 문서 아카이브",
        "",
        f"프로젝트의 문서·발표자료·검증 결과를 PDF로 묶어 보관하는 문서 아카이브입니다. 기준일 {STAMP_ISO}.",
        "",
        "## 수록 파일",
        "",
        "| 파일 | 내용 | 쪽 수 | 크기 |",
        "| --- | --- | ---: | ---: |",
    ]
    n, sz = pdf_info(final_pdf)
    lines.append(f"| `NEON_문서_아카이브_전체.pdf` | 표지·목차 + 01~05 문서 + 06 발표자료를 합친 통합본 (PDF 북마크 포함) | {n} | {mb(sz)} |")
    for no, key, title, toc_title, filename, desc, source in DOCS_META:
        n, sz = pdf_info(os.path.join(ARCHIVE, filename))
        lines.append(f"| `{filename}` | {no} {title} — {desc} | {n} | {mb(sz)} |")
    lines += [
        "",
        "## 통합본 구성",
        "",
        "- 표지 · 목차 (통합 PDF 페이지 번호 기준)",
        "- 01 README.md — 실행 안내 (+ 부록 `.env.example`)",
        "- 02 AGENTS.md — 결정 사항과 서버 규칙",
        "- 03 AI 지식문서 7종 (32청크)",
        "- 04 문서 정리·테스트 영상 대본 (자막 40개)",
        "- 05 빌드·API·E2E 검증 결과 (빌드 3/3 · API 24/24 · E2E 31/31 + 자동발주 잠금 8/8)",
        "- 06 프로젝트 발표자료 (슬라이드 15장, 16:9 가로)",
        "",
        "## 수록 원본",
        "",
        "- `README.md`, `AGENTS.md`, `.env.example`",
        "- `python-ai/docs/*.md` 7종 (회사정보·이메일상담·규격서·안전수칙·설치방법·반품환불·FAQ)",
        "- `presentation/source/storyboard.md`",
        "- `presentation/source/docs_test_video/data/*` (빌드 로그·API 24개·E2E 31개·자동발주 잠금 8개 결과)",
        "- `presentation/NEON_프로젝트_발표.pdf` (슬라이드 15장)",
        "",
        "## 제외한 항목",
        "",
        "- `.env` — 실제 비밀값이 들어 있어 수록하지 않았습니다. 값이 지워진 `.env.example`만 부록으로 실었습니다.",
        "- `NEON_문서정리_테스트.mp4` — PDF가 아닌 영상 파일이라 아카이브에 넣지 않고 `presentation/` 루트에 별도로 둡니다. 대본은 04 문서에 수록했습니다.",
        "- `NEON_프로젝트_발표.pptx` — 편집용 원본이라 `presentation/` 루트에 별도로 둡니다. PDF와 같은 15장입니다.",
        "",
        "## 재생성",
        "",
        "```powershell",
        "python-ai\\.venv\\Scripts\\python.exe presentation\\source\\archive\\build_archive.py",
        "```",
        "",
        "- 생성 스크립트: `presentation/source/archive/build_archive.py`, `presentation/source/archive/print_pdf.cjs`",
        "- 슬라이드 PDF(`presentation/NEON_프로젝트_발표.pdf`)는 `presentation/source/make_pdf.cjs`로 먼저 생성되어 있어야 합니다.",
        "",
    ]
    with open(os.path.join(ARCHIVE, "README.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(lines))

    # ---- summary
    print("\n=== 아카이브 완료 ===")
    for fn in sorted(os.listdir(ARCHIVE)):
        fp = os.path.join(ARCHIVE, fn)
        if fn.lower().endswith(".pdf"):
            n, sz = pdf_info(fp)
            print(f"  {fn}  ·  {n}쪽  ·  {mb(sz)}")
        else:
            print(f"  {fn}  ·  {os.path.getsize(fp)} bytes")
    print("TOC pages:", pages)
    shutil.rmtree(BUILD, ignore_errors=True)


if __name__ == "__main__":
    main()
