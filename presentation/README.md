# NEON 발표 자료 · 시연 영상

| 파일 | 내용 |
| --- | --- |
| `NEON_프로젝트_발표.pptx` | 발표용 슬라이드 14장 (16:9, 편집 가능) |
| `NEON_프로젝트_발표.pdf` | 같은 내용의 PDF 14페이지 (1280×720) |
| `NEON_시연영상.mp4` | 실제 서버를 띄워 녹화한 시연 영상 (1440×900, H.264, 2분 13초, 소리 없음 · 하단 자막과 빨간 커서 표시) |
| `screenshots/` | 발표 자료와 PDF에 사용한 실제 화면 캡처 23장 |
| `source/` | 자료 생성·검증 스크립트와 원본 (`slides.html`, `capture.cjs`, `record_demo.cjs`, `make_ppt.py`, `make_pdf.cjs`, `storyboard.md`) |

## 발표 구성 (14장)
1. 표지
2. 목차
3. 프로젝트 개요 — 프로토타입에서 풀스택으로, 화면·데이터·AI 원칙
4. 시스템 아키텍처 — Next.js → Spring → MySQL / FastAPI → Chroma·Ollama
5. 기술 스택과 프로젝트 구조
6. 사용자 홈과 카테고리
7. 상품 상세와 구매 모달
8. 장바구니·주문과 댓글 페이징
9. 챗봇 — 문서 근거 RAG
10. 관리자 홈과 판매 캘린더
11. 상품과 재고 관리
12. 발주와 수요예측
13. 인증·보안과 데이터 원칙
14. 검증 결과와 실행 방법

## 다시 만들기
필요 도구: python-ai 가상환경(python-pptx, pymupdf), Playwright(`.tools/recorder`), ffmpeg, 실행 중인 서버 3개 + MySQL + Ollama.

```powershell
# 1) 서버 실행 (MySQL80·Ollama 실행 중이어야 함)
.\scripts\start-all.ps1

# 2) E2E 검증 + 스크린샷 캡처 (운영 빌드 next start :3000 기준)
cd nextjs-front; npm run build; npm run start   # 또는 next start -p 3000
cd ..\presentation\source
$env:NODE_PATH = "C:\workspace\neon-project\.tools\recorder\node_modules"
node capture.cjs

# 3) PPT / PDF
..\..\python-ai\.venv\Scripts\python.exe make_ppt.py
node make_pdf.cjs

# 4) 시연 영상 녹화 후 MP4 변환
node record_demo.cjs
ffmpeg -y -i video_raw\demo_raw.webm -c:v libx264 -pix_fmt yuv420p -r 25 -crf 20 -preset medium -movflags +faststart -an ..\NEON_시연영상.mp4
```

- `capture.cjs`는 테스트용 리뷰·의견을 API로 추가했다가 삭제하고, `capture_report.json`에 31개 검사 결과를 저장합니다.
- `record_demo.cjs`는 리뷰·의견 페이징 시연을 위해 같은 방법으로 데이터를 추가했다가 녹화 후 삭제하며, 선택발주 1건과 주문 1건이 데모 데이터에 남습니다.
- 녹화 영상에는 따라다니는 빨간 커서와 하단 설명 자막이 페이지에 주입되어 표시됩니다.
