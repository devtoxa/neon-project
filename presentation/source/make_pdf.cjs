/* slides.html → NEON_프로젝트_발표.pdf (Chromium print to PDF) */
const { chromium } = require('playwright');
const path = require('path');
const { pathToFileURL } = require('url');

(async () => {
  const html = path.resolve(__dirname, 'slides.html');
  const out = path.resolve(__dirname, '..', 'NEON_프로젝트_발표.pdf');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto(pathToFileURL(html).href, { waitUntil: 'load' });
  await page.evaluate(async () => {
    const imgs = Array.from(document.images);
    await Promise.all(imgs.map((img) => (img.complete ? Promise.resolve() : new Promise((res) => { img.onload = img.onerror = res; }))));
    await document.fonts.ready;
  });
  await page.waitForTimeout(500);
  const slides = await page.locator('.slide').count();
  await page.pdf({
    path: out,
    width: '1280px',
    height: '720px',
    printBackground: true,
    margin: { top: 0, right: 0, bottom: 0, left: 0 },
    preferCSSPageSize: true,
  });
  await browser.close();
  console.log('PDF saved:', out, 'slides:', slides);
})();
