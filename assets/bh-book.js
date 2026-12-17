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
})();
