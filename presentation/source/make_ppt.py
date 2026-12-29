# -*- coding: utf-8 -*-
"""NEON 프로젝트 발표자료(PPTX) 생성 — python-pptx."""
from pathlib import Path

from PIL import Image
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.oxml.ns import qn
from pptx.util import Emu, Inches, Pt
from lxml import etree

BASE = Path(__file__).resolve().parent.parent
SHOTS = BASE / "screenshots"
OUT = BASE / "NEON_프로젝트_발표.pptx"
FONT = "맑은 고딕"

BLACK = RGBColor(0x11, 0x11, 0x11)
DARK = RGBColor(0x22, 0x22, 0x22)
GRAY = RGBColor(0x66, 0x66, 0x66)
MIDGRAY = RGBColor(0x99, 0x99, 0x99)
LIGHT = RGBColor(0xF2, 0xF2, 0xF2)
PALE = RGBColor(0xF7, 0xF7, 0xF7)
LINE = RGBColor(0xCC, 0xCC, 0xCC)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
BLUE = RGBColor(0x1F, 0x6F, 0xEB)
RED = RGBColor(0xCB, 0x14, 0x00)
ORANGE = RGBColor(0xE8, 0x71, 0x0A)
GREEN = RGBColor(0x1A, 0x7F, 0x37)

prs = Presentation()
prs.slide_width = Inches(13.333)
prs.slide_height = Inches(7.5)
BLANK = prs.slide_layouts[6]
SW = 13.333
SH = 7.5


def set_run(run, size=13, bold=False, color=BLACK, name=FONT, italic=False):
    f = run.font
    f.size = Pt(size)
    f.bold = bold
    f.italic = italic
    f.color.rgb = color
    f.name = name
    rPr = run._r.get_or_add_rPr()
    for tag in ("a:ea", "a:cs"):
        el = rPr.find(qn(tag))
        if el is None:
            el = etree.SubElement(rPr, qn(tag))
        el.set("typeface", name)


def textbox(slide, x, y, w, h, paras, anchor=MSO_ANCHOR.TOP, align=PP_ALIGN.LEFT, margin=0.03):
    tb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = anchor
    tf.margin_left = tf.margin_right = Inches(margin)
    tf.margin_top = tf.margin_bottom = Inches(0.02)
    first = True
    for p in paras:
        if isinstance(p, str):
            p = {"t": p}
        para = tf.paragraphs[0] if first else tf.add_paragraph()
        first = False
        para.alignment = p.get("align", align)
        if p.get("space_before"):
            para.space_before = Pt(p["space_before"])
        para.space_after = Pt(p.get("space_after", 3))
        para.line_spacing = p.get("line", 1.18)
        run = para.add_run()
        run.text = p.get("t", "")
        set_run(run, size=p.get("size", 13), bold=p.get("bold", False), color=p.get("color", BLACK), name=p.get("name", FONT))
    return tb


def rect(slide, x, y, w, h, fill=None, line=None, line_w=0.75, shape=MSO_SHAPE.RECTANGLE, radius=None):
    sp = slide.shapes.add_shape(shape, Inches(x), Inches(y), Inches(w), Inches(h))
    if fill is None:
        sp.fill.background()
    else:
        sp.fill.solid()
        sp.fill.fore_color.rgb = fill
    if line is None:
        sp.line.fill.background()
    else:
        sp.line.color.rgb = line
        sp.line.width = Pt(line_w)
    sp.shadow.inherit = False
    if radius is not None and shape == MSO_SHAPE.ROUNDED_RECTANGLE:
        try:
            sp.adjustments[0] = radius
        except Exception:
            pass
    if sp.has_text_frame:
        sp.text_frame.text = ""
    return sp


def add_image(slide, name, x, y, w, h, border=LINE, border_w=0.75, valign="top", halign="center", shadow=False):
    path = SHOTS / name
    with Image.open(path) as im:
        iw, ih = im.size
    scale = min(w / iw, h / ih)
    dw, dh = iw * scale, ih * scale
    ox = x + (w - dw) / 2 if halign == "center" else (x + w - dw if halign == "right" else x)
    oy = y + (h - dh) / 2 if valign == "middle" else (y + h - dh if valign == "bottom" else y)
    if shadow:
        rect(slide, ox + 0.05, oy + 0.06, dw, dh, fill=RGBColor(0xDD, 0xDD, 0xDD), line=None)
    slide.shapes.add_picture(str(path), Inches(ox), Inches(oy), Inches(dw), Inches(dh))
    if border is not None:
        rect(slide, ox, oy, dw, dh, fill=None, line=border, line_w=border_w)
    return ox, oy, dw, dh


def header(slide, kicker, title, desc=None, idx=None):
    rect(slide, 0, 0, SW, SH, fill=WHITE, line=None)
    rect(slide, 0.6, 0.52, 0.09, 0.32, fill=BLACK, line=None)
    textbox(slide, 0.8, 0.44, 9.5, 0.32, [{"t": kicker, "size": 10.5, "bold": True, "color": GRAY}])
    textbox(slide, 0.6, 0.74, 12.1, 0.55, [{"t": title, "size": 25, "bold": True, "color": BLACK}])
    if desc:
        textbox(slide, 0.6, 1.26, 12.1, 0.34, [{"t": desc, "size": 11.5, "color": GRAY}])
    footer(slide, idx)


def footer(slide, idx=None):
    rect(slide, 0.6, 7.04, 12.13, 0.012, fill=LINE, line=None)
    textbox(slide, 0.6, 7.09, 8.0, 0.25, [{"t": "NEON — 전기·조명·철물 재고관리·온라인 판매 풀스택", "size": 8.5, "color": MIDGRAY}])
    if idx is not None:
        textbox(slide, 11.9, 7.09, 0.85, 0.25, [{"t": f"{idx:02d} / 15", "size": 8.5, "color": MIDGRAY, "align": PP_ALIGN.RIGHT}])


def new_slide():
    return prs.slides.add_slide(BLANK)


def bullets(items, size=12.5, color=DARK, dot_color=BLACK, space_after=7, line=1.2):
    out = []
    for it in items:
        if isinstance(it, tuple):
            head, rest = it
            out.append({"t": "•  " + head, "size": size, "bold": True, "color": color, "space_after": 1, "line": line})
            out.append({"t": "     " + rest, "size": size - 1, "color": GRAY, "space_after": space_after, "line": line})
        else:
            out.append({"t": "•  " + it, "size": size, "color": color, "space_after": space_after, "line": line})
    return out


def small_label(slide, x, y, w, text, color=GRAY, size=10, bold=True, align=PP_ALIGN.LEFT):
    textbox(slide, x, y, w, 0.26, [{"t": text, "size": size, "bold": bold, "color": color, "align": align}])


# =====================================================================
# 01 표지
# =====================================================================
s = new_slide()
rect(s, 0, 0, SW, SH, fill=WHITE, line=None)
rect(s, 0, 0, 7.05, SH, fill=BLACK, line=None)
textbox(s, 0.7, 0.62, 5.0, 0.4, [{"t": "[ NEON ]", "size": 18, "bold": True, "color": WHITE}])
textbox(s, 0.7, 1.15, 5.6, 0.3, [{"t": "FULL-STACK PROJECT · 2026.12", "size": 11, "bold": True, "color": RGBColor(0xBB, 0xBB, 0xBB)}])
textbox(s, 0.7, 1.95, 5.9, 2.3, [
    {"t": "전기·조명·철물", "size": 38, "bold": True, "color": WHITE, "space_after": 2, "line": 1.08},
    {"t": "재고관리·온라인 판매", "size": 38, "bold": True, "color": WHITE, "space_after": 2, "line": 1.08},
    {"t": "풀스택 프로젝트", "size": 38, "bold": True, "color": WHITE, "line": 1.08},
])
rect(s, 0.7, 4.55, 1.1, 0.06, fill=WHITE, line=None)
textbox(s, 0.7, 4.8, 5.9, 0.9, [
    {"t": "프로토타입(localStorage)을", "size": 14.5, "color": RGBColor(0xDD, 0xDD, 0xDD), "line": 1.3, "space_after": 1},
    {"t": "Spring Boot · FastAPI · Next.js 구조로 구현", "size": 14.5, "color": RGBColor(0xDD, 0xDD, 0xDD), "line": 1.3, "space_after": 1},
])
textbox(s, 0.7, 6.35, 5.9, 0.6, [
    {"t": "Spring Boot 4.1.4 / JDK 25  ·  FastAPI / Python 3.12  ·  Next.js 16 / React 19", "size": 10.5, "color": RGBColor(0xAA, 0xAA, 0xAA), "line": 1.35},
    {"t": "MySQL 8.0  ·  Chroma 1.5.9  ·  Ollama qwen2.5:1.5b", "size": 10.5, "color": RGBColor(0xAA, 0xAA, 0xAA), "line": 1.35},
])
# right: home screenshot + tags
rect(s, 7.05, 0, 6.283, SH, fill=PALE, line=None)
add_image(s, "01_user_home.png", 7.5, 1.15, 5.4, 3.6, shadow=True)
textbox(s, 7.5, 4.9, 5.4, 0.3, [{"t": "사용자 홈 — 4개 카테고리 카드 · TOP 10 순위", "size": 10, "color": GRAY}])
for i, (label, val) in enumerate([("상품", "57종 (공개 45)"), ("문서 RAG", "7종 · 32청크"), ("E2E 검증", "39 / 39")]):
    x = 7.5 + i * 1.82
    rect(s, x, 5.55, 1.68, 1.05, fill=WHITE, line=LINE)
    textbox(s, x + 0.12, 5.68, 1.45, 0.28, [{"t": label, "size": 9.5, "color": GRAY, "bold": True}])
    textbox(s, x + 0.12, 5.98, 1.45, 0.45, [{"t": val, "size": 13.5, "bold": True, "color": BLACK}])

# =====================================================================
# 02 목차
# =====================================================================
s = new_slide()
header(s, "AGENDA", "목차", "프로토타입을 실제 서비스 구조로 옮기며 만든 내용을 순서대로 정리했습니다.", 2)
agenda = [
    ("01", "프로젝트 개요", "프로토타입에서 풀스택으로 — 목표와 원칙"),
    ("02", "시스템 아키텍처", "호출 방향과 구성 요소, 기술 스택"),
    ("03", "사용자 서비스", "홈·카테고리·상품 상세·장바구니·주문·리뷰·프로필"),
    ("04", "관리자 서비스", "대시보드·판매·상품·재고·발주·자동발주 잠금·설정"),
    ("05", "AI 기능", "수요예측 · 상품 추천 · RAG 챗봇"),
    ("06", "검증과 실행", "빌드·API·E2E 검증 · 문서/테스트 영상 · 실행 방법"),
]
for i, (num, title, desc) in enumerate(agenda):
    col = i % 2
    row = i // 2
    x = 0.6 + col * 6.2
    y = 1.82 + row * 1.68
    rect(s, x, y, 5.93, 1.45, fill=WHITE, line=LINE)
    rect(s, x, y, 0.09, 1.45, fill=BLACK, line=None)
    textbox(s, x + 0.28, y + 0.18, 1.0, 0.6, [{"t": num, "size": 28, "bold": True, "color": RGBColor(0xDD, 0xDD, 0xDD)}])
    textbox(s, x + 1.25, y + 0.22, 4.45, 0.4, [{"t": title, "size": 17, "bold": True, "color": BLACK}])
    textbox(s, x + 1.25, y + 0.72, 4.45, 0.55, [{"t": desc, "size": 11.5, "color": GRAY, "line": 1.25}])

# =====================================================================
# 03 프로젝트 개요
# =====================================================================
s = new_slide()
header(s, "OVERVIEW", "프로젝트 개요", "프로토타입의 화면·규칙은 그대로 살리고, 데이터·인증·AI를 실제 서버로 옮겼습니다.", 3)
textbox(s, 0.6, 1.78, 7.4, 5.0, bullets([
    ("프로토타입", "멀티페이지 HTML과 localStorage만으로 동작하던 NEON 사용자·관리자 화면"),
    ("풀스택 재구성", "nextjs-front · spring-server · python-ai 세 서버와 MySQL·Chroma·Ollama 연동"),
    ("호출 방향", "프론트는 Spring만 호출, FastAPI는 Spring만 호출(내부 토큰 X-Internal-Token)"),
    ("화면 원칙", "사용자 화면에 안전재고·상품 위치 비노출, 리뷰·의견 댓글 5개씩 서버 페이징, 챗봇 응답 한글 전용"),
    ("데이터 원칙", "재고는 Spring의 StockService만 변경, 모든 변동을 stock_movements에 기록, 재고 음수 금지, 삭제 대신 비활성화"),
    ("AI 폴백", "AI 서버가 꺼져도 Java 예측, 같은 카테고리 추천, 상품 데이터 기반 챗봇으로 동작"),
], size=12.5, space_after=11))
stats = [("57종", "등록 상품 (공개 45종)"), ("129건", "시드 데모 판매 (최근 85일)"), ("7종 · 32청크", "RAG 문서와 인덱스"), ("39 / 39", "Playwright E2E 39건")]
for i, (big, small) in enumerate(stats):
    col = i % 2
    row = i // 2
    x = 8.35 + col * 2.3
    y = 1.82 + row * 2.55
    rect(s, x, y, 2.15, 2.3, fill=WHITE, line=BLACK, line_w=1.0)
    rect(s, x, y, 2.15, 0.08, fill=BLACK, line=None)
    textbox(s, x + 0.15, y + 0.55, 1.9, 0.75, [{"t": big, "size": 25 if len(big) < 8 else 19, "bold": True, "color": BLACK, "align": PP_ALIGN.CENTER}], anchor=MSO_ANCHOR.MIDDLE)
    textbox(s, x + 0.12, y + 1.5, 1.91, 0.55, [{"t": small, "size": 10.5, "color": GRAY, "align": PP_ALIGN.CENTER, "line": 1.25}])

# =====================================================================
# 04 아키텍처
# =====================================================================
s = new_slide()
header(s, "ARCHITECTURE", "시스템 아키텍처", "실제 실행 중인 포트와 호출 방향 그대로입니다. Docker 없이 Windows 로컬에서 실행합니다.", 4)


def box(x, y, w, h, title, sub, fill=WHITE, title_color=BLACK, border=BLACK, sub_color=GRAY, tsize=14, ssize=10.5):
    rect(s, x, y, w, h, fill=fill, line=border, line_w=1.0)
    textbox(s, x + 0.12, y + 0.1, w - 0.24, 0.36, [{"t": title, "size": tsize, "bold": True, "color": title_color}])
    textbox(s, x + 0.12, y + 0.46, w - 0.24, h - 0.5, [{"t": sub, "size": ssize, "color": sub_color, "line": 1.28}])


def arrow(x, y, w, h, direction="right", fill=RGBColor(0xAA, 0xAA, 0xAA)):
    shape = MSO_SHAPE.RIGHT_ARROW if direction == "right" else MSO_SHAPE.DOWN_ARROW
    rect(s, x, y, w, h, fill=fill, line=None, shape=shape)


# row 1: clients -> frontend
box(0.6, 1.85, 2.3, 1.3, "사용자 / 관리자", "브라우저\n게스트 · 회원 · 관리자", fill=LIGHT)
arrow(2.98, 2.35, 0.5, 0.3)
box(3.58, 1.85, 3.25, 1.3, "nextjs-front (:3000)", "Next.js 16 · React 19\nZustand(메모리 토큰) · Tailwind\nAccess Token 메모리 보관")
arrow(6.92, 2.35, 0.5, 0.3)
box(7.5, 1.85, 3.4, 1.3, "spring-server (:8080)", "Spring Boot 4.1.4 · JDK 25\nSpring Security · Data JPA\nREST /api/v1 · 파일 업로드", fill=RGBColor(0xF0, 0xF4, 0xFF), border=BLUE)
arrow(10.98, 2.35, 0.5, 0.3)
box(11.56, 1.85, 1.17, 1.3, "MySQL 8", "neon_\ninventory\nJPA DDL", fill=LIGHT, tsize=12.5, ssize=9.5)

# row 2: spring -> ai -> vector/ollama
arrow(9.2, 3.28, 0.36, 0.62, "down")
box(7.5, 4.05, 3.4, 1.45, "python-ai (:8001)", "FastAPI · Python 3.12 · 내부 전용\n/ai/forecast/batch · /ai/recommend\n/ai/chat · X-Internal-Token", fill=RGBColor(0xFF, 0xF6, 0xEA), border=ORANGE)
arrow(10.98, 4.55, 0.5, 0.3, fill=RGBColor(0xE0, 0xB0, 0x70))
box(11.56, 4.05, 1.17, 1.45, "Chroma", "1.5.9\nneon_docs\nneon_products", fill=LIGHT, tsize=12.5, ssize=9.5)
arrow(9.2, 5.62, 0.36, 0.5, "down", fill=RGBColor(0xE0, 0xB0, 0x70))
box(7.5, 6.22, 3.4, 0.62, "Ollama (로컬) — qwen2.5:1.5b", "RAG 답변 생성 · 실패 시 문서 인용 폴백", fill=LIGHT, tsize=11.5, ssize=9.5)

# left-bottom notes
rect(s, 0.6, 3.62, 6.2, 3.2, fill=PALE, line=LINE)
textbox(s, 0.8, 3.78, 5.8, 0.32, [{"t": "호출 규칙과 폴백", "size": 13, "bold": True, "color": BLACK}])
textbox(s, 0.8, 4.18, 5.82, 2.55, bullets([
    "프론트엔드 → Spring REST(/api/v1), CORS localhost:3000 + credentials(쿠키)",
    "Spring → FastAPI(/ai/*) 내부 토큰 헤더로만 호출, FastAPI는 외부에 열지 않음",
    "수요예측: FastAPI 계산 결과를 Spring이 캐시(재고·주문·상품·설정 변경 시 무효화), 장애 시 Java 폴백",
    "상품 추천: Chroma 유사도 + 추천 사유, 장애 시 같은 카테고리 인기 상품",
    "챗봇: 문서는 Chroma, 가격·재고는 Spring이 넘긴 실제 상품 데이터만 사용",
    "이미지: 상품 uploads/ · 프로필 uploads/profiles/{fileId}.{ext}",
], size=10.8, space_after=5))
textbox(s, 0.6, 6.9, 6.3, 0.25, [{"t": "실행: python-ai :8001  /  spring-server :8080  /  nextjs-front :3000  /  MySQL :3306  /  Ollama :11434", "size": 8.5, "color": GRAY}])

# =====================================================================
# 05 기술 스택 & 구조
# =====================================================================
s = new_slide()
header(s, "STACK & LAYOUT", "기술 스택과 프로젝트 구조", "세 폴더가 각각 하나의 서버를 담당하고, 루트 .env로 비밀값을 공유합니다.", 5)
rows = [
    ("Frontend", "Next.js 16.5 · React 19.3 · Zustand 5 · Tailwind 4 · TypeScript"),
    ("Backend", "Spring Boot 4.1.4 · JDK 25 · Spring Security · Spring Data JPA · MySQL 8.0"),
    ("AI", "FastAPI · Python 3.12 · Chroma 1.5.9 · Ollama qwen2.5:1.5b"),
    ("Auth", "BCrypt · JWT Access 30분(메모리) · Refresh 14일 httpOnly 쿠키 · rotation"),
    ("Tools", "Maven Wrapper · npm · PowerShell 스크립트 · Docker 미사용(로컬 실행)"),
]
y0 = 1.82
for i, (k, v) in enumerate(rows):
    y = y0 + i * 0.82
    rect(s, 0.6, y, 6.55, 0.74, fill=WHITE if i % 2 == 0 else PALE, line=LINE)
    rect(s, 0.6, y, 1.42, 0.74, fill=BLACK, line=None)
    textbox(s, 0.66, y + 0.2, 1.3, 0.32, [{"t": k, "size": 11.5, "bold": True, "color": WHITE, "align": PP_ALIGN.CENTER}])
    textbox(s, 2.14, y + 0.1, 4.9, 0.56, [{"t": v, "size": 11.5, "color": DARK, "line": 1.2}], anchor=MSO_ANCHOR.MIDDLE)

rect(s, 7.45, 1.82, 5.28, 4.82, fill=RGBColor(0x16, 0x16, 0x16), line=None)
textbox(s, 7.68, 1.98, 4.9, 0.3, [{"t": "PROJECT TREE", "size": 10, "bold": True, "color": RGBColor(0x9A, 0xA4, 0xB2)}])
tree = [
    "neon-project/",
    "├─ nextjs-front/     Next.js (:3000)",
    "│   ├─ src/app/      user/** · admin/** · login · signup · about",
    "│   ├─ src/components/  Header · Chatbot · BuyModal · Pager ...",
    "│   └─ src/lib/      api.ts · store.ts · types.ts",
    "├─ spring-server/    Spring Boot (:8080)",
    "│   └─ src/main/java/com/neon/server/",
    "│       auth user product order purchase",
    "│       inquiry review settings forecast ai chat",
    "├─ python-ai/        FastAPI (:8001)",
    "│   ├─ app/          forecast · recommend · chatbot · rag",
    "│   ├─ docs/         MD 7종 (회사·규격·안전·설치·환불·FAQ)",
    "│   └─ data/chroma/  벡터 저장소",
    "├─ scripts/          start-all.ps1 등",
    "├─ presentation/     PPT · PDF · 문서/테스트 영상",
    "└─ .env              비밀값 (git 제외)",
]
textbox(s, 7.65, 2.38, 4.95, 4.15, [{"t": line, "size": 9.6, "color": RGBColor(0xE6, 0xE6, 0xE6), "space_after": 1.5, "line": 1.05} for line in tree])
textbox(s, 0.6, 6.25, 6.55, 0.55, [{"t": "실행 스크립트: scripts/start-python-ai.ps1 · start-spring.ps1 · start-next.ps1 · start-all.ps1", "size": 10, "color": GRAY}])

# =====================================================================
# 06 사용자 홈 & 카테고리
# =====================================================================
s = new_slide()
header(s, "USER · 01", "사용자 홈과 카테고리", "게스트도 로그인 없이 상품을 둘러볼 수 있습니다.", 6)
add_image(s, "01_user_home.png", 0.6, 1.72, 5.95, 3.72, valign="top")
add_image(s, "02_category_lighting.png", 6.8, 1.72, 5.95, 3.72, valign="top")
small_label(s, 0.6, 5.5, 5.9, "홈 — 전체·전기·조명·철물 4개 카테고리 카드 + TOP 10 순위")
small_label(s, 6.8, 5.5, 5.9, "카테고리 — 8개씩 페이징 + 우측 TOP 10 패널")
textbox(s, 0.6, 5.9, 6.0, 1.02, bullets([
    "홈: 카드 상단 대표 이미지·상품수/판매수, 하단 판매량 순 TOP 10 (순위 변동 표시 없음)",
    "헤더: 로고=홈, 전기·조명·철물 탭, 검색창, 게스트는 로그인·회원가입 버튼",
], size=11.2, space_after=3))
textbox(s, 6.8, 5.9, 5.95, 1.02, bullets([
    "카테고리: 담기·구매 버튼이 있는 상품 카드, 페이지 번호 5개 블록 이동",
    "카드/순위 클릭 → 상품 상세, 헤더 검색 → 검색 결과 페이지(5개씩)",
], size=11.2, space_after=3))

# =====================================================================
# 07 상품 상세 & 구매 모달
# =====================================================================
s = new_slide()
header(s, "USER · 02", "상품 상세와 구매 모달", "사용자에게는 현재 재고만 보여주고, 리뷰·의견은 서버에서 5개씩 페이징합니다.", 7)
add_image(s, "03_user_product_detail.png", 0.6, 1.72, 5.95, 3.72)
add_image(s, "04_buy_modal.png", 6.8, 1.72, 5.95, 3.72)
small_label(s, 0.6, 5.5, 5.9, "상품 상세 — 브랜드·분류·상태, 현재 재고, AI 추천")
small_label(s, 6.8, 5.5, 5.9, "구매 모달 — 수량 −/+, 합계 갱신, 재고 초과 차단")
textbox(s, 0.6, 5.9, 6.0, 1.05, bullets([
    "안전재고·창고 위치는 사용자 API와 화면에서 제외(관리자만 표시)",
    "리뷰 댓글·의견 댓글 5개씩 페이징, 의견 금칙어는 *로 마스킹",
], size=11.2, space_after=3))
textbox(s, 6.8, 5.9, 5.95, 1.05, bullets([
    "함께 보면 좋은 상품: Chroma 유사도 + 추천 사유(예: 같은 조명 카테고리 · 유사도 86%)",
    "게스트가 담기/구매를 누르면 로그인 후 원래 상품으로 복귀",
], size=11.2, space_after=3))

# =====================================================================
# 08 장바구니·주문·리뷰/의견 페이징
# =====================================================================
s = new_slide()
header(s, "USER · 03", "장바구니·주문과 댓글 페이징", "주문 시점에 재고를 차감하고, 배송 완료 시점에 매출로 인식합니다.", 8)
add_image(s, "06_cart.png", 0.6, 1.72, 5.95, 3.72)
add_image(s, "07_user_orders.png", 6.8, 1.72, 5.95, 3.72)
small_label(s, 0.6, 5.5, 5.9, "장바구니 — 체크박스 선택 주문, 선택 합계")
small_label(s, 6.8, 5.5, 5.9, "주문/배송 조회 — 상태 배지, 리뷰 쓰기·환불 신청")
textbox(s, 0.6, 5.9, 6.0, 1.05, bullets([
    "체크한 상품만 주문, 미선택 상품은 장바구니에 유지 · 주문 확정 시 재고 부족 재검증",
    "상태 흐름: 접수 → 준비 중 → 배송 중 → 배송 완료 / 환불요청 → 환불완료",
], size=11.2, space_after=3))
textbox(s, 6.8, 5.9, 5.95, 1.05, bullets([
    "배송 완료 주문은 리뷰 작성, 모든 주문 환불 신청 가능 · 환불완료 시 재고 복원·매출 제외",
    "상품 상세 댓글: 리뷰·의견 각각 5개씩 서버 페이징(2페이지 전환 확인)",
], size=11.2, space_after=3))

# =====================================================================
# 09 챗봇 RAG
# =====================================================================
s = new_slide()
header(s, "AI · 01", "챗봇 — 문서 근거 RAG", "MD 문서와 Spring이 전달한 실제 상품 데이터만 근거로 Qwen이 답변합니다.", 9)
add_image(s, "12_chatbot.png", 0.6, 1.72, 7.35, 4.92, valign="top")
small_label(s, 0.6, 6.7, 7.3, "실제 실행 화면 — LED 전구 9W 재고·가격 질문에 상품 데이터 기준으로 답변하고 출처를 표시")
rect(s, 8.18, 1.72, 4.55, 4.95, fill=PALE, line=LINE)
textbox(s, 8.36, 1.86, 4.2, 4.7, bullets([
    ("문서", "회사정보·이메일상담·규격서·안전수칙·설치방법·반품환불·FAQ 7종 → 32청크"),
    ("임베딩·검색", "문자 2/3-gram + 단어 토큰 해시(384차원) → Chroma 1.5.9. 벡터 0.7 + 어휘 겹침 0.6, 임계 0.22"),
    ("답변 생성", "Ollama qwen2.5:1.5b · 출처 문서와 실제 상품 데이터만 사용, 출처 표시"),
    ("안전장치", "가격·재고는 상품 데이터 값만 사용, 근거 없으면 \"MD 문서에서 찾지 못했어요\" 안내"),
    ("한글 전용", "한자·중국어 문장부호 후처리 제거, 한글이 없으면 문서 인용 폴백"),
    ("노출 범위", "로그인 회원만 사용(게스트·관리자 숨김), 헤더 아이콘과 우하단 버튼으로 토글"),
], size=10.8, space_after=5))
textbox(s, 0.6, 6.95, 7.4, 0.25, [{"t": "질문 예: \"LED 전구 9W 재고와 가격 알려줘\" · \"방수 조명 설치 방법 알려줘\" · \"환불은 어떻게 신청해?\"", "size": 9, "color": GRAY}])

# =====================================================================
# 10 관리자 홈 & 판매
# =====================================================================
s = new_slide()
header(s, "ADMIN · 01", "관리자 홈과 판매 캘린더", "오늘의 지표와 할 일을 한 화면에서 보고, 날짜별 판매 기록을 관리합니다.", 10)
add_image(s, "13_admin_home.png", 0.6, 1.72, 5.95, 3.72)
add_image(s, "14_admin_sales.png", 6.8, 1.72, 5.95, 3.72)
small_label(s, 0.6, 5.5, 5.9, "관리자 홈 — KPI 4개 + 최근 판매·TOP5·발주 필요")
small_label(s, 6.8, 5.5, 5.9, "판매 캘린더 — 날짜 선택 시 해당 날짜 판매 관리")
textbox(s, 0.6, 5.9, 6.0, 1.05, bullets([
    "오늘 매출·오늘 판매·발주 필요·고객문의 KPI, 각 카드 클릭 시 해당 메뉴로 이동",
    "최근 판매·발주 필요는 5개씩 독립 페이징, 최근 판매에서 바로 상태 변경",
], size=11.2, space_after=3))
textbox(s, 6.8, 5.9, 5.95, 1.05, bullets([
    "실제 월 이동, 일·공휴일 빨강 / 토 파랑, 오늘 테두리, 선택 날짜 주황 테두리",
    "날짜 칸에 상태별 건수와 매출 합계 · 배송 완료(doneAt) 기준 + 데모 판매 반영",
], size=11.2, space_after=3))

# =====================================================================
# 11 관리자 상품·재고
# =====================================================================
s = new_slide()
header(s, "ADMIN · 02", "상품과 재고 관리", "상품 정보와 재고 수량을 분리하고, 모든 재고 변동을 거래 단위로 남깁니다.", 11)
add_image(s, "19_admin_products.png", 0.6, 1.72, 3.95, 2.47)
add_image(s, "17_admin_inventory.png", 4.68, 1.72, 3.95, 2.47)
add_image(s, "18_admin_movements.png", 8.76, 1.72, 3.95, 2.47)
small_label(s, 0.6, 4.25, 3.9, "상품 목록 — 검색·카테고리 칩·상태 변경")
small_label(s, 4.68, 4.25, 3.9, "재고 — 부족 우선 정렬, −/입력/+ 후 확인")
small_label(s, 8.76, 4.25, 3.9, "재고 변동 이력 — 거래·사유·참조·담당자")
rect(s, 0.6, 4.68, 12.13, 2.15, fill=PALE, line=LINE)
textbox(s, 0.82, 4.82, 5.8, 1.95, bullets([
    "상품 등록·수정: 이미지 다중 업로드(uploads/), 상세 설명 에디터, 서버에서 HTML sanitize",
    "상태: 판매중 / 중지 / 취소, 삭제는 소프트 삭제로 이력 보존",
    "관리자 상품 상세에는 위치·안전재고·판매량 표시, 리뷰·의견 댓글 페이징",
], size=11.2, space_after=5))
textbox(s, 6.9, 4.82, 5.7, 1.95, bullets([
    "재고 수정: −/입력/+ 후 확인 → 수동조정(ADJUST) 기록, 재고 음수 불가",
    "재고 부족 상품은 ⚠ 대신 재고부족 배지로 표시하고 목록 상단에 정렬",
    "변동 유형: 초기재고·판매출고·판매취소·환불복원·발주입고·수동조정",
], size=11.2, space_after=5))

# =====================================================================
# 12 발주 & 수요예측
# =====================================================================
s = new_slide()
header(s, "ADMIN · 03", "발주와 수요예측", "최근 84일 판매로 두 모델을 비교해 더 정확한 모델을 자동 선택합니다.", 12)
add_image(s, "15_admin_orders.png", 0.6, 1.72, 5.95, 3.72)
add_image(s, "16_admin_orders_after.png", 6.8, 1.72, 5.95, 3.72)
small_label(s, 0.6, 5.5, 5.9, "발주 전 — 재고부족/수요예측부족 후보와 추천 발주량")
small_label(s, 6.8, 5.5, 5.9, "선택발주 후 — 발주 기록 생성과 동시에 재고 반영")
textbox(s, 0.6, 5.9, 6.0, 1.08, bullets([
    "입력: 최근 84일 일별 순판매(배송 완료, 환불 제외) + 현재 재고·안전재고",
    "모델: 이동평균(7일) vs 지수평활법(α=0.3), 최근 28일 백테스트 WAPE가 낮은 쪽 선택",
], size=11.2, space_after=3))
textbox(s, 6.8, 5.9, 5.95, 1.08, bullets([
    "추천 발주량 = max(0, round(7일 예측 + 안전재고 − 현재재고)), 표시 기간 +30일 고정",
    "전체발주·선택발주 즉시 입고(추천 수량 1이면 2로 보정) · 자동발주 ON이면 수동 발주 잠금(다음 장)",
], size=11.2, space_after=3))

# =====================================================================
# 13 자동발주 설정과 발주 탭 잠금
# =====================================================================
s = new_slide()
header(s, "ADMIN · 04", "자동발주 설정과 발주 탭 잠금", "관리자 설정에서 자동발주를 켜면 수동 발주를 잠그고, 끄면 전체발주·선택발주를 다시 사용할 수 있습니다.", 13)
add_image(s, "26_admin_settings_auto_on.png", 0.6, 1.72, 5.95, 3.72)
add_image(s, "27_admin_orders_locked.png", 6.8, 1.72, 5.95, 3.72)
small_label(s, 0.6, 5.5, 5.9, "설정 — 자동발주 ON, 좌측 발주 탭 회색 처리")
small_label(s, 6.8, 5.5, 5.95, "/admin/orders 직접 접근 — 후보 없이 잠금 안내와 설정 이동 버튼만 표시")
textbox(s, 0.6, 5.9, 6.0, 1.1, bullets([
    "기본 OFF · ON이면 좌측 발주 탭이 회색(클릭 불가)으로 잠기고 대시보드 발주 필요 카드는 설정으로 이동",
    "설정을 OFF로 되돌리면 발주 탭과 전체발주·선택발주가 즉시 복구",
], size=11.0, space_after=3))
textbox(s, 6.8, 5.9, 5.95, 1.1, bullets([
    "ON일 때 /admin/orders 직접 접근 시 후보를 불러오지 않고 잠금 안내만 표시, 서버도 수동 발주 요청을 400으로 차단",
    "Playwright 자동발주 잠금 검증 8 / 8 통과 — 토글·회색 탭·직접 접근·대시보드 이동·복구 확인",
], size=11.0, space_after=3))

# =====================================================================
# 14 인증·보안·데이터 원칙
# =====================================================================
s = new_slide()
header(s, "SECURITY & RULES", "인증·보안과 데이터 원칙", "프로토타입의 데모 규칙을 실제 서버 규칙으로 옮겼습니다.", 14)
rect(s, 0.6, 1.78, 5.95, 5.02, fill=WHITE, line=BLACK)
rect(s, 0.6, 1.78, 5.95, 0.5, fill=BLACK, line=None)
textbox(s, 0.78, 1.87, 5.6, 0.32, [{"t": "인증 · 보안", "size": 14.5, "bold": True, "color": WHITE}])
textbox(s, 0.8, 2.46, 5.55, 4.2, bullets([
    ("비밀번호", "BCrypt 단방향 해시, 회원가입·변경 시 형식 검증(8~20자 영문·숫자·특수문자)"),
    ("Access 토큰", "JWT 30분, 응답 body와 프론트 메모리만 보관(localStorage 저장 금지)"),
    ("Refresh 토큰", "14일 httpOnly · SameSite=Lax · Path=/api/v1/auth, SHA-256 해시로 DB 저장"),
    ("세션 보호", "사용 시 rotation, 재사용 감지 시 해당 회원 전체 revoke, 로그아웃·비활성화 시 revoke"),
    ("권한", "OWNER / STAFF / USER + @PreAuthorize, 401·403 JSON, CORS localhost:3000 + credentials"),
    ("업로드", "이미지 5MB 이하 jpg·png·gif·webp, 상품 uploads/ · 프로필 uploads/profiles/{fileId}.{ext}"),
], size=11.2, space_after=7))
rect(s, 6.78, 1.78, 5.95, 5.02, fill=WHITE, line=BLACK)
rect(s, 6.78, 1.78, 5.95, 0.5, fill=BLACK, line=None)
textbox(s, 6.96, 1.87, 5.6, 0.32, [{"t": "재고 · 주문 · 데이터", "size": 14.5, "bold": True, "color": WHITE}])
textbox(s, 6.98, 2.46, 5.55, 4.2, bullets([
    ("재고 단일 창구", "StockService에서만 변경, 비관적 락, 재고 음수 금지"),
    ("변동 기록", "모든 변경을 stock_movements에 기록(초기·판매·취소·환불·입고·조정)"),
    ("주문 상태", "접수 → 준비 중 → 배송 중 → 배송 완료 / 환불요청 → 환불완료"),
    ("매출 인식", "배송 완료 처리 시 doneAt 기록, 그 날짜 매출·판매건수에 반영(환불 시 제외)"),
    ("환불 처리", "재고 복원 + 판매량 차감을 1회만 수행, 종료된 주문은 상태 변경 불가"),
    ("삭제·댓글", "상품·리뷰·의견은 소프트 삭제, 문의 해결됨은 고객만, 리뷰는 배송 완료 주문 상품만"),
], size=11.2, space_after=7))

# =====================================================================
# 15 검증 & 실행
# =====================================================================
s = new_slide()
header(s, "VERIFY & RUN", "검증 결과와 실행 방법", "실제 서버를 띄워 빌드·API·화면·AI 연동을 모두 확인했습니다.", 15)
rect(s, 0.6, 1.78, 6.2, 5.0, fill=PALE, line=LINE)
textbox(s, 0.82, 1.92, 5.8, 0.32, [{"t": "검증 결과", "size": 15, "bold": True, "color": BLACK}])
textbox(s, 0.82, 2.38, 5.8, 4.2, bullets([
    ("빌드·타입 검사 (3 / 3)", "mvnw compile, tsc --noEmit, next build 모두 성공"),
    ("API 통합 테스트 (24 / 24)", "인증·권한, 재고·주문·환불, 발주·수요예측, 문의·의견·프로필, AI·파일 6개 영역"),
    ("Playwright E2E (39 / 39)", "화면·흐름 31 + 자동발주 잠금 8 — 게스트 홈→주문→댓글 페이징→챗봇→관리자까지"),
    ("AI 연동", "수요예측 source=ai, Chroma 추천 사유, 챗봇 Qwen 응답(출처·한자 없음) 확인"),
    ("문서 정리·테스트 영상", "presentation/NEON_문서정리_테스트.mp4 — 5분 03초, 자막 40개, 실제 화면과 로그"),
], size=11.0, space_after=7))
rect(s, 7.0, 1.78, 5.73, 5.0, fill=WHITE, line=BLACK)
textbox(s, 7.22, 1.92, 5.3, 0.32, [{"t": "실행 방법", "size": 15, "bold": True, "color": BLACK}])
textbox(s, 7.22, 2.36, 5.3, 1.25, [
    {"t": "MySQL80 서비스와 Ollama 실행 후 루트에서", "size": 10.5, "color": GRAY},
    {"t": ".\\.scripts\\start-all.ps1", "size": 13, "bold": True, "color": BLACK, "space_before": 3, "name": "Consolas"},
    {"t": "python-ai :8001 / spring-server :8080 / nextjs-front :3000", "size": 10, "color": GRAY},
])
rect(s, 7.22, 3.72, 5.3, 0.012, fill=LINE, line=None)
textbox(s, 7.22, 3.86, 5.3, 2.7, bullets([
    ("사용자", "http://localhost:3000/user/home — 게스트 열람 가능"),
    ("관리자", "http://localhost:3000/admin/home"),
    ("계정", "admin / admin (관리자) · user01~03 / user01~03 (사용자)"),
    ("문서", "README.md · AGENTS.md · .env.example · AI 문서 7종"),
    ("산출물", "NEON_프로젝트_발표.pptx/.pdf · NEON_문서정리_테스트.mp4"),
], size=11.0, space_after=6))

prs.save(str(OUT))
print("saved:", OUT, "slides:", len(prs.slides))
