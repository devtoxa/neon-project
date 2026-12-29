/* 자동발주 ON 상태 화면 캡처 — 설정 토글 ON + /admin/orders 잠금 안내 */
const { chromium } = require('playwright');
const path = require('path');

const BASE = 'http://localhost:3000';
const SHOTS = path.resolve(__dirname, '..', 'screenshots');

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: 'ko-KR' });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  try {
    await page.goto(BASE + '/login');
    await page.waitForSelector('#liId');
    await page.fill('#liId', 'admin');
    await page.fill('#liPw', 'admin');
    await page.click('.login-box button[type=submit]');
    await page.waitForURL('**/admin/home');
    await page.waitForSelector('text=오늘 매출');
    await page.waitForSelector('nav a[href="/admin/orders"]', { timeout: 15000 });

    // 설정 → 자동발주 ON
    await page.click('nav a[href="/admin/settings"]');
    await page.waitForURL('**/admin/settings');
    await page.waitForSelector('text=회원 관리');
    await page.waitForTimeout(700);
    const autoRow = page.locator('p', { hasText: '자동발주' }).filter({ has: page.locator('button') }).first();
    const before = (await autoRow.locator('button').innerText()).trim();
    if (before !== 'ON') {
      await autoRow.locator('button').click();
      await page.waitForFunction(() => {
        const p = [...document.querySelectorAll('main p')].find((el) => el.textContent.includes('자동발주') && el.querySelector('button'));
        return p && p.querySelector('button').textContent.trim() === 'ON';
      });
    }
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(SHOTS, '26_admin_settings_auto_on.png') });
    console.log('SHOT | 26_admin_settings_auto_on (before=' + before + ')');

    // 발주 탭이 회색 처리된 상태에서 /admin/orders 직접 접근
    await page.evaluate(() => window.scrollTo(0, 0));
    const lockedMenu = await page.evaluate(() => !!document.querySelector('nav span.item.disabled'));
    await page.goto(BASE + '/admin/orders');
    await page.waitForSelector('#autoOrderLocked', { timeout: 15000 });
    await page.waitForTimeout(900);
    const detail = await page.evaluate(() => ({
      locked: !!document.querySelector('#autoOrderLocked'),
      sidebarDisabled: !!document.querySelector('nav span.item.disabled'),
      hasOrderButton: [...document.querySelectorAll('button')].some((b) => b.textContent.includes('전체발주')),
      rows: document.querySelectorAll('tbody tr').length,
      text: document.querySelector('#autoOrderLocked')?.innerText.replace(/\n+/g, ' | ').slice(0, 160),
    }));
    await page.screenshot({ path: path.join(SHOTS, '27_admin_orders_locked.png') });
    console.log('SHOT | 27_admin_orders_locked | lockedMenu(settings)=' + lockedMenu + ' ' + JSON.stringify(detail));

    // 설정에서 OFF로 복구
    await page.goto(BASE + '/admin/settings');
    await page.waitForSelector('text=회원 관리');
    await page.waitForTimeout(500);
    const row2 = page.locator('p', { hasText: '자동발주' }).filter({ has: page.locator('button') }).first();
    if ((await row2.locator('button').innerText()).trim() !== 'OFF') {
      await row2.locator('button').click();
      await page.waitForFunction(() => {
        const p = [...document.querySelectorAll('main p')].find((el) => el.textContent.includes('자동발주') && el.querySelector('button'));
        return p && p.querySelector('button').textContent.trim() === 'OFF';
      });
    }
    await page.waitForTimeout(500);
    const restored = await page.evaluate(() => !!document.querySelector('nav a[href="/admin/orders"]'));
    console.log('RESTORED autoOrder=OFF, orders link=' + restored);
  } catch (e) {
    console.log('ERROR:', String(e).split('\n').slice(0, 2).join(' | '));
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
