// 블링하우스 통합관: 첫 화면, 스케줄, 문자, 진행 중인 일, 처리한 일, 바로가기
// 올리기는 app.js, 상황판 자료는 board.js, 문구는 sms.js. 고객 정보와 열쇠는 이 파일에 없다
(function () {
  'use strict';
  var B = window.Bling, D = window.BlingBoard, $ = function (id) { return document.getElementById(id); };
  if (!B || !B.on || !D) return;
  var el = D.el, all = D.all, home = $('home'), view = $('hubview'), sheet = $('sheet');
  var DAY = 86400000, KST = 9 * 3600000, WD = '일월화수목금토';
  var NOTIFY = 'https://bh-notify.jesoon0917-c48.workers.dev';

  /* 그림 */
  var P = {
    cal: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M8.5 3v4M15.5 3v4"/>', sms: '<path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.500v7a2.5 2.5 0 0 1-2.5 2.500H11l-4.5 4v-4A2.5 2.5 0 0 1 4 13.500zM8 8.500h8M8 12h5"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.500V12l3 2"/>', up: '<path d="M7 18a4.5 4.5 0 0 1-.500-9 6 6 0 0 1 11.5 1.500A3.8 3.8 0 0 1 17.5 18M12 20v-8M9 14.500l3-3 3 3"/>',
    pen: '<path d="M4 20l1-4.500L16 4.500l3.5 3.500L8.5 19zM13.5 7l3.5 3.5"/>', film: '<rect x="3.5" y="5" width="17" height="14" rx="3"/><path d="M10.5 9.200v5.600l4.5-2.800z"/>',
    flow: '<path d="M4 20h16M7 16v-5M12 16V6M17 16v-8"/>', run: '<path d="M20 12a8 8 0 1 1-2.5-5.800M20 3.500V8h-4.5"/>', done: '<circle cx="12" cy="12" r="8.5"/><path d="M8.3 12.300l2.6 2.6 4.9-5.3"/>',
    room: '<path d="M4 11l8-6.5 8 6.500v8.500H4zM10 19.500V14h4v5.5"/>', web: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.500c3 3 3 14 0 17M12 3.500c-3 3-3 14 0 17"/>',
    more: '<rect x="4.5" y="4.5" width="6" height="6" rx="2"/><rect x="13.5" y="4.5" width="6" height="6" rx="2"/><rect x="4.5" y="13.5" width="6" height="6" rx="2"/><rect x="13.5" y="13.5" width="6" height="6" rx="2"/>',
    back: '<path d="M14.5 5.500L8 12l6.5 6.5"/>', home: '<path d="M4 11.500L12 5l8 6.500M6.5 10v9h11v-9"/>'
  };
  function icon(k) { var s = document.createElement('span'); s.className = 'svg'; s.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + P[k] + '</svg>'; return s; }
  // 동그란 단추: 이름, 그림, 색
  var BALLS = [
    ['plan', '스케줄', 'cal', '#e5252a'], ['sms', '문자\n보내기', 'sms', '#f97a00'], ['next', '예정 문자', 'clock', '#e0a800'],
    ['up', '사진\n올리기', 'up', '#0a84ff'], ['make', '글·영상\n만들기', 'pen', '#2b50d8'], ['media', '영상·자료', 'film', '#7a3ff2'],
    ['flow', '유입경로', 'flow', '#12a150'], ['doing', '진행\n중인 일', 'run', '#0097a7'], ['done', '처리한 일', 'done', '#5a6b86'],
    ['room', '집 평면도\n선택', 'room', '#c2410c'], ['web', '홈페이지', 'web', '#d6246e'], ['more', '바로가기', 'more', '#101a33']
  ];
  var NAME = { todo: '내가 할 일', visits: '유입경로 자세히' };
  BALLS.forEach(function (b) { NAME[b[0]] = b[1].replace('\n', ' '); });

  /* 스케줄과 예정 문자: 문자 서버에서 보기만 한다. 마지막에 받은 것을 먼저 보여 주고 새것으로 바꾼다 */
  var cal = null, calNote = '', asking = null;
  try { cal = JSON.parse(localStorage.getItem('hub_cal')); } catch (e) {}
  if (B.demo) cal = window.HUB_DEMO.cal;
  function conf(k) { return (D.data && D.data.config && D.data.config[k]) || {}; }
  function loadCal(loud) {
    if (B.demo) return Promise.resolve();
    if (asking) return asking;
    if (document.hidden || (!loud && cal && Date.now() - Date.parse(cal.at) < 180000)) return Promise.resolve();
    var key = conf('hub').key; if (!key) { calNote = D.data ? '스케줄 연결을 준비하고 있습니다.' : ''; return Promise.resolve(); }
    asking = (async function () {
      try {
        var r = await fetch((B.local ? '/hubapi' : NOTIFY) + '/hub/data', { headers: { 'x-hub-key': key }, signal: AbortSignal.timeout(25000) }), j = await r.json();
        if (!j.ok) throw new Error(j.error || r.status);
        cal = j; calNote = ''; try { localStorage.setItem('hub_cal', JSON.stringify(cal)); } catch (e) {}
      } catch (e) { calNote = (cal ? '새 스케줄을 받지 못했습니다. ' + D.when(cal.at) + '에 받은 내용입니다.' : '스케줄을 받지 못했습니다. 새로고침을 눌러 주세요.'); }
      asking = null; paint();
    })();
    return asking;
  }
  // 지난 스케줄은 볼 때만 받는다 (지난 1년)
  var old = null, oldNote = '', oldAsk = null, tab = 'now', month = '';
  try { old = JSON.parse(localStorage.getItem('hub_past')); } catch (e) {}
  if (B.demo) old = window.HUB_DEMO.past;
  function loadOld(loud) {
    if (B.demo) return Promise.resolve();
    if (oldAsk) return oldAsk;
    if (!loud && old && Date.now() - Date.parse(old.at) < 600000) return Promise.resolve();
    var key = conf('hub').key; if (!key) return Promise.resolve();
    oldAsk = (async function () {
      try {
        var r = await fetch((B.local ? '/hubapi' : NOTIFY) + '/hub/data?past=1', { headers: { 'x-hub-key': key }, signal: AbortSignal.timeout(40000) }), j = await r.json();
        if (!j.ok) throw new Error(j.error || r.status);
        old = j; oldNote = ''; try { localStorage.setItem('hub_past', JSON.stringify(old)); } catch (e) {}
      } catch (e) { oldNote = '지난 스케줄을 새로 받지 못했습니다. 새로고침을 눌러 주세요.'; }
      oldAsk = null; paint();
    })();
    return oldAsk;
  }
  function byId(id) { return events().concat(old ? old.events : []).filter(function (e) { return e.id === id; })[0]; }
  function day0(t) { return Math.floor((t + KST) / DAY); }
  function startOf(e) { return Date.parse(e.allDay ? e.start + 'T00:00:00+09:00' : e.start); }
  function endOf(e) { return e.end ? Date.parse(e.allDay ? e.end + 'T00:00:00+09:00' : e.end) : startOf(e); }
  function k(t) { return new Date(t + KST); }   // 한국 시각을 UTC 칸으로 읽는다
  function clock(t) { var d = k(t), h = d.getUTCHours(), m = d.getUTCMinutes(); return (h < 12 ? '오전 ' : '오후 ') + (h % 12 || 12) + (m ? ':' + ('0' + m).slice(-2) : '시'); }
  function md(d) { var x = new Date(d * DAY); return (x.getUTCMonth() + 1) + '월 ' + x.getUTCDate() + '일 ' + WD[x.getUTCDay()]; }
  function near(d) { var n = d - day0(Date.now()); return n === 0 ? '오늘' : n === 1 ? '내일' : n === 2 ? '모레' : ''; }
  function events() { return cal ? cal.events.filter(function (e) { return e.kind !== '취소'; }) : []; }
  function firstName(e) { var p = e.people[0]; return p ? (p.name ? p.name + '님' : '고객님') : ''; }
  function phone(p) { return p.replace(/^(\d{3})(\d{3,4})(\d{4})$/, '$1-$2-$3'); }
  var STAGE = { 6: '신청 확인', 1: '1차 입금 안내', 2: '2차 예약 확정', 3: '3차 전날 안내', 4: '4차 당일 안내', 5: '일정 변경 안내' };
  // 앞으로 나갈 문자. 직접 보내야 하는 것이 위로 온다
  function coming() {
    var out = [];
    events().forEach(function (e) {
      if (endOf(e) < Date.now()) return;
      // 확정 문자가 이미 나간 분에게 신청 확인이나 입금 안내를 다시 보내라고 하지 않는다
      function sure(m) { return m.n !== 6 && m.n !== 1 ? false : e.sms.some(function (x) { return x.n === 2 && x.who === m.who && (x.c === 'ok' || x.c === 'wait'); }); }
      e.sms.forEach(function (m) { if ((m.c === 'plan' || m.hand) && !sure(m)) out.push({ e: e, m: m }); });
    });
    return out;
  }
  function soon(x) { return /오늘|분 안에/.test(x.m.t); }

  /* 창 */
  function open(title, kids, foot) {
    sheet.replaceChildren(el('div', { className: 'hd' }, el('h1', { textContent: title }), el('button', { type: 'button', className: 'ghost', textContent: '닫기', onclick: function () { sheet.close(); } })), all('div', { className: 'in' }, kids), foot || '');
    if (!sheet.open) sheet.showModal();
    sheet.querySelector('.in').scrollTop = 0;
  }
  sheet.addEventListener('click', function (e) { if (e.target === sheet) sheet.close(); });
  sheet.addEventListener('close', function () { sheet.replaceChildren(); });

  /* 복사하고 문자 앱 열기. 누른 순간 바로 복사해야 문자 앱으로 넘어가도 남는다 */
  async function copy(text) {
    var ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {
      try { var t = el('textarea', { value: text }); t.style.cssText = 'position:fixed;top:0;opacity:0'; (sheet.open ? sheet : document.body).append(t); t.select(); ok = document.execCommand('copy'); t.remove(); } catch (x) {}
    }
    return ok;
  }
  function smsBar(text, to, say) {
    var note = el('p', { className: 'sub say1', role: 'status' });
    function check() {
      var left = text().match(/\{[가-힣]+\}/);
      if (left) { note.textContent = left[0] + ' 칸이 비어 있습니다. 채우거나 지운 뒤 눌러 주세요.'; note.classList.add('warn'); return false; }
      note.classList.remove('warn'); return true;
    }
    var only = el('button', { type: 'button', className: 'ghost', textContent: '복사만', onclick: async function () { if (!check()) return; note.textContent = await copy(text()) ? '복사했습니다. 문자나 카톡에 붙여 넣어 주세요.' : '복사가 안 됐습니다. 글을 길게 눌러 복사해 주세요.'; } });
    var go = el('button', { type: 'button', textContent: '복사하고 문자 앱 열기', onclick: async function () {
      if (!check()) return;
      var t = text(), n = (to() || '').replace(/\D/g, ''), ok = await copy(t);
      note.textContent = (ok ? '복사했습니다. ' : '') + '문자 앱에 글이 비어 있으면 길게 눌러 붙여 넣어 주세요.' + (say ? ' ' + say : '');
      if (!B.demo) location.href = 'sms:' + n + (/iPhone|iPad/.test(navigator.userAgent) ? '&' : '?') + 'body=' + encodeURIComponent(t);
    } });
    return el('div', { className: 'ft' }, note, el('div', { className: 'two' }, only, go));
  }

  /* 첫 화면 */
  function badge(id) {
    var c = coming(), hand = c.filter(function (x) { return x.m.hand; }).length;
    if (id === 'next') return hand ? ['직접 ' + hand, 1] : c.filter(soon).length ? ['오늘 ' + c.filter(soon).length] : null;
    if (id === 'plan') { var t = day0(Date.now()), n = events().filter(function (e) { return e.kind !== '알림' && day0(startOf(e)) === t; }).length; return n ? ['오늘 ' + n] : null; }
    if (id === 'up') { var s = B.sending(); return s ? [s.pct + '%', 1] : B.finished() ? ['다 올림'] : null; }
    if (id === 'flow') return D.flow ? ['오늘 ' + D.flow.today] : null;
    if (id === 'doing') { var g = working().length; return g ? [String(g)] : null; }
    return null;
  }
  function ball(b) {
    var g = badge(b[0]), a = el('button', { type: 'button', className: 'ball', onclick: function () { go(b[0]); } }, icon(b[2]), el('b', { textContent: b[1] }), g ? el('i', { className: g[1] ? 'hot' : '', textContent: g[0] }) : null);
    a.style.setProperty('--c', b[3]); return a;
  }
  function nextUp() { var now = Date.now(); return events().filter(function (e) { return e.kind !== '알림' && !(e.allDay && startOf(e) < now) && endOf(e) > now; }).sort(function (a, b) { return startOf(a) - startOf(b); })[0]; }
  function stat(n, name, to, hot) { return el('button', { type: 'button', className: hot && n ? 'hot' : '', onclick: function () { go(to); } }, el('b', { textContent: n }), name); }
  function drawHome() {
    var today = day0(Date.now()), e = nextUp(), todo = D.data ? D.items().filter(D.needs).length : 0, c = coming();
    var d = e && day0(startOf(e));
    home.replaceChildren(
      el('div', { className: 'top1' }, el('img', { src: 'mascot.webp', alt: '', width: 68, height: 50 }), el('div', {}, el('h1', { textContent: '블링하우스 통합관' }), el('p', { textContent: md(today) + '요일' })), el('button', { type: 'button', className: 'ic', ariaLabel: '새로고침', onclick: reload }, icon('run'))),
      el('section', { className: 'now' },
        el('button', { type: 'button', className: 'nx', onclick: function () { if (e) eventSheet(e); else go('plan'); } }, el('small', { textContent: e ? '다음 일정' : calNote || '다음 일정' }),
          el('strong', { textContent: e ? (near(d) || md(d)) + ' ' + (e.allDay ? '종일' : clock(startOf(e))) : cal ? '잡힌 일정이 없습니다' : '불러오는 중입니다' }), e ? el('span', { textContent: e.short }) : null),
        el('div', { className: 'st3' }, stat(c.filter(function (x) { return x.m.hand; }).length, '직접 보낼 문자', 'next', 1), stat(c.filter(function (x) { return !x.m.hand && soon(x); }).length, '오늘 자동 문자', 'next'), stat(todo, '내가 할 일', 'todo', 1))),
      all('div', { className: 'balls' }, BALLS.map(ball)));
  }

  /* 접수한 곳과 작업 종류 아이콘. 일정에 적힌 글에서만 읽고, 안 적힌 것은 지어내지 않는다 */
  var M = {
    bubble: '<path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 4v-4A2.5 2.5 0 0 1 4 13.5z"/>',
    carrot: '<path d="M5 19.500c0-5 3-10 7-11.500 2 .5 3.500 2 4 4-1.500 4-6 7.500-11 7.500zM14 9.500c0-2.500 1-4.500 3-5.500M14.500 10c2-1.500 4-2 5.500-1.500M9 13.500l1.800 1.500"/>',
    web: P.web, naver: '<path d="M7.500 18V6l9 12V6"/>', search: '<path d="M5 6l3 12 4-10 4 10 3-12"/>',
    top: '<rect x="5" y="3.500" width="14" height="17" rx="2.500"/><path d="M5 9h14"/><ellipse cx="12" cy="6.300" rx="3.500" ry="1"/><path d="M9 14.500c1-1 2-1 3 0s2 1 3 0"/>',
    drum: '<rect x="4.500" y="3.500" width="15" height="17" rx="2.500"/><circle cx="12" cy="13.500" r="4.300"/><path d="M7.500 6.500h2M14.500 6.500h2"/>',
    dry: '<path d="M12 3.500v2.500M12 18v2.500M3.500 12H6M18 12h2.500M6 6l1.700 1.700M16.300 16.300L18 18M18 6l-1.700 1.700M7.700 16.300L6 18"/><circle cx="12" cy="12" r="3.500"/>',
    air: '<rect x="3.500" y="5" width="17" height="7" rx="2"/><path d="M6.500 9.500h11M8 15v2.500M12 15v4M16 15v2.500"/>',
    house: P.room, big: '<path d="M4 20.500h16M6 20.500V5.500l7-2v17M13 9h5v11.500M8.800 8.500h1.500M8.800 12h1.500M8.800 15.500h1.500M15.500 12.500v0M15.500 16v0"/>',
    stairs: '<path d="M4 18.500h5v-4h5v-4h6v8z"/>', high: '<path d="M3.500 20.500v-3.500h3.400v-3.400h3.400v-3.400h3.400V6.800h3.400V3.500h3.400v17z"/>', tool: '<path d="M7 20.500V11l2-3h6l2 3v9.500zM10 8V4h5M15 4l3 1.500"/>'
  };
  var FROM = [[/숨고/, '숨고', 'bubble', '#6d3df2'], [/당근/, '당근', 'carrot', '#c65200'], [/톡톡/, '톡톡', 'bubble', '#0a9d4e'], [/카카오/, '카카오', 'bubble', '#8a6400'], [/네이버/, '네이버', 'naver', '#0a9d4e'], [/홈페이지/, '홈페이지', 'web', '#1769e0']];
  function marks(e) {
    if (e.kind === '알림' || e.kind === '개인') return null;
    var out = [], src = e.source || '', text = [e.work, e.title].join(' '), m;
    var f = FROM.filter(function (x) { return x[0].test(src); })[0]; if (f) out.push(f.slice(1)); else if (src) out.push([src.slice(0, 8), 'bubble', '#51607d']);
    var desc = e.desc.split('\n').filter(function (l) { return !/주소|희망|연락처|금액|총액|메모/.test(l); }).join(' ');
    if (e.svc === '계단' || /계단\s*청소/.test(text)) {
      m = (text + ' ' + desc).match(/(\d{1,2})\s*층/);
      out.push(!m ? ['계단청소', 'stairs', '#5b6b88'] : +m[1] >= 5 ? ['계단 ' + m[1] + '층', 'high', '#c81e1e'] : ['계단 ' + m[1] + '층', 'stairs', '#a06000']);
    } else if (e.svc === '입주' || /입주\s*청소|이사\s*청소/.test(text)) {
      m = (desc.match(/분양\s*(\d{1,3}(?:\.\d+)?)\s*평/) || (text + ' ' + desc).match(/(\d{1,3}(?:\.\d+)?)\s*평/));
      out.push(!m ? ['입주청소', 'house', '#5b6b88'] : +m[1] > 20 ? ['입주 ' + m[1] + '평', 'big', '#b0125b'] : ['입주 ' + m[1] + '평', 'house', '#0b7f86']);
    } else {
      [[/통돌이/, '통돌이', 'top', '#0079b8'], [/드럼/, '드럼', 'drum', '#3a3fc4'], [/빌트인/, '빌트인', 'drum', '#3a3fc4'], [/건조기/, '건조기', 'dry', '#d63a10'], [/에어컨/, '에어컨', 'air', '#0c7a6b']].forEach(function (x) { if (x[0].test(text)) out.push(x.slice(1)); });
      if (!out.some(function (x) { return /top|drum|dry|air/.test(x[1]); }) && e.svc === '가전') out.push(['가전', 'tool', '#5b6b88']);
    }
    return out.length ? all('span', { className: 'marks' }, out.map(function (x) {
      var i = el('i'), b = el('b', {}, i, x[0]); i.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + M[x[1]] + '</svg>'; b.style.setProperty('--m', x[2]); return b;
    })) : null;
  }

  /* 스케줄 */
  var pick = null;   // 고른 날. 없으면 앞으로 전부
  function dayRow(e) {
    var k0 = marks(e);
    var b = el('button', { type: 'button', className: 'ev', onclick: function () { eventSheet(e); } }, el('time', { textContent: e.allDay ? '종일' : clock(startOf(e)) }),
      el('span', {}, el('strong', { textContent: e.short }), el('small', { textContent: [e.kind === '취소' ? '취소됨' : '', k0 ? '' : e.source, picsOf(e).length ? '사진 ' + picsOf(e).length : '', planOf(e) ? '평면도' : '', e.place].filter(Boolean).join(', ') || { 알림: '알림', 개인: '개인 일정' }[e.kind] || e.kind })), dots(e), k0);
    b.style.setProperty('--c', e.color); return b;
  }
  function dots(e) { return e.sms.length ? all('span', { className: 'dots' }, [6, 1, 2, 3, 4].map(function (n) { var m = e.sms.filter(function (x) { return x.n === n && !x.who; })[0]; return m && n < 5 ? el('i', { className: 'd-' + m.c, title: STAGE[n] + ' ' + m.t, textContent: m.c === 'ok' || m.c === 'wait' ? '✓' : n }) : null; })) : null; }
  function drawPlan() {
    var seg = el('div', { className: 'seg' }, segb('앞으로', tab === 'now', function () { tab = 'now'; draw(); scrollTo(0, 0); }), segb('지난 스케줄', tab === 'past', function () { tab = 'past'; pick = null; draw(); scrollTo(0, 0); loadOld(); }));
    return [seg].concat(tab === 'past' ? drawPast() : drawNow());
  }
  function segb(name, on, f) { return el('button', { type: 'button', textContent: name, ariaCurrent: on ? 'true' : null, onclick: f }); }
  // 가까운 날이 위로 온다. 달을 골라 본다
  function drawPast() {
    var today = day0(Date.now()), by = {}, months = [], tell = oldNote ? el('p', { className: 'sub warn', textContent: oldNote }) : null;
    if (!old) return [tell || el('p', { className: 'sub empty', textContent: '지난 스케줄을 불러오는 중입니다.' })];
    old.events.forEach(function (e) { var d = day0(startOf(e)); if (d < today) (by[d] = by[d] || []).push(e); });
    var days = Object.keys(by).map(Number).sort(function (a, b) { return b - a; });
    function mon(d) { return new Date(d * DAY).toISOString().slice(0, 7); }
    days.forEach(function (d) { if (months.indexOf(mon(d)) < 0) months.push(mon(d)); });
    if (months.indexOf(month) < 0) month = months[0] || '';
    var year = new Date(today * DAY).getUTCFullYear();
    return [tell, months.length ? all('div', { className: 'months' }, months.map(function (m) { return el('button', { type: 'button', ariaPressed: String(m === month), textContent: (+m.slice(0, 4) === year ? '' : m.slice(0, 4) + '년 ') + +m.slice(5) + '월', onclick: function () { var l = document.querySelector('.months').scrollLeft; month = m; draw(); document.querySelector('.months').scrollLeft = l; scrollTo(0, 0); } }); })) : el('p', { className: 'sub empty', textContent: '지난 스케줄이 없습니다.' })]
      .concat(days.filter(function (d) { return mon(d) === month; }).map(function (d) { return all('section', { className: 'dayb' }, [el('h2', {}, d === today - 1 ? el('b', { textContent: '어제 ' }) : null, md(d))].concat(by[d].map(dayRow))); }));
  }
  function drawNow() {
    var today = day0(Date.now()), by = {};
    events().forEach(function (e) {
      var a = Math.max(today, day0(startOf(e))), z = Math.max(a, day0(Math.max(startOf(e), endOf(e) - 1)));
      if (endOf(e) < today * DAY - KST) return;
      for (var d = a; d <= z && d < today + 60; d++) (by[d] = by[d] || []).push(e);
    });
    var strip = all('div', { className: 'strip' }, Array.from({ length: 28 }, function (_, i) {
      var d = today + i, x = new Date(d * DAY), w = x.getUTCDay();
      return el('button', { type: 'button', className: (w === 0 ? 'sun ' : '') + (by[d] ? 'has' : ''), ariaPressed: String(pick === d), ariaLabel: md(d) + '요일 ' + (by[d] ? by[d].length + '건' : '비어 있음'), onclick: function () { pick = pick === d ? null : d; var l = document.querySelector('.strip').scrollLeft; draw(); document.querySelector('.strip').scrollLeft = l; } },
        el('small', { textContent: i ? WD[w] : '오늘' }), el('b', { textContent: x.getUTCDate() === 1 || !i ? (x.getUTCMonth() + 1) + '/' + x.getUTCDate() : x.getUTCDate() }), all('span', {}, (by[d] || []).slice(0, 3).map(function (e) { var q = el('i'); q.style.background = e.color; return q; })));
    }));
    var days = Object.keys(by).map(Number).filter(function (d) { return pick === null || d === pick; }).sort(function (a, b) { return a - b; });
    return [calNote ? el('p', { className: 'sub warn', textContent: calNote }) : null, strip].concat(days.length ? days.map(function (d) {
      return all('section', { className: 'dayb' }, [el('h2', {}, near(d) ? el('b', { textContent: near(d) + ' ' }) : null, md(d))].concat(by[d].map(dayRow)));
    }) : [el('p', { className: 'sub empty', textContent: pick === null ? (cal ? '앞으로 잡힌 일정이 없습니다.' : '스케줄을 불러오는 중입니다.') : '이날은 비어 있습니다.' })],
      el('a', { className: 'btn', href: NOTIFY + '/m', target: '_blank', rel: 'noopener', textContent: '예약 확정, 지난 스케줄은 문자 화면에서' }));
  }
  function mapUrl(a) { var r = a.match(/^.*(?:로|길)\s*\d+(?:-\d+)?(?=[\s,(]|$)/); return 'https://map.naver.com/p/search/' + encodeURIComponent(r ? r[0] : a.replace(/\([^)]*\)/g, ' ').replace(/\d+\s*(동|호|층)(?=[\s,]|$)/g, ' ').replace(/\s+/g, ' ').trim()); }
  function eventSheet(e) {
    var d = day0(startOf(e)), t = e.allDay ? '종일' : clock(startOf(e)) + ' ~ ' + clock(endOf(e));
    open((near(d) ? near(d) + ', ' : '') + md(d), [
      el('p', { className: 'big', textContent: t }), marks(e), el('p', { className: 'sub', textContent: e.title }),
      all('div', { className: 'calls' }, e.people.map(function (p) { return el('a', { className: 'btn', href: 'tel:' + p.phone, textContent: '전화 ' + (p.name || '고객') + ' ' + phone(p.phone) }); }).concat(
        e.people.length ? el('button', { type: 'button', className: 'ghost', textContent: '이 고객에게 문자', onclick: function () { who = e.id; svc = e.svc === '입주' ? 'm' : 'g'; sheet.close(); go('sms'); } }) : null,
        e.place ? el('a', { className: 'btn', href: mapUrl(e.place), target: '_blank', rel: 'noopener', textContent: '지도에서 보기' }) : null)),
      planView(e), photos(e),
      e.desc ? callable(e.desc.replace(PLAN, '').trim()) : null,
      e.sms.length ? all('div', { className: 'smsl' }, [el('h2', { textContent: '문자' })].concat(e.sms.map(function (m) { return smsRow({ e: e, m: m }, true); }))) : null,
      e.url ? el('a', { className: 'btn', href: e.url, target: '_blank', rel: 'noopener', textContent: '구글 캘린더에서 열기' }) : null]);
  }

  /* 고객이 예약 페이지에서 고른 집 평면도. 일정 내용의 "평면도: 이름 / 방 이름들 / 글자" 줄을 읽어 그린다 */
  var PLAN = /(?:^|\n)[^\S\n]*평면도:[^\S\n]*([^\n\/]*)\/([^\n\/]*)\/[^\S\n]*(P[A-Za-z]{10,})[^\S\n]*(?=\n|$)/;
  function planOf(e) { var m = PLAN.exec(e.desc || ''); return m ? { name: m[1].trim(), names: m[2].trim(), code: m[3] } : null; }
  function planView(e) {
    var p = planOf(e); if (!p) return null;
    var box = el('div', { className: 'planv' }, el('p', { className: 'sub', textContent: '평면도를 여는 중입니다' })), big = el('button', { type: 'button', className: 'ghost', textContent: '평면도 크게 보기', onclick: function () {
      var on = box.classList.toggle('bigv'); tip.hidden = !on; big.textContent = on ? '작게 보기' : '평면도 크게 보기'; } });
    var tip = el('p', { className: 'sub', hidden: true, textContent: '도면을 두 손가락으로 벌리면 가로세로 길이가 나옵니다.' });
    roomFile('room.txt').then(function (t) {
      window.HubRoom = { homes: [], apts: {} };
      var v = JSON.stringify({ code: p.code, names: p.names }).replace(/</g, '\\u003c');
      box.replaceChildren(el('iframe', { title: '고객이 고른 집 평면도', tabIndex: -1, srcdoc: t.replace('<script>', function () { return '<script>window.PLAN_VIEW=' + v + '</' + 'script><script>'; }) }));
    }).catch(function () { box.replaceChildren(el('p', { className: 'sub', textContent: '평면도를 열지 못했습니다. 인터넷 연결을 확인한 뒤 다시 눌러 주세요.' })); });
    return el('div', { className: 'cust' }, el('h2', { textContent: '고객이 고른 집 평면도' }), el('p', { className: 'sub', textContent: p.name }), box, big, tip);
  }

  // 일정 내용에 적힌 전화번호도 누르면 바로 통화 앱이 열린다
  function callable(text) {
    return all('p', { className: 'body' }, text.split(/(01[016789][-. ]?\d{3,4}[-. ]?\d{4})/).map(function (x, i) { return i % 2 ? el('a', { href: 'tel:' + x.replace(/\D/g, ''), textContent: x }) : x; }));
  }
  /* 고객이 보낸 사진: 파일은 드라이브의 상황판 폴더에, 어느 예약 것인지는 config/pic-<일정>에 둔다 */
  function picsOf(e) { var n = conf('pic-' + e.id).files || []; return n.filter(function (id) { return D.data.media[id]; }); }
  function photos(e) {
    var L = picsOf(e), note = el('p', { className: 'sub say1', role: 'status' }), sure = false;
    if (!D.data || !/^[\w-]{1,70}$/.test(e.id) || (!e.people.length && !L.length)) return null;
    var input = el('input', { type: 'file', accept: 'image/*', multiple: true, onchange: function () { addPics(e, Array.from(input.files), note, label); } }), label = el('label', { className: 'addpic' }, input, L.length ? '사진 더 넣기' : '고객 사진 넣기');
    return all('div', { className: 'cust' }, [L.length ? el('h2', { textContent: '고객 사진 ' + L.length }) : null,
      L.length ? all('div', { className: 'shelf' }, L.map(function (id, i) { var m = D.data.media[id]; return el('button', { type: 'button', className: 'ph', ariaLabel: '고객 사진 ' + (i + 1) + ' 크게 보기', onclick: function () { D.open({ m: m, name: '고객 사진 ' + (i + 1) }); } }, D.pic(m)); })) : null,
      label, L.length ? el('button', { type: 'button', className: 'link1', textContent: '마지막 사진 빼기', onclick: function () {
        if (!sure) { sure = true; this.textContent = '한 번 더 누르면 뺍니다'; return; }
        this.disabled = true; keepPics(e, L.slice(0, -1), []).then(function () { eventSheet(e); }, function (x) { note.textContent = '빼지 못했습니다. (' + x.message + ')'; });
      } }) : null, note]);
  }
  async function keepPics(e, ids, docs) {
    var d = { files: ids };
    await B.again(function () { return B.call('boardPut', { docs: docs.concat({ p: 'config/pic-' + e.id, d: d }) }); });
    docs.forEach(function (x) { D.data.media[x.p.slice(6)] = x.d; }); D.data.config['pic-' + e.id] = d;
  }
  // 휴대폰 사진은 커서 긴 쪽을 1600으로 줄여 올린다
  async function small(f) {
    try {
      var b = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(b.width, b.height)), c = el('canvas', { width: Math.round(b.width * k), height: Math.round(b.height * k) });
      c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
      return await new Promise(function (ok, no) { c.toBlob(function (x) { if (x) ok(x); else no(); }, 'image/jpeg', 0.85); });
    } catch (x) { return f; }
  }
  async function addPics(e, files, note, label) {
    if (!files.length) return;
    label.hidden = true; var docs = [], failed = '';
    for (var i = 0; i < files.length; i++) {
      note.textContent = '사진 넣는 중 ' + (i + 1) + ' / ' + files.length + ', 화면을 켜 두세요.';
      try {
        var b = await small(files[i]), id = 'ph-' + Date.now().toString(36) + '-' + i + Math.random().toString(36).slice(2, 8), mime = b.type || 'image/jpeg', name = id + '.jpg';
        var url = (await B.again(function () { return B.call('boardSeat', { name: name, size: b.size, mime: mime }); })).url;
        var r = await fetch(url, { method: 'PUT', body: b }), j = await r.json(); if (!j.id) throw new Error(r.status);
        docs.push({ p: 'media/' + id, d: { f: j.id, n: name, size: b.size, mime: mime } });
      } catch (x) { failed = x.message; }
    }
    try { if (docs.length) await keepPics(e, picsOf(e).concat(docs.map(function (x) { return x.p.slice(6); })), docs); } catch (x) { failed = x.message; docs = []; }
    if (docs.length && sheet.open && sheet.contains(note)) { eventSheet(e); note = sheet.querySelector('.cust .say1'); }
    if (failed && note) { note.textContent = (files.length - docs.length) + '장을 넣지 못했습니다. 다시 골라 주세요. (' + failed + ')'; label.hidden = false; }
  }

  /* 예정 문자 */
  function smsRow(x, inside) {
    var p = x.e.people[x.m.who] || {}, sent = x.m.c === 'ok' || x.m.c === 'wait';
    return el('button', { type: 'button', className: 'row1' + (x.m.hand ? ' hot' : ''), onclick: function () { textSheet(x); } },
      el('strong', { textContent: inside ? STAGE[x.m.n] + (p.extra ? ' (신청인)' : '') : (p.name ? p.name + '님' : '고객님') + ' ' + STAGE[x.m.n] }),
      el('small', { textContent: x.m.t + (sent && x.m.at ? ', ' + D.when(x.m.at) : '') }), inside ? null : el('small', { textContent: x.e.when + ' ' + x.e.short }));
  }
  function textSheet(x) {
    var p = x.e.people[x.m.who] || {}, m = x.m;
    open(STAGE[m.n], [el('p', { className: 'big', textContent: (p.name ? p.name + '님 ' : '') + (p.phone ? phone(p.phone) : '') }), el('p', { className: 'sub', textContent: m.t }), el('p', { className: 'body', textContent: m.text || '본문이 저장되어 있지 않습니다.' }),
      m.c === 'plan' ? el('p', { className: 'sub', textContent: '저절로 나가는 문자입니다. 직접 보내면 같은 문자가 두 번 갈 수 있습니다.' }) : null,
      el('a', { className: 'btn', href: NOTIFY + '/m', target: '_blank', rel: 'noopener', textContent: '보냈다고 표시하기, 자동 멈추기' })],
      m.hand && m.text ? smsBar(function () { return m.text; }, function () { return p.phone; }, '보내신 뒤에는 "보냈다고 표시하기"를 눌러 주세요.') : null);
  }
  function drawNext() {
    var c = coming(), hand = c.filter(function (x) { return x.m.hand; }), now = c.filter(function (x) { return !x.m.hand && soon(x); }), rest = c.filter(function (x) { return !x.m.hand && !soon(x); });
    function sec(name, list, note) { return list.length ? all('section', { className: 'dayb' }, [el('h2', { textContent: name + ' ' + list.length }), note ? el('p', { className: 'sub', textContent: note }) : null].concat(list.map(function (x) { return smsRow(x); }))) : null; }
    return [calNote ? el('p', { className: 'sub warn', textContent: calNote }) : null, sec('직접 보낼 문자', hand), sec('오늘 저절로 나가는 문자', now), sec('다음에 나갈 문자', rest),
      c.length ? null : el('p', { className: 'sub empty', textContent: cal ? '예정된 문자가 없습니다.' : '불러오는 중입니다.' }), el('a', { className: 'btn', href: NOTIFY + '/m', target: '_blank', rel: 'noopener', textContent: '문자 화면 열기' })];
  }

  /* 상황별 문자 */
  var svc = 'g', who = '', typed = '';
  var CATS = ['예약', '방문', '작업 뒤', '안내', '내 문구'];
  function saved() { var s = conf('sms'); return { edit: s.edit || {}, own: s.own || [] }; }
  function people() {
    var seen = {}, past = who && !events().some(function (e) { return e.id === who; }) && byId(who); return (past ? [past] : []).concat(events().filter(function (e) { var p = e.people[0]; if (!p || seen[p.phone + e.id] || endOf(e) < Date.now() - DAY) return false; seen[p.phone + e.id] = 1; return true; }));
  }
  function money(e, key) { var m = e.desc.match(new RegExp('(?:^|\\n)\\s*' + key + '\\s*[:：]\\s*([\\d,]+\\s*만?\\s*원)')); return m ? m[1] : ''; }
  function fill(text) {
    var e = byId(who), v = { 계좌: cal && cal.account, 차량번호: cal && cal.car };
    if (e) {
      var p = e.people[0]; v.이름 = p.name || '고객'; v.일시 = e.when; v.주소 = e.place; v.작업 = e.work; v.금액 = money(e, '(?:총액|금액)'); v.잔금 = money(e, '잔금'); v.예약금 = money(e, '예약금') || (cal.deposit || {})[e.svc];
      if (!v.주소) text = text.replace(/^■ 방문 주소 : \{주소\}\n/m, '');
    }
    text = text.replace(/안녕하세요, \{이름\}님/, v.이름 && v.이름 !== '고객' ? '안녕하세요, ' + v.이름 + '님' : '안녕하세요, 고객님');
    return text.replace(/\{([가-힣]+)\}/g, function (a, n) { return v[n] || a; });
  }
  function list() {
    var s = saved();
    return window.HubSms.map(function (t) { return Object.assign({}, t, { text: s.edit[t.id + '_' + svc] || t[svc] || (t.g && !t.m ? t.g : ''), changed: !!s.edit[t.id + '_' + svc] }); }).filter(function (t) { return t.text; })
      .concat(s.own.map(function (o) { return { id: o.id, cat: '내 문구', name: o.name, text: o.text, own: 1 }; }));
  }
  function drawSms() {
    var L = list(), P0 = people(), e = P0.filter(function (x) { return x.id === who; })[0];
    if (who && !e) who = '';
    var sel = el('select', { id: 'whoSel', onchange: function () { who = this.value; var x = P0.filter(function (q) { return q.id === who; })[0]; if (x) svc = x.svc === '입주' ? 'm' : 'g'; draw(); } }, el('option', { value: '', textContent: '고르지 않음 (번호는 문자 앱에서)' }));
    P0.forEach(function (x) { sel.append(el('option', { value: x.id, textContent: firstName(x) + ' · ' + md(day0(startOf(x))) + ' · ' + (x.work || x.short) })); });
    sel.value = who;
    return [el('label', { className: 'f', htmlFor: 'whoSel', textContent: '누구에게 보내나요' }, sel),
      el('div', { className: 'seg' }, el('button', { type: 'button', textContent: '가전케어', ariaCurrent: svc === 'g' ? 'true' : null, onclick: function () { svc = 'g'; draw(); } }), el('button', { type: 'button', textContent: '입주청소', ariaCurrent: svc === 'm' ? 'true' : null, onclick: function () { svc = 'm'; draw(); } }))]
      .concat(CATS.map(function (c) {
        var l = L.filter(function (t) { return t.cat === c; });
        return l.length || c === '내 문구' ? all('section', { className: 'dayb' }, [el('h2', { textContent: c }), all('div', { className: 'chips' }, l.map(function (t) { return el('button', { type: 'button', className: 'chip', textContent: t.name, onclick: function () { writeSheet(t); } }); }).concat(c === '내 문구' ? el('button', { type: 'button', className: 'chip add1', textContent: '+ 새 문구', onclick: function () { editSheet({ own: 1, name: '', text: '' }); } }) : null))]) : null;
      }));
  }
  function writeSheet(t) {
    var e = byId(who), box = el('textarea', { id: 'smsText', value: fill(t.text), ariaLabel: '문자 내용' });
    var foot = smsBar(function () { return box.value; }, function () { return e ? e.people[0].phone : ''; });
    open(t.name, [e ? el('p', { className: 'big', textContent: firstName(e) + ' ' + phone(e.people[0].phone) }) : el('p', { className: 'sub', textContent: '받는 분을 고르지 않아 이름과 일시는 채워지지 않았습니다.' }), box,
      el('button', { type: 'button', className: 'link1', textContent: t.own ? '이 문구 고치기, 지우기' : '이 문구 계속 쓰게 고치기', onclick: function () { editSheet(t); } })], foot);
  }
  // 문구는 드라이브의 상황판 자료(config/sms)에 두어 휴대폰을 바꿔도 남는다
  function editSheet(t) {
    var name = el('input', { id: 'smsName', type: 'text', maxLength: 20, value: t.name, disabled: !t.own }), box = el('textarea', { id: 'smsEdit', value: t.text }), note = el('p', { className: 'sub say1', role: 'status' }), sure = false;
    async function store(change, b) {
      var s = JSON.parse(JSON.stringify(saved())), keep = b.textContent; change(s); b.disabled = true; b.textContent = '저장하는 중';
      try {
        if (!D.data) throw new Error('자료를 아직 받지 못했습니다');
        await B.again(function () { return B.call('boardPut', { docs: [{ p: 'config/sms', d: s }] }); });
        D.data.config.sms = s; sheet.close(); draw();
      } catch (e) { note.textContent = '저장하지 못했습니다. 다시 눌러 주세요. (' + e.message + ')'; b.disabled = false; b.textContent = keep; }
    }
    var drop = t.own ? (t.id ? '지우기' : '') : t.changed ? '처음 문구로' : '';
    open(t.id ? '문구 고치기' : '새 문구', [el('label', { className: 'f', textContent: '이름' }, name), el('label', { className: 'f', textContent: '내용' }, box), el('p', { className: 'sub', textContent: '{이름} {일시} {주소} {작업} {금액} {계좌} 라고 적은 곳은 고객을 고르면 저절로 채워집니다.' })],
      el('div', { className: 'ft' }, note, el('div', { className: 'two' }, drop ? el('button', { type: 'button', className: 'ghost', textContent: drop, onclick: function () {
        if (!sure) { sure = true; this.textContent = '정말 ' + drop; return; }
        store(function (s) { if (t.own) s.own = s.own.filter(function (o) { return o.id !== t.id; }); else delete s.edit[t.id + '_' + svc]; }, this);
      } }) : null, el('button', { type: 'button', textContent: '저장', onclick: function () {
        if (!name.value.trim() || !box.value.trim()) { note.textContent = '이름과 내용을 적어 주세요.'; return; }
        store(function (s) {
          if (!t.own) { s.edit[t.id + '_' + svc] = box.value; return; }
          var o = s.own.filter(function (x) { return x.id === t.id; })[0];
          if (!o) { o = { id: 'my' + Date.now() }; s.own.push(o); }
          o.name = name.value.trim(); o.text = box.value;
        }, this);
      } }))));
  }

  /* 진행 중인 일, 처리한 일 */
  function working() { return D.data ? D.areas().filter(function (a) { return (a.steps || []).some(function (s) { return s.s === 'doing' || s.s === 'todo' || s.s === 'wait'; }); }) : []; }
  function drawDoing() {
    var todo = D.items().filter(D.needs);
    return [todo.length ? el('button', { type: 'button', className: 'todo', onclick: function () { go('todo'); } }, el('strong', { textContent: '내가 할 일 ' + todo.length + '건' }), el('small', { textContent: todo[0].title })) : null].concat(working().map(function (a) {
      var s = a.steps, n = s.filter(function (x) { return x.s === 'done'; }).length, c = D.catOf(a), i = el('i'); i.style.width = Math.round(n / s.length * 100) + '%';
      return all('section', { className: 'job' }, [el('h2', { textContent: a.name }), a.now ? el('p', { textContent: a.now }) : null, el('div', { className: 'pbar', role: 'img', ariaLabel: s.length + '단계 중 ' + n + '단계 끝남' }, i),
        all('ul', { className: 'steps' }, s.filter(function (x) { return x.s !== 'done'; }).slice(0, 3).map(function (x) { return el('li', { className: x.s }, el('b', { textContent: D.STEP[x.s] || '다음' }), el('span', { textContent: x.t })); })),
        el('button', { type: 'button', className: 'link1', textContent: '자료 보기', onclick: function () { go('cat-' + c.id); } })]);
    }));
  }
  var shownDone = 20;
  function drawDone() {
    var L = D.items().filter(function (i) { return !D.needs(i) && !isNaN(Date.parse(i.at)); }).sort(function (a, b) { return Date.parse(b.at) - Date.parse(a.at); }), out = [], last = null, sec;
    L.slice(0, shownDone).forEach(function (i) {
      var d = day0(Date.parse(i.at)), a = D.data.areas[i.area];
      if (d !== last) { last = d; sec = el('section', { className: 'dayb' }, el('h2', {}, near(d) ? el('b', { textContent: '오늘 ' }) : null, md(d))); out.push(sec); }
      sec.append(el('button', { type: 'button', className: 'row1', onclick: function () { go('item-' + i.id); } }, el('strong', { textContent: i.title }), el('small', { textContent: a ? a.name : '' })));
    });
    if (L.length > shownDone) out.push(el('button', { type: 'button', className: 'ghost', textContent: '더 보기 (' + (L.length - shownDone) + ')', onclick: function () { shownDone += 30; draw(); } }));
    return [el('p', { className: 'sub', textContent: '지금까지 ' + L.length + '건' })].concat(out);
  }

  /* 유입경로 */
  function drawFlow() {
    var f = D.flow;
    return [f ? el('div', { className: 'today' }, el('p', {}, el('b', { textContent: '오늘 ' + f.today + '명' }), ' 7일 ' + f.week + '명'), all('ul', { className: 'flowl' }, f.parts.map(function (p) {
      var i = el('i'); i.style.width = Math.max(3, Math.round(p.n / f.parts[0].n * 100)) + '%'; i.style.background = D.COLOR[p.g] || D.COLOR.et; return el('li', {}, el('span', { textContent: p.name }), el('em', {}, i), el('b', { textContent: p.n }));
    }))) : el('p', { className: 'sub empty', textContent: '방문 기록을 불러오는 중입니다.' }), el('button', { type: 'button', textContent: '날짜별, 광고별 그래프 보기', onclick: function () { go('visits'); } }), el('button', { type: 'button', className: 'ghost', textContent: '광고와 유입 자료', onclick: function () { go('cat-flow'); } })];
  }

  /* 바로가기 */
  function link(name, url) { return el('a', { className: 'btn', href: url, target: '_blank', rel: 'noopener', textContent: name }); }
  function group(name, kids) { return all('section', { className: 'dayb' }, [el('h2', { textContent: name }), all('div', { className: 'links2' }, kids)]); }
  function drawWeb() {
    var W = 'https://blinghouse.kr/';
    return [group('홈페이지', [link('첫 화면', W), link('가전케어', W + 'care.html'), link('입주청소', W + 'movein.html'), link('계단청소', W + 'stairs.html')]), group('고객이 예약하는 곳', [link('가전 견적·예약', W + 'care-estimate.html'), link('입주 견적·예약', W + 'movein-estimate.html'), link('계단 견적', W + 'stairs-estimate.html'), link('가격표', W + 'price.html')]),
      group('고객에게 보낼 주소', [['가전케어 예약', 'care-estimate.html'], ['입주청소 예약', 'movein-estimate.html']].map(function (x) { return el('button', { type: 'button', className: 'ghost', textContent: x[0] + ' 주소 복사', onclick: async function () { this.textContent = await copy(W + x[1] + '?f=sms') ? '복사했습니다' : '복사가 안 됐습니다'; } }); }))];
  }
  function drawMore() {
    return [$('tools'), group('드라이브', [el('button', { type: 'button', className: 'ghost', textContent: '현장 폴더 보기', onclick: function () { B.folders(); } }), link('구글 드라이브', 'https://drive.google.com/drive/my-drive')]),
      group('고객 채팅', [link('숨고', 'https://soomgo.com/pro/chats'), link('당근', 'https://business.daangn.com/'), link('네이버 톡톡', 'https://partner.talk.naver.com/'), link('카카오채널', 'https://business.kakao.com/')]),
      group('영상과 글', [link('유튜브 스튜디오', 'https://studio.youtube.com/'), link('네이버 블로그', 'https://blog.naver.com/')]),
      group('그 밖', [link('Claude 대화', 'https://claude.ai/code/project/chan_01Da5UnVmMQX3pUGv2DmyJ5L'), link('문자 화면', NOTIFY + '/m'), link('구글 캘린더', 'https://calendar.google.com/'), el('button', { type: 'button', className: 'ghost', textContent: '올리던 것 초기화', onclick: function () { B.reset(); } })])];
  }

  /* 방배치 프로그램: 누르면 바로 이 안에서 열린다. 프로그램 파일(room.txt, room.json)에는 실제 단지 배치가 없고,
     그것은 연결된 휴대폰에서만 상황판 자료(config/room)로 받아 프로그램에 끼워 넣는다 */
  var ROOM_V = 11, roomGot = null, roomTry = 0;
  async function roomFile(f) { var r = await fetch(f + '?v=' + ROOM_V); if (!r.ok) throw new Error(f); return f === 'room.txt' ? r.text() : r.json(); }
  async function openRoom() {
    var box = $('room'), n = ++roomTry; B.show('room');
    box.replaceChildren(el('p', { className: 'sub', textContent: '여는 중입니다' }));
    try {
      if (!roomGot) roomGot = await Promise.all(['room.txt', 'room.json'].map(roomFile));
      if (!conf('room').homes && !B.demo) await D.refresh();
      var c = conf('room'), apts = JSON.parse(JSON.stringify(roomGot[1]));
      JSON.parse(c.rows || '[]').forEach(function (r) { var l = ((apts[r[0]] || {})[r[1]] || {})[r[2]]; if (l && l[r[3]]) l[r[3]][2] = r[4]; });
      if (n !== roomTry || at() !== 'room') return;
      window.HubRoom = { homes: JSON.parse(c.homes || '[]'), apts: apts };
      box.replaceChildren(el('iframe', { title: '집 평면도 선택', srcdoc: roomGot[0] }));
    } catch (e) {
      roomGot = null; if (n !== roomTry) return;
      box.replaceChildren(el('p', { className: 'sub', textContent: '집 평면도를 열지 못했습니다. 인터넷 연결을 확인한 뒤 오른쪽 위의 새로고침을 눌러 주세요.' }));
    }
  }

  /* 화면 이동. 휴대폰의 뒤로 가기가 그대로 통한다 */
  var DRAW = { plan: drawPlan, sms: drawSms, next: drawNext, doing: drawDoing, done: drawDone, flow: drawFlow, web: drawWeb, more: drawMore }, was = null;
  function at() { return location.hash.slice(1); }
  function go(h) { if (at() === h) route(); else location.hash = h; }
  function title(h) {
    var m = /^(cat|item)-(.+)$/.exec(h); if (!m) return NAME[h] || '블링하우스 통합관';
    if (m[1] === 'cat') return (D.CATS.filter(function (c) { return c.id === m[2]; })[0] || {}).name || ''; return '자료';
  }
  function route() {
    var h = at(), y = was === h ? scrollY : 0;
    document.querySelectorAll('dialog[open]').forEach(function (d) { d.close(); });
    if (h === 'media') { location.replace('#cat-video'); return; }
    if (was === 'room' && h !== 'room') $('room').replaceChildren();
    if (was !== h) { B.leave(); if (h !== 'plan') pick = null; if (!h) tab = 'now'; }
    was = h; $('barName').textContent = title(h);
    document.body.classList.toggle('athome', !h);
    if (!h) { B.show('home'); drawHome(); }
    else if (h === 'up') B.upload();
    else if (h === 'make') B.sites();
    else if (h === 'room') openRoom();
    else if (DRAW[h]) { B.show('hubview'); draw(); }
    else { $('board').className = /^cat-/.test(h) ? 'cat' : ''; B.show('board'); D.draw(); }
    scrollTo(0, y); if (h === 'plan' && tab === 'past') loadOld(); if (!h || h === 'plan' || h === 'next' || h === 'sms') loadCal();
  }
  function draw() { var h = at(); if (DRAW[h] && !view.hidden) { if ($('tools').parentNode === view) document.body.append($('tools')); $('tools').hidden = h !== 'more'; view.replaceChildren.apply(view, DRAW[h]().filter(Boolean)); } }
  // 새 자료가 오면 지금 보는 화면만 다시 그린다. 글을 쓰는 중이거나 고르는 중이면 건드리지 않는다
  function paint() { if (!at()) drawHome(); else if (DRAW[at()] && at() !== 'more' && !(document.activeElement && /SELECT|TEXTAREA|INPUT/.test(document.activeElement.tagName))) { var s = view.querySelector('.strip,.months'), l = s ? s.scrollLeft : 0; draw(); s = view.querySelector('.strip,.months'); if (s) s.scrollLeft = l; } }
  async function reload() {
    var b = document.querySelectorAll('.ic'); b.forEach(function (x) { x.classList.add('spin'); });
    if (at() === 'make') B.sites(); else if (at() === 'room') { await D.refresh(); await openRoom(); } else await Promise.all([D.refresh(), loadCal(true), at() === 'plan' && tab === 'past' ? loadOld(true) : null]);
    b.forEach(function (x) { x.classList.remove('spin'); }); document.querySelectorAll('.ic.spin').forEach(function (x) { x.classList.remove('spin'); });
  }
  window.Hub = { shown: function () {} };
  $('goBack').append(icon('back')); $('barRe').append(icon('run'));
  $('goBack').onclick = function () { if (history.state && history.state.in) history.back(); else location.replace('#'); };
  $('barRe').onclick = reload;
  $('dock').append.apply($('dock'), [['', '처음으로', 'home'], ['plan', '스케줄', 'cal'], ['sms', '문자', 'sms'], ['up', '사진', 'up']].map(function (x) { return el('button', { type: 'button', onclick: function () { go(x[0]); } }, icon(x[2]), x[1]); }));
  addEventListener('hashchange', function () { if (!history.state) history.replaceState({ in: 1 }, ''); route(); });
  addEventListener('bling-board', function () { paint(); loadCal(); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) loadCal(); });
  setInterval(function () { if (!at() && !document.hidden) drawHome(); }, B.local ? 1000 : 20000); setInterval(loadCal, 600000);
  if ('serviceWorker' in navigator && !B.demo) navigator.serviceWorker.register('sw.js').catch(function () {});
  route();
})();
