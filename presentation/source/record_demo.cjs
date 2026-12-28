/* NEON 시연 영상 녹화 — Playwright (실제 운영 빌드 :3000 + Spring :8080 + FastAPI :8001 + Ollama) */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const BASE = 'http://localhost:3000';
const API = 'http://localhost:8080/api/v1';
const RAW_DIR = path.resolve(__dirname, 'video_raw');
fs.mkdirSync(RAW_DIR, { recursive: true });
for (const f of fs.readdirSync(RAW_DIR)) if (f.endsWith('.webm')) fs.unlinkSync(path.join(RAW_DIR, f));
const LOG_FILE = path.join(__dirname, 'record_progress.log');
fs.writeFileSync(LOG_FILE, '');
const log = (m) => { const line = `[${new Date().toISOString().slice(11, 19)}] ${m}`; fs.appendFileSync(LOG_FILE, line + '\n'); console.log(line); };

async function api(pathname, { method = 'GET', token, body } = {}) {
  const res = await fetch(API + pathname, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  return { status: res.status, data };
}

const OVERLAY = `
(() => {
  if (window.top !== window) return;
  const inject = () => {
    if (document.getElementById('__cap')) return;
    const parent = document.body || document.documentElement;
    if (!parent) { setTimeout(inject, 10); return; }
    const style = document.createElement('style');
    style.textContent = '#__cur{position:fixed;left:-80px;top:-80px;width:22px;height:22px;border-radius:50%;background:rgba(232,17,35,.92);border:3px solid #fff;box-shadow:0 0 0 2px rgba(0,0,0,.35);z-index:2147483647;pointer-events:none;transform:translate(-50%,-50%);transition:left .09s linear, top .09s linear}' +
      '#__cap{position:fixed;left:50%;bottom:26px;transform:translateX(-50%);width:max-content;max-width:min(1180px,calc(100vw - 120px));background:rgba(8,8,8,.86);color:#fff;font:700 27px/1.4 "Malgun Gothic",sans-serif;padding:12px 26px;border-radius:0;z-index:2147483646;pointer-events:none;opacity:0;transition:opacity .18s;text-align:center;white-space:normal;box-shadow:0 2px 10px rgba(0,0,0,.35)}' +
      '#__cap.on{opacity:1}';
    parent.appendChild(style);
    const cur = document.createElement('div'); cur.id = '__cur'; parent.appendChild(cur);
    const cap = document.createElement('div'); cap.id = '__cap'; parent.appendChild(cap);
    window.addEventListener('mousemove', (e) => { cur.style.left = e.clientX + 'px'; cur.style.top = e.clientY + 'px'; }, true);
  };
  window.__setCap = (t) => {
    const c = document.getElementById('__cap');
    if (!c) return false;
    if (t) { c.textContent = t; c.classList.add('on'); } else { c.classList.remove('on'); }
    return true;
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', inject, { once: true });
  else inject();
})();
`;

async function cap(page, text) {
  log('CAPTION: ' + text);
  await page.waitForSelector('#__cap', { state: 'attached', timeout: 2500 }).catch(() => {});
  const ok = await page.evaluate((t) => (window.__setCap ? window.__setCap(t) : false), text).catch(() => false);
  if (!ok) log('CAPTION NOT APPLIED (overlay missing)');
}

async function clickEl(page, locator, { wait = 420, settle = 320 } = {}) {
  await locator.scrollIntoViewIfNeeded().catch(() => {});
  await page.waitForTimeout(160);
  const box = await locator.boundingBox({ timeout: 6000 }).catch((e) => { log('CLICK-ELEM fail: ' + String(e).split('\n')[0]); return null; });
  if (!box) throw new Error('no bounding box for click target');
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y, { steps: 24 });
  await page.waitForTimeout(settle);
  await page.mouse.click(x, y);
  await page.waitForTimeout(wait);
}

async function login(page, username, password) {
  log('LOGIN: ' + username);
  await page.waitForSelector('#liId', { timeout: 15000 });
  await clickEl(page, page.locator('#liId'));
  await page.keyboard.type(username, { delay: 95 });
  await clickEl(page, page.locator('#liPw'));
  await page.keyboard.type(password, { delay: 95 });
  await page.waitForTimeout(250);
  await clickEl(page, page.locator('.login-box button[type=submit]'), { wait: 900 });
  await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 15000 });
}

(async () => {
  // -------- extra reviews/opinions so the paging demo has 2 pages --------
  const setup = { token: null, reviewIds: [], opinionIds: [] };
  try {
    const lr = await api('/auth/login', { method: 'POST', body: { username: 'user01', password: 'user01' } });
    setup.token = lr.data.accessToken;
    const found = await api('/shop/products?q=' + encodeURIComponent('방수 조명 IP65') + '&size=5');
    const prod = found.data.content.find((p) => p.name === '방수 조명 IP65');
    setup.productId = prod.id;
    const orders = (await api('/shop/orders/me', { token: setup.token })).data;
    const done = orders.find((o) => o.state === '배송 완료' && o.items.some((it) => it.productId === prod.id));
    if (done) {
      for (let i = 1; i <= 6; i++) {
        const r = await api(`/shop/orders/${done.orderNo}/reviews`, { method: 'POST', token: setup.token, body: { productId: prod.id, rating: 5 - (i % 2), body: `배송이 빠르고 밝기가 좋아요 (${i})` } });
        if (r.status === 200) setup.reviewIds.push(r.data.id);
      }
    }
    for (let i = 1; i <= 6; i++) {
      const r = await api(`/shop/products/${prod.id}/opinions`, { method: 'POST', token: setup.token, body: { body: `방수 설치가 간단하고 마감이 깔끔해요 (${i})` } });
      if (r.status === 200) setup.opinionIds.push(r.data.id);
    }
    console.log('demo data ready: reviews+', setup.reviewIds.length, 'opinions+', setup.opinionIds.length);
  } catch (e) {
    console.log('setup skipped:', String(e));
  }

  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: 'ko-KR',
    recordVideo: { dir: RAW_DIR, size: { width: 1440, height: 900 } },
  });
  await context.addInitScript(OVERLAY);
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  page.setDefaultNavigationTimeout(25000);
  page.on('pageerror', (e) => log('PAGEERROR: ' + e));
  const video = page.video();
  log('recording started');
  let webmPath = null;
  try {
    // 1) intro card
    await page.goto(pathToFileURL(path.resolve(__dirname, 'video_intro.html')).href);
    await page.waitForTimeout(4600);

    // 2) guest home
    await page.goto(BASE + '/user/home');
    await page.waitForSelector('.cat-tile', { timeout: 25000 });
    await page.waitForTimeout(1200);
    await cap(page, '1. 사용자 홈 — 전체·전기·조명·철물 4개 카테고리 카드와 TOP 10 순위 (게스트 열람)');
    await page.mouse.move(720, 430, { steps: 24 });
    await page.mouse.move(330, 300, { steps: 24 });
    await page.waitForTimeout(6200);

    // 3) category
    await clickEl(page, page.locator('header .hdr-tabs a', { hasText: '조명' }), { wait: 900 });
    await page.waitForSelector('.pcard');
    await cap(page, '2. 카테고리 — 상품 8개씩 페이징, 담기·구매 버튼, 우측 TOP 10 순위 패널');
    await page.mouse.move(380, 520, { steps: 12 });
    await page.waitForTimeout(5800);

    // 4) guest buy -> login -> back to product
    await clickEl(page, page.locator('.pcard button', { hasText: '담기' }).first(), { wait: 700 });
    await page.waitForURL('**/login?next=*', { timeout: 10000 });
    await cap(page, '3. 게스트가 담기를 누르면 로그인 후 원래 상품으로 복귀');
    await page.waitForTimeout(4400);
    await login(page, 'user01', 'user01');
    await page.waitForURL('**/user/lighting', { timeout: 15000 });
    await page.waitForSelector('.pcard', { timeout: 15000 });
    await page.waitForTimeout(1000);
    await clickEl(page, page.locator('.pcard').first(), { wait: 900 });
    await page.waitForSelector('text=함께 보면 좋은 상품', { timeout: 25000 });
    await page.waitForTimeout(1300);
    await cap(page, '4. 로그인 완료 — 상품 상세 (현재 재고만 표시, 안전재고·창고 위치 비노출)');
    await page.waitForTimeout(5800);

    // 5) scroll detail to recommendations
    await page.mouse.move(720, 480, { steps: 8 });
    await page.mouse.wheel(0, 760);
    await page.waitForTimeout(1200);
    await cap(page, '5. 리뷰·의견 댓글 5개씩 페이징 · 함께 보면 좋은 상품(AI 추천 사유)');
    await page.waitForTimeout(5800);
    await page.mouse.wheel(0, -900);
    await page.waitForTimeout(1000);

    // 6) buy modal
    await clickEl(page, page.locator('.detail button', { hasText: '담기' }).first(), { wait: 700 });
    await page.waitForSelector('.modal .buy-qty');
    await cap(page, '6. 구매 모달 — 수량 −/+, 합계 갱신, 재고 초과 차단');
    await page.waitForTimeout(3800);
    await clickEl(page, page.locator('.buy-qty button').nth(1), { wait: 350 });
    await clickEl(page, page.locator('.buy-qty button').nth(1), { wait: 700 });
    await clickEl(page, page.locator('.buy-actions button', { hasText: '담기' }), { wait: 800 });
    await cap(page, '7. 장바구니 담기 완료 — 헤더 장바구니 배지에 수량 반영');
    await page.waitForTimeout(4000);

    // 7) cart -> order
    await clickEl(page, page.locator('#cartIcon'), { wait: 900 });
    await page.waitForURL('**/user/cart', { timeout: 10000 });
    await page.waitForSelector('text=선택 주문 확정', { timeout: 15000 });
    await page.waitForTimeout(1200);
    await cap(page, '8. 장바구니 — 상품별 체크박스로 선택 주문, 선택 합계 계산');
    await page.waitForTimeout(6000);
    await clickEl(page, page.locator('button', { hasText: '선택 주문 확정' }), { wait: 1100 });
    await page.waitForURL('**/user/orders', { timeout: 15000 });
    await page.waitForSelector('text=주문/배송 조회', { timeout: 10000 });
    await page.waitForTimeout(1200);
    await cap(page, '9. 주문 생성 — 주문/배송 조회에서 상태·리뷰·환불 관리');
    await page.waitForTimeout(5800);

    // 8) product with rich reviews/opinions: paging demo
    await clickEl(page, page.locator('header .hdr-tabs a', { hasText: '조명' }), { wait: 900 });
    await page.waitForSelector('.pcard');
    await page.waitForTimeout(700);
    await clickEl(page, page.locator('.pcard', { hasText: '방수 조명 IP65' }).first(), { wait: 1000 });
    await page.waitForSelector('text=리뷰 댓글 (7)', { timeout: 20000 });
    await page.waitForTimeout(1200);
    await page.mouse.move(720, 480, { steps: 8 });
    await page.mouse.wheel(0, 720);
    await page.waitForTimeout(1100);
    const revBox = page.locator('.box', { has: page.locator('h3', { hasText: '리뷰 댓글' }) });
    const opBox = page.locator('.box', { has: page.locator('h3', { hasText: '의견 댓글' }) });
    await cap(page, '10. 리뷰 댓글 5개씩 서버 페이징 (7건 → 1페이지 5건, 2페이지 2건)');
    await page.waitForTimeout(3600);
    await clickEl(page, revBox.locator('.pager button').filter({ hasText: /^2$/ }), { wait: 900 });
    await cap(page, '   리뷰 댓글 2페이지 — 나머지 2건 표시');
    await page.waitForTimeout(4000);
    await clickEl(page, opBox.locator('.pager button').filter({ hasText: /^2$/ }), { wait: 900 });
    await cap(page, '11. 의견 댓글도 5개씩 페이징 — 등록·삭제 후 개수와 페이지를 다시 반영');
    await page.waitForTimeout(4200);

    // 9) chatbot
    await clickEl(page, page.locator('header .brand-link'), { wait: 1000 });
    await page.waitForSelector('#chatFab', { timeout: 15000 });
    await page.waitForTimeout(800);
    await clickEl(page, page.locator('#chatFab'), { wait: 700 });
    await page.waitForSelector('.chat.open');
    await cap(page, '12. 챗봇 — MD 문서 7종(32청크)과 실제 상품 데이터만 근거로 답변');
    await page.waitForTimeout(3200);
    await clickEl(page, page.locator('#q'), { wait: 250 });
    await page.keyboard.type('LED 전구 9W 재고와 가격 알려줘', { delay: 110 });
    await page.waitForTimeout(450);
    await clickEl(page, page.locator('.chat form button'), { wait: 400 });
    await cap(page, '13. Ollama Qwen 답변 — 가격·재고는 상품 데이터 값, 출처 표시, 한글 전용');
    await page.waitForFunction(() => document.querySelectorAll('.chat .msgs p').length >= 3 && !document.querySelector('.chat-loading'), null, { timeout: 45000 });
    await page.waitForTimeout(5400);
    await clickEl(page, page.locator('.chat-close'), { wait: 500 });

    // 10) logout -> admin
    await clickEl(page, page.locator('#logoutBtn'), { wait: 900 });
    await page.waitForSelector('#liId', { timeout: 10000 });
    await cap(page, '14. 관리자 계정(admin / admin) 로그인');
    await page.waitForTimeout(3600);
    await login(page, 'admin', 'admin');
    await page.waitForURL('**/admin/home', { timeout: 15000 });
    await page.waitForSelector('text=오늘 매출', { timeout: 15000 });
    await page.waitForTimeout(1400);
    await cap(page, '15. 관리자 홈 — 오늘 매출·판매·발주 필요·고객문의 / 최근 판매·TOP5');
    await page.waitForTimeout(5800);

    // 11) sales calendar
    await clickEl(page, page.locator('nav a[href="/admin/sales"]'), { wait: 900 });
    await page.waitForSelector('.cal .day');
    await page.waitForTimeout(900);
    await clickEl(page, page.locator('.cal .day', { has: page.locator('b', { hasText: /^27$/ }) }), { wait: 900 });
    await page.waitForSelector('text=이전 날짜', { timeout: 10000 });
    await page.mouse.move(720, 600, { steps: 8 });
    await page.mouse.wheel(0, 240);
    await page.waitForTimeout(1000);
    await cap(page, '16. 판매 캘린더 — 날짜별 상태 건수·매출, 날짜 클릭 시 해당 날짜 판매 관리');
    await page.waitForTimeout(5800);

    // 12) orders (전체발주 / 선택발주)
    await clickEl(page, page.locator('nav a[href="/admin/orders"]'), { wait: 900 });
    await page.waitForSelector('button:has-text("전체발주")');
    await page.waitForTimeout(1100);
    await cap(page, '17. 발주 — 재고부족·수요예측부족 후보와 추천 발주량 (전체발주 / 선택발주)');
    await page.waitForTimeout(5200);
    await clickEl(page, page.locator('tbody tr').first().locator('input[type=checkbox]'), { wait: 500 });
    await clickEl(page, page.locator('button', { hasText: '선택발주' }), { wait: 900 });
    await page.waitForTimeout(1500);
    await cap(page, '18. 선택발주 완료 — 발주 기록 생성과 동시에 재고에 반영');
    await page.waitForTimeout(5200);

    // 13) inventory + movements
    await clickEl(page, page.locator('nav a[href="/admin/inventory"]'), { wait: 900 });
    await page.waitForSelector('text=재고 변동 이력');
    await page.waitForTimeout(1000);
    await cap(page, '19. 재고 — 부족 우선 정렬, −/입력/+ 후 확인·적용');
    await page.waitForTimeout(4800);
    await clickEl(page, page.locator('button', { hasText: '재고 변동 이력' }), { wait: 900 });
    await page.waitForSelector('text=모든 재고 변동은 거래 단위로 기록됩니다');
    await page.waitForTimeout(1000);
    await cap(page, '20. 재고 변동 이력 — 초기·판매·환불·입고·수동조정을 거래 단위로 기록');
    await page.waitForTimeout(5400);

    // 14) settings
    await clickEl(page, page.locator('nav a[href="/admin/settings"]'), { wait: 900 });
    await page.waitForSelector('text=회원 관리');
    await page.waitForTimeout(1000);
    await cap(page, '21. 설정 — 발주 추천 ON/OFF, 기본 안전재고, 회원 관리·데이터 초기화');
    await page.waitForTimeout(5400);

    // 15) outro
    await page.goto(pathToFileURL(path.resolve(__dirname, 'video_outro.html')).href);
    await page.waitForTimeout(4800);
  } catch (e) {
    log('RECORD ERROR: ' + String(e).split('\n').slice(0, 4).join(' | '));
  } finally {
    log('closing context');
    try {
      await context.close();
    } catch {}
    try {
      webmPath = await video.path();
    } catch (e) {
      console.error('video path error', e);
    }
    await browser.close();
  }

  // cleanup demo-only reviews/opinions
  try {
    if (setup.token) {
      for (const rid of setup.reviewIds) await api(`/shop/reviews/${rid}`, { method: 'DELETE', token: setup.token });
      for (const oid of setup.opinionIds) await api(`/shop/opinions/${oid}`, { method: 'DELETE', token: setup.token });
      console.log('demo data cleaned: reviews', setup.reviewIds.length, 'opinions', setup.opinionIds.length);
    }
  } catch (e) {
    console.log('cleanup skipped:', String(e));
  }
  log('RAW_VIDEO=' + webmPath);
  if (webmPath && fs.existsSync(webmPath)) {
    const dest = path.join(RAW_DIR, 'demo_raw.webm');
    if (path.resolve(webmPath) !== path.resolve(dest)) fs.copyFileSync(webmPath, dest);
    console.log('copied to', dest, fs.statSync(dest).size, 'bytes');
  }
})();
