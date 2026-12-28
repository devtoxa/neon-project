# NEON — 전기·조명·철물 쇼핑몰 (프로토타입 → 풀스택)

`C:\workspace\neon`의 프로토타입 프론트(localStorage 기반)를 참고해 실제 백엔드와 Next.js 프론트로 재구성한 프로젝트입니다.

```
neon-project/
├─ python-ai/      FastAPI (:8001, 내부 전용)  수요예측 · 상품추천(Chroma) · 챗봇 RAG(Ollama Qwen)
├─ spring-server/  Spring Boot 4.1.4 / JDK 25 (:8080)  인증·상품·재고·주문·발주·문의·리뷰·설정·판매
├─ nextjs-front/   Next.js 16 / React 19 / Zustand / Tailwind (:3000)  관리자·사용자 화면
├─ scripts/        로컬 실행 스크립트 (PowerShell)
└─ .env            로컬 개발 비밀값 (git 제외, .env.example 참고)
```

호출 방향: **nextjs-front → spring-server → python-ai → (Chroma / Ollama)**. 프론트는 Spring만, FastAPI는 Spring만 호출합니다.
Docker는 사용하지 않고 Windows 로컬에서 실행합니다.

---

## 1. 준비물

| 도구 | 버전 | 비고 |
| --- | --- | --- |
| JDK | 25 | `JAVA_HOME` 설정 (Maven Wrapper 포함) |
| Python | 3.12 | `python-ai/.venv` 생성 |
| Node.js | 24 LTS 이상 | `npm` 포함 |
| MySQL | 8.0 | Windows 서비스 `MySQL80` |
| Ollama | 최신 | 모델 `qwen2.5:1.5b` (`ollama pull qwen2.5:1.5b`) |

### 환경 변수
루트 `.env` (`.env.example` 복사 후 값 채우기):

```dotenv
DB_HOST=localhost
DB_PORT=3306
DB_NAME=neon_inventory
DB_USERNAME=neon
DB_PASSWORD=...
JWT_SECRET=...            # 32바이트 이상 랜덤 문자열
INTERNAL_TOKEN=...        # Spring ↔ python-ai 내부 토큰
OLLAMA_URL=http://localhost:11434
OLLAMA_MODEL=qwen2.5:1.5b
```
Spring은 `spring.config.import`로 루트 `.env`를 읽고, python-ai는 pydantic-settings로 같은 `.env`를 읽습니다.

### MySQL 초기화 (최초 1회)
```sql
CREATE DATABASE IF NOT EXISTS neon_inventory CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'neon'@'localhost' IDENTIFIED BY '<DB_PASSWORD>';
GRANT ALL PRIVILEGES ON neon_inventory.* TO 'neon'@'localhost';
FLUSH PRIVILEGES;
```
테이블은 JPA(`ddl-auto: update`)가 생성하고, 첫 기동 시 데모 데이터(회원·상품 57종·주문·발주·문의·리뷰·의견·최근 85일 데모 판매·설정)를 자동 시드합니다.

### 의존성 설치 (최초 1회)
```powershell
# python-ai
cd python-ai
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
cd ..

# nextjs-front
cd nextjs-front
npm install
cd ..

# Ollama 모델
ollama pull qwen2.5:1.5b
```

---

## 2. 실행

MySQL 서비스와 Ollama가 실행 중인지 확인한 뒤, 각 터미널에서 실행하거나 `scripts\start-all.ps1`을 실행합니다.

```powershell
# 1) python-ai (:8001, 127.0.0.1 전용)
cd python-ai
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8001

# 2) spring-server (:8080) — spring-server 폴더에서 실행해야 ../.env 를 읽습니다
cd spring-server
.\mvnw.cmd -DskipTests spring-boot:run

# 3) nextjs-front (:3000)
cd nextjs-front
npm run dev
```

- 사용자: http://localhost:3000/user/home (게스트 열람 가능)
- 관리자: http://localhost:3000/admin/home
- 로그인: http://localhost:3000/login

### 데모 계정
| 구분 | 아이디 | 비밀번호 | 권한 |
| --- | --- | --- | --- |
| 관리자 | `admin` | `admin` | OWNER |
| 사용자 | `user01` | `user01` | USER (김고객) |
| 사용자 | `user02` | `user02` | USER (이고객) |
| 사용자 | `user03` | `user03` | USER (박고객) |

관리자로 로그인하면 `/admin/home`, 사용자로 로그인하면 `next` 파라미터(또는 `/user/home`)로 이동합니다.
사용자 세션으로 `/admin/*` 접근 시 `/user/home`으로, 게스트가 보호된 사용자 페이지·관리자 페이지 접근 시 `/login?next=...`로 이동합니다.

---

## 3. 화면 구성 (프로토타입 대응)

### 사용자
- `/user/home` — 전체·전기·조명·철물 4개 카테고리 카드(4등분 row), 상품수/판매수, TOP 10 순위(순위 변동 표시 없음)
- `/user/electrical`, `/user/lighting`, `/user/hardware` — 8개씩 페이징, 담기/구매 모달(수량·합계), 우측 TOP 10 패널
- `/user/search?q=` — 헤더 검색창 → 전체 상품 검색(5개씩 페이징)
- `/user/products/[id]` — 상품 상세(재고만 표시, **안전재고·위치 비노출**), 리뷰·의견 댓글(5개씩 페이징, 의견은 금칙어 마스킹), 함께 보면 좋은 상품(AI 추천 사유 포함)
- `/user/cart` — 체크박스 선택 주문, 수량 ±, 선택 합계, 선택 주문 확정(재고 검증)
- `/user/orders` — 주문/배송 조회, 배송 완료 주문 리뷰 작성, 환불 신청
- `/user/reviews` — 내 리뷰 검색·삭제
- `/user/inquiries`, `/user/inquiries/[id]` — 문의 작성/목록, Q/A 스레드, 답글, 해결됨(고객만)
- `/user/profile` — 닉네임·연락처·주소 저장, 비밀번호 변경, 프로필 사진 업로드·삭제(즉시 저장, 헤더 프로필 아이콘도 사진으로 표시)
- 헤더: `[NEON]` 로고, 전기·조명·철물 탭, 검색창, (로그인 시) **챗봇**·장바구니 아이콘·회원정보 드롭다운 / (게스트) 로그인·회원가입
- 우하단 **챗봇** 플로팅 버튼 + 패널(로그인 회원 전용, 패널 제목 "챗봇")
- `/login`, `/signup`(약관 4종 모달·검증), `/about`, 푸터(회사정보·약관·고객문의)

### 관리자
- `/admin/home` — 오늘 매출/오늘 판매/발주 필요/고객문의 KPI, 최근 판매·TOP5, 발주 필요(각 5개씩 독립 페이징)
- `/admin/sales` — 월 이동 캘린더(일/공휴일 빨강, 토 파랑, 오늘 테두리, 선택 날짜 주황 테두리, 상태별 건수 텍스트, 매출 합계), 판매 관리(날짜 선택 시 해당 날짜 기록/주문, 미선택 시 전체 주문), 상태 버튼/셀렉트
- `/admin/products`, `/admin/products/new`, `/admin/products/[id]`, `/admin/products/[id]/edit` — 목록/검색/카테고리 칩/상태 변경, 상세, 등록·수정(이미지 다중 업로드, 상세 설명 에디터)
- `/admin/inventory`, `/admin/inventory/movements` — 부족 우선 정렬, −/입력/+ 후 ✓확인(수동조정), 재고 변동 이력
- `/admin/orders` — 재고부족/수요예측부족 후보, 체크 후 **전체발주** / **선택발주** (즉시 재고 반영 + 발주 기록). 설정의 자동발주가 ON이면 이 탭은 회색 처리되어 접근할 수 없고, OFF일 때만 사용 가능
- `/admin/inquiries`, `/admin/inquiries/[id]` — 고객문의 목록/상세/답글
- `/admin/settings` — 발주 추천 ON/OFF, 자동발주 ON/OFF(ON이면 발주 탭이 회색으로 잠기고 접근·수동 발주 차단), 기본 안전재고, 데이터 초기화, 회원 관리(활성/비활성)

### 화면 규칙
- 사용자 화면에는 **안전재고 수치와 상품 위치(창고 위치)를 표시하지 않습니다**(상품 상세는 현재 재고만, 위치는 관리자 화면에만 표시).
- 프로토타입과 달리 챗봇 아이콘/패널 명칭은 **"챗봇"**, 발주 버튼은 **"전체발주"**로 통일했습니다.
- 삭제는 비활성화(상품: `deleted=true` + 상태 `취소`)로 처리하고 기록은 보존합니다.

---

## 4. 백엔드 요약

### 인증 (`/api/v1/auth`)
- BCrypt, Stateless JWT Access(30분, 응답 body + 프론트 메모리만), Refresh(14일, httpOnly·SameSite=Lax·Path=/api/v1/auth 쿠키)
- Refresh 토큰은 SHA-256 해시로 DB 저장, 사용 시 rotation, 재사용 감지 시 해당 사용자 전체 revoke, 로그아웃/회원 비활성화 시 revoke
- CORS `http://localhost:3000` allowCredentials
- 역할 `OWNER`/`STAFF`/`USER`, `@PreAuthorize`, 401/403 JSON
- 프론트는 401 시 refresh 1회 후 원요청 1회 재시도

### 재고·주문·발주
- 재고 변경은 `StockService` 한 곳에서만 수행(비관적 락), 항상 `stock_movements` 기록(INIT/SHOP_SALE/SHOP_CANCEL/SHOP_REFUND/INBOUND/ADJUST), 재고 음수 금지
- 주문 생성 시 재고 차감(SHOP_SALE), 배송 완료 처리 시 `doneAt` 기록 → 그 날짜 매출·판매건수에 반영
- 환불요청(고객) → 환불완료(관리자): 재고 복원(SHOP_REFUND), 판매량 차감, 매출 제외
- 발주 추천 ON일 때 재고부족·수요예측부족 상품을 후보로 제공, 발주 즉시 입고(INBOUND) 처리. **발주 수량은 1보다 커야 하므로 추천 수량이 1이면 2로 발주**합니다.
- 거래번호: `yyyyMMdd-0001` (데모 판매는 `DEMO-yyyyMMdd-0001`)

### 수요예측 (python-ai)
- 최근 84일 일별 순판매(배송 완료 주문 기준, 환불 제외)로 이동평균(7일) vs 지수평활법(α=0.3)을 비교
- 최근 28일 백테스트 WAPE가 낮은 모델을 상품별 자동 선택
- `추천 발주량 = max(0, round(7일 예측 + 안전재고 - 현재재고))`, 표시 기간 +30일 고정
- Spring은 결과를 캐시(재고/주문/상품/설정 변경 시 무효화)하며, AI 서버 장애 시 동일 알고리즘의 Java 폴백을 사용합니다.

### 챗봇 / RAG / 추천 (python-ai)
- `python-ai/docs/*.md` 7종(회사정보·이메일상담·규격서·안전수칙·설치방법·반품환불·FAQ)을 청킹·임베딩해 Chroma(`neon_docs`, 1.5.9)에 저장
- 하이브리드 검색(벡터 코사인 + 한국어 어휘 겹침) 후 Ollama `qwen2.5:1.5b`가 문서와 Spring이 넘겨준 실제 상품 데이터만 근거로 답변
- 근거가 없으면 "MD 문서에서 찾지 못했어요. 문의로 남겨주세요." / 가격·재고는 상품 데이터 값만 사용 / 전기·설치 질문은 전문가 상담 안내
- 상품 추천: 상품 설명·규격 텍스트 임베딩을 Chroma(`neon_products`)에서 비교해 카드 + 추천 사유 제공 (AI 미가동 시 같은 카테고리 인기 상품 폴백)
- 임베딩은 외부 모델 없이 문자 2/3-gram + 단어 토큰 해시(384차원)로 계산합니다.

### 주요 API
| 영역 | 메서드 · 경로 |
| --- | --- |
| 인증 | `POST /api/v1/auth/login`, `/signup`, `/refresh`, `/logout`, `GET /auth/me`, `/auth/check-username`, `/auth/check-nickname` |
| 사용자 | `GET/PATCH /api/v1/users/me`, `PUT /users/me/password`, `POST/DELETE /users/me/photo` (프로필 사진은 `uploads/profiles/{fileId}.{ext}`에 저장, 회원은 파일 ID만 보관) |
| 공개 상품 | `GET /api/v1/shop/home`, `/shop/rankings?category=`, `/shop/products?category=&q=&page=&size=`, `/shop/products/{id}`, `/shop/products/{id}/recommendations`, `/shop/products/{id}/reviews?page=&size=5`, `/shop/products/{id}/opinions?page=&size=5` (관리자: `/admin/products/{id}/reviews`, `/admin/products/{id}/opinions`) |
| 주문 | `POST /api/v1/shop/orders`, `GET /shop/orders/me`, `POST /shop/orders/{no}/refund`, `POST /shop/orders/{no}/reviews` |
| 리뷰/의견 | `GET /shop/reviews/me`, `DELETE /shop/reviews/{id}`, `POST /shop/products/{id}/opinions`, `DELETE /shop/opinions/{id}` |
| 문의 | `POST/GET /shop/inquiries`, `/shop/inquiries/me`, `/shop/inquiries/{id}`, `/shop/inquiries/{id}/replies`, `/shop/inquiries/{id}/resolve` |
| 챗봇 | `POST /api/v1/chat` (ROLE_USER) |
| 관리자 | `/api/v1/admin/stats/dashboard`, `/admin/products/**`, `/admin/files`, `/admin/inventory`, `/admin/inventory/{id}/adjust`, `/admin/stock-movements`, `/admin/orders`, `/admin/orders/{no}/status`, `/admin/sales/calendar`, `/admin/sales/day`, `/admin/forecast/overview`, `/admin/forecast/candidates`, `/admin/purchases/auto-order`, `/admin/purchases`, `/admin/inquiries/**`, `/admin/settings`, `/admin/settings/reset`, `/admin/members`, `/admin/members/{id}/status` |
| AI 내부 | `POST /ai/forecast/batch`, `/ai/recommend`, `/ai/chat`, `/ai/reindex`, `GET /health` (헤더 `X-Internal-Token` 필요, `/health` 제외) |

---

## 5. 참고
- 데이터 초기화: 관리자 설정 화면의 "데이터 초기화" 버튼(또는 `POST /api/v1/admin/settings/reset`). 초기화 후에는 재로그인이 필요합니다.
- 프로토타입 원본은 `C:\workspace\neon`에 그대로 보존되어 있습니다.
- 자세한 개발 규칙과 결정 사항은 `AGENTS.md`를 참고하세요.
