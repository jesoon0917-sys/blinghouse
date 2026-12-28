// 블링하우스 상황판: 큰 카테고리 네 개로 진행 상황과 만든 자료를 보여 준다
// 자료는 이 파일에 없다. 연결된 휴대폰에서만 대표님 드라이브의 상황판 자료를 받아 온다
(function () {
  'use strict';
  var B = window.Bling, $ = function (id) { return document.getElementById(id); }, box = $('board'), film = $('film');
  if (!B || !B.on) return;
  // 카테고리와 그 안에 들어가는 분야. 새 분야는 분야 자료의 cat 값을 따르고, 없으면 그 밖의 일로 간다
  var CATS = [
    { id: 'video', name: '영상', areas: ['kling', 'gemini-video', 'higgs', 'youtube', 'video-archive'] },
    { id: 'posting', name: '포스팅', areas: ['blog', 'clip', 'comment'] },
    { id: 'flow', name: '유입경로', areas: ['flow', 'naver', 'daangn'] },
    { id: 'room', name: '방배치 프로그램', areas: ['room-plan'] },
    { id: 'etc', name: '그 밖의 일', areas: ['chat', 'etc'] }
  ];
  var STEP = { done: '끝남', doing: '하는 중', wait: '대표님 답', todo: '다음' };
  var PC = 'https://claude.ai/artifact/AgmbE4RDtYyFEFytHhj7wM';
  var data = null, note = '', flow = null, drawn = '';

  function el(tag, props) {
    var e = Object.assign(document.createElement(tag), props);
    for (var i = 2; i < arguments.length; i++) if (arguments[i] != null) e.append(arguments[i]);
    return e;
  }
  function all(tag, props, kids) { return el.apply(null, [tag, props].concat(kids.filter(function (k) { return k != null; }))); }
  function safe(u) { return typeof u === 'string' && /^https:\/\//.test(u) ? u : ''; }
  function when(s) {
    var d = new Date(s); if (isNaN(d)) return '';
    var t = d.toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' });
    return (d.toDateString() === new Date().toDateString() ? '오늘 ' : (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ') + t;
  }

  /* 자료 */
  function rows(k) { return Object.keys(data[k]).map(function (id) { return Object.assign({}, data[k][id], { id: id }); }); }
  function areas() { return rows('areas').sort(function (a, b) { return (a.order == null ? 99 : a.order) - (b.order == null ? 99 : b.order); }); }
  function items() { return rows('items').sort(function (a, b) { return String(b.at).localeCompare(String(a.at)); }); }
  function st(i) { return data.state[i.id] || {}; }
  function needs(i) { return !!i.ask && st(i).doneAsk !== i.ask; }
  function gone(i) { return (st(i).hidden || i.kind === 'todo') && !needs(i); }
  function catOf(a) {
    var own = a && CATS.filter(function (c) { return c.id === a.cat; })[0];
    return own || CATS.filter(function (c) { return a && c.areas.indexOf(a.id) >= 0; })[0] || CATS[4];
  }
  function inCat(c) { return areas().filter(function (a) { return catOf(a) === c; }); }
  function itemsOf(list) { var ids = list.map(function (a) { return a.id; }); return items().filter(function (i) { return ids.indexOf(i.area) >= 0; }); }
  function isPic(f) { return /\.(jpe?g|png|webp|gif)$/i.test(f.name || ''); }
  // 자료 하나에 든 영상과 사진. 드라이브에 있는 것은 m에 위치가 있다
  function files(i) {
    return (i.files || []).map(function (f, n) {
      var m = data.media[f.id], video = m ? /^video/.test(m.mime) : i.kind === 'video' && !isPic(f);
      return { m: m, video: video, name: (f.name || '').replace(/\.\w{2,4}$/, '').replace(/_/g, ' ') || i.title + ((i.files.length > 1) ? ' ' + (n + 1) : '') };
    });
  }
  function shots(i) { var f = files(i), v = f.filter(function (x) { return x.video; }); return i.kind === 'video' && v.length ? v : f; }

  /* 작은 그림: 한 번 받은 것은 휴대폰에 두고 다시 받지 않는다 */
  var have = {}, want = {}, timer = 0;
  function paint(img, id) {
    img.dataset.f = id; img.alt = '';
    if (have[id]) { img.src = have[id]; return img; }
    want[id] = 1; clearTimeout(timer); timer = setTimeout(fetchThumbs, 60);
    return img;
  }
  async function fetchThumbs() {
    var ids = Object.keys(want), c = null; want = {};
    try { c = await caches.open('bling-thumbs'); } catch (e) {}
    var miss = [];
    await Promise.all(ids.map(async function (id) {
      var r = c && await c.match('/app/t/' + id).catch(function () {});
      if (r) got(id, URL.createObjectURL(await r.blob())); else miss.push(id);
    }));
    var parts = []; while (miss.length) parts.push(miss.splice(0, 10));
    async function work() {
      for (var p; (p = parts.shift());) {
        try {
          var t = (await B.again(function (q) { return function () { return B.call('boardThumbs', { files: q }); }; }(p))).thumbs;
          for (var id in t) { got(id, t[id]); if (c) c.put('/app/t/' + id, await fetch(t[id])).catch(function () {}); }
        } catch (e) {}
      }
    }
    await Promise.all([work(), work(), work()]);
  }
  function got(id, src) { have[id] = src; document.querySelectorAll('img[data-f="' + id + '"]').forEach(function (i) { i.src = src; }); }
  function pic(m) { return paint(new Image(), m.f); }

  /* 불러오기 */
  var KEEP = 'bling_board';
  try { data = JSON.parse(localStorage.getItem(KEEP)); } catch (e) {}
  var asking = false;
  async function load(loud) {
    if (asking || document.hidden) return; asking = true;
    try {
      var r = await (loud || !data ? B.again(function () { return ask(); }) : ask());
      if (r.board) { data = r.board; setup(); try { localStorage.setItem(KEEP, JSON.stringify(data)); } catch (e) {} }
      note = '';
    } catch (e) { note = data ? '새 소식을 받지 못했습니다. 마지막에 받은 내용입니다.' : '상황판을 불러오지 못했습니다. (' + e.message + ')'; }
    asking = false; draw();
  }
  function ask() { return B.call('board', { rev: data ? data.rev : 0 }); }
  // 유입경로 화면은 열쇠가 있어야 열린다. 열쇠는 상황판 자료와 함께 받아 이 휴대폰에만 둔다
  function setup() {
    var k = data.config.flow && data.config.flow.key;
    try { if (k && !localStorage.getItem('bh_flow_key')) localStorage.setItem('bh_flow_key', k); if (localStorage.getItem('bh_me') === null) localStorage.setItem('bh_me', '1'); } catch (e) {}
  }
  async function mark(i, m) {
    var old = data.state[i.id]; data.state[i.id] = Object.assign({}, old, m); draw();
    try { await B.again(function () { return B.call('boardMark', { id: i.id, mark: m }); }); }
    catch (e) { if (old) data.state[i.id] = old; else delete data.state[i.id]; if (!('seen' in m)) note = '표시를 저장하지 못했습니다. 다시 눌러 주세요.'; draw(); }
  }

  /* 오늘 들어온 방문. 경로를 나누는 규칙은 유입경로 화면과 같은 것을 쓴다 */
  var COLOR = { nv: '#5be07a', sg: '#b3a4ff', dg: '#ff9a5c', gg: '#7cc0ff', kk: '#ffd23f', sm: '#4fe3c4', yt: '#ff8b8b', et: '#c9d3e6' };
  async function visits() {
    var key = ''; try { key = localStorage.getItem('bh_flow_key') || ''; } catch (e) {}
    var R = window.FlowRules; if (!key || !R || document.hidden) return;
    try {
      var KST = 9 * 3600000, DAY = 86400000, now = Date.now(), t0 = Math.floor((now + KST) / DAY) * DAY - KST;
      var api = B.local ? '/flowapi' : 'https://bh-flow.jesoon0917-c48.workers.dev';
      var r = await fetch(api + '/data?from=' + (t0 - 6 * DAY) + '&to=' + now, { headers: { 'x-flow-key': key } }), j = await r.json();
      if (!r.ok || !j.visits) return;
      var mine = {}; j.visits.forEach(function (v) { if (/[?&]bh_me=1(&|$)/.test(v.qs || '')) mine[v.uid] = 1; });
      var me = ''; try { if (localStorage.getItem('bh_me') === '1') me = localStorage.getItem('bh_uid') || ''; } catch (e) {}
      if (me) mine[me] = 1;
      var list = j.visits.filter(function (v) { return !mine[v.uid]; }), g = {};
      list.forEach(function (v) { var c = R.CH[R.classify(v).c] || R.CH.site; g[c[0]] = (g[c[0]] || 0) + 1; });
      flow = { today: list.filter(function (v) { return v.at >= t0; }).length, week: list.length, parts: R.GROUPS.map(function (x) { return { g: x[0], name: x[1], n: g[x[0]] || 0 }; }).filter(function (x) { return x.n; }).sort(function (a, b) { return b.n - a.n; }) };
      draw();
    } catch (e) {}
  }

  /* 화면 */
  function go(h) { if (location.hash.slice(1) === h) draw(); else location.hash = h; }
  function back(to, name) { return el('button', { type: 'button', className: 'back', textContent: '‹ ' + name, onclick: function () { go(to); } }); }
  function newest(list) { return list.slice().sort(function (a, b) { return Date.parse(b.at) - Date.parse(a.at); })[0]; }

  function card(c) {
    var list = inCat(c), its = itemsOf(list), n = its.filter(needs).length, art = el('span', { className: 'art' }), line = '', pics = [];
    its.filter(function (i) { return !gone(i); }).forEach(function (i) { var s = shots(i).filter(function (x) { return x.m; })[0]; if (s) pics.push(s.m); });
    if (c.id === 'video') {
      pics.slice(0, 3).forEach(function (m) { art.append(pic(m)); });
      line = '영상 ' + its.reduce(function (s, i) { return s + files(i).filter(function (f) { return f.video; }).length; }, 0) + '개';
    } else if (c.id === 'posting') {
      if (pics[0]) art.append(pic(pics[0]));
      var wait = list.reduce(function (s, a) { return s + (a.steps || []).filter(function (x) { return x.s === 'wait'; }).length; }, 0);
      line = wait ? '올릴 것 ' + wait + '건' : '올릴 것 없음';
    } else if (c.id === 'flow') {
      if (flow) {
        art.append(el('b', { className: 'num', textContent: flow.today }), el('span', { className: 'cap', textContent: '오늘 방문' }), bar());
        line = '7일 ' + flow.week + '명' + (flow.parts[0] ? ', ' + flow.parts[0].name + ' 1위' : '');
      } else line = '방문과 광고';
    } else {
      var cover = data.media['room-plan-cover']; if (cover) art.append(pic(cover));
      line = '집 배치 그려 보기';
    }
    return el('button', { type: 'button', className: 'cat c-' + c.id, onclick: function () { go('cat-' + c.id); } }, art,
      el('span', { className: 'txt' }, el('strong', { textContent: c.name }), el('small', { textContent: line })), n ? el('i', { className: 'cnt', textContent: '할 일 ' + n }) : null);
  }
  function bar() {
    return all('span', { className: 'mix' }, flow.parts.map(function (p) { var e = el('i', { title: p.name + ' ' + p.n }); e.style.flexGrow = p.n; e.style.background = COLOR[p.g] || COLOR.et; return e; }));
  }
  function home() {
    var todo = items().filter(needs), etc = CATS[4], rest = inCat(etc);
    return [
      todo.length ? el('button', { type: 'button', className: 'todo', onclick: function () { go('todo'); } }, el('strong', { textContent: '대표님이 하실 일 ' + todo.length + '건' }), el('small', { textContent: todo[0].title })) : null,
      all('div', { className: 'cats' }, CATS.slice(0, 4).map(card)),
      rest.length ? el('button', { type: 'button', className: 'line', onclick: function () { go('cat-etc'); } }, el('strong', { textContent: etc.name }), el('small', { textContent: rest.map(function (a) { return a.name; }).join(', ') })) : null,
      el('p', { className: 'sub stamp', textContent: '마지막 소식 ' + when(new Date(data.rev)) })
    ];
  }
  function tile(i) {
    var s = shots(i), m = (s.filter(function (x) { return x.m; })[0] || {}).m, th = el('span', { className: 'th' }), n = s.length;
    if (m) th.append(pic(m)); else th.append(el('em', { textContent: { video: '영상', table: '표', image: '사진', doc: '글' }[i.kind] || '글' }));
    if (n > 1) th.append(el('i', { textContent: n + (s[0].video ? '편' : '장') }));
    return el('button', { type: 'button', className: 'tile' + (needs(i) ? ' need' : ''), onclick: function () { go('item-' + i.id); } }, th,
      el('strong', { textContent: i.title }), el('small', {}, st(i).seen ? null : el('b', { textContent: '새로 옴 ' }), when(i.at)));
  }
  function ask1(i) { return el('button', { type: 'button', className: 'todo', onclick: function () { go('item-' + i.id); } }, el('strong', { textContent: i.title }), el('small', { textContent: i.ask })); }
  function area(a) {
    var its = items().filter(function (i) { return i.area === a.id; }), live = its.filter(function (i) { return !gone(i) && !needs(i); }), old = its.filter(function (i) { return gone(i) && i.kind !== 'todo'; });
    var steps = (a.steps || []).length ? el('details', {}, el('summary', { textContent: '진행 순서 ' + a.steps.filter(function (x) { return x.s === 'done'; }).length + ' / ' + a.steps.length }),
      all('ul', { className: 'steps' }, a.steps.map(function (x) { return el('li', { className: STEP[x.s] ? x.s : 'todo' }, el('b', { textContent: STEP[x.s] || '다음' }), el('span', { textContent: x.t })); }))) : null;
    var links = (a.links || []).filter(function (l) { return safe(l.url) && l.url.indexOf('blinghouse.kr/flow') < 0; });
    return all('section', { className: 'area' }, [el('h2', { textContent: a.name }), a.now ? el('p', { textContent: a.now }) : null, a.next ? el('p', { className: 'next' }, el('b', { textContent: '다음 ' }), a.next) : null,
      all('div', { className: 'asks' }, its.filter(needs).map(ask1)), live.length ? all('div', { className: 'shelf' }, live.map(tile)) : null, steps,
      old.length ? el('details', {}, el('summary', { textContent: '치운 자료 ' + old.length + '건' }), all('div', { className: 'shelf' }, old.map(tile))) : null,
      links.length ? all('div', { className: 'links' }, links.map(function (l) { return el('a', { className: 'btn', href: l.url, target: '_blank', rel: 'noopener', textContent: l.label }); })) : null]);
  }
  function category(c) {
    var top = [back('', '상황판'), el('h1', { textContent: c.name })];
    if (c.id === 'posting') top.push(el('div', { className: 'two' }, el('button', { type: 'button', textContent: '사진 올리기', onclick: function () { B.upload(); } }), el('button', { type: 'button', className: 'ghost', textContent: '글·영상 만들기', onclick: function () { B.sites(); } })));
    if (c.id === 'flow') top.push(el('button', { type: 'button', textContent: '유입경로 자세히 보기', onclick: function () { go('visits'); } }),
      flow ? el('div', { className: 'today' }, el('p', {}, el('b', { textContent: '오늘 ' + flow.today + '명' }), ' 7일 ' + flow.week + '명'), bar(), all('ul', { className: 'key' }, flow.parts.map(function (p) { var d = el('i'); d.style.background = COLOR[p.g] || COLOR.et; return el('li', {}, d, p.name + ' ' + p.n); }))) : null);
    if (c.id === 'room' && data.media['room-plan-cover']) top.push(el('div', { className: 'cover' }, pic(data.media['room-plan-cover'])));
    return top.concat(inCat(c).map(area));
  }
  function item(i) {
    var a = data.areas[i.area], c = catOf(a && Object.assign({ id: i.area }, a)), f = files(i), url = safe(i.url), th = safe(i.askUrl), out = [back('cat-' + c.id, c.name), el('h1', { textContent: i.title })];
    if (needs(i)) out.push(el('div', { className: 'ask' }, el('b', { textContent: '대표님이 하실 일' }), el('p', { textContent: i.ask }), th ? el('a', { className: 'btn', href: th, target: '_blank', rel: 'noopener', textContent: '답하러 가기' }) : null, el('button', { type: 'button', className: 'ghost', textContent: '처리했음', onclick: function () { mark(i, { doneAsk: i.ask }); } })));
    if (i.note) out.push(el('p', { className: 'say', textContent: i.note }));
    var ready = f.filter(function (x) { return x.m; }), miss = f.length - ready.length;
    if (ready.length) out.push(all('div', { className: 'media' + (ready.length === 1 ? ' one' : '') }, ready.map(function (x) {
      var t = el('span', { className: 'th' }, pic(x.m), x.video ? el('i', { className: 'play', textContent: '▶' }) : null);
      return el('button', { type: 'button', className: 'tile', onclick: function () { open(x); } }, t, el('strong', { textContent: x.name }));
    })));
    if (miss) out.push(el('a', { className: 'btn', href: PC + '#item-' + i.id, target: '_blank', rel: 'noopener', textContent: (ready.length ? '나머지 ' + miss + '개는 ' : '') + 'Claude 상황판에서 보기' }));
    if (i.cols && i.rows) out.push(el('div', { className: 'scroll' }, el('table', {}, el('thead', {}, all('tr', {}, i.cols.map(function (x) { return el('th', { textContent: x }); }))),
      all('tbody', {}, i.rows.map(function (r) { return all('tr', {}, (Array.isArray(r) ? r : r.cells || []).map(function (x) { return el('td', { textContent: x == null ? '' : x }); })); })))));
    if (i.body) out.push(el('p', { className: 'body', textContent: i.body }), el('button', { type: 'button', className: 'ghost', textContent: '글 복사', onclick: async function () { try { await navigator.clipboard.writeText(i.body); this.textContent = '복사했습니다'; } catch (e) { this.textContent = '글을 길게 눌러 복사해 주세요'; } } }));
    if (url) out.push(el('a', { className: 'btn', href: url, target: '_blank', rel: 'noopener', textContent: '열기' }));
    if (!needs(i) && i.kind !== 'todo') out.push(el('button', { type: 'button', className: 'ghost', textContent: gone(i) ? '다시 꺼내 두기' : '다 봤으니 치우기', onclick: function () { mark(i, { hidden: !gone(i) }); } }));
    return out;
  }

  /* 영상과 사진 크게 보기 */
  var held = [], turn = 0;
  async function open(x) {
    var my = ++turn, m = x.m, stage = el('div', { className: 'stage' }, pic(m)), say = el('p', { role: 'status', textContent: '불러오는 중입니다.' }), save = el('button', { type: 'button', textContent: '휴대폰에 저장', disabled: true });
    film.replaceChildren(el('div', { className: 'hd' }, el('h1', { textContent: x.name }), el('button', { type: 'button', className: 'ghost', textContent: '닫기', onclick: function () { film.close(); } })), stage, say,
      el('div', { className: 'two' }, save, el('a', { className: 'btn', href: 'https://drive.google.com/file/d/' + m.f + '/view', target: '_blank', rel: 'noopener', textContent: '드라이브에서 보기' })));
    if (!film.open) film.showModal();
    try {
      var h = held.filter(function (q) { return q.f === m.f; })[0];
      if (!h) {
        var blob = await B.grab({ id: m.f, size: m.size, mime: m.mime, board: true }, function (n) { if (my === turn) say.textContent = '불러오는 중 ' + Math.floor(n / m.size * 100) + '%' + (m.size > 12e6 ? ', 바로 보시려면 "드라이브에서 보기"를 눌러 주세요.' : ''); });
        h = { f: m.f, blob: blob, url: URL.createObjectURL(blob) }; held.unshift(h);
        held.splice(4).forEach(function (q) { URL.revokeObjectURL(q.url); });
      }
      if (my !== turn) return;
      say.textContent = ''; save.disabled = false;
      save.onclick = function () { B.save({ name: x.name + (m.mime === 'image/png' ? '.png' : m.mime === 'image/gif' ? '.gif' : /^video/.test(m.mime) ? '.mp4' : '.jpg') }, h.blob); save.textContent = '저장했습니다'; };
      if (/^video/.test(m.mime)) { var v = el('video', { src: h.url, controls: true, playsInline: true, autoplay: true }); if (have[m.f]) v.poster = have[m.f]; stage.replaceChildren(v); }
      else stage.replaceChildren(el('img', { src: h.url, alt: x.name }));
    } catch (e) { if (my === turn) say.textContent = '불러오지 못했습니다. "드라이브에서 보기"를 눌러 주세요. (' + e.message + ')'; }
  }
  film.addEventListener('close', function () { turn++; film.replaceChildren(); });

  function draw() {
    if (box.hidden) return;
    if (!data) { box.replaceChildren(el('p', { className: 'sub', textContent: note || '상황판을 불러오는 중입니다.' }), note ? el('button', { type: 'button', textContent: '다시 불러오기', onclick: function () { note = ''; draw(); load(true); } }) : ''); return; }
    var h = location.hash.slice(1), m = /^(cat|item)-(.+)$/.exec(h), sig = JSON.stringify([h, data.rev, data.state, note, h && !/^cat-flow$/.test(h) ? 0 : flow]);
    if (sig === drawn) return;
    var same = drawn.indexOf(JSON.stringify(h)) === 1, y = scrollY, shelves = same ? Array.from(box.querySelectorAll('.shelf'), function (s) { return s.scrollLeft; }) : [], opened = same ? Array.from(box.querySelectorAll('details'), function (d) { return d.open; }) : [];
    drawn = sig;
    var c = m && m[1] === 'cat' && CATS.filter(function (x) { return x.id === m[2]; })[0], i = m && m[1] === 'item' && data.items[m[2]] && Object.assign({ id: m[2] }, data.items[m[2]]);
    var kids = h === 'visits' ? [back('cat-flow', '유입경로'), el('iframe', { src: '/flow/', title: '유입경로', className: 'frame' })]
      : h === 'todo' ? [back('', '상황판'), el('h1', { textContent: '대표님이 하실 일' })].concat(items().filter(needs).map(ask1))
      : c ? category(c) : i ? item(i) : home();
    document.body.classList.toggle('deep', !!h);
    box.replaceChildren.apply(box, [note ? el('p', { className: 'sub warn', textContent: note }) : null].concat(kids).filter(Boolean));
    if (same) { box.querySelectorAll('.shelf').forEach(function (s, n) { s.scrollLeft = shelves[n] || 0; }); box.querySelectorAll('details').forEach(function (d, n) { d.open = !!opened[n]; }); scrollTo(0, y); } else scrollTo(0, 0);
    if (i && !st(i).seen) mark(i, { seen: true });
  }
  addEventListener('hashchange', function () { if (film.open) film.close(); if (location.hash && box.hidden) B.show('board'); draw(); });
  window.BlingBoard = { home: function () { drawn = ''; if (location.hash) history.pushState(null, '', location.pathname); draw(); load(); visits(); } };
  addEventListener('popstate', function () { draw(); });
  if (data) setup();
  draw(); load(true).then(visits);
  setInterval(load, B.local ? 700 : 60000); setInterval(visits, 300000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { load(); visits(); } });
})();
