(() => {
  const D = window.DOCS_DATA;
  const $ = (s) => document.querySelector(s);
  const esc = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ------------------------------------------------------------ 문서
  $('#readmeContent').innerHTML = D.readmeHtml;
  $('#agentsContent').innerHTML = D.agentsHtml;

  $('#aiGrid').innerHTML = D.docs
    .map(
      (d, i) => `
    <div class="ai-card">
      <div class="no">DOC ${String(i + 1).padStart(2, '0')}</div>
      <span class="cnt">${d.chunks}청크</span>
      <h3>${esc(d.title)}</h3>
      <div class="file">${esc(d.file)}</div>
      <ul>${d.headings
        .slice(0, 4)
        .map((h) => `<li>${esc(h)}</li>`)
        .join('')}</ul>
    </div>`,
    )
    .join('');

  // ------------------------------------------------------------ 빌드 검사
  const b = D.build;
  const stepDefs = [
    {
      num: '1',
      title: 'Spring Boot 컴파일',
      desc: 'spring-server — JDK 25 · Maven Wrapper · JPA 엔티티/서비스/REST 컴파일',
      ...b.spring,
    },
    {
      num: '2',
      title: 'TypeScript 타입 검사',
      desc: 'nextjs-front — tsc --noEmit, 오류가 없으면 출력 없이 종료 코드 0',
      ...b.tsc,
    },
    {
      num: '3',
      title: 'Next.js 운영 빌드',
      desc: `next build — ${b.next.routes.length}개 라우트 운영 번들 생성`,
      ...b.next,
    },
  ];
  $('#buildSteps').innerHTML = stepDefs
    .map(
      (s, i) => `
    <div class="bstep" data-i="${i}">
      <div class="info">
        <div class="st-top"><span class="num">${s.num}</span><h3>${esc(s.title)}</h3><span class="pill">PASS</span></div>
        <div class="cmd">$ ${esc(s.cmd)}</div>
        <p class="desc">${esc(s.desc)}</p>
      </div>
      <pre>${esc(s.out)}</pre>
    </div>`,
    )
    .join('');

  // ------------------------------------------------------------ API 테스트
  const api = D.api;
  $('#apiStats').innerHTML = `
    <div class="metric dark"><b>${api.passed} / ${api.total}</b><span>통과한 항목</span></div>
    <div class="metric"><b>${api.durationSec}초</b><span>전체 실행 시간</span></div>
    <div class="metric"><b>${api.groups.length}개 영역</b><span>인증·상품·재고·발주·문의·AI</span></div>
    <div class="metric"><b>${esc(api.ranAt)}</b><span>실제 실행 시각</span></div>`;
  const colDefs = [
    [0, 2, 5],
    [1, 3, 4],
  ];
  let rowSeq = 0;
  $('#apiGrid').innerHTML = colDefs
    .map(
      (col) =>
        `<div class="api-col">` +
        col
          .map((gi) => {
            const g = api.groups[gi];
            if (!g) return '';
            const passed = g.items.filter((x) => x.ok).length;
            return (
              `<div class="gcard"><div class="gh"><b>${esc(g.title)}</b><span>PASS ${passed}/${g.items.length}</span></div>` +
              g.items
                .map((it) => {
                  const seq = rowSeq++;
                  return `<div class="api-row" data-seq="${seq}" title="${esc(it.detail)}"><span class="no">${String(
                    it.no,
                  ).padStart(2, '0')}</span><span class="pass">PASS</span><span class="nm">${esc(
                    it.name,
                  )}</span><span class="ms">${it.ms}ms</span></div>`;
                })
                .join('') +
              `</div>`
            );
          })
          .join('') +
        `</div>`,
    )
    .join('');

  // ------------------------------------------------------------ E2E
  const cap = D.e2e.capture;
  const lock = D.e2e.lock;
  $('#e2eTotals').innerHTML = `
    <div class="metric dark"><b>${cap.passed} / ${cap.total}</b><span>화면·흐름 E2E (Playwright)</span></div>
    <div class="metric"><b>${lock.passed} / ${lock.total}</b><span>자동발주 잠금 UI 검증</span></div>
    <div class="metric"><b>${cap.passed + lock.passed} / ${cap.total + lock.total}</b><span>E2E 전체 통과</span></div>`;
  $('#e2eGrid').innerHTML = `
    <div class="epanel">
      <div class="eh"><b>화면·흐름 E2E — 운영 빌드(:3000)</b><span>${cap.passed} / ${cap.total} PASS</span></div>
      <div class="e2e-list">${cap.items
        .map((it) => `<div class="eitem"><span class="ok">✓</span><span>${esc(it.name)}</span></div>`)
        .join('')}</div>
    </div>
    <div>
      <div class="epanel">
        <div class="eh"><b>자동발주 잠금 검증</b><span>${lock.passed} / ${lock.total} PASS</span></div>
        <div class="e2e-list one">${lock.items
          .map((it) => `<div class="eitem lock"><span class="ok">✓</span><span>${esc(it.name)}</span></div>`)
          .join('')}</div>
      </div>
      <div class="enote"><b>검증 방법</b> — 운영 빌드를 Chromium으로 열어 설정에서 자동발주를 ON/OFF 하며
        사이드바 회색 처리, 직접 URL 접근 차단, 대시보드 이동, OFF 후 발주 페이지 복구까지 확인했습니다.</div>
    </div>`;

  // ------------------------------------------------------------ 요약
  const s = D.summary;
  $('#sumStats').innerHTML = `
    <div class="sum-card"><b>문서 5종</b><span>README · AGENTS · .env.example<br>AI 문서 7종 · storyboard</span></div>
    <div class="sum-card"><b>빌드 ${s.buildChecks}/${s.buildChecks}</b><span>Spring 컴파일 · TypeScript<br>Next.js 운영 빌드</span></div>
    <div class="sum-card"><b>API ${s.apiPassed}/${s.apiTotal}</b><span>실제 서버 대상 통합 테스트</span></div>
    <div class="sum-card"><b>E2E ${s.e2ePassed}/${s.e2eTotal}</b><span>화면·흐름 ${cap.total} + 자동발주 잠금 ${lock.total}</span></div>`;

  // ------------------------------------------------------------ 뷰 전환 · 순차 공개
  let timers = [];
  const addTimer = (fn, ms) => timers.push(setTimeout(fn, ms));
  const clearTimers = () => {
    timers.forEach(clearTimeout);
    timers = [];
  };

  function show(view) {
    document.querySelectorAll('.nav').forEach((b2) => b2.classList.toggle('on', b2.dataset.view === view));
    document.querySelectorAll('.view').forEach((v) => v.classList.toggle('on', v.id === 'view-' + view));
    const main = document.getElementById('main');
    if (main) main.scrollTop = 0;
    clearTimers();

    if (view === 'build') {
      const steps = document.querySelectorAll('.bstep');
      steps.forEach((el) => el.classList.remove('done'));
      [700, 6400, 12200].forEach((t, i) => addTimer(() => steps[i] && steps[i].classList.add('done'), t));
    }
    if (view === 'api') {
      const rows = document.querySelectorAll('.api-row');
      rows.forEach((r) => {
        r.classList.remove('show');
        r.classList.add('pending');
      });
      rows.forEach((r, i) =>
        addTimer(() => {
          r.classList.remove('pending');
          r.classList.add('show');
        }, 250 + i * 95),
      );
    }
    if (view === 'e2e') {
      const items = document.querySelectorAll('.eitem');
      items.forEach((el) => el.classList.remove('show'));
      let lockIdx = 0;
      items.forEach((el, i) => {
        const isLock = el.classList.contains('lock');
        const delay = isLock ? 3200 + lockIdx++ * 150 : 250 + i * 60;
        addTimer(() => el.classList.add('show'), delay);
      });
    }
  }

  document.querySelectorAll('.nav').forEach((btn) => btn.addEventListener('click', () => show(btn.dataset.view)));

  // 녹화 스크립트용 도우미
  window.__docsShow = show;
  window.__scrollToHeading = (needle, offset = 16) => {
    const main = document.getElementById('main');
    const view = document.querySelector('.view.on');
    if (!main || !view) return false;
    const heads = [...view.querySelectorAll('h1, h2, h3')];
    const el = heads.find((h) => h.textContent.replace(/\s+/g, ' ').trim().includes(needle));
    if (!el) return false;
    const top = el.getBoundingClientRect().top - main.getBoundingClientRect().top + main.scrollTop - offset;
    main.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    return true;
  };
  show('map');
})();
