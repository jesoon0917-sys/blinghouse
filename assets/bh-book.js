/* 블링하우스 가예약: '문자 견적요청 발송'을 누르면 구글 캘린더에 [가계약] 빨간 일정으로 자동 등록 (2026-12-17)
   받는 곳은 대표 계정의 Google Apps Script 웹 앱. 주소가 비어 있으면 아무것도 안 함. */
(function () {
  var URL = 'https://script.google.com/macros/s/AKfycbydQ3LwaH4uERY0RZJtDAztGpa1V2AEXrI3aiHN6e7buQrRhxAf2syHyAU2sbhM9L72/exec';
  var sent = {};
  window.BHBook = function (d) {
    if (!URL || !d || !d.date || !d.name) return;
    var key = [d.svc, d.name, d.tel, d.date, d.time].join('|');
    if (sent[key]) return; sent[key] = 1;
    var data = JSON.stringify(d);
    try {
      if (navigator.sendBeacon && navigator.sendBeacon(URL, new Blob([data], { type: 'text/plain;charset=utf-8' }))) return;
    } catch (e) {}
    try { fetch(URL, { method: 'POST', mode: 'no-cors', keepalive: true, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: data }); } catch (e) {}
  };
  /* 12/23 대표: 문자 없이 바로 캘린더 등록. 결과('ok' | 'date' | 'limit' | 'tel' | 'missing' | 'net')를 돌려줌 */
  var done = {};
  window.BHReserve = function (d) {
    var data = JSON.stringify(d);
    if (done[data]) return Promise.resolve('ok');
    var post = fetch(URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: data })
      .then(function (r) { return r.ok ? r.text() : 'net'; })
      .then(function (t) { t = t.trim(); if (!/^(ok|date|limit|tel|missing)$/.test(t)) return 'net'; if (t === 'ok') done[data] = 1; return t; })
      .catch(function () { return 'net'; });
    return Promise.race([post, new Promise(function (res) { setTimeout(function () { res('net'); }, 30000); })]);
  };
})();
