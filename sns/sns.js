/* 블링하우스 영상 관제실 화면. 서버 코드는 server/Code.gs (구글 Apps Script).
   댓글·채널 이름처럼 밖에서 온 글은 모두 글자로만 넣는다(HTML 로 넣지 않음). */
(function () {
'use strict';

var CH = {
  youtube:   { n: '유튜브', c: '#d3221a', auto: 1, max: 180, maxMsg: '3분이 넘으면 쇼츠가 아닌 일반 영상으로 올라가요', soft: 1, fan: '구독자', open: 'https://studio.youtube.com/', how: '오른쪽 위 [만들기] → [동영상 업로드]' },
  instagram: { n: '인스타그램', c: '#b8327e', auto: 1, min: 3, max: 900, fan: '팔로워', open: 'https://www.instagram.com/', how: '[만들기]를 누르고 영상을 고르면 릴스로 올라가요' },
  facebook:  { n: '페이스북', c: '#1668d9', auto: 1, min: 3, max: 90, fan: '팔로워', open: 'https://www.facebook.com/reels/create', how: '페이지로 전환한 뒤 릴스 만들기' },
  naverclip: { n: '네이버 클립', c: '#078a45', max: 180, soft: 1, maxMsg: '3분이 넘는 영상은 PC에서만 올릴 수 있어요', open: 'https://clipcreators.naver.com/', how: '오른쪽 위 [+ 업로드]' },
  karrot:    { n: '당근 스토리', c: '#d9560b', min: 5, max: 60, open: 'https://business.daangn.com/', how: '당근 앱 → 비즈프로필 → [스토리]' },
  tiktok:    { n: '틱톡', c: '#3b3b46', min: 3, max: 600, open: 'https://www.tiktok.com/tiktokstudio/upload', how: '영상을 끌어다 놓고 설명을 붙여넣기' }
};
var IDS = Object.keys(CH);
var CHUNK = 6 * 1024 * 1024, MAX = 300 * 1024 * 1024;

var main = document.getElementById('main');
var conn = read('bh_sns_conn', null);
var local = read('bh_sns_local', { posts: [] });
var S = null, sample = false, tab = 'up', filter = 'new', loadErr = '', running = {}, busyUp = null;
var draft = { title: '', caption: '', tags: '#수원입주청소 #에어컨청소 #세탁기청소 #블링하우스', ai: false, when: '', sel: IDS.slice(), file: null, url: '', dur: 0, w: 0, h: 0 };
var files = {}; // 게시물 id → 이번에 고른 영상(새로고침하면 사라짐)

/* ── 작은 도구 ── */
function read(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }
function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { toast('이 브라우저에 저장하지 못했어요'); } }
function h(tag, a) {
  var e = document.createElement(tag); a = a || {};
  Object.keys(a).forEach(function (k) {
    var v = a[k];
    if (v === null || v === undefined || v === false) return;
    if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
    else if (k === 'css') Object.keys(v).forEach(function (p) { e.style.setProperty(p, v[p]); });
    else if (k === 'value' || k === 'checked' || k === 'disabled') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  });
  for (var i = 2; i < arguments.length; i++) add(e, arguments[i]);
  return e;
}
function add(e, c) {
  if (c === null || c === undefined || c === false) return;
  if (Array.isArray(c)) c.forEach(function (x) { add(e, x); });
  else e.append(c.nodeType ? c : String(c));
}
function svg(tag, a, text) {
  var e = document.createElementNS('http://www.w3.org/2000/svg', tag);
  Object.keys(a || {}).forEach(function (k) { e.setAttribute(k, a[k]); });
  if (text !== undefined) e.textContent = text;
  return e;
}
function link(u) { return /^https:\/\//.test(u || '') ? u : ''; }
function num(n) { return Number(n || 0).toLocaleString('ko-KR'); }
function when(t) {
  var d = new Date(t); if (!t || isNaN(d)) return '';
  return d.toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}
var toastT;
function toast(m) { var t = document.getElementById('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('on'); }, 3200); }
function copy(text, ok) {
  navigator.clipboard.writeText(text).then(function () { toast(ok || '복사했어요'); }, function () { toast('복사하지 못했어요. 글을 길게 눌러 직접 복사해 주세요'); });
}
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function out(url, label, cls) { return h('a', { class: cls || 'btn', href: url, target: '_blank', rel: 'noopener noreferrer' }, label); }

/* ── 서버와 주고받기 ── */
function call(a, d) {
  return fetch(conn.u, { method: 'POST', body: JSON.stringify({ k: conn.k, a: a, d: d || {} }) })
    .then(function (r) { return r.text(); })
    .then(function (t) {
      var j; try { j = JSON.parse(t); } catch (e) { throw new Error('서버 주소가 맞는지, 배포의 액세스 권한이 [모든 사용자]인지 확인해 주세요.'); }
      if (!j.ok) throw new Error(j.error);
      return j.data;
    }, function () { var e = new Error('인터넷 연결이나 서버 주소를 확인해 주세요.'); e.net = true; throw e; });
}
function load() {
  if (!conn) return Promise.resolve();
  return call('state').then(function (s) { S = s; loadErr = ''; resume(); }, function (e) { loadErr = e.message; }).then(refresh);
}
function on(c) { return !!(conn && S && S.accounts[c] && S.accounts[c].on); }
function posts() { return (S ? S.posts : []).concat(local.posts); }
function data() { return sample ? sampleData() : S; }

/* 주소 뒤 #u=..&k=.. 로 열면 연결 정보를 저장하고 주소창에서 지운다 */
function readHash() {
  var q = new URLSearchParams(location.hash.slice(1)), t = q.get('t');
  if (q.get('u') && q.get('k')) {
    if (setConn(q.get('u'), q.get('k'))) toast('연결 정보를 저장했어요');
    history.replaceState(null, '', location.pathname);
  } else if (t) tab = t;
}
function setConn(u, k) {
  u = String(u).trim(); k = String(k).trim();
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u)) { toast('서버 주소는 https://script.google.com/macros/s/ 로 시작하고 /exec 로 끝나야 해요'); return false; }
  if (k.length < 32) { toast('열쇠가 너무 짧아요. 전체를 복사했는지 확인해 주세요'); return false; }
  conn = { u: u, k: k }; write('bh_sns_conn', conn); return true;
}

/* ── 화면 그리기 ── */
function typing() { var a = document.activeElement; return a && main.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== 'checkbox' && a.type !== 'file'; }
/* 서버에서 새 소식이 왔을 때: 글을 쓰는 중이면 화면을 갈아엎지 않는다 */
function refresh() { head(); if (!typing() && !(tab === 'conn' && loaded)) draw(); }
var loaded = false;
function head() {
  document.querySelectorAll('#tabs button').forEach(function (b) { if (b.dataset.t === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  var n = S ? S.comments.filter(function (c) { return c.status === 'new'; }).length : 0, b = document.getElementById('talkN');
  b.hidden = !n; b.textContent = n;
  var names = IDS.filter(on).map(function (c) { return CH[c].n; });
  document.getElementById('link').textContent = !conn ? '자동 연결 전. 지금은 직접 올리기 도우미로 쓸 수 있어요'
    : loadErr ? '서버 연결 안 됨: ' + loadErr : !S ? '불러오는 중' : names.length ? '자동 연결됨: ' + names.join(', ') : '서버 연결됨. 채널을 연결해 주세요';
}
function draw() {
  head();
  main.replaceChildren.apply(main, { up: viewUp, watch: viewWatch, talk: viewTalk, conn: viewConn }[tab]().flat(3).filter(Boolean));
  loaded = true;
}
function go(t) { tab = t; loaded = false; draw(); scrollTo(0, 0); }

/* ── 1) 올리기 ── */
function check(c) { // 채널별 길이 조건
  var x = CH[c], d = draft.dur; if (!d) return null;
  if (x.min && d < x.min) return { bad: 1, m: x.min + '초보다 짧아서 올릴 수 없어요' };
  if (x.max && d > x.max + 0.5) return x.soft ? { m: x.maxMsg } : { bad: 1, m: (x.max >= 120 ? x.max / 60 + '분' : x.max + '초') + '까지만 올릴 수 있어요' };
  return null;
}
function viewUp() {
  var frame = h('div', { class: 'frame' + (draft.file ? ' has' : ''),
    ondragover: function (e) { e.preventDefault(); frame.classList.add('over'); }, ondragleave: function () { frame.classList.remove('over'); },
    ondrop: function (e) { e.preventDefault(); pick(e.dataTransfer.files[0]); } },
    draft.file ? h('video', { src: draft.url, muted: true, playsinline: true, preload: 'metadata' }) : h('span', {}, '영상 고르기', h('small', {}, '눌러서 고르거나 여기로 끌어다 놓으세요. 세로 영상, 300MB까지')),
    h('input', { type: 'file', accept: 'video/*', 'aria-label': '영상 고르기', onchange: function (e) { pick(e.target.files[0]); } }));

  var btnText = function () {
    var a = draft.sel.filter(function (c) { return CH[c].auto && on(c); }).length, m = draft.sel.length - a;
    if (!draft.sel.length) return '올릴 채널을 골라 주세요';
    if (!a) return m + '곳 올릴 준비하기';
    return (draft.when ? '예약하기' : '한 번에 올리기') + ' (자동 ' + a + '곳' + (m ? ', 직접 ' + m + '곳' : '') + ')';
  };
  var btn = h('button', { class: 'btn go big', onclick: submit, disabled: !!busyUp || !draft.sel.length }, btnText());

  var lanes = h('ul', { class: 'lanes' }, IDS.map(function (c) {
    var w = check(c), auto = CH[c].auto && on(c), sel = draft.sel.indexOf(c) >= 0;
    var li = h('li', { class: 'lane' + (sel ? ' on' : ''), css: { '--c': CH[c].c, '--p': sel && draft.file ? 1 : 0 } }, h('div', { class: 'in' },
      h('div', { class: 'hd' }, h('label', {}, h('input', { type: 'checkbox', checked: sel, disabled: !!(w && w.bad), onchange: function (e) {
        draft.sel = IDS.filter(function (x) { return x === c ? e.target.checked : draft.sel.indexOf(x) >= 0; });
        li.classList.toggle('on', e.target.checked); li.style.setProperty('--p', e.target.checked && draft.file ? 1 : 0);
        btn.textContent = btnText(); btn.disabled = !!busyUp || !draft.sel.length;
      } }), CH[c].n), h('span', { class: 'st ' + (auto ? 'ok' : 'hand') }, auto ? '자동' : CH[c].auto ? '연결 전, 직접' : '직접')),
      w && h('p', { class: 'note' + (w.bad ? ' warn' : '') }, w.m)));
    return li;
  }));

  var bind = function (k) { return function (e) { draft[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; if (k === 'when') btn.textContent = btnText(); }; };
  var form = h('div', {},
    h('label', { class: 'f' }, '제목 ', h('small', {}, '유튜브에 크게 보여요'), h('input', { type: 'text', maxlength: 100, value: draft.title, oninput: bind('title'), placeholder: '예: 10년 된 세탁기 속, 열어봤습니다' })),
    h('label', { class: 'f' }, '설명', h('textarea', { maxlength: 1800, oninput: bind('caption'), value: draft.caption, placeholder: '예: LG전자 세척매니저 출신 대표가 직접 가전 분해세척을 합니다. 예상견적은 blinghouse.kr' })),
    h('label', { class: 'f' }, '해시태그', h('input', { type: 'text', maxlength: 300, value: draft.tags, oninput: bind('tags') })),
    h('label', { class: 'f' }, '예약 시간 ', h('small', {}, '비워 두면 바로 올라가요. 자동 채널만 예약돼요'), h('input', { type: 'datetime-local', value: draft.when, oninput: bind('when') })),
    h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: draft.ai, onchange: bind('ai') }), h('span', {}, 'AI로 만든 영상이에요',
      h('small', {}, '힉스필드 영상이면 꼭 체크하세요. 표시하지 않은 실사 같은 AI 영상은 인스타그램이 추천에서 빼요.'))));

  var mine = posts().sort(function (a, b) { return a.at < b.at ? 1 : -1; }).slice(0, 12);
  return [
    h('h2', {}, '영상 하나로 여섯 채널에 올리기'),
    h('p', { class: 'lead' }, '자동 채널은 버튼 한 번이면 끝나요. 직접 채널은 설명 복사와 올리는 곳 열기를 도와드려요.'),
    h('div', { class: 'board' },
      h('div', {}, frame, h('p', { class: 'meta' }, draft.file ? [Math.round(draft.dur) + '초, ' + Math.round(draft.file.size / 1048576) + 'MB', draft.w > draft.h ? h('span', { class: 'warn' }, ' 가로 영상이에요') : ''] : '')),
      form,
      h('div', {}, lanes, h('div', { id: 'upbar' }, busyUp && upBar()), h('div', { css: { 'margin-top': '14px' } }, btn))),
    mine.length ? h('section', { class: 'sec' }, h('h2', {}, '올린 영상'), h('p', { class: 'lead' }, '직접 채널은 올린 뒤 [올렸어요]를 눌러 두면 빠진 곳을 바로 알 수 있어요.'), mine.map(postCard)) : null
  ];
}
function upBar() {
  return h('div', { role: 'status' }, h('div', { class: 'bar' }, h('i', { css: { width: busyUp.pct + '%' } })), h('p', { class: 'note' }, busyUp.msg));
}
function setUp(pct, msg) { busyUp = { pct: pct, msg: msg }; var b = document.getElementById('upbar'); if (b) b.replaceChildren(upBar()); }

function pick(f) {
  if (!f) return;
  if (!/^video\//.test(f.type)) return toast('영상 파일만 고를 수 있어요');
  if (f.size > MAX) return toast('영상이 300MB보다 커요. 용량을 줄여서 다시 골라 주세요');
  if (draft.url && !Object.keys(files).some(function (k) { return files[k] === draft.file; })) URL.revokeObjectURL(draft.url);
  draft.file = f; draft.url = URL.createObjectURL(f); draft.dur = draft.w = draft.h = 0;
  var v = document.createElement('video'); v.preload = 'metadata';
  v.onloadedmetadata = function () {
    draft.dur = isFinite(v.duration) ? v.duration : 0; draft.w = v.videoWidth; draft.h = v.videoHeight;
    draft.sel = draft.sel.filter(function (c) { var w = check(c); return !(w && w.bad); }); draw();
  };
  v.src = draft.url; draw();
}

function submit() {
  if (!draft.file) return toast('영상을 먼저 골라 주세요');
  if (!draft.title.trim() && !draft.caption.trim()) return toast('제목이나 설명을 적어 주세요');
  var auto = draft.sel.filter(function (c) { return CH[c].auto && on(c); });
  var at = draft.when ? new Date(draft.when) : null;
  if (at && !auto.length) return toast('예약은 자동 채널이 연결된 뒤에 쓸 수 있어요');
  if (at && at < new Date()) return toast('예약 시간이 이미 지났어요');
  var d = { title: draft.title.trim() || draft.caption.trim().split('\n')[0].slice(0, 60), caption: draft.caption, tags: draft.tags, ai: draft.ai, when: at ? at.toISOString() : '', channels: draft.sel };
  var f = draft.file;
  if (!conn || !S) {
    var ch = {}; d.channels.forEach(function (c) { ch[c] = { s: 'manual' }; });
    var p = { id: 'local-' + Date.now(), at: new Date().toISOString(), title: d.title, caption: d.caption, tags: d.tags, ai: d.ai, when: '', ch: ch, local: 1 };
    local.posts.unshift(p); local.posts = local.posts.slice(0, 40); write('bh_sns_local', local);
    return made(p, f, '준비됐어요. 아래에서 채널별로 올려 주세요');
  }
  setUp(1, auto.length ? '영상을 보내는 중이에요. 이 화면을 닫지 마세요' : '저장하는 중이에요'); draw();
  (auto.length ? send(f) : Promise.resolve('')).then(function (id) { d.uploadId = id; setUp(100, '채널로 나눠 보내는 중이에요'); return call('create', d); })
    .then(function (p) { busyUp = null; S.posts.unshift(p); made(p, f, p.when ? '예약했어요' : '자동 채널에 올리기 시작했어요'); run(p); })
    .catch(function (e) { busyUp = null; draw(); toast('올리지 못했어요. ' + e.message); });
}
function made(p, f, msg) {
  files[p.id] = f;
  draft.file = null; draft.url = ''; draft.dur = 0; draft.title = draft.caption = draft.when = ''; draft.ai = false; draft.sel = IDS.slice();
  draw(); toast(msg);
  var el = document.getElementById('p-' + p.id); if (el) el.scrollIntoView({ block: 'start' });
}

/* 영상을 6MB씩 나눠 보낸다. 끊기면 서버에 어디까지 받았는지 물어보고 이어서 보낸다 */
function b64(blob) { return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(r.result.slice(r.result.indexOf(',') + 1)); }; r.onerror = no; r.readAsDataURL(blob); }); }
async function send(f) {
  var id = (await call('uploadStart', { name: f.name, size: f.size, type: f.type })).id, off = 0, fails = 0;
  for (;;) {
    var r;
    try { r = await call('uploadChunk', { id: id, offset: off, b64: await b64(f.slice(off, off + CHUNK)) }); fails = 0; }
    catch (e) { if (++fails > 4) throw e; await wait(1500 * fails); try { r = await call('uploadStatus', { id: id }); } catch (x) { continue; } }
    if (r.fileId) return id;
    off = r.offset;
    var pct = Math.round(100 * off / f.size); setUp(pct, '영상을 보내는 중이에요 (' + pct + '%). 이 화면을 닫지 마세요');
  }
}

/* 자동 채널을 끝날 때까지 진행. 화면을 닫아도 서버가 10분마다 이어서 한다 */
function live(s) { return s && (s.s === 'wait' || s.s === 'work'); }
function due(p) { return !p.when || new Date(p.when) <= new Date(); }
function resume() { S.posts.forEach(function (p) { if (due(p) && IDS.some(function (c) { return live(p.ch[c]); })) run(p); }); }
async function run(p) {
  if (running[p.id] || !due(p)) return;
  running[p.id] = 1; var fails = 0;
  try {
    for (;;) {
      var list = IDS.filter(function (c) { return live(p.ch[c]); });
      if (!list.length || fails > 5) break;
      for (var i = 0; i < list.length; i++) {
        try { p = put(await call('step', { id: p.id, ch: list[i] })); fails = 0; } catch (e) { fails++; }
      }
      await wait(list.every(function (c) { return (p.ch[c].msg || '').indexOf('확인') >= 0; }) ? 6000 : 1500);
    }
  } finally { delete running[p.id]; }
}
function put(p) {
  S.posts = S.posts.map(function (x) { return x.id === p.id ? p : x; });
  var el = document.getElementById('p-' + p.id); if (el && !el.contains(document.activeElement)) el.replaceWith(postCard(p));
  return p;
}
function act(p, a, d) { // 게시물 고치기: 서버에 있으면 서버에, 아니면 이 브라우저에
  if (p.local) {
    var s = p.ch[d.ch]; if ('done' in d) s.s = d.done ? 'mdone' : 'manual'; if ('url' in d) s.url = link(d.url); if ('views' in d) s.views = Math.max(0, Number(d.views) || 0);
    write('bh_sns_local', local); draw(); return Promise.resolve(p);
  }
  return call(a, Object.assign({ id: p.id }, d)).then(function (n) { put(n); if (a === 'retry') run(n); else draw(); }, function (e) { toast(e.message); });
}

function fullText(p) { return [p.caption, p.tags].filter(Boolean).join('\n\n'); }
function postCard(p) {
  var f = files[p.id], share = f && navigator.canShare && navigator.canShare({ files: [f] }) && matchMedia('(pointer:coarse)').matches;
  return h('article', { class: 'post', id: 'p-' + p.id },
    h('div', { class: 'hd2' }, h('h3', {}, p.title), h('time', {}, p.when && !due(p) ? when(p.when) + ' 예약' : when(p.at)),
      p.when && !due(p) && IDS.some(function (c) { return live(p.ch[c]); }) ? h('button', { class: 'btn plain', onclick: function () { act(p, 'cancel', {}); } }, '예약 취소') : null),
    h('ul', { class: 'lanes' }, IDS.filter(function (c) { return p.ch[c]; }).map(function (c) {
      var s = p.ch[c], x = CH[c], done = s.s === 'done' || s.s === 'mdone', bad = s.s === 'fail';
      var st = { wait: [p.when && !due(p) ? '예약됨' : '차례 기다리는 중', 'run'], work: ['올리는 중' + (s.pct ? ' ' + s.pct + '%' : ''), 'run'], done: ['올라갔어요', 'ok'], fail: ['실패', 'bad'], manual: ['직접 올리기', 'hand'], mdone: ['올렸어요', 'ok'], cancel: ['취소됨', ''] }[s.s] || ['', ''];
      return h('li', { class: 'lane on', css: { '--c': x.c, '--p': done ? 1 : (s.pct || 0) / 100 } }, h('div', { class: 'in' },
        h('div', { class: 'hd' }, h('span', { css: { flex: '1' } }, x.n), h('span', { class: 'st ' + st[1] }, st[0])),
        s.msg ? h('p', { class: 'note' + (bad ? ' warn' : '') }, s.msg) : null,
        s.s === 'manual' ? [h('p', { class: 'note' }, x.how + (p.ai ? '. 올릴 때 AI 표시도 켜 주세요' : '')),
          h('div', { class: 'row' },
            h('button', { class: 'btn', onclick: function () { copy((c === 'youtube' ? p.title + '\n\n' : '') + fullText(p), '설명을 복사했어요'); } }, '설명 복사'),
            share ? h('button', { class: 'btn', onclick: function () { navigator.share({ files: [f] }).catch(function () {}); } }, '앱으로 영상 보내기') : null,
            out(x.open, '올리는 곳 열기'),
            h('button', { class: 'btn go', onclick: function () { act(p, 'manual', { ch: c, done: true }); } }, '올렸어요'))] : null,
        s.s === 'mdone' ? h('div', { class: 'row' }, link(s.url) ? out(s.url, '영상 보기') : h('button', { class: 'btn', onclick: function (e) {
            var i = h('input', { type: 'url', placeholder: '영상 주소 붙여넣기', 'aria-label': x.n + ' 영상 주소', onchange: function () { if (!link(i.value.trim())) return toast('https:// 로 시작하는 주소를 넣어 주세요'); i.blur(); act(p, 'manual', { ch: c, url: i.value.trim() }); } });
            e.target.replaceWith(i); i.focus();
          } }, '영상 주소 넣기'), h('button', { class: 'btn plain', onclick: function () { act(p, 'manual', { ch: c, done: false }); } }, '되돌리기')) : null,
        s.s === 'done' && link(s.url) ? h('div', { class: 'row' }, out(s.url, '영상 보기')) : null,
        bad ? h('div', { class: 'row' }, h('button', { class: 'btn', onclick: function () { act(p, 'retry', { ch: c }); } }, '다시 올리기')) : null));
    })));
}

/* ── 2) 관제 ── */
function byId(list, id) { return (list || []).filter(function (x) { return x.id === id; })[0]; }
function viewWatch() {
  var D = data(), all = sample ? D.posts : posts();
  var has = D && D.channels.length;
  var manualViews = function (c) { return all.reduce(function (a, p) { return a + ((p.ch[c] || {}).views || 0); }, 0); };
  var rows = IDS.map(function (c) {
    var x = D && byId(D.channels, c), acc = !sample && S && S.accounts[c], own = !x && all.some(function (p) { return p.ch[c] && p.ch[c].views; });
    return h('tr', { css: { '--c': CH[c].c } }, h('td', {}, h('span', { class: 'dot' }), x && link(x.url) ? h('a', { href: x.url, target: '_blank', rel: 'noopener noreferrer' }, CH[c].n) : CH[c].n,
        acc && acc.error ? h('div', { class: 'note err' }, acc.error) : null),
      h('td', { class: 'big' }, x ? num(x.views) : own ? num(manualViews(c)) : '-'), h('td', {}, x ? num(x.followers) : '-'), h('td', {}, x ? num(x.likes) : '-'), h('td', {}, x ? num(x.comments) : '-'),
      h('td', {}, x ? when(x.at) : own ? '직접 적음' : CH[c].auto ? '연결 전' : '직접 적기'));
  });
  var sum = function (k) { return D ? D.channels.reduce(function (a, x) { return a + (x[k] || 0); }, 0) : 0; };
  var tot = sum('views') + IDS.reduce(function (a, c) { return a + (D && byId(D.channels, c) ? 0 : manualViews(c)); }, 0);
  return [
    sample ? h('div', { class: 'sample' }, '예시 화면이에요. 실제 숫자가 아닙니다.', h('button', { class: 'btn', onclick: function () { sample = false; draw(); } }, '예시 끄기')) : null,
    h('div', { class: 'row', css: { 'justify-content': 'space-between' } }, h('h2', {}, '전체 채널 현황'),
      conn && S && !sample ? h('button', { class: 'btn', onclick: function (e) { var b = e.target; b.disabled = true; b.textContent = '모으는 중'; call('collect').then(function (s) { S = s; draw(); toast('새 숫자로 바꿨어요'); }, function (x) { draw(); toast(x.message); }); } }, '지금 새로고침') : null),
    has || tot ? h('div', { class: 'sum' }, h('div', {}, h('b', {}, num(tot)), h('span', {}, '전체 조회수')), h('div', {}, h('b', {}, num(sum('followers'))), h('span', {}, '구독자와 팔로워')),
      h('div', {}, h('b', {}, num(D ? D.comments.filter(function (c) { return c.status === 'new'; }).length : 0)), h('span', {}, '답 안 한 댓글'))) :
      h('div', { class: 'empty', css: { margin: '14px 0' } }, h('h3', {}, '아직 모인 숫자가 없어요'), h('p', {}, '채널을 연결하면 1시간마다 조회수와 댓글이 자동으로 들어옵니다. 네이버 클립, 당근, 틱톡은 아래 표에 숫자를 직접 적어 함께 볼 수 있어요.'),
        h('div', { class: 'row' }, h('button', { class: 'btn go', onclick: function () { go('conn'); } }, '채널 연결하기'), h('button', { class: 'btn', onclick: function () { sample = true; draw(); } }, '예시 화면 보기'))),
    h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, ['채널', '조회수', '구독자·팔로워', '좋아요', '댓글', '마지막 확인'].map(function (t) { return h('th', { scope: 'col' }, t); }))), h('tbody', {}, rows))),
    D ? chart(D.daily) : null,
    videoTable(D, all)
  ];
}

function chart(daily) {
  var by = {}; daily.forEach(function (d) { (by[d.ch] = by[d.ch] || {})[d.day] = d.views; });
  var add_ = {}; // 하루 늘어난 조회수: 바로 전 기록과의 차이
  Object.keys(by).forEach(function (c) { var ds = Object.keys(by[c]).sort(); ds.forEach(function (d, i) { if (i) add_[d] = (add_[d] || 0) + Math.max(0, by[c][d] - by[c][ds[i - 1]]); }); });
  var days = Object.keys(add_).sort().slice(-14);
  if (!days.length) return null;
  var W = 760, H = 200, top = Math.max.apply(null, days.map(function (d) { return add_[d]; })) || 1, w = W / days.length;
  var g = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': '하루 늘어난 조회수. ' + days.map(function (d) { return d.slice(5) + ' ' + num(add_[d]); }).join(', ') });
  days.forEach(function (d, i) {
    var bh = Math.max(2, add_[d] / top * 140), x = i * w + w / 2, bw = Math.min(40, w - 10);
    g.append(svg('rect', { x: x - bw / 2, y: 170 - bh, width: bw, height: bh, rx: 3, fill: '#1d4ed8' }),
      svg('text', { x: x, y: 162 - bh, 'text-anchor': 'middle', class: 'v' }, num(add_[d])),
      svg('text', { x: x, y: 190, 'text-anchor': 'middle' }, Number(d.slice(5, 7)) + '/' + Number(d.slice(8))));
  });
  return h('section', { class: 'sec' }, h('h2', {}, '하루 늘어난 조회수'), h('p', { class: 'lead' }, '자동으로 연결된 채널을 합친 숫자예요.'), h('div', { class: 'chart' }, g));
}

function videoTable(D, all) {
  var used = {}, rows = all.map(function (p) {
    var cells = {}; IDS.forEach(function (c) {
      var s = p.ch[c]; if (!s) return;
      var v = s.id && D ? byId((byId(D.channels, c) || {}).videos, s.id) : null;
      if (v) { used[c + v.id] = 1; cells[c] = { v: v.views, url: v.url }; }
      else if (s.s === 'mdone') cells[c] = { edit: p, v: s.views, url: s.url };
      else cells[c] = { t: { wait: '대기', work: '올리는 중', done: '집계 전', fail: '실패', manual: '아직 안 올림', cancel: '취소' }[s.s] };
    });
    return { title: p.title, at: p.at, cells: cells };
  });
  if (D) D.channels.forEach(function (x) { (x.videos || []).forEach(function (v) { if (!used[x.id + v.id]) { var c = {}; c[x.id] = { v: v.views, url: v.url }; rows.push({ title: v.title, at: v.at, cells: c }); } }); });
  if (!rows.length) return null;
  rows.sort(function (a, b) { return new Date(b.at) - new Date(a.at); });
  return h('section', { class: 'sec' }, h('h2', {}, '영상별 조회수'), h('p', { class: 'lead' }, '직접 올린 채널은 칸에 숫자를 적으면 저장돼요.'),
    h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, '영상'), IDS.map(function (c) { return h('th', { scope: 'col' }, CH[c].n); }))),
      h('tbody', {}, rows.slice(0, 60).map(function (r) {
        return h('tr', {}, h('td', {}, r.title, h('div', { class: 'note', css: { 'font-size': '14px', color: 'var(--sub)' } }, when(r.at))), IDS.map(function (c) {
          var x = r.cells[c]; if (!x) return h('td', {}, '');
          if (x.edit) return h('td', {}, h('input', { type: 'number', min: 0, inputmode: 'numeric', value: x.v === undefined ? '' : x.v, disabled: sample, 'aria-label': r.title + ' ' + CH[c].n + ' 조회수', onchange: function (e) { var n = e.target.value; e.target.blur(); act(x.edit, 'manual', { ch: c, views: n }); } }));
          return h('td', {}, x.t ? h('span', { class: 'st' }, x.t) : link(x.url) ? h('a', { href: x.url, target: '_blank', rel: 'noopener noreferrer' }, num(x.v)) : num(x.v));
        }));
      })))));
}

/* ── 3) 댓글 ── */
function viewTalk() {
  var D = data();
  if (!D) return [h('h2', {}, '댓글 한곳에서 답하기'), h('div', { class: 'empty', css: { 'margin-top': '14px' } }, h('h3', {}, '연결된 채널이 없어요'),
    h('p', {}, '유튜브, 인스타그램, 페이스북을 연결하면 새 댓글이 여기로 모이고, 가격·예약 같은 자주 묻는 말에는 답글이 미리 적혀 있어요. 네이버 클립, 당근, 틱톡 댓글은 각 앱에서 답해야 합니다.'),
    h('div', { class: 'row' }, h('button', { class: 'btn go', onclick: function () { go('conn'); } }, '채널 연결하기'), h('button', { class: 'btn', onclick: function () { sample = true; draw(); } }, '예시 화면 보기')))];
  var open = function (c) { return c.status === 'new' || c.status === 'sending'; };
  var list = D.comments.filter(function (c) { return filter === 'new' ? open(c) : !open(c); });
  var tabBtn = function (k, t) { return h('button', { class: 'btn', 'aria-pressed': String(filter === k), onclick: function () { filter = k; draw(); } }, t); };
  return [
    sample ? h('div', { class: 'sample' }, '예시 화면이에요. 실제 댓글이 아닙니다.', h('button', { class: 'btn', onclick: function () { sample = false; draw(); } }, '예시 끄기')) : null,
    h('h2', {}, '댓글 한곳에서 답하기'),
    h('p', { class: 'lead' }, D.rules.auto ? '자동 답글이 켜져 있어요. 규칙에 맞는 댓글은 1시간 안에 답이 달리고, 나머지만 여기 남아요.' : '답글이 미리 적혀 있어요. 확인하고 [답글 보내기]를 누르면 해당 채널에 달립니다.'),
    h('div', { class: 'pick' }, tabBtn('new', '답할 댓글 ' + D.comments.filter(open).length), tabBtn('old', '끝난 댓글')),
    list.length ? list.slice(0, 80).map(function (c) { return talkCard(c, open(c)); }) : h('div', { class: 'empty' }, h('h3', {}, filter === 'new' ? '답할 댓글이 없어요' : '끝난 댓글이 없어요')),
    sample ? null : h('section', { class: 'sec' }, h('h2', {}, '자동 답글 규칙'), h('p', { class: 'lead' }, '댓글에 이 단어가 있으면 정해 둔 답글을 써요.'), rulesForm(D.rules))
  ];
}
function talkCard(c, open) {
  var x = CH[c.ch], v = data() && byId((byId(data().channels, c.ch) || {}).videos, c.video);
  var t = h('textarea', { 'aria-label': '답글', value: c.draft || '', maxlength: 500, placeholder: '답글을 적어 주세요' });
  var doit = function (a, d, msg) { return function (e) {
    if (sample) return toast('예시 화면에서는 보내지 않아요');
    if (a === 'reply' && !t.value.trim()) return toast('답글 내용을 적어 주세요');
    var bs = e.target.parentNode.querySelectorAll('button'); bs.forEach(function (b) { b.disabled = true; });
    call(a, Object.assign({ key: c.key }, d ? d() : {})).then(function (n) { S.comments = S.comments.map(function (y) { return y.key === n.key ? n : y; }); if (document.activeElement) document.activeElement.blur(); draw(); toast(msg); },
      function (er) { bs.forEach(function (b) { b.disabled = false; }); toast(er.message); });
  }; };
  var kind = c.kind === 'caution' ? '대표가 직접 답할 댓글' : c.kind === 'spam' ? '광고로 보여요' : c.kind;
  return h('article', { class: 'talk', css: { '--c': x.c } },
    h('p', { class: 'who' }, x.n + ', ' + c.who + ', ' + when(c.at), v ? [' ', h('a', { href: link(v.url) || null, target: '_blank', rel: 'noopener noreferrer' }, v.title)] : ''),
    h('p', { class: 'say' }, c.text), kind ? h('p', { class: 'tag ' + (c.kind === 'caution' || c.kind === 'spam' ? c.kind : '') }, kind) : null,
    c.error ? h('p', { class: 'err' }, c.error) : null,
    c.status === 'sending' ? [h('p', { class: 'note' }, '답글이 올라갔는지 확인되지 않았어요. 채널에서 보고 정리해 주세요.'), h('div', { class: 'row' }, h('button', { class: 'btn', onclick: doit('skip', null, '정리했어요') }, '확인했어요'))]
    : open ? [t, h('div', { class: 'row', css: { 'margin-top': '8px' } }, h('button', { class: 'btn go', onclick: doit('reply', function () { return { text: t.value }; }, '답글을 보냈어요') }, '답글 보내기'),
      h('button', { class: 'btn', onclick: doit('skip', null, '넘겼어요') }, '답 안 하기'), h('button', { class: 'btn plain', onclick: doit('hide', null, '댓글을 숨겼어요') }, '댓글 숨기기'))]
    : h('p', { class: 'note' }, c.status === 'hidden' ? '숨긴 댓글' : c.status === 'skip' ? '답하지 않기로 한 댓글' : c.answer ? (c.auto ? '자동 답글: ' : '보낸 답글: ') + c.answer : '채널에서 답한 댓글'));
}
function rulesForm(r) {
  var split = function (s) { return s.split(','); };
  var auto = h('input', { type: 'checkbox', checked: r.auto }), spamOn = h('input', { type: 'checkbox', checked: r.hideSpam });
  var caution = h('input', { type: 'text', value: r.caution.join(', ') }), spam = h('input', { type: 'text', value: r.spam.join(', ') }), box = h('div', {}), items = [];
  function rule(x) {
    var it = { name: h('input', { type: 'text', value: x.name }), words: h('input', { type: 'text', value: x.words.join(', ') }), reply: h('textarea', { value: x.reply, maxlength: 500 }) };
    items.push(it);
    var el = h('div', { class: 'rule' }, h('label', { class: 'f' }, '이름', it.name), h('label', { class: 'f' }, '단어 ', h('small', {}, '쉼표로 나눠 적어요'), it.words), h('label', { class: 'f' }, '답글', it.reply),
      h('button', { class: 'btn plain', onclick: function () { items.splice(items.indexOf(it), 1); el.remove(); } }, '이 규칙 지우기'));
    box.append(el);
  }
  r.list.forEach(rule);
  return h('div', {},
    h('label', { class: 'chk' }, auto, h('span', {}, '규칙에 맞는 댓글에 자동으로 답글 달기', h('small', {}, '켠 뒤에 달린 댓글부터, 1시간에 10개까지만 달아요. 똑같은 답이 너무 많으면 채널에서 광고로 볼 수 있어서예요.'))),
    h('label', { class: 'chk' }, spamOn, h('span', {}, '광고 댓글 자동으로 숨기기')),
    h('label', { class: 'f' }, '자동으로 답하지 않을 단어 ', h('small', {}, '불만이나 사고 댓글은 대표가 직접 보도록 남겨요'), caution),
    h('label', { class: 'f' }, '광고로 볼 단어', spam),
    h('div', { css: { 'margin-top': '16px' } }, box),
    h('div', { class: 'row' }, h('button', { class: 'btn', onclick: function () { rule({ name: '', words: [], reply: '' }); } }, '규칙 추가'),
      h('button', { class: 'btn go', onclick: function (e) {
        var b = e.target; b.disabled = true;
        call('rules', { auto: auto.checked, hideSpam: spamOn.checked, caution: split(caution.value), spam: split(spam.value), list: items.map(function (i) { return { name: i.name.value, words: split(i.words.value), reply: i.reply.value }; }) })
          .then(function (n) { S.rules = n; draw(); toast('규칙을 저장했어요'); }, function (er) { b.disabled = false; toast(er.message); });
      } }, '규칙 저장')));
}

/* ── 4) 연결 ── */
function fold(title, state, cls, openIt) { return h('details', { open: openIt }, h('summary', {}, h('span', {}, title), h('span', { class: 'st ' + cls }, state)), h('div', { class: 'body' }, Array.prototype.slice.call(arguments, 4))); }
function ol() { return h('ol', {}, Array.prototype.slice.call(arguments).map(function (x) { return h('li', {}, x); })); }
function a(u, t) { return h('a', { href: u, target: '_blank', rel: 'noopener noreferrer' }, t); }
function codeBtn(file, label) { return h('button', { class: 'btn', onclick: function () { fetch('server/' + file, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { copy(t, label + '를 복사했어요'); }).catch(function () { toast('코드를 불러오지 못했어요. 새로고침해 주세요'); }); } }, label + ' 복사'); }

function viewConn() {
  var u = h('input', { type: 'text', value: conn ? conn.u : '', autocomplete: 'off', placeholder: 'https://script.google.com/macros/s/.../exec' });
  var k = h('input', { type: 'password', autocomplete: 'off', placeholder: conn ? '저장되어 있어요. 바꿀 때만 넣으세요' : '실행 기록에 나온 비밀 열쇠' });
  var acc = S ? S.accounts : {}, y = acc.youtube || {}, ig = acc.instagram || {}, fb = acc.facebook || {};
  var ap = h('input', { type: 'text', inputmode: 'numeric', autocomplete: 'off' }), se = h('input', { type: 'password', autocomplete: 'off' }), tk = h('input', { type: 'password', autocomplete: 'off' }), pagePick = h('div', {});
  function meta(e, page) {
    var b = e.target; b.disabled = true;
    call('connectMeta', { app: ap.value, secret: se.value, token: tk.value, page: page || '' }).then(function (r) {
      b.disabled = false;
      if (r.pages) return pagePick.replaceChildren(h('p', {}, '어느 페이지를 연결할까요?'), h('div', { class: 'row' }, r.pages.map(function (p) { return h('button', { class: 'btn', onclick: function (ev) { meta(ev, p.id); } }, p.name + (p.ig ? ' (@' + p.ig + ')' : '')); })));
      S = r; draw(); toast('인스타그램과 페이스북을 연결했어요');
    }, function (er) { b.disabled = false; toast(er.message); });
  }
  return [
    h('h2', {}, '채널 만들고 연결하기'),
    h('p', { class: 'lead' }, '위에서부터 하나씩 하면 됩니다. 채널 가입과 비밀번호 입력, 권한 허용은 대표님만 할 수 있어요.'),
    fold('1. 채널 만들기', '대표님이 직접', 'hand', !conn,
      ol(['유튜브: ', a('https://www.youtube.com/', '유튜브'), ' 오른쪽 위 내 얼굴 → [채널 만들기]. 관제실 서버를 만들 구글 계정과 같은 계정으로, 이름은 블링하우스로 만드세요.'],
        ['인스타그램: 앱에서 가입한 뒤 [설정 → 계정 유형 및 도구 → 프로페셔널 계정으로 전환 → 비즈니스]. 개인 계정은 자동 올리기가 안 됩니다.'],
        ['페이스북: ', a('https://www.facebook.com/pages/create', '페이지 만들기'), '에서 블링하우스 페이지를 만들고, 인스타그램 [프로필 편집 → 페이지]에서 이 페이지와 연결하세요.'],
        ['네이버 클립: ', a('https://clipcreators.naver.com/', '클립 크리에이터'), '에서 네이버 로그인 → [프로필 만들기]. 네이버TV는 2026년 9월 30일에 끝나서 클립으로 올립니다.'],
        ['당근 스토리: 새로 만들 것 없이 지금 비즈프로필의 [스토리]를 쓰면 됩니다.'],
        ['틱톡: 앱이나 ', a('https://www.tiktok.com/signup', '틱톡'), '에서 가입 → 설정에서 비즈니스 계정으로 전환.'])),
    fold('2. 관제실 서버 켜고 유튜브 연결하기', y.on ? '연결됨: ' + y.name : conn && S ? '서버만 연결됨' : '연결 전', y.on ? 'ok' : 'hand', !y.on,
      y.error ? h('p', { class: 'err' }, y.error) : null,
      ol([a('https://script.google.com/home/projects/create', '구글 스크립트 새 프로젝트'), '를 유튜브 채널이 있는 구글 계정으로 엽니다.'],
        ['화면의 코드를 모두 지우고 아래 [서버 코드]를 복사해 붙여넣은 뒤 저장(Ctrl+S)합니다.', h('div', { class: 'row', css: { 'margin-top': '6px' } }, codeBtn('Code.gs', '서버 코드'))],
        ['왼쪽 톱니바퀴에서 [appsscript.json 매니페스트 파일을 편집기에 표시]를 켜고, 그 파일 내용을 아래 [설정 코드]로 바꿔 저장합니다.', h('div', { class: 'row', css: { 'margin-top': '6px' } }, codeBtn('appsscript.json', '설정 코드'))],
        ['위쪽 함수 목록에서 ', h('code', {}, 'setup'), '을 고르고 [실행] → [권한 검토]. "확인하지 않은 앱" 화면이 나오면 [고급 → 이동]을 누르고 모두 허용합니다. 대표님이 직접 만든 코드라 나오는 안내예요.'],
        ['아래 실행 로그에 나온 비밀 열쇠를 복사해 둡니다.'],
        ['오른쪽 위 [배포 → 새 배포 → 웹 앱]. 실행 사용자는 [나], 액세스 권한은 [모든 사용자]로 두고 배포한 뒤 웹 앱 주소를 복사합니다.'],
        ['주소와 열쇠를 아래에 넣습니다.']),
      h('label', { class: 'f' }, '웹 앱 주소', u), h('label', { class: 'f' }, '비밀 열쇠 ', h('small', {}, '이 기기의 브라우저에만 저장돼요'), k),
      h('div', { class: 'row', css: { 'margin-top': '14px' } }, h('button', { class: 'btn go', onclick: function (e) {
        if (!setConn(u.value, k.value || (conn && conn.k) || '')) return;
        var b = e.target; b.disabled = true; b.textContent = '확인하는 중'; load().then(function () { draw(); toast(loadErr || '서버와 연결했어요'); });
      } }, '연결 확인'),
      conn ? h('button', { class: 'btn', onclick: function () { copy(location.origin + location.pathname + '#u=' + encodeURIComponent(conn.u) + '&k=' + encodeURIComponent(conn.k), '복사했어요. 내 휴대폰으로만 보내세요'); } }, '휴대폰용 주소 복사') : null,
      conn ? h('button', { class: 'btn plain', onclick: function () { localStorage.removeItem('bh_sns_conn'); conn = null; S = null; loadErr = ''; draw(); toast('이 기기에서 연결 정보를 지웠어요'); } }, '이 기기에서 연결 지우기') : null)),
    fold('3. 인스타그램과 페이스북 연결하기', fb.on ? '연결됨: ' + fb.name + (ig.on ? ', ' + ig.name : '') : '연결 전', fb.on ? 'ok' : 'hand', !!(y.on && !fb.on),
      fb.on && !ig.on ? h('p', { class: 'err' }, '페이스북만 연결됐어요. 인스타그램이 비즈니스 계정인지, 이 페이지와 연결됐는지 확인하고 다시 연결해 주세요.') : null,
      ig.error || fb.error ? h('p', { class: 'err' }, fb.error || ig.error) : null,
      ol([a('https://developers.facebook.com/apps/', '메타 개발자'), '에서 [앱 만들기]. 앱 이름은 블링하우스 관제실, 용도는 인스타그램과 페이스북 페이지 관리를 고릅니다.'],
        ['[앱 설정 → 기본 설정]의 개인정보처리방침 URL에 ', h('code', {}, 'https://blinghouse.kr/sns/privacy.html'), '을 넣고 저장합니다. 앱 ID와 앱 시크릿 코드도 여기 있어요.'],
        ['앱을 [게시]해서 라이브 상태로 바꿉니다. 이걸 안 하면 페이스북 영상이 대표님 눈에만 보입니다.'],
        [a('https://developers.facebook.com/tools/explorer/', '그래프 API 탐색기'), '에서 방금 만든 앱을 고르고 아래 권한을 추가한 뒤 [Generate Access Token]을 누르고 블링하우스 페이지와 인스타그램을 선택합니다.',
          h('div', { class: 'row', css: { 'margin-top': '6px' } }, h('button', { class: 'btn', onclick: function () { copy('pages_show_list,pages_read_engagement,pages_read_user_content,pages_manage_posts,pages_manage_engagement,instagram_basic,instagram_content_publish,instagram_manage_comments,instagram_manage_insights,business_management', '권한 목록을 복사했어요'); } }, '권한 목록 복사'))],
        ['세 가지를 아래에 넣고 [연결하기]를 누릅니다. 앱 시크릿 코드는 토큰을 오래 가는 것으로 바꿀 때 한 번만 쓰고 저장하지 않아요.']),
      h('label', { class: 'f' }, '앱 ID', ap), h('label', { class: 'f' }, '앱 시크릿 코드', se), h('label', { class: 'f' }, '액세스 토큰', tk),
      h('div', { class: 'row', css: { 'margin-top': '14px' } }, h('button', { class: 'btn go', disabled: !S, onclick: function (e) { meta(e); } }, S ? '연결하기' : '2번을 먼저 해 주세요'),
        fb.on ? h('button', { class: 'btn plain', onclick: function () { call('disconnectMeta').then(function (s) { S = s; draw(); toast('연결을 끊었어요'); }, function (e) { toast(e.message); }); } }, '연결 끊기') : null), pagePick),
    fold('자동으로 안 되는 채널은 왜 그런가요', '네이버, 당근, 틱톡', '', false,
      h('p', {}, '네이버 클립과 당근 스토리는 밖에서 영상을 올리거나 조회수, 댓글을 가져오는 공식 기능을 찾지 못했어요. 로그인 정보를 흉내 내어 올리는 방법은 계정이 막힐 수 있어서 쓰지 않습니다.'),
      h('p', {}, '틱톡은 공식 기능이 있지만, 틱톡 심사를 통과하기 전에는 자동으로 올린 영상이 나만 보기로만 올라갑니다. 그래서 지금은 직접 올리는 편이 낫습니다.'))
  ];
}

/* ── 예시 숫자 (연결 전 화면을 미리 보는 용도) ── */
function sampleData() {
  var t = Date.now(), iso = function (hrs) { return new Date(t - hrs * 36e5).toISOString(); };
  var v = function (id, title, hrs, views) { return { id: id, title: title, at: iso(hrs), url: '', views: views, likes: 0, comments: 0 }; };
  var A = '예시: 세탁기 분해 전후', B = '예시: 입주청소 하루 과정', daily = [], base = { youtube: 900, instagram: 1500, facebook: 200 };
  for (var i = 10; i >= 0; i--) Object.keys(base).forEach(function (c) { base[c] += Math.round((60 + ((i * 37) % 90)) * (c === 'facebook' ? 0.2 : 1)); daily.push({ day: new Date(t - i * 864e5).toISOString().slice(0, 10), ch: c, views: base[c] }); });
  var chn = function (c, f, l, m, vs) { return { id: c, at: iso(0.4), name: '', url: '', followers: f, views: base[c], likes: l, comments: m, videos: vs }; };
  return {
    posts: [{ id: 's1', at: iso(20), title: A, ch: { youtube: { s: 'done', id: 'y1' }, instagram: { s: 'done', id: 'i1' }, facebook: { s: 'done', id: 'f1' }, naverclip: { s: 'mdone', views: 340 }, karrot: { s: 'mdone', views: 512 }, tiktok: { s: 'manual' } } },
      { id: 's2', at: iso(70), title: B, ch: { youtube: { s: 'done', id: 'y2' }, instagram: { s: 'done', id: 'i2' }, facebook: { s: 'fail' }, karrot: { s: 'mdone', views: 228 } } }],
    channels: [chn('youtube', 42, 61, 7, [v('y1', A, 20, 820), v('y2', B, 70, 640)]), chn('instagram', 118, 140, 12, [v('i1', A, 20, 1310), v('i2', B, 70, 905)]), chn('facebook', 23, 9, 1, [v('f1', A, 20, 150)])],
    comments: [{ key: 'a', ch: 'instagram', video: 'i1', who: 'sample_1', text: '통돌이 세탁기는 얼마인가요?', at: iso(1), kind: '가격 문의', draft: '안녕하세요, 블링하우스입니다. 평수와 제품에 따라 금액이 달라요. blinghouse.kr 에서 예상견적을 바로 보실 수 있습니다.', status: 'new' },
      { key: 'b', ch: 'youtube', video: 'y1', who: '예시 고객', text: '예전에 다른 업체에 맡겼다가 고장 났는데 괜찮을까요', at: iso(3), kind: 'caution', draft: '', status: 'new' },
      { key: 'c', ch: 'facebook', video: 'f1', who: '예시 고객', text: '깨끗해졌네요', at: iso(9), kind: '감사 인사', status: 'done', auto: true, answer: '봐주셔서 감사합니다. 앞으로도 꼼꼼한 작업 보여드릴게요. 블링하우스 드림' }],
    daily: daily, rules: { auto: false, hideSpam: false, caution: [], spam: [], list: [] }
  };
}

/* ── 시작 ── */
document.getElementById('tabs').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) go(b.dataset.t); });
window.addEventListener('beforeunload', function (e) { if (busyUp) e.preventDefault(); });
readHash(); if (!{ up: 1, watch: 1, talk: 1, conn: 1 }[tab]) tab = 'up';
draw(); load();
setInterval(function () { if (conn && !document.hidden && !busyUp && !Object.keys(running).length) load(); }, 120000);
})();
