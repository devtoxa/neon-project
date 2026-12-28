# NEON PROJECT AGENTS

## 개요
- `C:\workspace\neon`의 프로토타입 프론트(localStorage 기반)를 참고해 만든 풀스택 구현
- 구성: `python-ai`(FastAPI 8001, 내부 전용) / `spring-server`(Spring Boot 4.1.4, JDK 25, 8080) / `nextjs-front`(Next.js 16, React 19, Zustand, Tailwind, 3000)
- Docker 금지, Windows 로컬 실행. MySQL 8.0 `neon_inventory`, Chroma 1.5.9, Ollama `qwen2.5:1.5b`
- 호출 방향: nextjs-front → spring-server → python-ai → Chroma/Ollama. 프론트는 Spring만, FastAPI는 Spring만 호출(내부 토큰 헤더 `X-Internal-Token`)
- 비밀값은 루트 `.env`(git 제외)로만 관리하고 코드/문서에 쓰지 않는다. `.env.example`만 커밋 대상

## 실행
- python-ai: `python-ai/.venv/Scripts/python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8001`
- spring-server: `spring-server` 폴더에서 `mvnw.cmd -DskipTests spring-boot:run` (루트 `.env`를 `spring.config.import`로 읽음)
- nextjs-front: `nextjs-front` 폴더에서 `npm run dev`
- 보조 스크립트: `scripts/start-all.ps1`, `start-python-ai.ps1`, `start-spring.ps1`, `start-next.ps1`
- 최초 기동 시 DataSeeder가 데모 데이터를 시드(users 비어 있을 때만). 재시드는 관리자 설정의 "데이터 초기화" 또는 `POST /api/v1/admin/settings/reset` (재시드 후 기존 토큰/세션 무효 → 재로그인)

## 데모 계정
- 관리자: `admin / admin` (OWNER) → 로그인 시 `/admin/home`
- 사용자: `user01 / user01`, `user02 / user02`, `user03 / user03` (USER)
- 고객 세션으로 `/admin/**` 접근 시 `/user/home`으로 리다이렉트. 게스트가 보호 페이지 접근 시 `/login?next=...`
- 사용자 화면에서 관리자 세션은 게스트로 취급(프로토타입과 동일)

## 결정 사항 (프로토타입 이후)
- 챗봇 아이콘/패널 명칭: "NEON 채팅/알림" → **"챗봇"** (헤더 아이콘 title, 플로팅 버튼 title/aria-label, 패널 제목, 메시지 화자 라벨 모두 "챗봇")
- 발주 버튼/문구: "자동발주" → **"전체발주"** (관리자 발주 페이지 버튼, 토스트, 사이드바 설명, 토스트 문구. 표 컬럼은 "추천 발주량")
- 카테고리 랭킹(홈 카테고리 카드·카테고리 페이지 우측 패널)에서 순위 변동(▲▼) 표시 제거. 판매량 순 정렬과 순위 숫자만 표시 (`RankItem`에서 delta 제거)
- 헤더 회원정보 드롭다운은 `.profile-ic`/`#profileMenu` 클릭을 document 닫기 핸들러에서 무시해 실제 클릭으로 열리도록 처리
- 발주 수량은 1보다 커야 함: 추천 발주량이 1이면 2로 발주 (`PurchaseService`), 후보는 추천 발주량 > 0
- 자동발주 설정(`autoOrder.enabled`, 기본 OFF): 관리자 설정의 "자동발주" ON/OFF 토글. ON이면 관리자 좌측 메뉴의 발주 탭을 회색(`span.item.disabled`, 클릭 불가)으로 잠그고, `/admin/orders` 직접 접근 시에도 안내 박스(`#autoOrderLocked`)만 표시하며 후보를 불러오지 않음. 대시보드의 발주 필요 KPI·더보기 버튼은 설정으로 이동. 서버 `PurchaseService.autoOrder`도 ON일 때 400으로 차단. OFF이면 기존 전체발주·선택발주 사용 가능
- 관리자 ON/OFF 플래그는 프론트 `useAdminFlagsStore`(Zustand, 메모리)에 보관하고 `AdminShell`이 `/admin/settings`를 읽어 채우며, 설정 페이지 토글 시 즉시 갱신
- 사용자 화면에는 안전재고 수치 비노출(상품 상세는 현재 재고만). 관리자 화면에만 안전재고 표시
- 사용자 화면에는 상품 위치(창고 위치 A-1 등)도 비노출. `PublicProductDto`에서 location을 제거하고 관리자 DTO에만 포함(사용자 상세에는 브랜드·분류·상태만 표시)
- 상품 상세의 리뷰 댓글·의견 댓글은 5개씩 서버 페이징(다른 목록과 동일). 상품 상세 응답은 `reviewCount`·`opinionCount`만 담고 목록은 `GET /shop/products/{id}/reviews|opinions?page=&size=5`(관리자는 `/admin/products/{id}/reviews|opinions`)로 페이지 단위 조회. 사용자·관리자 상품 상세 화면 모두 각 섹션 하단에 Pager 표시, 의견 추가/삭제 후 개수와 페이지를 다시 불러옴
- 상품 삭제는 소프트 삭제(`deleted=true`, 상태 `취소`)로 기록 보존. 상품 이미지는 `/api/v1/admin/files` 업로드 → `/api/v1/files/{name}` 서빙
- 회원 프로필 사진: 전용 폴더 `uploads/profiles/{fileId}.{ext}`에 저장하고 회원 행(`users.profile_image_id`)에는 확장자 없는 32자리 hex 파일 ID만 저장. 공개 URL은 `/api/v1/files/profile/{fileId}`로 파생(`profileImageUrl`, `profileImageId` DTO 제공). 새 사진 저장 후 이전 파일 삭제, 사진 삭제 시 파일도 제거. 프로필 사진이 있으면 헤더 회원정보 아이콘과 프로필 화면 아바타를 사진으로 대체(없으면 사람 아이콘)
- 상품 상세 설명 HTML은 서버에서 jsoup으로 sanitize
- 상세페이지는 프로토타입의 내부 화면 대신 별도 라우트(`/user/products/[id]`, `/admin/products/[id]`, 문의 상세 등) 사용
- 로그인/회원가입/소개는 셸 밖의 독립 페이지. 관리자 셸은 좌측 7메뉴+한 줄 설명 유지, 사용자 셸은 헤더 탭(전기/조명/철물)+푸터
- 프로토타입의 더미 판매는 DB에 `source=DEMO` 주문으로 시드(오늘은 현재 시각 이전만). 매출은 `state=DONE` 주문의 `doneAt` 날짜 기준 + DEMO 판매
- 판매 캘린더 날짜 목록: 해당 날짜 배송 완료(DEMO 포함) + 그 날 주문된 실제 주문 전체. 요약(건수/매출)은 배송 완료분만
- 모든 API DTO는 camelCase JSON. 상태는 한국어 라벨 문자열로 주고받음
- 프론트 Access 토큰은 Zustand 메모리에만 보관(localStorage 금지), 새로고침 시 refresh 쿠키로 복원. 장바구니는 localStorage(프로토타입과 동일, 체크아웃 시 서버 재고 검증)
- 채팅/추천/예측은 AI 서버 미가동·오류 시에도 각각 결정적 폴백으로 동작(Java 예측 폴백, 카테고리 인기 추천 폴백, 상품 데이터 기반 챗봇 폴백)
- 임베딩은 외부 임베딩 모델 없이 해시 n-gram(384차원) 사용, Chroma 1.5.9 PersistentClient 저장소는 `python-ai/data/chroma`
- RAG 검색은 벡터 코사인 0.7 + 한국어 어휘 겹침 0.6 하이브리드, 임계값 0.22. 근거 없으면 "MD 문서에서 찾지 못했어요. 문의로 남겨주세요."
- 챗봇 응답은 한글 전용(한자·중국어 금지): 시스템 프롬프트 규칙 8에 명시하고, `_clean_answer`에서 한자(U+3400~U+9FFF, U+F900~U+FAFF)와 중국어 문장부호를 제거. 한글이 하나도 남지 않으면 추출식 폴백으로 대체
- 에이전트 응답도 한글만 사용하고 한자를 쓰지 않는다

## 서버 규칙 (반드시 유지)
- 재고 변경은 Spring `StockService`만 수행, `stock_movements` 항상 기록, 재고 음수 금지, 동시 주문은 상품 id 오름차순 비관적 락
- 주문: 접수 → 준비 중 → 배송 중 → 배송 완료 / 환불요청 → 환불완료. 배송 완료 시 `doneAt` 기록, 환불완료/취소 시 재고 복원 + 판매량 차감(1회만)
- 해결됨 처리는 고객(작성자)만 가능(관리자 403)
- 리뷰: 본인 주문 + 배송 완료 + 주문 포함 상품만 작성 가능. 의견/리뷰 삭제는 소프트 삭제(`active=false`)
- 회원 비활성화 시 해당 회원 refresh 토큰 전부 revoke, 로그인 차단. OWNER 계정 상태 변경 불가
- Refresh 토큰은 SHA-256 해시 저장, rotation, 재사용 감지 시 전체 revoke
- 문의 요약/상세의 uid는 `customerUid` 스냅샷(시드 데이터의 user04~06 포함)
- 검증 메시지는 프로토타입과 동일한 한국어 문구 사용

## 디렉터리 메모
- `spring-server/src/main/java/com/neon/server/{auth,user,product,order,purchase,inquiry,review,settings,forecast,ai,chat,security,config,common}`
- `python-ai/app/{main,config,schemas,forecast,vectorstore,rag,recommend,chatbot}.py`, `python-ai/docs/*.md`
- `nextjs-front/src/app/{login,signup,about,user/**,admin/**}`, `nextjs-front/src/components/*`, `nextjs-front/src/lib/{api,store,types,format,config,policies}.ts`
- 프로토타입 원본 `C:\workspace\neon`은 수정하지 않고 참고만 한다
