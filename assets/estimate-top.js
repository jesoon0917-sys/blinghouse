/* 블링하우스 예상견적창 상단 색·움직임 v1 (2026-12-09)
   <body data-top="care|movein|stairs"> 로 색을 고릅니다.
   - care(가전): 파란 계열 / movein(입주): 밝은 하늘색 계열 / stairs(계단): 붉은 계열
   - 마우스·스크롤에 따라 배경 빛이 살짝 움직이고, 반짝이가 은은하게 깜빡입니다. */
(function () {
  var theme = document.body.getAttribute('data-top') || 'care';
  var G = {
    care:   ['#0b2a6b', '#1d4ed8', '#3b82f6', 'rgba(147,197,253,.55)'],
    movein: ['#0369a1', '#0ea5e9', '#7dd3fc', 'rgba(224,242,254,.7)'],
    stairs: ['#7f1d1d', '#dc2626', '#fb7185', 'rgba(254,205,211,.6)']
  }[theme] || null;
  if (!G) return;
  var css = document.createElement('style');
  css.textContent =
    '.top{position:relative;overflow:hidden;background:linear-gradient(135deg,' + G[0] + ' 0%,' + G[1] + ' 55%,' + G[2] + ' 100%)!important;background-size:160% 160%!important;background-position:var(--bx,30%) var(--by,40%)!important;transition:background-position .6s ease-out}' +
    '.top>.top-in{position:relative;z-index:2}' +
    '.top h1,.top p{text-shadow:0 2px 10px rgba(0,0,0,.18)}' +
    '.tg{position:absolute;z-index:1;border-radius:50%;pointer-events:none;background:radial-gradient(circle,' + G[3] + ',transparent 68%);transition:transform .8s ease-out}' +
    '.tg.a{width:300px;height:300px;right:-90px;top:-110px;animation:tgA 9s ease-in-out infinite}' +
    '.tg.b{width:220px;height:220px;left:-80px;bottom:-120px;animation:tgA 11s ease-in-out infinite reverse}' +
    '@keyframes tgA{0%,100%{opacity:.75}50%{opacity:1}}' +
    '.ts{position:absolute;z-index:1;color:#fff;pointer-events:none;opacity:0;animation:tsK 3.4s ease-in-out infinite;text-shadow:0 0 8px rgba(255,255,255,.9)}' +
    '@keyframes tsK{0%,100%{opacity:0;transform:scale(.5) rotate(0)}45%{opacity:.95;transform:scale(1.1) rotate(25deg)}70%{opacity:.4}}' +
    '@media (prefers-reduced-motion:reduce){.tg,.ts{animation:none!important}.ts{opacity:.6}.top{transition:none}}';
  document.head.appendChild(css);
  var top = document.querySelector('.top'); if (!top) return;
  var a = document.createElement('i'); a.className = 'tg a'; top.appendChild(a);
  var b = document.createElement('i'); b.className = 'tg b'; top.appendChild(b);
  [[12, 22, 16, 0], [28, 70, 11, .8], [58, 18, 13, 1.6], [76, 60, 18, .4], [90, 30, 10, 2.2], [44, 82, 12, 1.2], [6, 58, 9, 2.8]].forEach(function (s) {
    var e = document.createElement('i'); e.className = 'ts'; e.textContent = '✦';
    e.style.cssText = 'right:' + s[0] + '%;top:' + s[1] + '%;font-size:' + s[2] + 'px;animation-delay:' + s[3] + 's';
    top.appendChild(e);
  });
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var mx = 0, my = 0, sy = 0, tick = false;
  function frame() {
    tick = false;
    var bx = 30 + mx * 20, by = 40 + my * 15 + Math.min(sy, 300) / 10;
    top.style.setProperty('--bx', bx.toFixed(1) + '%');
    top.style.setProperty('--by', by.toFixed(1) + '%');
    a.style.transform = 'translate(' + (mx * -26).toFixed(1) + 'px,' + (my * 18 + sy * 0.12).toFixed(1) + 'px)';
    b.style.transform = 'translate(' + (mx * 22).toFixed(1) + 'px,' + (my * -14 - sy * 0.08).toFixed(1) + 'px)';
  }
  function req() { if (!tick) { tick = true; requestAnimationFrame(frame); } }
  window.addEventListener('mousemove', function (e) { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; req(); }, { passive: true });
  window.addEventListener('scroll', function () { sy = window.scrollY; req(); }, { passive: true });
  window.addEventListener('deviceorientation', function (e) { if (e.gamma == null) return; mx = Math.max(-.5, Math.min(.5, e.gamma / 60)); my = Math.max(-.5, Math.min(.5, (e.beta - 45) / 90)); req(); }, { passive: true });
  frame();
})();
