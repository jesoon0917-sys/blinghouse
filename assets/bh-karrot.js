/* 당근 전환 추적: 방문(ViewPage), 예약신청 완료(SubmitApplication), 전화·문자 누름(Lead)만 당근에 보냄.
   이름·연락처·주소·적은 내용은 보내지 않음. bh-flow.js 바로 아래 줄에 둠. */
(function (w, d) {
  try {
    if (w.karrotPixel || location.hostname !== 'blinghouse.kr' || navigator.webdriver) return;
    if (/^[12]$/.test(localStorage.getItem('bh_me'))) return; /* 대표 기기와 클로드 전용 크롬은 세지 않음 */
    var k = { stub: true, queue: [] };
    k.init = function () { k.queue.push(['init', arguments, Date.now()]); };
    k.track = function () { k.queue.push(['track', arguments, Date.now()]); };
    w.karrotPixel = k;
    var s = d.createElement('script');
    s.async = true;
    s.src = 'https://karrot-pixel.business.daangn.com/karrot-pixel.js';
    d.head.appendChild(s);
    w.karrotPixel.init('1798296852959955001');
    w.karrotPixel.track('ViewPage');

    var last = {};
    var hit = function (e) {
      try {
        var t = Date.now();
        if (last[e] && t - last[e] < 5000) return;
        last[e] = t;
        w.karrotPixel.track(e);
      } catch (x) {}
    };
    d.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (a && /^(tel|sms):/.test(a.getAttribute('href'))) hit('Lead');
    }, true);
    d.addEventListener('DOMContentLoaded', function () {
      var S = w.BHSMS, R = w.BHReserve;
      if (S && S.send) { var s0 = S.send; S.send = function () { hit('Lead'); return s0.apply(this, arguments); }; }
      if (R) w.BHReserve = function () {
        var p = R.apply(this, arguments);
        p.then(function (x) { if (x === 'ok') hit('SubmitApplication'); }, function () {});
        return p;
      };
    });
  } catch (e) {}
})(window, document);
