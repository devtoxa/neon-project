/* NEON 문서 정리 & 테스트 영상 녹화 — docs_test_video 페이지를 Playwright로 천천히 훑으며 자막을 입힌다. */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const HERE = __dirname;
const INDEX_URL = pathToFileURL(path.join(HERE, 'index.html')).href;
const INTRO_URL = pathToFileURL(path.join(HERE, 'intro.html')).href;
const OUTRO_URL = pathToFileURL(path.join(HERE, 'outro.html')).href;
const RAW_DIR = path.join(HERE, 'raw');
const DRY = process.argv.includes('--dry');
const TOTAL = 40;

fs.mkdirSync(RAW_DIR, { recursive: true });
if (!DRY) for (const f of fs.readdirSync(RAW_DIR)) if (f.endsWith('.webm')) fs.unlinkSync(path.join(RAW_DIR, f));

const OVERLAY = `
(() => {
  if (window.top !== window) return;
  const inject = () => {
    if (document.getElementById('__cap')) return;
    const parent = document.body || document.documentElement;
    if (!parent) { setTimeout(inject, 10); return; }
    const style = document.createElement('style');
    style.textContent =
      '#__cur{position:fixed;left:-80px;top:-80px;width:22px;height:22px;border-radius:50%;background:rgba(232,17,35,.92);border:3px solid #fff;box-shadow:0 0 0 2px rgba(0,0,0,.35);z-index:2147483647;pointer-events:none;transform:translate(-50%,-50%);transition:left .08s linear, top .08s linear}' +
      '#__cap{position:fixed;left:50%;bottom:30px;transform:translateX(-50%) translateY(10px);max-width:1580px;width:max-content;background:rgba(8,8,8,.91);color:#fff;padding:13px 28px 14px 20px;border-left:5px solid #1a7f37;z-index:2147483646;pointer-events:none;opacity:0;transition:opacity .22s, transform .22s;display:flex;gap:14px;align-items:flex-start;box-shadow:0 4px 18px rgba(0,0,0,.38)}' +
      '#__cap.on{opacity:1;transform:translateX(-50%) translateY(0)}' +
      '#__cap .no{font:700 15px/1.95 Consolas,"Courier New",monospace;color:#9aa4ae;letter-spacing:.5px;flex:none;padding-top:2px}' +
      '#__cap .tx{font:600 28px/1.45 "Malgun Gothic","맑은 고딕",sans-serif;letter-spacing:-.2px;white-space:normal;text-align:left}' +
      '#__hl{position:fixed;display:none;border:3px solid #e81123;background:rgba(232,17,35,.055);box-shadow:0 0 0 3px rgba(232,17,35,.14);z-index:2147483644;pointer-events:none;transition:left .25s, top .25s, width .25s, height .25s}';
    parent.appendChild(style);
    const cur = document.createElement('div'); cur.id = '__cur'; parent.appendChild(cur);
    const cap = document.createElement('div'); cap.id = '__cap';
    cap.innerHTML = '<span class="no"></span><span class="tx"></span>';
    parent.appendChild(cap);
    const hl = document.createElement('div'); hl.id = '__hl'; parent.appendChild(hl);
    window.addEventListener('mousemove', (e) => { cur.style.left = e.clientX + 'px'; cur.style.top = e.clientY + 'px'; }, true);
    const setBox = (el) => {
      const h = document.getElementById('__hl');
      if (!h || !el) return false;
      const r = el.getBoundingClientRect();
      h.style.display = 'block';
      h.style.left = (r.left - 8) + 'px';
      h.style.top = (r.top - 5) + 'px';
      h.style.width = (r.width + 16) + 'px';
      h.style.height = (r.height + 10) + 'px';
      return true;
    };
    window.__hlSelector = (sel, nth) => setBox(document.querySelectorAll(sel)[nth || 0]);
    window.__hlText = (find) => {
      const view = document.querySelector('.view.on') || document.body;
      const w = document.createTreeWalker(view, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = w.nextNode())) {
        if (n.nodeValue.includes(find) && n.parentElement) {
          const el = n.parentElement.closest('li, p, tr') || n.parentElement;
          return setBox(el);
        }
      }
      return false;
    };
    window.__hlClear = () => {
      const h = document.getElementById('__hl');
      if (h) h.style.display = 'none';
    };
  };
  window.__setCap = (no, text, total) => {
    const c = document.getElementById('__cap');
    if (!c) return false;
    if (text) {
      c.querySelector('.no').textContent = String(no).padStart(2, '0') + ' / ' + total;
      c.querySelector('.tx').textContent = text;
      c.classList.add('on');
    } else {
      c.classList.remove('on');
    }
    return true;
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', inject, { once: true });
  else inject();
})();
`;

const MAP = [
  { text: '문서 지도입니다. 왼쪽은 프로젝트 구조, 오른쪽은 문서 다섯 종류의 역할입니다.', hold: 5800, points: ['.tree-card', '.dcard@0', '.dcard@1'] },
  { text: 'README는 실행 안내, AGENTS는 결정과 규칙, .env.example은 비밀값을 분리한 환경 변수 예시입니다.', hold: 6200, points: ['.dcard@0', '.dcard@1', '.dcard@2'] },
  { text: 'python-ai/docs 7종은 챗봇의 RAG 근거 문서이고, storyboard.md는 시연 영상의 장면별 대본입니다.', hold: 6200, points: ['.dcard@3', '.dcard@4', '.fcard@0', '.fcard@1'] },
];

const README = [
  { find: null, text: 'README.md입니다. 개요와 구조, 실행 방법, 화면 구성, API를 한 문서에 정리했습니다.', hold: 5600 },
  { find: '1. 준비물', kind: 'heading', offset: 18, text: '1장 준비물입니다. JDK 25, Python 3.12, Node.js 24, MySQL 8.0, Ollama 다섯 가지 도구를 적었습니다.', hold: 6200 },
  { find: '환경 변수', kind: 'heading', offset: 18, text: '환경 변수는 코드가 아니라 루트 .env에만 둡니다. .env.example은 값만 지운 예시입니다.', hold: 6000 },
  { find: '2. 실행', kind: 'heading', offset: 18, text: '2장 실행입니다. python-ai 8001, spring-server 8080, nextjs-front 3000을 차례로 띄웁니다.', hold: 6200 },
  { find: '데모 계정', kind: 'heading', offset: 18, text: '데모 계정은 관리자 admin/admin, 사용자 user01부터 user03까지입니다.', hold: 5600 },
  { find: '3. 화면 구성', kind: 'heading', offset: 18, text: '3장 화면 구성입니다. 사용자는 홈, 카테고리, 상품 상세, 장바구니, 주문, 문의, 프로필을 씁니다.', hold: 6200 },
  { find: '관리자', kind: 'heading-exact', offset: 18, text: '관리자는 홈, 판매 캘린더, 상품, 재고, 발주, 문의, 설정 일곱 메뉴입니다.', hold: 5800 },
  { find: '화면 규칙', kind: 'heading', offset: 18, text: '화면 규칙입니다. 사용자 화면에는 안전재고와 창고 위치를 숨기고, 삭제는 비활성화로 보존합니다.', hold: 6400 },
  { find: '4. 백엔드 요약', kind: 'heading', offset: 18, text: '4장 백엔드 요약입니다. 인증은 JWT Access 30분, Refresh 14일이고 재사용을 감지해 차단합니다.', hold: 6400 },
  { find: '재고·주문·발주', kind: 'heading-exact', offset: 18, text: '재고 변경은 StockService 한 곳에서만 하고, 모든 변동을 stock_movements에 유형별로 기록합니다.', hold: 6200 },
  { find: '수요예측', kind: 'heading', offset: 18, text: '수요예측은 최근 84일 판매로 이동평균과 지수평활을 비교해 상품별 최적 모델을 고릅니다.', hold: 6200 },
  { find: '챗봇 / RAG / 추천', kind: 'heading', offset: 18, text: '챗봇은 문서 7종을 32청크로 임베딩한 Chroma 검색과 Ollama Qwen 답변을 사용합니다.', hold: 6200 },
  { find: '주요 API', kind: 'heading-exact', offset: 18, text: '주요 API 표에는 인증, 사용자, 상품, 주문, 문의, 챗봇, 관리자, AI 내부 경로가 정리되어 있습니다.', hold: 6200 },
  { find: '5. 참고', kind: 'heading', offset: 18, text: '5장 참고입니다. 데이터 초기화 방법과 프로토타입 원본 위치를 안내합니다.', hold: 5600 },
];

const AGENTS = [
  { find: null, text: 'AGENTS.md입니다. 프로토타입 이후의 결정 사항과 반드시 지킬 서버 규칙을 모았습니다.', hold: 5800 },
  { find: '결정 사항', kind: 'heading', offset: 18, text: '결정 사항입니다. 챗봇과 전체발주 명칭, 랭킹 변동 표시 제거 같은 화면 결정을 기록했습니다.', hold: 6000 },
  { find: '자동발주 설정', kind: 'text', offset: 150, text: '자동발주는 기본 OFF이고, ON이면 발주 탭을 회색으로 잠그고 서버도 수동 발주를 400으로 막습니다.', hold: 6400 },
  { find: '서버 규칙', kind: 'heading', offset: 18, text: '서버 규칙입니다. 재고는 StockService만 바꾸고 음수 금지, 주문 상태 전이와 환불 원복을 지킵니다.', hold: 6200 },
  { find: '디렉터리 메모', kind: 'heading', offset: 18, text: '디렉터리 메모에는 Spring 패키지, python-ai 모듈, Next.js 화면 위치가 정리되어 있습니다.', hold: 5800 },
];

const AIDOCS = [
  { text: 'AI 문서 7종입니다. 회사정보, 이메일상담, 규격서, 안전수칙, 설치방법, 반품환불, FAQ입니다.', hold: 6000, points: ['.ai-card@0', '.ai-card@1', '.ai-card@2', '.ai-card@3'] },
  { text: '문서를 제목과 섹션 단위로 나눠 32개 청크로 만들고, 384차원 해시 임베딩으로 Chroma에 저장합니다.', hold: 6000, points: ['.ai-card@4', '.ai-card@5', '.ai-card@6'] },
  { text: '벡터 0.7과 어휘 0.6을 합친 하이브리드 검색을 쓰고, 근거가 없으면 모른다고 답합니다.', hold: 6000, points: ['.ai-flow .st@3', '.ai-flow .st@4', '.ai-flow .st@5'] },
];

const API_POINTS = [
  ['.gcard@0', '.gcard .api-row@0', '.gcard .api-row@4'],
  ['.gcard@1', '.gcard .api-row@5', '.gcard .api-row@7'],
  ['.gcard@2', '.gcard .api-row@8', '.gcard .api-row@13'],
  ['.gcard@3', '.gcard .api-row@14', '.gcard .api-row@17'],
  ['.gcard@4', '.gcard .api-row@18', '.gcard .api-row@20'],
  ['.gcard@5', '.gcard .api-row@21', '.gcard .api-row@23'],
];

const logLines = [];
function log(m) {
  const line = `[${new Date().toISOString().slice(11, 19)}] ${m}`;
  logLines.push(line);
  console.log(line);
  try { fs.writeFileSync(path.join(HERE, 'record.log'), logLines.join('\n') + '\n'); } catch {}
}

async function moveTo(page, x, y, settle = 240) {
  await page.mouse.move(x, y, { steps: 26 });
  await page.waitForTimeout(settle);
}

async function point(page, spec) {
  const [sel, nthStr] = spec.split('@');
  const loc = page.locator('.view.on ' + sel).nth(nthStr ? Number(nthStr) : 0);
  const box = await loc.boundingBox().catch(() => null);
  if (!box) { log('POINT MISS ' + spec); return false; }
  await moveTo(page, box.x + Math.min(box.width / 2, 160), box.y + Math.min(box.height / 2, 40));
  return true;
}

async function sweep(page, specs, gap = 700) {
  for (const spec of specs) {
    await point(page, spec);
    await page.waitForTimeout(gap);
  }
}

async function scrollTo(page, find, kind, offset) {
  const res = await page.evaluate(
    ({ find, kind, offset }) => {
      const main = document.getElementById('main');
      const view = document.querySelector('.view.on');
      if (!main || !view) return { found: false, reason: 'no view' };
      let el = null;
      const clean = (s) => s.replace(/\s+/g, ' ').trim();
      if (kind === 'heading' || kind === 'heading-exact') {
        const heads = [...view.querySelectorAll('h1, h2, h3')];
        if (kind === 'heading-exact') el = heads.find((h) => clean(h.textContent) === find) || null;
        else el = heads.find((h) => clean(h.textContent).includes(find)) || null;
      } else {
        const w = document.createTreeWalker(view, NodeFilter.SHOW_TEXT);
        let n;
        while ((n = w.nextNode())) {
          if (n.nodeValue.includes(find) && n.parentElement) { el = n.parentElement; break; }
        }
      }
      if (!el) return { found: false };
      const top = el.getBoundingClientRect().top - main.getBoundingClientRect().top + main.scrollTop - offset;
      const max = main.scrollHeight - main.clientHeight;
      const target = Math.max(0, Math.min(max, top));
      main.scrollTo({ top: target, behavior: 'smooth' });
      return { found: true, tag: el.tagName, target: Math.round(target), max: Math.round(max), text: clean(el.textContent).slice(0, 40) };
    },
    { find, kind, offset },
  );
  if (!res.found) log(`SCROLL MISS: ${find}`);
  return res;
}

async function navClick(page, view) {
  await page.evaluate(() => window.__hlClear && window.__hlClear()).catch(() => {});
  const loc = page.locator(`.nav[data-view="${view}"]`);
  const box = await loc.boundingBox();
  if (!box) throw new Error('nav not found: ' + view);
  await moveTo(page, box.x + box.width / 2, box.y + box.height / 2, 260);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

async function dryRun(browser) {
  const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 }, locale: 'ko-KR' })).newPage();
  await page.goto(INDEX_URL);
  await page.waitForTimeout(400);
  const check = async (name, steps, view) => {
    if (view) { await navClick(page, view); await page.waitForTimeout(350); }
    console.log(`== ${name} (scroll max ${await page.evaluate(() => { const m = document.getElementById('main'); return m.scrollHeight - m.clientHeight; })})`);
    for (const s of steps) {
      if (!s.find) continue;
      const r = await scrollTo(page, s.find, s.kind, s.offset);
      console.log(`  ${r.found ? 'OK ' : 'MISS'} ${s.find} -> ${r.tag || '-'} target=${r.target ?? '-'} | ${r.text || ''}`);
      await page.waitForTimeout(900);
    }
  };
  await check('README', README, 'readme');
  await check('AGENTS', AGENTS, 'agents');
  await browser.close();
}

(async () => {
  const browser = await chromium.launch();
  if (DRY) { await dryRun(browser); return; }

  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    locale: 'ko-KR',
    recordVideo: { dir: RAW_DIR, size: { width: 1920, height: 1080 } },
  });
  await context.addInitScript(OVERLAY);
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const video = page.video();
  let capNo = 0;
  let t0 = Date.now();
  const wait = (ms) => page.waitForTimeout(ms);
  const say = async (text, hold = 0) => {
    capNo += 1;
    const ok = await page.evaluate(([no, t, total]) => (window.__setCap ? window.__setCap(no, t, total) : false), [capNo, text, TOTAL]).catch(() => false);
    if (!ok) log('CAPTION NOT APPLIED: ' + text.slice(0, 30));
    log(`CAP ${String(capNo).padStart(2, '0')}: ${text}`);
    if (hold) await wait(hold);
  };
  const clearCap = () => page.evaluate(() => (window.__setCap ? window.__setCap(0, '', 0) : false)).catch(() => {});

  let webmPath = null;
  try {
    log('recording started');
    // ---------------------------------------------------------- intro
    t0 = Date.now();
    await page.goto(INTRO_URL);
    await wait(7500);

    // ---------------------------------------------------------- map
    await page.goto(INDEX_URL);
    await page.waitForSelector('#view-map.on');
    await page.waitForFunction(() => typeof window.__setCap === 'function');
    await wait(800);
    await page.mouse.move(1700, 900, { steps: 12 });
    await wait(400);
    await say(MAP[0].text);
    await sweep(page, MAP[0].points, 1100);
    await wait(Math.max(0, MAP[0].hold - 3 * 1100 - 600));
    await say(MAP[1].text);
    await sweep(page, MAP[1].points, 1000);
    await wait(Math.max(0, MAP[1].hold - 3 * 1000 - 600));
    await say(MAP[2].text);
    await sweep(page, MAP[2].points, 1000);
    await wait(Math.max(0, MAP[2].hold - 4 * 1000 - 600));

    // ---------------------------------------------------------- README
    await navClick(page, 'readme');
    await wait(750);
    for (const s of README) {
      await say(s.text);
      await wait(260);
      if (s.find) {
        const r = await scrollTo(page, s.find, s.kind, s.offset);
        if (!r.found) log('SCROLL MISS README: ' + s.find);
      }
      await wait(s.hold);
    }

    // ---------------------------------------------------------- AGENTS
    await navClick(page, 'agents');
    await wait(750);
    for (const s of AGENTS) {
      await page.evaluate(() => window.__hlClear && window.__hlClear());
      await say(s.text);
      await wait(260);
      if (s.find) {
        const r = await scrollTo(page, s.find, s.kind, s.offset);
        if (!r.found) log('SCROLL MISS AGENTS: ' + s.find);
      }
      if (s.find === '자동발주 설정') {
        await wait(1100);
        const hl = await page.evaluate(() => (window.__hlText ? window.__hlText('자동발주 설정') : false));
        log('HIGHLIGHT autoOrder: ' + hl);
      }
      await wait(s.hold);
    }

    // ---------------------------------------------------------- AI docs
    await navClick(page, 'aidocs');
    await wait(750);
    for (const s of AIDOCS) {
      await say(s.text);
      await sweep(page, s.points, 800);
      await wait(Math.max(0, s.hold - s.points.length * 800 - 500));
    }

    // ---------------------------------------------------------- build
    await navClick(page, 'build');
    await wait(800);
    await page.evaluate(() => window.__hlSelector && window.__hlSelector('.view.on .bstep', 0));
    await say('첫 번째, Spring Boot 컴파일입니다. Maven Wrapper로 컴파일해 BUILD SUCCESS를 확인했습니다.');
    await wait(5500);
    await page.evaluate(() => window.__hlSelector && window.__hlSelector('.view.on .bstep', 1));
    await say('두 번째, TypeScript 타입 검사입니다. tsc --noEmit이 오류 없이 종료 코드 0으로 끝났습니다.');
    await wait(5750);
    await wait(150);
    await page.evaluate(() => window.__hlSelector && window.__hlSelector('.view.on .bstep', 2));
    await say('세 번째, Next.js 운영 빌드입니다. 27개 페이지를 정적 생성하고 32개 라우트를 만들었습니다.');
    await wait(6500);

    // ---------------------------------------------------------- API
    await navClick(page, 'api');
    await wait(450);
    await say('API 통합 테스트입니다. 실제 서버에 요청한 24개 항목, 6개 영역이 모두 통과했습니다.');
    await wait(450);
    const apiCaps = [
      [0, '인증·보안 5개 — JWT 로그인, 잘못된 비밀번호 401, Refresh 회전과 재사용 차단을 확인했습니다.', 6200],
      [1, '상품·노출 규칙 3개 — 랭킹 변동 제거, 안전재고·위치 비노출, 댓글 5개씩 페이징을 확인했습니다.', 6200],
      [2, '재고·주문·환불 6개 — 주문 시 재고 2 차감, 재고 초과 400 차단, 환불 시 재고와 판매량 원복.', 6400],
      [3, '발주·수요예측 4개 — AI 예측 57종, 자동발주 ON이면 수동 발주 400 차단, OFF면 선택발주로 입고.', 6600],
      [4, '문의·의견·프로필 3개 — 고객만 해결됨, 의견 금칙어 마스킹, 프로필 사진 전용 폴더 저장과 삭제.', 6200],
      [5, 'AI·파일 3개 — 챗봇 RAG 답변, Chroma 상품 추천, 관리자 이미지 업로드와 정적 서빙입니다.', 6200],
    ];
    for (const [gi, text, hold] of apiCaps) {
      await page.evaluate((idx) => window.__hlSelector && window.__hlSelector('.view.on .gcard', idx), gi);
      await wait(320);
      await say(text);
      await sweep(page, API_POINTS[gi], 750);
      await wait(Math.max(0, hold - API_POINTS[gi].length * 750 - 400));
    }
    await page.evaluate(() => window.__hlClear && window.__hlClear());

    // ---------------------------------------------------------- E2E
    await navClick(page, 'e2e');
    await wait(450);
    await say('E2E 검증입니다. 운영 빌드를 Chromium으로 조작해 화면·흐름 31개 항목을 확인했습니다.');
    await wait(5900);
    await say('게스트 홈부터 로그인, 구매, 주문, 댓글 페이지 이동, 챗봇, 관리자까지 사용자 흐름 전체입니다.');
    await sweep(page, ['.epanel@0', '.eitem@0', '.eitem@10', '.eitem@30'], 900);
    await wait(5900);
    await page.evaluate(() => window.__hlSelector && window.__hlSelector('.view.on .epanel', 1));
    await say('자동발주 잠금 8개도 통과했습니다. ON이면 발주 탭이 잠기고, OFF이면 원래대로 돌아옵니다.');
    await sweep(page, ['.epanel@1', '.enote'], 1500);
    await wait(5200);

    // ---------------------------------------------------------- summary
    await navClick(page, 'summary');
    await wait(600);
    await clearCap();
    await page.mouse.move(1910, 12, { steps: 10 });
    await wait(500);
    await page.screenshot({ path: path.join(HERE, 'poster.png') });
    await say('정리 요약입니다. 문서 5종, 빌드 3/3, API 24/24, E2E 39/39로 모든 검증을 통과했습니다.');
    await sweep(page, ['.sum-card@0', '.sum-card@1', '.sum-card@2', '.sum-card@3'], 650);
    await wait(3000);
    await say('모든 수치와 로그는 실제 파일과 실행 결과입니다. 이상으로 문서 정리와 테스트를 마칩니다.');
    await moveTo(page, 980, 700, 300);
    await wait(6200);

    // ---------------------------------------------------------- outro
    await page.goto(OUTRO_URL);
    await wait(6500);

    log(`script finished: captions=${capNo}, elapsed=${Math.round((Date.now() - t0) / 1000)}s`);
  } catch (e) {
    log('RECORD ERROR: ' + String(e).split('\n').slice(0, 4).join(' | '));
  } finally {
    try { await context.close(); } catch {}
    try { webmPath = await video.path(); } catch (e) { console.error('video path error', e); }
    await browser.close();
  }
  log('RAW_VIDEO=' + webmPath);
  if (webmPath && fs.existsSync(webmPath)) {
    const dest = path.join(RAW_DIR, 'docs_test_raw.webm');
    if (path.resolve(webmPath) !== path.resolve(dest)) fs.copyFileSync(webmPath, dest);
    console.log('copied to', dest, fs.statSync(dest).size, 'bytes');
  }
})();
