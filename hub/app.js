// 블링하우스 통합관: 사진과 영상을 대표님 구글 드라이브로 올리고, 현장을 골라 글과 영상을 신청하는 부분 (/app/의 app.js에서 옮겨 옴)
// 저장소 주소와 열쇠는 이 파일에 없다. 연결 주소(#u=…&k=…)를 한 번 열면 휴대폰에만 저장된다.
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var PART = 16 * 1024 * 1024, RELAY = 5 * 1024 * 1024;   // 조각 크기 (드라이브 규칙: 256KB의 배수). 뒤의 것은 저장소를 거쳐 보낼 때
  var WAITS = [1, 3, 8, 15, 30];         // 끊겼을 때 다시 해 보는 간격(초)
  var CHAT = 'https://claude.ai/code/project/chan_01Da5UnVmMQX3pUGv2DmyJ5L';
  var LOCAL = location.hostname === 'localhost';
  var items = [], site = null, relay = false, direct = false, busy = false, wake = null;

  // 연결 정보
  var h = new URLSearchParams(location.hash.slice(1));
  if (h.get('u') && h.get('k')) {
    localStorage.setItem('bp_u', h.get('u')); localStorage.setItem('bp_k', h.get('k'));
    history.replaceState(null, '', location.pathname);
  }
  var U = localStorage.getItem('bp_u') || '', K = localStorage.getItem('bp_k') || '';
  var api = /^[\w-]{20,}$/.test(U) ? 'https://script.google.com/macros/s/' + U + '/exec' : (LOCAL ? U : '');
  var DEMO = window.HUB_DEMO;   // 견본 화면. 실제 저장소에는 닿지 않는다
  if (DEMO) { api = 'demo'; K = 'demo'; }
  show(api && K ? 'home' : 'lock');
  $('grid').classList.add('empty');

  function show(id) { ['home', 'hubview', 'board', 'pick', 'drive', 'send', 'sites', 'out', 'room', 'lock'].forEach(function (x) { $(x).hidden = x !== id; }); document.body.dataset.at = id; if (window.Hub) window.Hub.shown(id); }
  function sleep(s) { return new Promise(function (r) { setTimeout(r, s * 1000); }); }
  function mb(n) { return n >= 1e6 ? Math.round(n / 1e6) + 'MB' : Math.max(1, Math.round(n / 1e3)) + 'KB'; }
  function fail(msg, fatal) { var e = new Error(msg); e.fatal = fatal; return e; }

  async function call(action, data) {
    if (DEMO) return DEMO.call(action, data || {}, fail);
    var res = await fetch(api, { method: 'POST', body: JSON.stringify(Object.assign({ key: K, action: action }, data)) });
    if (!res.ok) throw fail('저장소 응답 ' + res.status);
    var r = await res.json();
    if (r.error === 'key') throw fail('연결 주소가 바뀌었습니다. 새 연결 주소를 열어 주세요.', true);
    if (r.error) throw fail(r.error);
    return r;
  }
  // 인터넷이 끊기면 잠시 뒤 다시 한다
  async function again(fn) {
    for (var i = 0; ; i++) {
      try { return await fn(); } catch (e) {
        if (e.fatal) throw e;
        // 다른 앱을 보고 있거나 인터넷이 없으면, 돌아올 때까지 기다렸다가 처음부터 다시 센다
        if (document.hidden || !navigator.onLine) { while (document.hidden || !navigator.onLine) await sleep(LOCAL ? 0.05 : 1); i = -1; continue; }
        if (i >= WAITS.length) throw e;
        await sleep(LOCAL ? 0.05 : WAITS[i]);
      }
    }
  }

  // PC 화면 확인 안내: 화면이 보이는 동안 10초마다 물어본다
  // Claude 주간 사용량은 일요일 오전 7시(한국 시각)에 초기화된다. 퍼센트는 이 앱이 읽을 수 없어 Claude 화면을 열어 본다
  var RESET_HOUR = 7;
  function untilReset() {
    var k = new Date(Date.now() + 9 * 3600000), end = Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate() + (7 - k.getUTCDay()) % 7, RESET_HOUR);
    if (end <= k.getTime()) end += 7 * 86400000;
    var m = Math.ceil((end - k.getTime()) / 60000), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60);
    $('use').hidden = !api || !K;
    $('useNote').textContent = '일요일 ' + (RESET_HOUR < 12 ? '오전 ' : '오후 ') + (RESET_HOUR % 12 || 12) + '시 초기화까지 ' + (d ? d + '일 ' + h + '시간' : h ? h + '시간 ' + m % 60 + '분' : m + '분');
  }
  untilReset(); setInterval(untilReset, 60000); document.addEventListener('visibilitychange', untilReset);
  async function look() {
    if (!api || !K || document.hidden) return;
    try {
      var r = await call('notice'), n = r.notice, c = r.claude;
      $('pc').hidden = $('dot').hidden = !n;   // 허용을 기다리는 동안 누를 버튼에 빨간 점
      if (n) $('pcText').textContent = n.text;
      $('claBox').hidden = $('cla').hidden = !c;
      if (c) $('claText').textContent = c.text.replace('[Claude] ', '');
      if (bell) (await bell.getNotifications()).forEach(function (x) { if (!(x.tag === 'claude' ? c : n)) x.close(); });   // 끝난 안내의 알림은 치운다
      if (navigator.setAppBadge) { if (n || c) navigator.setAppBadge((n ? 1 : 0) + (c ? 1 : 0)); else navigator.clearAppBadge(); }
    } catch (e) {}
  }
  look(); setInterval(look, LOCAL ? 500 : 30000);
  // 안드로이드에서는 크롬 원격 데스크톱 앱을 바로 연다. 앱이 없으면 같은 기능의 웹 화면이 열린다
  if (/Android/.test(navigator.userAgent)) $('pcOpen').href = $('pcAny').href = 'intent://remotedesktop.google.com/access#Intent;scheme=https;package=com.google.chromeremotedesktop;S.browser_fallback_url=' + encodeURIComponent('https://remotedesktop.google.com/access') + ';end';
  $('pcDone').onclick = async function () { $('pc').hidden = $('dot').hidden = true; try { await call('clear'); } catch (e) {} };

  $('claDone').onclick = async function () { $('claBox').hidden = $('cla').hidden = true; try { await call('clear', { kind: 'claude' }); } catch (e) {} };
  // 허용 알림: 한 번 켜 두면 앱을 닫아도 휴대폰 알림이 온다. 받는 주소는 바뀔 수 있어 앱을 열 때마다 맞춘다
  var PUSH = 'BIrzHMXHUFU8kWq45iOu720801bFwkqshab7lxhAwI1ApXKbGFfMI1E_QtQN77ToJlx0THME-hl5Xw5J-ByHZlU', bell = null;
  async function ring() {
    bell = await navigator.serviceWorker.register('sw.js'); bell = await navigator.serviceWorker.ready;
    var s = await bell.pushManager.getSubscription() || await bell.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: PUSH });
    var old = localStorage.getItem('bp_push') || '';
    if (old !== s.endpoint) { await again(function () { return call('push', { sub: s.toJSON(), old: old }); }); localStorage.setItem('bp_push', s.endpoint); }
  }
  var canRing = !DEMO && api && K && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  function rung() { $('bell').textContent = '알림 켜짐'; if ($('bellBox').open) $('bellBox').close(); setTimeout(function () { $('bell').hidden = true; }, 4000); }
  // 휴대폰 설정에서 알림을 켜고 돌아오면 바로 이어서 켠다
  function checkBell() {
    if (!canRing || document.hidden || $('bell').disabled) return;
    if (Notification.permission !== 'granted') { $('bell').hidden = false; return; }
    if (!localStorage.getItem('bp_push')) $('bell').hidden = false;
    ring().then(function () { if (!$('bell').hidden) rung(); }, function () { $('bell').hidden = false; $('bell').textContent = '알림 연결 안 됨, 누르기'; });
  }
  checkBell(); document.addEventListener('visibilitychange', checkBell);
  $('bell').onclick = async function () {
    var b = $('bell'), help = function (t) { $('bellNote').textContent = t || ''; if (!$('bellBox').open) $('bellBox').showModal(); };
    b.disabled = true; b.textContent = '허용을 눌러 주세요';
    // 크롬이 허용 창을 조용히 막으면 아무 답도 오지 않는다. 그때는 설정에서 켜는 길을 알려 준다
    var slow = setTimeout(function () { if (!document.hidden && Notification.permission !== 'granted') help('휴대폰이 묻는 창이 보이면, 확인을 누르고 그 창에서 허용을 눌러 주세요.'); b.disabled = false; b.textContent = '허용 알림 켜기'; }, LOCAL ? 700 : 6000);
    try {
      var p = await Notification.requestPermission(); clearTimeout(slow);
      if (p === 'granted') { b.textContent = '켜는 중'; await ring(); b.disabled = false; rung(); return; }
      help();
    } catch (e) { clearTimeout(slow); help('알림을 켜지 못했습니다. (' + e.message + ')'); }
    b.disabled = false; b.textContent = '허용 알림 켜기';
  };

  // 고르기
  function same(a, b) { return a.name === b.name && a.size === b.size; }
  function addFiles(list) {
    Array.from(list).forEach(function (f) {
      if (!f.size || items.some(function (x) { return same(x.file, f); })) return;
      var mime = f.type || (/\.pdf$/i.test(f.name) ? 'application/pdf' : /\.(mp4|mov|3gp)$/i.test(f.name) ? 'video/mp4' : 'image/jpeg');
      var it = { file: f, mime: mime, name: f.name, sent: 0, done: false }, d = document.createElement('div');
      d.className = 't';
      if (mime === 'application/pdf') d.textContent = 'PDF';
      else {
        if (/^video/.test(mime)) { var em = document.createElement('em'); em.textContent = '영상 ' + mb(f.size); d.appendChild(em); }
        thumbs.push(it);
      }
      var x = document.createElement('button');
      x.type = 'button'; x.setAttribute('aria-label', f.name + ' 빼기');
      x.onclick = function () { items.splice(items.indexOf(it), 1); d.remove(); count(); };
      d.appendChild(x); it.el = d; $('grid').insertBefore(d, $('add'));
      items.push(it);
    });
    count(); drawThumbs();
  }
  // 수백 장을 골라도 휴대폰이 멈추지 않게, 작은 그림을 한 장씩 차례로 만든다
  var thumbs = [], drawing = false;
  async function drawThumbs() {
    if (drawing) return;
    drawing = true;
    for (var it; (it = thumbs.shift());) {
      if (items.indexOf(it) < 0) continue;
      try { it.el.prepend(await (/^video/.test(it.mime) ? videoThumb(it.file) : imageThumb(it.file))); } catch (e) {}
    }
    drawing = false;
  }
  function small(src, w, h) {
    var c = document.createElement('canvas'), s = Math.min(w, h);
    c.width = c.height = 180;
    c.getContext('2d').drawImage(src, (w - s) / 2, (h - s) / 2, s, s, 0, 0, 180, 180);
    return c;
  }
  async function imageThumb(f) {
    var b = await createImageBitmap(f, { resizeWidth: 240, resizeQuality: 'low' }), c = small(b, b.width, b.height);
    b.close(); return c;
  }
  function videoThumb(f) {
    return new Promise(function (ok, no) {
      var v = document.createElement('video'), url = URL.createObjectURL(f), t = setTimeout(function () { end(no); }, 4000);
      function end(fn, x) { clearTimeout(t); v.onseeked = v.onerror = null; v.removeAttribute('src'); v.load(); URL.revokeObjectURL(url); fn(x); }
      v.muted = true; v.playsInline = true; v.preload = 'auto';
      v.onloadedmetadata = function () { v.currentTime = Math.min(0.5, v.duration / 2 || 0); };
      v.onseeked = function () { var c = small(v, v.videoWidth, v.videoHeight); end(ok, c); };
      v.onerror = function () { end(no); };
      v.src = url;
    });
  }
  function count() {
    var n = function (re) { return items.filter(function (x) { return re.test(x.mime); }).length; };
    var a = [], p = n(/^image/), v = n(/^video/), d = n(/pdf$/);
    if (p) a.push('사진 ' + p + '장'); if (v) a.push('영상 ' + v + '개'); if (d) a.push('PDF ' + d + '개');
    var size = items.reduce(function (s, x) { return s + x.file.size; }, 0);
    $('count').textContent = a.length ? a.join(', ') + ' (' + mb(size) + ')' : '';
    $('grid').classList.toggle('empty', !items.length); $('hint').textContent = '';
  }
  // 안드로이드 사진 고르기 창은 한 번에 100개까지만 골라진다. many는 PDF도 받는다고 적어 두어 개수 제한이 없는 파일 고르기 창이 열리게 한다
  ['media', 'many', 'pdf'].forEach(function (id) { $(id).onchange = function () { var n = this.files.length; addFiles(this.files); this.value = ''; $('more').hidden = id !== 'media' || n < 100; }; });

  // 올리기
  function xhrPut(url, blob, range, onp) {
    return new Promise(function (ok, no) {
      var x = new XMLHttpRequest();
      x.open('PUT', url); x.setRequestHeader('Content-Range', range); x.timeout = 180000;
      x.upload.onprogress = function (e) { onp(e.loaded); };
      x.onload = function () { ok(x.status); };
      x.onerror = x.ontimeout = function () { no(fail('연결이 끊겼습니다')); };
      x.send(blob);
    });
  }
  function b64(blob) {
    return new Promise(function (ok, no) {
      var r = new FileReader();
      r.onload = function () { ok(r.result.slice(r.result.indexOf(',') + 1)); };
      r.onerror = function () { no(fail('파일을 읽지 못했습니다. 다시 골라 주세요.', true)); };
      r.readAsDataURL(blob);
    });
  }
  async function sendPart(it, from) {
    var size = it.file.size, to = Math.min(from + (relay ? RELAY : PART), size), blob = it.file.slice(from, to), r;
    if (!relay) {
      try {
        var c = await xhrPut(it.up, blob, 'bytes ' + from + '-' + (to - 1) + '/' + size, function (n) { it.sent = from + Math.min(n, to - from); paint(); });
        if (c === 200 || c === 201) { direct = true; return { done: true }; }
        if (c === 308) { direct = true; return { next: to }; }
      } catch (e) { it.misses = (it.misses || 0) + 1; }
      // 휴대폰이 고른 파일을 더 읽게 해 주지 않으면, 몇 번을 다시 보내도 소용이 없다
      try { await it.file.slice(from, from + 1).arrayBuffer(); } catch (e) { it.lost = true; throw fail('휴대폰이 파일을 놓쳤습니다', true); }
      // 응답을 못 읽었어도 실제로는 들어갔을 수 있으니 저장소에 물어본다
      r = await call('status', { url: it.up, size: size });
      if (r.done || r.next > from) return r;
      if (it.misses >= 2 && !direct) { relay = true; return r; }   // 바로 보내기가 한 번도 안 된 환경이면 저장소를 거쳐 보낸다 (느림)
      if (r.gone) return r;
      throw fail('연결이 끊겼습니다');
    }
    return call('chunk', { url: it.up, size: size, from: from, data: await b64(blob) });
  }
  // 올릴 자리를 40개씩 한꺼번에 만든다. 하나씩 만들면 사진마다 2초씩 더 걸린다
  function seats(q) {
    var need = q.filter(function (it) { return !it.up; });
    // 수백 개여도 저장소가 거절하지 않게, 묶음을 네 줄로 나눠 차례로 부탁한다
    var lanes = [0, 0, 0, 0].map(function () { return Promise.resolve(); });
    for (var i = 0; i < need.length; i += 40) (function (part, l) {
      var got = lanes[l].then(function () { return again(function () {
        return call('sessions', { folder: site.id, files: part.map(function (it) { return { name: it.name, size: it.file.size, mime: it.mime, time: it.file.lastModified }; }) });
      }); });
      lanes[l] = got.catch(function () {});
      part.forEach(function (it, n) { it.seat = got.then(function (r) { return r.urls[n]; }); it.seat.catch(function () {}); });
    })(need.slice(i, i + 40), i / 40 % 4);
  }
  async function sendOne(it) {
    var pos = 0;
    if (it.up) {
      try {
        var s = await again(function () { return call('status', { url: it.up, size: it.file.size }); });
        if (s.done) { it.done = true; it.sent = it.file.size; return; }
        if (s.gone) it.up = ''; else pos = s.next;
      } catch (e) { it.up = ''; }
    }
    for (var starts = 0; !it.done;) {
      if (!it.up) {
        if (++starts > 3) throw fail('드라이브가 파일을 받지 않습니다');
        if (!it.seat) seats([it]);
        var seat = it.seat; it.seat = null; it.up = await seat; pos = 0;
      }
      var r = await again(function () { return sendPart(it, pos); });
      if (r.done) it.done = true; else if (r.gone) it.up = ''; else pos = r.next;
      it.sent = it.done ? it.file.size : pos; paint();
    }
  }
  // 사진은 한 줄로 묶고, 영상과 PDF는 하나씩 보여 준다
  function rows() {
    var pics = items.filter(function (x) { return /^image/.test(x.mime); }), out = pics.length ? [['사진 ' + pics.length + '장', pics]] : [];
    items.forEach(function (it) { if (pics.indexOf(it) < 0) out.push([it.name, [it]]); });
    while ($('list').children.length < out.length) {
      var li = document.createElement('li');
      li.append(document.createElement('span'), document.createElement('b')); $('list').appendChild(li);
    }
    out.forEach(function (r, i) {
      var li = $('list').children[i], g = r[1], left = g.filter(function (x) { return !x.done; }), err = left.some(function (x) { return x.err; });
      var size = 0, sent = 0;
      g.forEach(function (x) { size += x.file.size; sent += x.done ? x.file.size : x.sent; });
      li.className = !left.length ? 'ok' : err ? 'bad' : '';
      li.firstChild.textContent = r[0];
      li.lastChild.textContent = !left.length ? '저장됨' : err ? '멈춤' : sent ? Math.min(99, Math.floor(sent / size * 100)) + '%' : '대기';
    });
  }
  function paint() {
    var all = 0, sent = 0, n = 0;
    items.forEach(function (it) { all += it.file.size; sent += it.done ? it.file.size : it.sent; if (it.done) n++; });
    rows();
    $('bar').style.transform = 'scaleX(' + (all ? sent / all : 0) + ')';
    $('prog').textContent = items.length + '개 중 ' + n + '개 저장됨';
  }
  async function keepOn() { try { if (busy && !wake && navigator.wakeLock) { wake = await navigator.wakeLock.request('screen'); wake.onrelease = function () { wake = null; }; } } catch (e) {} }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { keepOn(); look(); } });
  window.addEventListener('beforeunload', function (e) { if (busy) e.preventDefault(); });

  // 이름이 같은데 내용이 다른 파일은 번호를 붙이고, 이미 올라간 파일은 건너뛴다
  function prepare(have) {
    // 갤러리에서 다시 고르면 이름 앞의 긴 번호만 바뀌기도 한다. 뒤쪽 이름과 크기가 같으면 이미 올라간 사진으로 본다
    var used = {}, tail = function (n) { return n.replace(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}-/, ''); };
    have.forEach(function (f) { used[f.name] = f.size; });
    items.forEach(function (it) {
      if (it.done) return;
      var dot = it.file.name.lastIndexOf('.'), base = dot > 0 ? it.file.name.slice(0, dot) : it.file.name, ext = dot > 0 ? it.file.name.slice(dot) : '';
      var name = it.file.name;
      for (var i = 2; name in used && used[name] !== it.file.size; i++) name = base + '_' + i + ext;
      if (!(name in used)) { var twin = have.filter(function (f) { return f.size === it.file.size && f.name !== name && tail(f.name) === tail(it.file.name); })[0]; if (twin) name = twin.name; }
      if (name in used) { it.done = true; it.sent = it.file.size; }
      if (name !== it.name) { it.up = ''; it.seat = null; }
      it.name = name; used[name] = it.file.size;
    });
  }
  // 폴더 이름 앞에는 저장소가 오늘 날짜를 붙인다. 현장 이름에도 오늘 날짜를 적었으면 두 번 나오지 않게 뺀다
  function noDate(t) {
    var d = new Date(), p = function (n) { return ('0' + n).slice(-2); }, today = p(d.getFullYear()) + p(d.getMonth() + 1) + p(d.getDate());
    return t.indexOf(today) === 0 ? t.slice(6).trim() || t : t;
  }
  function screen(title, note, buttons) {
    show('send'); $('st').textContent = title; $('note').textContent = note;
    ['retry', 'byDrive2', 'start', 'again'].forEach(function (x) { $(x).hidden = (buttons || []).indexOf(x) < 0; });
  }
  var ended = false, told = false;   // told: 다 올렸다는 화면을 돌아와서 한 번 봤는지
  function finished(folder, name, svc, end) {
    ended = true; told = false;
    screen('드라이브에 모두 저장했습니다', '지금 만들어도 되고, 나중에 첫 화면의 "글·영상 만들기"에서 여러 현장을 한꺼번에 골라도 됩니다.', ['start', 'again']);
   
    $('start').onclick = async function () {
      $('start').disabled = true; $('note').textContent = '신청하는 중입니다.';
      var r = await order([{ id: folder, name: name, svc: svc, link: end.link }]);
      $('start').disabled = false; $('note').textContent = r.note;
      if (r.ok) { $('st').textContent = '글과 영상 만들기를 신청했습니다'; $('start').hidden = true; }
    };
  }
  // 고른 현장들의 글과 영상 만들기를 신청한다
  async function order(list) {
    try {
      if ((await call('start', { folders: list.map(function (x) { return x.id; }) })).ok) return { ok: true, note: '이 화면은 닫으셔도 됩니다. 진행 상황은 Claude에서 알려 드립니다.' };
    } catch (e) { if (e.fatal) return { note: e.message }; }
    // 신청 열쇠가 아직 없거나 전송이 안 되면, 부탁할 말을 복사하고 Claude를 연다
    var text = '포스팅 만들어. ' + (list.length > 1 ? list.length + '곳을 차례로. ' : '') + '드라이브 폴더:\n' + list.map(function (x) { return x.name + ' (' + x.svc + ') ' + (x.link || 'https://drive.google.com/drive/folders/' + x.id); }).join('\n');
    try { await navigator.clipboard.writeText(text); } catch (e) { return { note: '복사가 안 됐습니다. Claude에 이렇게 보내세요: ' + text }; }
    window.open(CHAT, '_blank', 'noopener');
    return { note: '부탁할 말을 복사했습니다. Claude의 입력칸에 붙여 넣고 보내 주세요.' };
  }

  function about(x) { return [x.state === 'part' ? '마무리 전' : x.svc, x.pics ? '사진 ' + x.pics + '장' : '', x.vids ? '영상 ' + x.vids + '개' : ''].filter(Boolean).join(', '); }
  // 올려 둔 현장 목록에서 골라 신청하기
  var STATE = { asked: '신청함', done: '다 만듦', part: '덜 올라감' }, picked = [], loading = 0;
  async function openSites(note) {
    var turn = ++loading;
    show('sites'); picked = []; button();
    $('siteNote').textContent = note || '올려 둔 현장을 불러오는 중입니다.';
    try {
      var list = (await again(function () { return call('list'); })).sites;
      if (turn !== loading) return;
      $('siteList').textContent = '';
      list.forEach(function (x) {
        var li = document.createElement('li'), la = document.createElement('label'), c = document.createElement('input'), d = document.createElement('div'), n = document.createElement('strong'), i = document.createElement('small'), b = document.createElement('b');
        c.type = 'checkbox'; li.className = x.state;
        c.onchange = function () { if (c.checked) picked.push(x); else picked.splice(picked.indexOf(x), 1); button(); };
        n.textContent = x.name;
        i.textContent = about(x);
        b.textContent = STATE[x.state] || '';
        d.append(n, i); la.append(c, d, b); li.appendChild(la);
        if (x.state === 'part') { var m = document.createElement('button'); m.type = 'button'; m.textContent = '이어서 올리기, 마무리하기'; m.onclick = function () { if (site && site.id !== x.id) fresh(); openDrive(x); }; li.appendChild(m); }
        if (x.out) { var o = document.createElement('button'); o.type = 'button'; o.textContent = '완성된 영상 받기'; o.onclick = function () { openOut(x); }; li.appendChild(o); } $('siteList').appendChild(li);
      });
      if (!note) $('siteNote').textContent = list.length ? '만들 현장을 체크해 주세요. 여러 곳을 고르면 하나씩 차례로 만듭니다.' : '아직 올려 둔 현장이 없습니다.';
    } catch (e) { if (turn === loading) $('siteNote').textContent = '현장을 불러오지 못했습니다. 새로고침을 눌러 주세요. (' + e.message + ')'; }
  }
  // 완성본: 영상과 썸네일을 휴대폰에 저장하고, 문구를 복사한다
  var PIECE = 4 * 1024 * 1024, HUGE = 5e8, shown = 0;
  async function openOut(x) {
    var turn = ++shown;
    show('out'); scrollTo(0, 0);
    $('outName').textContent = x.name; $('outList').textContent = ''; $('outNote').textContent = '완성본을 불러오는 중입니다.';
    try {
      var rank = function (f) { return /^video/.test(f.mime) ? 0 : /^image/.test(f.mime) ? 1 : 2; };
      var files = (await again(function () { return call('results', { folder: x.id }); })).files.sort(function (a, b) { return rank(a) - rank(b) || a.name.localeCompare(b.name); });
      if (turn !== shown) return;
      $('outNote').textContent = files.length ? '받은 파일은 휴대폰의 "다운로드"에 저장됩니다.' : '아직 완성본이 없습니다.';
      files.forEach(function (f) { $('outList').appendChild(outCard(f, turn)); });
    } catch (e) { if (turn === shown) $('outNote').textContent = '완성본을 불러오지 못했습니다. 목록으로 돌아가 다시 눌러 주세요. (' + e.message + ')'; }
  }
  function outCard(f, turn) {
    var box = document.createElement('div'), h = document.createElement('h2'), b = document.createElement('button'), ready = null;
    box.className = 'res'; b.type = 'button'; h.textContent = f.name.replace(/\.\w+$/, ''); box.appendChild(h);
    if (f.text !== undefined) {
      var p = document.createElement('p'); p.textContent = f.text.trim();
      b.textContent = '문구 복사';
      b.onclick = async function () { try { await navigator.clipboard.writeText(f.text.trim()); b.textContent = '복사했습니다'; } catch (e) { b.textContent = '글을 길게 눌러 복사해 주세요'; } };
      box.append(p, b); return box;
    }
    var label = (/^video/.test(f.mime) ? '영상' : '그림') + ' 받기 (' + mb(f.size) + ')';
    b.textContent = label; box.appendChild(b);
    // 작은 그림은 미리 받아서 보여 준다
    if (/^image/.test(f.mime) && f.size < 3e6) {
      ready = grab(f, function () {});
      ready.then(function (blob) { if (turn !== shown) return; var i = new Image(); i.alt = ''; i.src = URL.createObjectURL(blob); box.insertBefore(i, b); }, function () { ready = null; });
    }
    b.onclick = async function () {
      b.disabled = true; busy = true; keepOn();
      try {
        ready = ready || grab(f, function (n) { b.textContent = '받는 중 ' + Math.floor(n / f.size * 100) + '%'; });
        save(f, await ready);
        b.textContent = '저장했습니다 (한 번 더 받기)';
      } catch (e) { ready = null; b.textContent = '받지 못했습니다. 다시 누르기'; $('outNote').textContent = e.message; }
      b.disabled = false; busy = false; if (wake) wake.release();
    };
    return box;
  }
  function save(f, blob) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 300000);
  }
  // 파일을 조각으로 나눠 네 개씩 받고, 크기가 맞는지 확인한다
  async function grab(f, onp) {
    var n = Math.ceil(f.size / PIECE), parts = [], got = 0, next = 0;
    async function work() {
      for (var i; (i = next++) < n;) {
        var from = i * PIECE, r = await again(function () { return call(f.board ? 'boardPiece' : 'piece', { file: f.id, from: from, to: Math.min(from + PIECE, f.size) - 1 }); });
        var s = atob(r.data), u = new Uint8Array(s.length);
        for (var k = 0; k < s.length; k++) u[k] = s.charCodeAt(k);
        parts[i] = u; got += u.length; onp(got);
      }
    }
    await Promise.all([work(), work(), work(), work()]);
    var blob = new Blob(parts, { type: f.mime });
    if (blob.size !== f.size) throw fail('파일이 덜 받아졌습니다');
    return blob;
  }
  $('outBack').onclick = function () { shown++; openSites(); };

  function button() {
    var part = picked.some(function (x) { return x.state === 'part'; });
    delete $('make').dataset.sure; delete $('del').dataset.sure;
    $('keep').hidden = true; $('del').hidden = !picked.length; $('del').disabled = false; $('del').textContent = '삭제';
    $('make').hidden = false; $('make').disabled = !picked.length || part;
    $('make').textContent = !picked.length ? '현장을 골라 주세요' : part ? '덜 올라간 현장은 못 만듭니다' : picked.length + '곳 글 + 영상 만들기';
  }
  $('keep').onclick = function () { $('siteNote').textContent = ''; button(); };
  // 삭제: 한 번 더 눌러야 드라이브 휴지통으로 옮긴다
  $('del').onclick = async function () {
    var list = picked.slice(), making = list.filter(function (x) { return x.state === 'asked'; });
    if (making.length) { $('siteNote').textContent = making[0].name + ': 만드는 중이라 지울 수 없습니다. 체크를 풀어 주세요.'; return; }
    if (!$('del').dataset.sure) {
      $('del').dataset.sure = '1'; $('del').textContent = list.length + '곳 정말 삭제'; $('make').hidden = true; $('keep').hidden = false;
      $('siteNote').textContent = '구글 드라이브에서도 지워집니다. 휴지통에 30일 동안 남아 있어 그 안에는 되살릴 수 있습니다.';
      return;
    }
    $('keep').hidden = true; $('del').disabled = true; $('del').textContent = '삭제하는 중입니다';
    var gone = 0, bad = '';
    for (var i = 0; i < list.length; i++) {
      try {
        if ((await call('remove', { folder: list[i].id })).ok) {
          gone++;
          if (site && site.id === list[i].id) fresh();
        } else bad = list[i].name + ': 만드는 중이라 지우지 않았습니다.';
      } catch (e) { bad = list[i].name + ': 지우지 못했습니다. (' + e.message + ')'; }
    }
    openSites((gone ? gone + '곳을 드라이브 휴지통으로 옮겼습니다. ' : '') + bad);
  };
  // 올리는 도중에 다른 화면을 보고 와도 올리던 화면으로 돌아온다
  function upload() { loading++; if (busy || (!ended && items.some(function (x) { return x.sent || x.done; }))) show('send'); else if (ended && !told) { told = true; show('send'); } else if (ended) $('again').click(); else show('pick'); }
  $('make').onclick = async function () {
    var list = picked.slice().sort(function (a, b) { return a.made - b.made; });   // 먼저 올린 현장부터
    var redo = list.filter(function (x) { return x.state; });
    if (redo.length && !$('make').dataset.sure) {
      $('make').dataset.sure = '1'; $('make').textContent = '그래도 다시 만들기';
      $('siteNote').textContent = '이미 신청했거나 다 만든 현장이 ' + redo.length + '곳 들어 있습니다. 다시 만들려면 한 번 더 눌러 주세요.';
      return;
    }
    $('make').disabled = true; $('make').textContent = '신청하는 중입니다';
    var r = await order(list);
    openSites((r.ok ? list.length + '곳을 신청했습니다. ' : '') + r.note);
  };

  // 드라이브 앱으로 올리기: 크롬은 화면을 떠나면 올리기를 멈추지만(실제 휴대폰에서 확인), 드라이브 앱은 계속 올린다
  // 현장마다 고른 서비스와 메모를 이 휴대폰에 적어 두었다가, 다 올렸을 때 현장정보로 남긴다
  function notes(id, value) {
    var all = {};
    try { all = JSON.parse(localStorage.getItem('bp_notes')) || {}; } catch (e) {}
    if (value) { all[id] = value; localStorage.setItem('bp_notes', JSON.stringify(all)); }
    return all[id] || {};
  }
  function driveLink(id) {
    var url = 'https://drive.google.com/drive/folders/' + id;
    return /Android/.test(navigator.userAgent) ? url.replace('https', 'intent') + '#Intent;scheme=https;package=com.google.android.apps.docs;S.browser_fallback_url=' + encodeURIComponent(url) + ';end' : url;
  }
  function openDrive(x) {
    site = { id: x.id, name: x.name };
    var n = notes(x.id);
    show('drive'); scrollTo(0, 0);
    $('driveName').textContent = x.name; $('driveNote').textContent = '';
    document.querySelector('[name=dsvc][value="' + (n.svc || '가전케어') + '"]').checked = true;
    $('driveGo').href = driveLink(x.id);
    $('driveEnd').textContent = '다 올렸어요'; $('driveEnd').disabled = false; delete $('driveEnd').dataset.seen;
  }
  function kinds(list) {
    var n = function (re) { return list.filter(function (f) { return re.test(f.mime); }).length; }, p = n(/^image/), v = n(/^video/), d = n(/pdf$/);
    return [p ? '사진 ' + p + '장' : '', v ? '영상 ' + v + '개' : '', d ? 'PDF ' + d + '개' : ''].filter(Boolean).join(', ');
  }
  // 드라이브에 들어온 개수를 보여 주고, 맞는지 한 번 더 눌러 확인받는다. 그사이 개수가 바뀌면 다시 보여 준다
  $('driveEnd').onclick = async function () {
    var b = $('driveEnd'), seen = b.dataset.seen, at = site;
    b.disabled = true; b.textContent = '확인하는 중입니다';
    try {
      var have = (await again(function () { return call('files', { folder: at.id }); })).files, text = kinds(have);
      if (!text) { $('driveNote').textContent = '아직 들어온 사진이 없습니다. 드라이브 앱에서 올린 뒤 다시 눌러 주세요.'; b.textContent = '다 올렸어요'; }
      else if (seen !== text) { $('driveNote').textContent = '지금 드라이브에 ' + text + '가 들어와 있습니다. 개수가 맞으면 한 번 더 누르고, 모자라면 잠시 뒤에 눌러 주세요.'; b.textContent = '네, 맞아요'; b.dataset.seen = text; }
      else {
        var svc = document.querySelector('[name=dsvc]:checked').value;
        var end = await again(function () { return call('finish', { folder: at.id, svc: svc, memo: notes(at.id).memo || '' }); });
        $('list').textContent = ''; $('bar').style.transform = 'scaleX(1)'; $('prog').textContent = text + ' 저장됨';
        finished(at.id, at.name, svc, end);
      }
    } catch (e) { $('driveNote').textContent = '확인하지 못했습니다. 다시 눌러 주세요. (' + e.message + ')'; b.textContent = '다 올렸어요'; }
    b.disabled = false;
  };
  $('driveHere').onclick = function () {
    $('title').value = site.name.replace(/^\d{6} /, ''); $('title').disabled = true; $('memo').value = notes(site.id).memo || '';
    document.querySelector('[name=svc][value="' + document.querySelector('[name=dsvc]:checked').value + '"]').checked = true;
    show('pick');
  };
  $('byDrive').onclick = async function () {
    if (!$('title').value.trim()) { $('hint').textContent = '현장 이름을 적어 주세요.'; $('title').focus(); return; }
    var b = $('byDrive'); b.disabled = true; $('hint').textContent = '';
    try {
      if (!site) site = await again(function () { return call('open', { title: noDate($('title').value.trim()) }); });
      notes(site.id, { svc: document.querySelector('[name=svc]:checked').value, memo: $('memo').value });
      openDrive(site);
    } catch (e) { $('hint').textContent = '폴더를 만들지 못했습니다. 다시 눌러 주세요. (' + e.message + ')'; }
    b.disabled = false;
  };

  async function run() {
    busy = true; keepOn();
    screen('올릴 준비를 하고 있습니다', '잠시만 이 화면을 켜 두세요.');
    $('retry').textContent = '이어서 올리기'; $('retry').onclick = run;
    var bad = null, info = { title: noDate($('title').value.trim()), svc: document.querySelector('[name=svc]:checked').value, memo: $('memo').value };
    try {
      if (!site) site = await again(function () { return call('open', { title: info.title }); });
      else site.files = (await again(function () { return call('files', { folder: site.id }); })).files;
      notes(site.id, { svc: info.svc, memo: info.memo });
      prepare(site.files);
      items.forEach(function (it) { it.err = false; it.misses = 0; }); paint();
      var q = items.filter(function (it) { return !it.done; });
      seats(q);
      screen('올리는 중입니다', '이 화면을 켜 두세요. 다른 앱으로 가면 멈췄다가, 돌아오면 이어서 올라갑니다.');
      var work = async function () {
        for (var it; (it = q.shift());) {
          try { await sendOne(it); } catch (e) { it.err = true; it.up = it.lost ? '' : it.up; bad = e; }
          paint();
        }
      };
      await Promise.all([work(), work(), work(), work(), work(), work()]);
      if (!bad) {
        var end = await again(function () { return call('finish', { folder: site.id, svc: info.svc, memo: info.memo }); });
        finished(site.id, site.name, info.svc, end);
      }
    } catch (e) { bad = e; }
    busy = false; if (wake) wake.release();
    if (!bad) return;
    var lost = items.filter(function (it) { return it.lost; });
    if (lost.length) {
      screen('다시 골라 주세요', '저장된 것은 그대로 있습니다. 휴대폰이 고른 파일 ' + lost.length + '개를 놓쳐서, "멈춤"으로 나온 것만 다시 고르셔야 합니다.', ['retry', 'byDrive2']);
      $('retry').textContent = '빠진 것 다시 고르기';
      $('retry').onclick = function () {
        lost.forEach(function (it) { it.el.remove(); items.splice(items.indexOf(it), 1); });
        count(); $('title').disabled = true; show('pick');
      };
    } else screen('잠시 멈췄습니다', '저장된 것은 그대로 있습니다. 이어서 올리거나, 드라이브 앱으로 나머지를 올려 주세요. (' + bad.message + ')', ['retry'].concat(site ? ['byDrive2'] : []));
  }
  $('byDrive2').onclick = function () { openDrive(site); };
  $('go').onclick = function () {
    if (!$('title').value.trim()) { $('hint').textContent = '현장 이름을 적어 주세요.'; $('title').focus(); return; }
    if (!items.length) { $('hint').textContent = '사진이나 영상을 골라 주세요.'; return; }
    run();
  };
  $('again').onclick = function () {
    fresh(); ended = false;
    $('title').value = ''; $('memo').value = ''; count(); show('pick');
  };
  // 폴더 관리 팝업: 앱이 만든 현장 폴더만 보이고, 고른 사진이나 현장을 드라이브 휴지통으로 옮긴다
  var at = null, marked = [], tiles = [], view = 0, changed = false, taking = false;
  function foot() {
    var sure = $('boxDel').dataset.sure;
    $('boxFoot').hidden = !at; $('boxOpen').hidden = !!sure || marked.length > 0; $('boxKeep').hidden = !sure && !marked.length;
    $('boxAll').hidden = !at || !tiles.length || !!sure || marked.length === tiles.length;
    $('boxGet').hidden = !!sure || !marked.length; $('boxGet').disabled = taking; $('boxGet').textContent = taking ? '받는 중' : marked.length + '개 받기';
    $('boxKeep').textContent = '그만두기'; $('boxDel').disabled = false; $('boxDel').textContent = (marked.length ? marked.length + '개 ' : '현장 ') + (sure ? '정말 삭제' : '삭제');
  }
  function unmark() { marked.forEach(function (m) { m.el.classList.remove('on'); m.el.setAttribute('aria-pressed', 'false'); }); marked = []; delete $('boxDel').dataset.sure; foot(); }
  async function openBox(note) {
    var turn = ++view;
    at = null; marked = []; tiles = []; delete $('boxDel').dataset.sure; foot();
    $('boxBack').hidden = true; $('boxName').textContent = '포스팅 폴더'; $('boxBody').className = ''; $('boxBody').textContent = '';
    $('boxNote').textContent = note || '불러오는 중입니다.';
    if (!$('boxPop').open) $('boxPop').showModal();
    try {
      var list = (await again(function () { return call('list'); })).sites;
      if (turn !== view) return;
      list.forEach(function (x) {
        var b = document.createElement('button'), n = document.createElement('strong'), i = document.createElement('small');
        b.type = 'button'; b.className = 'row'; n.textContent = x.name; i.textContent = [about(x), x.state === 'part' ? '' : STATE[x.state]].filter(Boolean).join(', ') || '비어 있음';
        b.append(n, i); b.onclick = function () { openFolder(x); }; $('boxBody').appendChild(b);
      });
      if (!note) $('boxNote').textContent = list.length ? '포스팅 자료만 보입니다. 현장을 누르면 사진이 나옵니다.' : '아직 올려 둔 현장이 없습니다.';
    } catch (e) { if (turn === view) $('boxNote').textContent = '불러오지 못했습니다. 닫았다가 다시 열어 주세요. (' + e.message + ')'; }
  }
  async function openFolder(x, note) {
    var turn = ++view, n = 0, page = '';
    at = x; marked = []; tiles = []; delete $('boxDel').dataset.sure; foot();
    $('boxBack').hidden = false; $('boxName').textContent = x.name; $('boxOpen').href = driveLink(x.id);
    $('boxBody').className = 'pics'; $('boxBody').textContent = ''; $('boxBody').scrollTop = 0; $('boxNote').textContent = note || '사진을 불러오는 중입니다.';
    try {
      do {
        var r = await again(function () { return call('look', { folder: x.id, page: page }); });
        if (turn !== view) return;
        r.files.forEach(function (f) { $('boxBody').appendChild(tile(f)); });
        n += r.files.length; page = r.next; foot();
      } while (page);
      if (!note) $('boxNote').textContent = n ? '받거나 지울 것을 눌러 고르세요. 모두 ' + n + '개입니다.' : '비어 있는 폴더입니다.';
    } catch (e) { if (turn === view) $('boxNote').textContent = '불러오지 못했습니다. 다시 열어 주세요. (' + e.message + ')'; }
  }
  function tile(f) {
    var b = document.createElement('button'), m = { id: f.id, el: b, file: f }, video = /^video/.test(f.mime);
    b.type = 'button'; b.className = 't'; b.setAttribute('aria-label', f.name); b.setAttribute('aria-pressed', 'false');
    if (f.thumb) { var i = new Image(); i.alt = ''; i.src = f.thumb; b.appendChild(i); }
    else { var s = document.createElement('span'); s.textContent = f.name; b.appendChild(s); }
    tiles.push(m);
    if (video || !f.thumb) { var e = document.createElement('em'); e.textContent = (video ? '영상 ' : /pdf$/.test(f.mime) ? 'PDF ' : /zip/.test(f.mime) ? '압축 ' : '') + mb(f.size); b.appendChild(e); }
    b.onclick = function () {
      var k = marked.indexOf(m), on = k < 0;
      if (on) marked.push(m); else marked.splice(k, 1);
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); delete $('boxDel').dataset.sure; foot();
    };
    return b;
  }
  function folders() { changed = false; openBox(); }
  $('boxBack').onclick = function () { openBox(); };
  $('boxClose').onclick = function () { $('boxPop').close(); };
  $('boxPop').onclose = function () { view++; if (changed && !$('sites').hidden) openSites(); };
  $('boxKeep').onclick = function () { $('boxNote').textContent = ''; unmark(); };
  $('boxAll').onclick = function () { tiles.forEach(function (m) { if (marked.indexOf(m) < 0) m.el.click(); }); };
  // 여러 파일을 압축파일 하나로 묶는다 (줄이지 않고 담기만 한다)
  var CRC = null;
  function crc(u) {
    if (!CRC) { CRC = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ c >>> 1 : c >>> 1; CRC[n] = c; } }
    for (var r = -1, i = 0; i < u.length; i++) r = CRC[(r ^ u[i]) & 255] ^ r >>> 8;
    return ~r >>> 0;
  }
  async function pack(got) {
    var body = [], tail = [], at = 0, size = 0, seen = {}, d = new Date();
    var time = d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1, day = d.getFullYear() - 1980 << 9 | d.getMonth() + 1 << 5 | d.getDate();
    for (var i = 0; i < got.length; i++) {
      var name = got[i].name, dot = name.lastIndexOf('.'), k = 2;
      while (seen[name]) name = dot > 0 ? got[i].name.slice(0, dot) + '_' + k++ + got[i].name.slice(dot) : got[i].name + '_' + k++;
      seen[name] = 1;
      var label = new TextEncoder().encode(name), sum = crc(new Uint8Array(await got[i].blob.arrayBuffer())), n = got[i].blob.size;
      var a = new DataView(new ArrayBuffer(30)), z = new DataView(new ArrayBuffer(46));
      a.setUint32(0, 0x04034b50, true); z.setUint32(0, 0x02014b50, true); z.setUint16(4, 20, true);
      [[a, 4], [z, 6]].forEach(function (x) {
        var v = x[0], o = x[1];
        v.setUint16(o, 20, true); v.setUint16(o + 2, 0x800, true); v.setUint16(o + 6, time, true); v.setUint16(o + 8, day, true);
        v.setUint32(o + 10, sum, true); v.setUint32(o + 14, n, true); v.setUint32(o + 18, n, true); v.setUint16(o + 22, label.length, true);
      });
      z.setUint32(42, at, true);
      body.push(a, label, got[i].blob); tail.push(z, label); at += 30 + label.length + n; size += 46 + label.length;
    }
    var e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, got.length, true); e.setUint16(10, got.length, true); e.setUint32(12, size, true); e.setUint32(16, at, true);
    return new Blob(body.concat(tail, e), { type: 'application/zip' });
  }
  // 고른 파일을 휴대폰에 저장한다. 작은 것은 네 개씩, 큰 것은 하나씩 받는다
  // 크롬은 한 번에 10개까지만 저장해 주고 나머지는 버리므로, 10개가 넘으면 압축파일 하나로 묶어 저장한다
  $('boxGet').onclick = async function () {
    var turn = view, was = busy, title = at.name, got = [], huge = marked.filter(function (m) { return m.file.size > HUGE; }), list = marked.filter(function (m) { return m.file.size <= HUGE; });
    var say = function (t) { if (turn === view) $('boxNote').textContent = t; };
    var tooBig = huge.length ? ' 500MB가 넘는 ' + huge.length + '개는 드라이브 앱 열기로 받아 주세요.' : '';
    if (!list.length) { unmark(); say(tooBig.trim()); return; }
    var all = list.reduce(function (n, m) { return n + m.file.size; }, 0), sum = {}, done = 0, bad = [];
    var one = list.length > 10;
    if (one && all > 2 * HUGE) { say('고른 것이 1GB가 넘습니다. 나눠서 고르시거나 드라이브 앱 열기로 받아 주세요.'); return; }
    var tell = function () { var n = 0; for (var k in sum) n += sum[k]; say('받는 중입니다. ' + list.length + '개 중 ' + done + '개, ' + Math.floor(n / all * 100) + '%. 이 화면을 켜 두세요.' + (list.length > 1 && !one ? ' 여러 파일을 받겠냐고 물으면 허용을 눌러 주세요.' : '')); };
    async function take(m) {
      try {
        var blob = await grab(m.file, function (n) { sum[m.id] = n; tell(); });
        if (one) got.push({ name: m.file.name, blob: blob }); else save(m.file, blob);
        done++; tell();
        if (turn === view && marked.indexOf(m) >= 0) m.el.click();
      } catch (e) { bad.push(m); }
    }
    var small = list.filter(function (m) { return m.file.size <= PIECE; }), big = list.filter(function (m) { return m.file.size > PIECE; });
    async function work() { while (small.length) await take(small.shift()); }
    taking = busy = true; keepOn(); foot(); tell();
    await Promise.all([work(), work(), work(), work()]);
    while (big.length) await take(big.shift());
    if (got.length) {
      say('압축파일 하나로 묶는 중입니다.');
      try { save({ name: title + '.zip' }, await pack(got)); } catch (e) { done = 0; bad = list; }
    }
    taking = false; busy = was; if (wake && !was) wake.release();
    foot();
    say((done ? done + (one ? '개를 압축파일 하나로 저장했습니다.' : '개를 저장했습니다.') + ' 내 파일 앱의 다운로드 폴더에 있습니다.' : '') + (bad.length ? ' ' + bad.length + '개는 받지 못했습니다. 받기를 다시 눌러 주세요.' : '') + tooBig);
  };
  $('boxDel').onclick = async function () {
    var x = at, ids = marked.map(function (m) { return m.id; }), b = $('boxDel'), turn = view;
    if (x.state === 'asked') { $('boxNote').textContent = '글과 영상을 만드는 중이라 지금은 지울 수 없습니다.'; return; }
    if (busy && site && site.id === x.id) { $('boxNote').textContent = '지금 올리고 있는 현장입니다. 다 올라간 뒤에 지워 주세요.'; return; }
    if (!b.dataset.sure) { b.dataset.sure = '1'; foot(); $('boxNote').textContent = '구글 드라이브에서도 지워집니다. 휴지통에 30일 동안 남아 있어 그 안에는 되살릴 수 있습니다.'; return; }
    b.disabled = true; b.textContent = '삭제하는 중입니다';
    try {
      var r = await call(ids.length ? 'drop' : 'remove', { folder: x.id, files: ids });
      changed = true;
      if (r.ok && !ids.length && site && site.id === x.id) fresh();
      if (turn !== view) return;
      if (!r.ok) { unmark(); $('boxNote').textContent = '글과 영상을 만드는 중이라 지우지 않았습니다.'; }
      else if (ids.length) { x.pics = r.pics; x.vids = r.vids; openFolder(x, ids.length + '개를 드라이브 휴지통으로 옮겼습니다.'); }
      else openBox(x.name + ': 드라이브 휴지통으로 옮겼습니다.');
    } catch (e) { if (turn === view) { unmark(); $('boxNote').textContent = '지우지 못했습니다. 다시 눌러 주세요. (' + e.message + ')'; } }
  };

  // 초기화: 화면을 새로 열면 올리던 것과 골라 둔 것이 모두 비워진다. 연결 정보와 드라이브는 그대로다
  $('resetGo').onclick = function () { busy = false; location.replace(location.pathname); };
  function fresh() {
    items.forEach(function (it) { it.el.remove(); }); items = []; site = null;
    $('list').textContent = ''; $('title').disabled = false; count();
  }
  // 앱을 고친 뒤에도 휴대폰에 옛 화면이 남지 않게, 새 버전이 있으면 화면을 다시 연다. 올리는 중이거나 고른 것이 있으면 그대로 둔다
  async function renew() {
    if (LOCAL || DEMO || document.hidden || busy || items.length) return;
    var now = document.querySelector('script[src*="app.js"]').getAttribute('src');
    try {
      var html = await (await fetch(location.pathname, { cache: 'no-store' })).text();
      if (html.indexOf('app.js?v=') > 0 && html.indexOf(now) < 0 && sessionStorage.getItem('bp_new') !== now && !busy && !items.length) { sessionStorage.setItem('bp_new', now); location.reload(); }
    } catch (e) {}
  }
  renew(); document.addEventListener('visibilitychange', renew);
  // 상황판(board.js)이 같은 저장소 연결과 내려받기를 쓴다
  window.Bling = { on: !!(api && K), call: call, again: again, grab: grab, save: save, show: show, sites: function () { openSites(); }, upload: upload, folders: folders, reset: function () { $('resetBox').showModal(); }, leave: function () { loading++; shown++; },
    // 첫 화면에 보여 줄 올리기 진행
    finished: function () { return ended && !told; },
    sending: function () { if (!busy) return null; var all = 0, sent = 0; items.forEach(function (it) { all += it.file.size; sent += it.done ? it.file.size : it.sent; }); return { pct: all ? Math.min(99, Math.floor(sent / all * 100)) : 0, n: items.length }; },
    demo: !!DEMO, local: LOCAL };
  // 예전 방식(뒤에서 올리기)이 남긴 것을 치운다. 서비스 워커는 이제 알림에만 쓴다. 그때 적은 서비스와 메모는 옮겨 둔다
  (async function () {
    if (!('serviceWorker' in navigator)) return;
    var regs = await navigator.serviceWorker.getRegistrations();
    for (var i = 0; i < regs.length; i++) {
      if (regs[i].backgroundFetch) for (var ids = await regs[i].backgroundFetch.getIds(); ids.length;) { var g = await regs[i].backgroundFetch.get(ids.pop()); if (g) await g.abort(); }
    }
    if (!window.caches || !(await caches.has('bp-job'))) return;
    var old = await (await caches.open('bp-job')).match('/posting/job'), job = old && await old.json();
    if (job && job.folder && !notes(job.folder).svc) notes(job.folder, { svc: job.svc, memo: job.memo });
    await caches.delete('bp-job');
  })().catch(function () {});
})();
