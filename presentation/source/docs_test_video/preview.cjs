/* docs_test_video 페이지 뷰별 미리보기 캡처 */
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

const OUT = path.resolve(__dirname, 'preview');
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 }, locale: 'ko-KR' })).newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text()); });
  await page.goto(pathToFileURL(path.join(__dirname, 'index.html')).href);
  await page.waitForTimeout(600);
  const views = ['map', 'readme', 'agents', 'aidocs', 'build', 'api', 'e2e', 'summary'];
  for (const v of views) {
    await page.evaluate((vv) => window.__docsShow(vv), v);
    await page.waitForTimeout(v === 'build' ? 7200 : 3200);
    await page.screenshot({ path: path.join(OUT, `${v}.png`) });
    const info = await page.evaluate(() => {
      const m = document.getElementById('main');
      const v = document.querySelector('.view.on');
      return { scrollH: m.scrollHeight, clientH: m.clientHeight, viewH: v.getBoundingClientRect().height, viewW: v.getBoundingClientRect().width };
    });
    console.log(v, JSON.stringify(info));
  }
  await browser.close();
})();
