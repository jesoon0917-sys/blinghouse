// 블링 포스팅: 사진과 영상을 대표님 구글 드라이브로 올리는 화면
// 저장소 주소와 열쇠는 이 파일에 없다. 연결 주소(#u=…&k=…)를 한 번 열면 휴대폰에만 저장된다.
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var PART = 5 * 1024 * 1024;            // 조각 크기 (드라이브 규칙: 256KB의 배수)
  var WAITS = [1, 3, 8, 15, 30];         // 끊겼을 때 다시 해 보는 간격(초)
  var LOCAL = location.hostname === 'localhost';
  var items = [], site = null, tries = 0, relay = false, busy = false, wake = null;

  // 연결 정보
  var h = new URLSearchParams(location.hash.slice(1));
  if (h.get('u') && h.get('k')) {
    localStorage.setItem('bp_u', h.get('u')); localStorage.setItem('bp_k', h.get('k'));
    history.replaceState(null, '', location.pathname);
  }
  var U = localStorage.getItem('bp_u') || '', K = localStorage.getItem('bp_k') || '';
  var api = /^[\w-]{20,}$/.test(U) ? 'https://script.google.com/macros/s/' + U + '/exec' : (LOCAL ? U : '');
  show(api && K ? 'pick' : 'lock');
  $('grid').classList.add('empty');

  function show(id) { ['pick', 'send', 'lock'].forEach(function (x) { $(x).hidden = x !== id; }); }
  function sleep(s) { return new Promise(function (r) { setTimeout(r, s * 1000); }); }
  function mb(n) { return n >= 1e6 ? Math.round(n / 1e6) + 'MB' : Math.max(1, Math.round(n / 1e3)) + 'KB'; }
  function fail(msg, fatal) { var e = new Error(msg); e.fatal = fatal; return e; }

  async function call(action, data) {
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
        if (e.fatal || i >= WAITS.length) throw e;
        await sleep(LOCAL ? 0.05 : WAITS[i]);
      }
    }
  }

  // PC 화면 확인 안내: 화면이 보이는 동안 20초마다 물어본다
  async function look() {
    if (!api || !K || document.hidden) return;
    try {
      var n = (await call('notice')).notice;
      $('pc').hidden = !n;
      if (n) $('pcText').textContent = n.text;
      if (navigator.setAppBadge) { if (n) navigator.setAppBadge(1); else navigator.clearAppBadge(); }
    } catch (e) {}
  }
  look(); setInterval(look, LOCAL ? 500 : 20000);
  // 안드로이드에서는 크롬 원격 데스크톱 앱을 바로 연다. 앱이 없으면 같은 기능의 웹 화면이 열린다
  if (/Android/.test(navigator.userAgent)) $('pcOpen').href = 'intent://remotedesktop.google.com/access#Intent;scheme=https;package=com.google.chromeremotedesktop;S.browser_fallback_url=' + encodeURIComponent('https://remotedesktop.google.com/access') + ';end';
  $('pcDone').onclick = async function () { $('pc').hidden = true; try { await call('clear'); } catch (e) {} };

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
  ['media', 'pdf'].forEach(function (id) { $(id).onchange = function () { addFiles(this.files); this.value = ''; }; });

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
    var size = it.file.size, to = Math.min(from + PART, size), blob = it.file.slice(from, to), r;
    if (!relay) {
      try {
        var c = await xhrPut(it.up, blob, 'bytes ' + from + '-' + (to - 1) + '/' + size, function (n) { it.sent = from + Math.min(n, to - from); paint(); });
        if (c === 200 || c === 201) return { done: true };
        if (c === 308) return { next: to };
      } catch (e) { it.misses = (it.misses || 0) + 1; }
      // 응답을 못 읽었어도 실제로는 들어갔을 수 있으니 저장소에 물어본다
      r = await call('status', { url: it.up, size: size });
      if (r.done || r.next > from) return r;
      if (it.misses >= 2) relay = true;   // 바로 보내기가 안 되는 환경이면 저장소를 거쳐 보낸다
      if (r.gone) return r;
      throw fail('연결이 끊겼습니다');
    }
    return call('chunk', { url: it.up, size: size, from: from, data: await b64(blob) });
  }
  async function sendOne(it) {
    var pos = 0;
    if (it.up) {
      var s = await again(function () { return call('status', { url: it.up, size: it.file.size }); });
      if (s.done) { it.done = true; it.sent = it.file.size; return; }
      if (s.gone) it.up = ''; else pos = s.next;
    }
    for (var starts = 0; !it.done;) {
      if (!it.up) {
        if (++starts > 3) throw fail('드라이브가 파일을 받지 않습니다');
        it.up = (await again(function () { return call('session', { folder: site.id, name: it.name, size: it.file.size, mime: it.mime, time: it.file.lastModified }); })).url;
        pos = 0;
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
    var used = {};
    have.forEach(function (f) { used[f.name] = f.size; });
    items.forEach(function (it) {
      if (it.done) return;
      var dot = it.file.name.lastIndexOf('.'), base = dot > 0 ? it.file.name.slice(0, dot) : it.file.name, ext = dot > 0 ? it.file.name.slice(dot) : '';
      var name = it.file.name;
      for (var i = 2; name in used && used[name] !== it.file.size; i++) name = base + '_' + i + ext;
      if (name in used) { it.done = true; it.sent = it.file.size; }
      if (name !== it.name) it.up = '';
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
    ['retry', 'start', 'again'].forEach(function (x) { $(x).hidden = (buttons || []).indexOf(x) < 0; });
  }
  function finished(folder, name, svc, end) {
    screen('드라이브에 모두 저장했습니다', '버튼 하나로 글 3개와 나레이션 영상을 함께 만듭니다.', ['start', 'again']);
    $('start').onclick = async function () {
      $('start').disabled = true; $('note').textContent = '신청하는 중입니다.';
      try {
        if ((await call('start', { folder: folder, svc: svc })).ok) {
          $('st').textContent = '글과 영상 만들기를 신청했습니다'; $('note').textContent = '이 화면은 닫으셔도 됩니다. 진행 상황은 Claude에서 알려 드립니다.';
          $('start').hidden = true; return;
        }
      } catch (e) { if (e.fatal) { $('note').textContent = e.message; return; } } finally { $('start').disabled = false; }
      // 신청 열쇠가 아직 없거나 전송이 안 되면, 부탁할 말을 복사하고 Claude를 연다
      $('note').textContent = '부탁할 말을 복사했습니다. Claude의 입력칸에 붙여 넣고 보내 주세요.';
      var text = '포스팅 만들어. 드라이브 폴더: ' + name + ' (' + svc + ')\n' + end.link;
      try { await navigator.clipboard.writeText(text); } catch (e) { $('note').textContent = '복사가 안 됐습니다. Claude에 이렇게 보내세요: ' + text; return; }
      window.open(end.start, '_blank', 'noopener');
    };
  }

  // 뒤에서 올리기: 크롬이 파일을 맡아 올리므로 전화가 오거나 다른 앱을 써도 계속된다 (Background Fetch)
  // 크롬은 사전 확인(CORS preflight)이 필요한 요청을 뒤에서 보내지 못한다. 그래서 PUT이 아니라 text/plain POST로 파일 하나를 통째로 보낸다
  var worker = 'serviceWorker' in navigator && 'BackgroundFetchManager' in window ? navigator.serviceWorker.register('sw.js').then(function () { return navigator.serviceWorker.ready; }) : null;
  if (worker) worker.catch(function () { worker = null; });
  async function handOver(q, info) {
    var w = await worker;
    for (var i = 0; i < q.length; i += 40) {
      var part = q.slice(i, i + 40), got = await again(function () {
        return call('sessions', { folder: site.id, files: part.map(function (it) { return { name: it.name, size: it.file.size, mime: it.mime, time: it.file.lastModified }; }) });
      });
      part.forEach(function (it, n) { it.up = got.urls[n]; });
    }
    var job = { id: 'bp-' + Date.now(), api: api, key: K, folder: site.id, name: site.name, svc: info.svc, memo: info.memo, state: 'up',
      files: items.map(function (it) { return { name: it.name, size: it.file.size }; }), before: items.reduce(function (n, it) { return n + (it.done ? it.file.size : 0); }, 0) };
    await Job.save(job);
    try {
      var bg = await w.backgroundFetch.fetch(job.id, q.map(function (it) {
        return new Request(it.up, { method: 'POST', body: it.file.slice(0, it.file.size, 'text/plain'), credentials: 'omit' });
      }), { title: '블링 포스팅: ' + site.name, icons: [{ src: '/favicon-192.png', sizes: '192x192', type: 'image/png' }] });
    } catch (e) { await Job.clear(); throw e; }
    follow(job, bg);
  }
  function follow(job, bg) {
    var all = job.files.reduce(function (n, f) { return n + f.size; }, 0);
    function draw() {
      var sent = Math.min(all, job.before + bg.uploaded);
      $('bar').style.transform = 'scaleX(' + (all ? sent / all : 0) + ')';
      $('prog').textContent = job.files.length + '개, ' + mb(all) + ' 중 ' + mb(sent) + ' 올림';
    }
    $('list').textContent = '';
    var over = false, seen = -1, moved = Date.now(), timer = setInterval(check, LOCAL ? 300 : 2000);
    function check() {
      if (over) return;
      draw();
      if (bg.uploaded !== seen) {
        seen = bg.uploaded; moved = Date.now();
        // 실제로 올라가기 시작한 것을 본 뒤에만 화면을 떠나도 된다고 말한다
        if (seen > 0) screen('뒤에서 올리는 중입니다', '이제 다른 앱을 쓰거나 전화를 받으셔도 계속 올라갑니다. 진행 상황은 휴대폰 알림에도 나옵니다.');
        else screen('올리기를 시작하는 중입니다', '올라가기 시작할 때까지 이 화면을 켜 두세요.');
      }
      if (bg.result) { over = true; clearInterval(timer); settle(job); return; }
      if (document.hidden || !navigator.onLine) { moved = Date.now(); return; }
      // 크롬이 맡아 놓고 보내지 않을 때가 있다. 화면을 보고 있는데 한참 그대로면 이 화면에서 직접 올린다
      if (items.length && Date.now() - moved > (LOCAL ? 4000 : seen > 0 ? 45000 : 25000)) {
        over = true; clearInterval(timer); tries = 2;
        bg.abort().catch(function () {}).then(function () { settle(job); });
      }
    }
    bg.addEventListener('progress', check); check();
  }
  // 올리기가 끝났거나 멈춘 뒤, 드라이브에 실제로 들어온 것을 확인한다
  async function settle(job) {
    if (job.state !== 'done') {
      screen('확인하는 중입니다', '드라이브에 모두 들어왔는지 보고 있습니다.');
      try { await again(function () { return Job.settle(job); }); }
      catch (e) {
        screen('아직 확인하지 못했습니다', '인터넷을 확인하고 다시 눌러 주세요. (' + e.message + ')', ['retry']);
        $('retry').textContent = '다시 확인'; $('retry').onclick = function () { settle(job); };
        return;
      }
    }
    site = { id: job.folder, name: job.name };
    $('bar').style.transform = 'scaleX(' + (job.state === 'done' ? 1 : (job.files.length - job.missing) / job.files.length) + ')';
    $('prog').textContent = job.files.length + '개 중 ' + (job.files.length - (job.missing || 0)) + '개 저장됨';
    if (job.state === 'done') { finished(job.folder, job.name, job.svc, job); return; }
    // 고른 파일을 아직 들고 있으면 알아서 이어 올린다. 두 번 멈추면 화면에서 직접 올리는 방식으로 바꾼다
    if (items.length && tries < 3) { tries++; run(); return; }
    screen('잠시 멈췄습니다', items.length ? '저장된 것은 그대로 있습니다. 빠진 것만 이어서 올립니다.' : '저장된 것은 그대로 있습니다. 같은 사진과 영상을 다시 고르시면 빠진 ' + job.missing + '개만 올립니다.', ['retry', 'again']);
    $('retry').textContent = items.length ? '이어서 올리기' : '다시 고르기';
    $('retry').onclick = function () {
      if (items.length) { tries = 0; run(); return; }
      $('title').value = job.name; $('memo').value = job.memo;
      document.querySelector('[name=svc][value="' + job.svc + '"]').checked = true;
      show('pick');
    };
  }
  async function resume() {
    if (!worker || !api || !K) return;
    var job = await Job.load();
    if (!job) return;
    var bg = await (await worker).backgroundFetch.get(job.id);
    if (bg && !bg.result) follow(job, bg); else settle(job);
  }

  async function run() {
    busy = true; keepOn();
    screen('올릴 준비를 하고 있습니다', '잠시만 이 화면을 켜 두세요.');
    $('retry').textContent = '이어서 올리기'; $('retry').onclick = run;
    var bad = null, info = { title: noDate($('title').value.trim()), svc: document.querySelector('[name=svc]:checked').value, memo: $('memo').value };
    try {
      if (!site) site = await again(function () { return call('open', { title: info.title }); });
      else site.files = (await again(function () { return call('files', { folder: site.id }); })).files;
      prepare(site.files);
      items.forEach(function (it) { it.err = false; }); paint();
      var q = items.filter(function (it) { return !it.done; });
      if (worker && q.length && tries < 2) {
        try { await handOver(q, info); busy = false; if (wake) wake.release(); return; }
        catch (e) { if (e.fatal) throw e; console.log('뒤에서 올리기 안 됨: ' + e.message); }
      }
      screen('올리는 중입니다', '다 올라갈 때까지 이 화면을 켜 두세요.');
      var work = async function () {
        for (var it; (it = q.shift());) {
          try { await sendOne(it); } catch (e) { it.err = true; bad = e; }
          paint();
        }
      };
      await Promise.all([work(), work(), work()]);
      if (!bad) {
        var end = await again(function () { return call('finish', { folder: site.id, svc: info.svc, memo: info.memo }); });
        finished(site.id, site.name, info.svc, end);
      }
    } catch (e) { bad = e; }
    busy = false; if (wake) wake.release();
    if (bad) screen('잠시 멈췄습니다', '저장된 것은 그대로 있습니다. 인터넷을 확인하고 이어서 올려 주세요. (' + bad.message + ')', ['retry']);
  }
  $('go').onclick = function () {
    if (!$('title').value.trim()) { $('hint').textContent = '현장 이름을 적어 주세요.'; $('title').focus(); return; }
    if (!items.length) { $('hint').textContent = '사진이나 영상을 골라 주세요.'; return; }
    run();
  };
  $('again').onclick = function () {
    if (worker) Job.clear();
    items.forEach(function (it) { it.el.remove(); }); items = []; site = null; tries = 0;
    $('list').textContent = ''; $('title').value = ''; $('memo').value = ''; count(); show('pick');
  };
  resume().catch(function () {});
})();
