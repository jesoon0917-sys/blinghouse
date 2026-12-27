/* 어디서 들어왔는지 기록 (2026-12-26 대표: 네이버·당근·채팅 등 모든 유입경로 보기)
   들어온 곳의 주소, 본 페이지, 머문 시간, 전화·문자·예약 누름만 보냄. 이름·연락처·적은 내용은 보내지 않음.
   보는 곳: blinghouse.kr/flow/  받는 곳: Cloudflare 워커 bh-flow. 실패해도 홈페이지는 그대로 작동함.
   주소 끝에 ?f=nv-place 처럼 붙이면 그 링크로 온 것으로 적음. ?me=1 로 한 번 열면 그 기기는 '대표접속'으로 적음,
   ?me=2 는 아예 적지 않음(클로드 전용 크롬), ?me=0 은 손님처럼 셈(되돌리기). */
(function () {
  try {
    var API = 'https://bh-flow.jesoon0917-c48.workers.dev/in', GAP = 1800000;
    var ref = document.referrer, qs = location.search, now = Date.now();
    /* 옛 주소에서 넘겨 주는 페이지: 원래 어디서 왔는지만 다음 페이지로 넘김 */
    if (document.currentScript && document.currentScript.hasAttribute('data-hop')) {
      sessionStorage.setItem('bh_hop', JSON.stringify({ r: ref, s: qs, t: now }));
      return;
    }
    var me = (qs.match(/[?&]me=([012])/) || [])[1];
    if (me) localStorage.setItem('bh_me', me); else me = localStorage.getItem('bh_me');
    var mine = me === '1' ? 1 : 0;
    if (me === '2' || navigator.webdriver || location.hostname !== 'blinghouse.kr') return;

    var read = function (box, k) { try { return JSON.parse(box.getItem(k)); } catch (e) { return null; } };
    var hop = read(sessionStorage, 'bh_hop');
    sessionStorage.removeItem('bh_hop');
    if (hop && now - hop.t < 10000) { ref = hop.r; qs = qs || hop.s; }

    var page = (location.pathname.match(/([a-z]+)(?:\.html)?$/) || [])[1] || 'main';
    if (page === 'index') page = 'main';
    var id = function () { var s = ''; while (s.length < 16) s += Math.random().toString(36).slice(2); return s.slice(0, 16); };
    var inside = /^https?:\/\/(www\.)?blinghouse\.kr(\/|$)/.test(ref);
    var tag = /[?&](f|utm_\w+|n_\w+|NaPm|gclid|fbclid|\w*click_?id)=/i.test(qs);
    var from = tag || (ref && !inside) ? ref + ' ' + qs : '';
    /* 같은 창에서 30분 안에 이어 보면 한 번의 방문. 다른 곳에서 새로 들어오면 새 방문 */
    var ses = read(sessionStorage, 'bh_ses');
    if (!ses && inside) ses = read(localStorage, 'bh_ses');
    if (!ses || now - ses.t > GAP || (from && from !== ses.from) || (ses.me || 0) !== mine) ses = { v: id(), from: from, me: mine };
    var uid = localStorage.getItem('bh_uid'), again = !!uid;
    if (!uid) { uid = id(); localStorage.setItem('bh_uid', uid); }
    if (ses.t) again = ses.again; else ses.again = again;
    var keep = function () { ses.t = Date.now(); var j = JSON.stringify(ses); sessionStorage.setItem('bh_ses', j); localStorage.setItem('bh_ses', j); };
    keep();

    var send = function (e, more) {
      try {
        var d = { e: e, v: ses.v, u: uid, p: page };
        for (var k in more) d[k] = more[k];
        var body = JSON.stringify(d);
        if (navigator.sendBeacon && navigator.sendBeacon(API, new Blob([body], { type: 'text/plain' }))) return;
        fetch(API, { method: 'POST', mode: 'no-cors', keepalive: true, headers: { 'Content-Type': 'text/plain' }, body: body }).catch(function () {});
      } catch (x) {}
    };
    send('view', { r: ref.slice(0, 600), s: (mine ? '?bh_me=1&' + qs.replace(/^\?/, '') : qs).slice(0, 1000), again: again });

    /* 화면을 보고 있던 시간만 더함 */
    var seen = document.hidden ? 0 : Date.now();
    var rest = function () { if (!seen) return; var ms = Date.now() - seen; seen = 0; if (ms > 500) { keep(); send('stay', { ms: ms }); } };
    document.addEventListener('visibilitychange', function () { if (document.hidden) rest(); else seen = Date.now(); });
    addEventListener('pagehide', rest);
    addEventListener('pageshow', function (e) { if (e.persisted && !seen) seen = Date.now(); });

    var last = {};
    var act = function (e) { var t = Date.now(); if (last[e] && t - last[e] < 5000) return; last[e] = t; keep(); send(e); };
    document.addEventListener('click', function (e) {
      var t = e.target, a = t.closest && t.closest('a[href]'), h = a ? a.getAttribute('href') : '';
      if (/^tel:/.test(h)) act('tel');
      else if (/^sms:/.test(h)) act('sms');
    }, true);
    var calc = function (e) { if (!last.calc && e.target.closest && e.target.closest('#calc')) { act('calc'); } };
    document.addEventListener('change', calc, true);
    document.addEventListener('click', calc, true);
    document.addEventListener('DOMContentLoaded', function () {
      var S = window.BHSMS, B = window.BlingiAI, R = window.BHReserve;
      if (S && S.send) { var s0 = S.send; S.send = function () { act('sms'); return s0.apply(this, arguments); }; }
      if (B && B.ask) { var b0 = B.ask; B.ask = function () { act('chat'); return b0.apply(this, arguments); }; }
      if (R) window.BHReserve = function () { var p = R.apply(this, arguments); p.then(function (x) { if (x === 'ok') act('book'); }); return p; };
    });
  } catch (e) {}
})();
