# NEON 문서 아카이브

프로젝트의 문서·발표자료·검증 결과를 PDF로 묶어 보관하는 문서 아카이브입니다. 기준일 2026-12-29.

## 수록 파일

| 파일 | 내용 | 쪽 수 | 크기 |
| --- | --- | ---: | ---: |
| `NEON_문서_아카이브_전체.pdf` | 표지·목차 + 01~05 문서 + 06 발표자료를 합친 통합본 (PDF 북마크 포함) | 45 | 5.20 MB |
| `01_README_실행안내.pdf` | 01 README.md — 실행 안내 — 프로젝트 개요·구조, 준비물, 환경 변수, 실행 방법, 화면 구성, 백엔드·API 요약 | 7 | 336 KB |
| `02_AGENTS_결정사항_규칙.pdf` | 02 AGENTS.md — 결정 사항과 서버 규칙 — 프로토타입 이후의 결정 사항과 반드시 지킬 서버 규칙, 디렉터리 메모 | 3 | 202 KB |
| `03_AI_지식문서_7종.pdf` | 03 AI 지식문서 7종 — 챗봇 RAG가 근거로 사용하는 마크다운 문서 — 회사정보·이메일상담·규격서·안전수칙·설치방법·반품환불·FAQ | 10 | 370 KB |
| `04_문서정리_테스트_영상_대본.pdf` | 04 문서 정리·테스트 영상 대본 — NEON_문서정리_테스트.mp4 (5분 03초 · 자막 40개)의 장면 요약과 전체 자막 | 3 | 178 KB |
| `05_빌드_API_E2E_검증결과.pdf` | 05 빌드·API·E2E 검증 결과 — 2026-12-28 실제 실행 결과 — 빌드 3/3 · API 24/24 · E2E 31/31 + 자동발주 잠금 8/8 | 5 | 328 KB |
| `06_프로젝트_발표자료.pdf` | 06 프로젝트 발표자료 — NEON 프로젝트 발표 슬라이드 15장 (가로) — 자동발주 설정과 잠금 장 포함 | 15 | 4.67 MB |

## 통합본 구성

- 표지 · 목차 (통합 PDF 페이지 번호 기준)
- 01 README.md — 실행 안내 (+ 부록 `.env.example`)
- 02 AGENTS.md — 결정 사항과 서버 규칙
- 03 AI 지식문서 7종 (32청크)
- 04 문서 정리·테스트 영상 대본 (자막 40개)
- 05 빌드·API·E2E 검증 결과 (빌드 3/3 · API 24/24 · E2E 31/31 + 자동발주 잠금 8/8)
- 06 프로젝트 발표자료 (슬라이드 15장, 16:9 가로)

## 수록 원본

- `README.md`, `AGENTS.md`, `.env.example`
- `python-ai/docs/*.md` 7종 (회사정보·이메일상담·규격서·안전수칙·설치방법·반품환불·FAQ)
- `presentation/source/storyboard.md`
- `presentation/source/docs_test_video/data/*` (빌드 로그·API 24개·E2E 31개·자동발주 잠금 8개 결과)
- `presentation/NEON_프로젝트_발표.pdf` (슬라이드 15장)

## 제외한 항목

- `.env` — 실제 비밀값이 들어 있어 수록하지 않았습니다. 값이 지워진 `.env.example`만 부록으로 실었습니다.
- `NEON_문서정리_테스트.mp4` — PDF가 아닌 영상 파일이라 아카이브에 넣지 않고 `presentation/` 루트에 별도로 둡니다. 대본은 04 문서에 수록했습니다.
- `NEON_프로젝트_발표.pptx` — 편집용 원본이라 `presentation/` 루트에 별도로 둡니다. PDF와 같은 15장입니다.

## 재생성

```powershell
python-ai\.venv\Scripts\python.exe presentation\source\archive\build_archive.py
```

- 생성 스크립트: `presentation/source/archive/build_archive.py`, `presentation/source/archive/print_pdf.cjs`
- 슬라이드 PDF(`presentation/NEON_프로젝트_발표.pdf`)는 `presentation/source/make_pdf.cjs`로 먼저 생성되어 있어야 합니다.
