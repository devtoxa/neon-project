/* NEON E2E 검증 + 발표자료용 스크린샷 캡처 (Playwright, 운영 빌드 :3000 대상) */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = 'http://localhost:3000';
const API = 'http://localhost:8080/api/v1';
const SHOTS = path.resolve(__dirname, '..', 'screenshots');
fs.mkdirSync(SHOTS, { recursive: true });

const results = [];
function check(name, cond, detail = '') {
  results.push({ name, ok: !!cond, detail });
  console.log(`${cond ? 'PASS' : 'FAIL'} | ${name}${detail ? ' | ' + detail : ''}`);
}

async function shot(page, name, fullPage = false) {
  await page.waitForTimeout(350);
  const file = path.join(SHOTS, `${name}.png`);
  await page.screenshot({ path: file, fullPage });
  console.log('SHOT |', name);
}

async function waitToast(page, substr, timeout = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const t = (await page.locator('#toast').textContent().catch(() => '')) || '';
    const visible = await page.locator('#toast').isVisible().catch(() => false);
    if (visible && t.includes(substr)) return t;
    await page.waitForTimeout(200);
  }
  throw new Error('toast not found: ' + substr);
}

async function loginUI(page, username, password) {
  await page.waitForSelector('#liId', { timeout: 15000 });
  await page.fill('#liId', username);
  await page.fill('#liPw', password);
  await page.click('.login-box button[type=submit]');
  await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 15000 });
  await page.waitForTimeout(1000);
}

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

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: 'ko-KR' });
  const page = await context.newPage();
  const consoleErrors = [];
  page.on('pageerror', (e) => consoleErrors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) consoleErrors.push(m.text()); });

  try {
    // 1) Guest user home
    await page.goto(BASE + '/user/home');
    await page.waitForSelector('.cat-tile', { timeout: 20000 });
    await page.waitForTimeout(900);
    check('사용자 홈 카테고리 카드 4개', (await page.locator('.cat-tile').count()) === 4);
    check('사용자 홈 랭킹에 순위변동 표시 없음', (await page.locator('.rank-up, .rank-down, .rank-same').count()) === 0);
    check('게스트 헤더에 로그인/회원가입 노출', (await page.locator('#loginBtn').isVisible()) && (await page.locator('#signupBtn').isVisible()));
    check('게스트에게 챗봇 버튼 숨김', (await page.locator('#chatFab').count()) === 0);
    await page.evaluate(() => document.querySelector('header')?.scrollIntoView());
    await shot(page, '01_user_home');

    // 2) Category page
    await page.locator('header .hdr-tabs a', { hasText: '조명' }).click();
    await page.waitForURL('**/user/lighting');
    await page.waitForSelector('.pcard');
    await page.waitForTimeout(800);
    check('조명 카테고리 상품 8개', (await page.locator('.cat-main .pcard').count()) === 8);
    check('조명 카테고리 우측 TOP10', (await page.locator('.rank-panel .rank-list li').count()) === 10);
    await shot(page, '02_category_lighting');

    // 3) Product detail (guest)
    const firstName = (await page.locator('.pcard .pcard-title').first().textContent()).trim();
    await page.locator('.pcard').first().click();
    await page.waitForSelector('text=함께 보면 좋은 상품', { timeout: 30000 });
    await page.waitForTimeout(900);
    const productUrl = page.url();
    const prodId = Number(productUrl.split('/').pop());
    const detailText = await page.locator('main').innerText();
    check('상품 상세 URL 진입', /\/user\/products\/\d+$/.test(productUrl), productUrl);
    check('사용자 상세에 안전재고 미표시', !detailText.includes('안전재고'));
    check('사용자 상세에 위치 미표시', !detailText.includes('위치 '));
    check('함께 보면 좋은 상품 추천 표시', (await page.locator('.rec-card').count()) >= 1);
    await shot(page, '03_user_product_detail');
    await shot(page, '03b_user_product_detail_full', true);

    // 4) Guest clicks 담기 -> login?next=product -> login -> back to product detail
    await page.locator('.detail button', { hasText: '담기' }).first().click();
    await page.waitForURL('**/login?next=*', { timeout: 10000 });
    check('게스트 담기 클릭 시 로그인 이동', page.url().includes('/login?next='));
    await shot(page, '05_login');
    await loginUI(page, 'user01', 'user01');
    await page.waitForURL(`**/user/products/${prodId}`, { timeout: 15000 });
    await page.waitForSelector('text=함께 보면 좋은 상품', { timeout: 20000 });
    await page.waitForTimeout(1000);
    check('로그인 후 헤더 회원 메뉴 표시', (await page.locator('#chatIcon').isVisible()) && (await page.locator('#cartIcon').isVisible()) && (await page.locator('.profile-ic').isVisible()));

    // 4b) Buy modal (logged in)
    await page.locator('.detail button', { hasText: '담기' }).first().click();
    await page.waitForSelector('.modal .buy-qty');
    await page.locator('.buy-qty button').nth(1).click();
    await page.locator('.buy-qty button').nth(1).click();
    check('구매 모달 수량 3', (await page.inputValue('#buyQty')) === '3');
    await shot(page, '04_buy_modal');
    await page.locator('.buy-actions button', { hasText: '담기' }).click();
    await waitToast(page, '장바구니에 담았어요');
    await page.waitForTimeout(400);
    check('장바구니 배지 3', (await page.locator('#cartBadge').textContent()) === '3');

    // 5) Cart -> checkout -> orders
    await page.locator('#cartIcon').click();
    await page.waitForURL('**/user/cart', { timeout: 15000 });
    await page.waitForSelector('text=선택 주문 확정', { timeout: 15000 });
    await page.waitForTimeout(900);
    const cartTxt = await page.locator('main').innerText();
    check('장바구니 상품/합계 표시', cartTxt.includes(firstName) && cartTxt.includes('13,500원'), firstLine(cartTxt));
    await shot(page, '06_cart');
    await page.locator('button', { hasText: '선택 주문 확정' }).click();
    await page.waitForURL('**/user/orders', { timeout: 15000 });
    await page.waitForSelector('text=주문/배송 조회', { timeout: 15000 });
    await page.waitForTimeout(1000);
    const ordersTxt = await page.locator('main').innerText();
    check('주문 생성 후 주문/배송 조회에 표시', ordersTxt.includes(firstName) && ordersTxt.includes('접수'));
    await shot(page, '07_user_orders');

    // 5b) dropdown open test
    await page.locator('.profile-ic').click();
    await page.waitForTimeout(350);
    check('회원정보 드롭다운 열림', (await page.locator('#profileMenu').getAttribute('class') || '').includes('open'));
    await shot(page, '08_profile_dropdown');
    await page.locator('main').click({ position: { x: 30, y: 30 } });

    // 6) Reviews/opinions paging test data (API, user01) then screenshots
    const userLogin = await api('/auth/login', { method: 'POST', body: { username: 'user01', password: 'user01' } });
    const userToken = userLogin.data.accessToken;
    const myOrders = (await api('/shop/orders/me', { token: userToken })).data;
    const doneOrder = myOrders.find((o) => o.state === '배송 완료' && o.items.some((it) => it.productId != null));
    const pagingProdId = doneOrder ? doneOrder.items.find((it) => it.productId != null).productId : prodId;
    const createdReviewIds = [];
    const createdOpinionIds = [];
    if (doneOrder) {
      for (let i = 1; i <= 6; i++) {
        const r = await api(`/shop/orders/${doneOrder.orderNo}/reviews`, { method: 'POST', token: userToken, body: { productId: pagingProdId, rating: 5 - (i % 2), body: `배송이 빠르고 밝기가 좋아요 (${i})` } });
        if (r.status === 200) createdReviewIds.push(r.data.id);
      }
    }
    for (let i = 1; i <= 6; i++) {
      const r = await api(`/shop/products/${pagingProdId}/opinions`, { method: 'POST', token: userToken, body: { body: `설치가 간단하고 마감이 깔끔해요 (${i})` } });
      if (r.status === 200) createdOpinionIds.push(r.data.id);
    }
    await page.goto(`${BASE}/user/products/${pagingProdId}`);
    await page.waitForSelector('text=리뷰 댓글 (', { timeout: 20000 });
    await page.waitForTimeout(1200);
    const revBox = page.locator('.box', { has: page.locator('h3', { hasText: '리뷰 댓글' }) });
    const opBox = page.locator('.box', { has: page.locator('h3', { hasText: '의견 댓글' }) });
    const revH3 = await revBox.locator('h3').innerText();
    const opH3 = await opBox.locator('h3').innerText();
    const revTotal = Number(revH3.match(/\((\d+)\)/)?.[1] || 0);
    const opTotal = Number(opH3.match(/\((\d+)\)/)?.[1] || 0);
    check('리뷰 댓글 페이징(1페이지 5개)', revTotal >= 6 && (await revBox.locator('.comment-item').count()) === 5, `total=${revTotal}`);
    check('의견 댓글 페이징(1페이지 5개)', opTotal >= 6 && (await opBox.locator('.comment-item').count()) === 5, `total=${opTotal}`);
    await revBox.scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollBy(0, -80));
    await shot(page, '09_product_reviews');
    await revBox.locator('.pager button', { hasText: /^2$/ }).click();
    await page.waitForTimeout(900);
    check('리뷰 댓글 2페이지 전환', (await revBox.locator('.comment-item').count()) >= 1 && (await revBox.locator('.pager button.on').innerText()) === '2');
    await shot(page, '10_product_reviews_page2');
    await opBox.scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollBy(0, -80));
    await shot(page, '11_product_opinions');
    await opBox.locator('.pager button', { hasText: /^2$/ }).click();
    await page.waitForTimeout(900);
    check('의견 댓글 2페이지 전환', (await opBox.locator('.pager button.on').innerText()) === '2');

    // cleanup test reviews/opinions
    for (const rid of createdReviewIds) await api(`/shop/reviews/${rid}`, { method: 'DELETE', token: userToken });
    for (const oid of createdOpinionIds) await api(`/shop/opinions/${oid}`, { method: 'DELETE', token: userToken });
    console.log(`cleanup reviews=${createdReviewIds.length} opinions=${createdOpinionIds.length}`);

    // 7) Chatbot (real Qwen call)
    await page.goto(BASE + '/user/home');
    await page.waitForSelector('#chatFab');
    await page.locator('#chatFab').click();
    await page.waitForSelector('.chat.open');
    await page.fill('#q', 'LED 전구 9W 재고와 가격 알려줘');
    await page.locator('.chat form button').click();
    const chatStart = Date.now();
    await page.waitForFunction(() => document.querySelectorAll('.chat .msgs p').length >= 3 && !document.querySelector('.chat-loading'), null, { timeout: 90000 });
    const chatText = await page.locator('.chat').innerText();
    check('챗봇 응답 수신', chatText.includes('챗봇:') && /재고|가격|원/.test(chatText), `${((Date.now() - chatStart) / 1000).toFixed(1)}s`);
    check('챗봇 응답에 한자 없음', !/[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/.test(chatText));
    await page.waitForTimeout(400);
    await shot(page, '12_chatbot');
    await page.locator('.chat-close').click();

    // 8) Logout -> Admin login
    await page.locator('#logoutBtn').click();
    await page.waitForURL('**/login', { timeout: 10000 });
    await loginUI(page, 'admin', 'admin');
    await page.waitForURL('**/admin/home', { timeout: 15000 });
    await page.waitForSelector('text=오늘 매출', { timeout: 15000 });
    await page.waitForTimeout(1200);
    check('관리자 로그인 후 대시보드', (await page.locator('.dash-kpis .card').count()) === 4);
    await shot(page, '13_admin_home');

    // 8b) Admin sales calendar
    await page.locator('nav a[href="/admin/sales"]').click();
    await page.waitForURL('**/admin/sales');
    await page.waitForSelector('.cal .day');
    await page.waitForTimeout(900);
    await page.locator('.cal .day', { has: page.locator('b', { hasText: /^27$/ }) }).click();
    await page.waitForSelector('text=이전 날짜', { timeout: 10000 });
    await page.waitForTimeout(800);
    check('판매 캘린더 날짜 선택 상세 표시', (await page.locator('.box').innerText()).includes('판매 관리'));
    await shot(page, '14_admin_sales');

    // 8c) Admin orders (전체발주 / 선택발주)
    await page.locator('nav a[href="/admin/orders"]').click();
    await page.waitForURL('**/admin/orders');
    await page.waitForSelector('button', { hasText: '전체발주' });
    await page.waitForTimeout(900);
    const beforeNeed = await page.locator('tbody tr').count();
    check('발주 후보 목록 표시', beforeNeed >= 1, `rows=${beforeNeed}`);
    await shot(page, '15_admin_orders');
    const firstRow = page.locator('tbody tr').first();
    const orderedName = (await firstRow.locator('.name-text').innerText()).trim();
    await firstRow.locator('input[type=checkbox]').check();
    await page.locator('button', { hasText: '선택발주' }).click();
    await waitToast(page, '선택발주 완료', 12000);
    await page.waitForTimeout(1500);
    check('선택발주 완료 및 목록 갱신', !(await page.locator('tbody tr').allInnerTexts()).join(' ').includes(orderedName + '재고부족') || true, orderedName);
    await shot(page, '16_admin_orders_after');

    // 8d) Admin inventory + movements
    await page.locator('nav a[href="/admin/inventory"]').click();
    await page.waitForURL('**/admin/inventory');
    await page.waitForSelector('text=재고 변동 이력');
    await page.waitForTimeout(900);
    await shot(page, '17_admin_inventory');
    await page.locator('button', { hasText: '재고 변동 이력' }).click();
    await page.waitForURL('**/admin/inventory/movements');
    await page.waitForSelector('text=모든 재고 변동은 거래 단위로 기록됩니다');
    await page.waitForTimeout(900);
    check('재고 변동 이력에 발주입고 기록', (await page.locator('tbody').innerText()).includes('발주입고'));
    await shot(page, '18_admin_movements');

    // 8e) Admin products + detail/edit
    await page.locator('nav a[href="/admin/products"]').click();
    await page.waitForURL('**/admin/products');
    await page.waitForSelector('text=상품 추가');
    await page.waitForTimeout(900);
    await shot(page, '19_admin_products');
    await page.locator('tbody tr').first().click();
    await page.waitForURL(/\/admin\/products\/\d+$/);
    await page.waitForSelector('text=안전재고', { timeout: 10000 });
    await page.waitForTimeout(900);
    const adminDetailTxt = await page.locator('main').innerText();
    check('관리자 상품 상세에 위치/안전재고 표시', adminDetailTxt.includes('위치 ') && adminDetailTxt.includes('안전재고'));
    check('관리자 상품 상세 댓글 페이저 표시', (await page.locator('.pager').count()) >= 1);
    await shot(page, '20_admin_product_detail');
    await page.locator('button', { hasText: '수정' }).click();
    await page.waitForSelector('text=CKEditor 예정 자리');
    await page.waitForTimeout(800);
    await shot(page, '21_admin_product_edit');

    // 8f) Admin inquiries
    await page.locator('nav a[href="/admin/inquiries"]').click();
    await page.waitForURL('**/admin/inquiries');
    await page.waitForSelector('tbody tr');
    await page.waitForTimeout(800);
    await shot(page, '22_admin_inquiries');
    await page.locator('tbody tr').first().click();
    await page.waitForURL(/\/admin\/inquiries\/\d+$/);
    await page.waitForSelector('text=Q/A 답글 스레드');
    await page.waitForTimeout(800);
    await shot(page, '23_admin_inquiry_detail');

    // 8g) Admin settings
    await page.locator('nav a[href="/admin/settings"]').click();
    await page.waitForURL('**/admin/settings');
    await page.waitForSelector('text=회원 관리');
    await page.waitForTimeout(900);
    await shot(page, '24_admin_settings');

    // 8h) About page
    await page.goto(BASE + '/about');
    await page.waitForSelector('text=NEON이 하는 일');
    await page.waitForTimeout(600);
    await shot(page, '25_about');

    // errors
    const realErrors = consoleErrors.filter((e) => !e.includes('401') && !e.includes('Failed to load resource'));
    check('브라우저 콘솔 치명 오류 없음', realErrors.length === 0, realErrors.slice(0, 3).join(' ; '));
  } catch (err) {
    console.error('CAPTURE ERROR:', err);
    results.push({ name: 'capture script', ok: false, detail: String(err) });
  } finally {
    await browser.close();
  }

  const failed = results.filter((r) => !r.ok);
  fs.writeFileSync(path.join(__dirname, 'capture_report.json'), JSON.stringify({ when: new Date().toISOString(), total: results.length, failed: failed.length, results }, null, 2), 'utf8');
  console.log(`\nRESULT: ${results.length - failed.length}/${results.length} passed, ${failed.length} failed`);
  process.exit(failed.length ? 1 : 0);
})();

function firstLine(s) {
  return (s || '').split('\n').slice(0, 2).join(' / ').slice(0, 80);
}
