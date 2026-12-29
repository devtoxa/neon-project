/* manifest.json의 HTML 작업들을 Chromium PDF로 출력한다 (A4, 머리말 없음, 꼬리말 문서명·쪽번호). */
const { chromium } = require('playwright');
const fs = require('fs');
const { pathToFileURL } = require('url');

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function footerTemplate(left, mode) {
  const right = mode === 'combined'
    ? 'p. <span class="pageNumber"></span>'
    : '<span class="pageNumber"></span> / <span class="totalPages"></span>';
  return `<div style="width:100%;box-sizing:border-box;padding:0 15mm;font-family:'Malgun Gothic','맑은 고딕',sans-serif;font-size:7.5px;color:#8a8a8a;">
    <div style="display:flex;justify-content:space-between;align-items:center;border-top:0.6px solid #d0d0d0;padding-top:4px;">
      <span style="letter-spacing:.2px;">${esc(left)}</span>
      <span style="font-family:Consolas,'Courier New',monospace;">${right}</span>
    </div>
  </div>`;
}

(async () => {
  const manifestPath = process.argv[2];
  if (!manifestPath) { console.error('usage: node print_pdf.cjs <manifest.json>'); process.exit(2); }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const browser = await chromium.launch();
  try {
    for (const job of manifest.jobs) {
      const page = await browser.newPage();
      page.on('pageerror', (e) => console.error('PAGEERROR', job.out, e.message));
      await page.goto(pathToFileURL(job.html).href, { waitUntil: 'load' });
      await page.evaluate(async () => { await document.fonts.ready; });
      await page.waitForTimeout(120);
      await page.pdf({
        path: job.out,
        format: 'A4',
        landscape: !!job.landscape,
        printBackground: true,
        displayHeaderFooter: true,
        headerTemplate: '<span></span>',
        footerTemplate: footerTemplate(job.footerLeft || '', job.footerMode || 'doc'),
        margin: { top: '16mm', bottom: '19mm', left: '15mm', right: '15mm' },
        outline: true,
        tagged: true,
        preferCSSPageSize: false,
      });
      await page.close();
      console.log('PDF |', job.out);
    }
  } finally {
    await browser.close();
  }
})();
