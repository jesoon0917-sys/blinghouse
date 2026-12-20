/* 블링하우스 계산기 손가락 안내 v1 (2026-12-16)
   - 지금 써야 할 칸을 손가락이 톡톡 가리키고, 그 칸만 빨간 테두리(.bh-on)
   - 입력칸을 누르면 칸 제목까지 화면 맨 위(상단 메뉴 바로 아래)로 올라감 → 휴대폰 키보드에 안 가려짐
   - 글 쓰는 동안(휴대폰) 아래 고정 버튼들 숨김(body.bh-typing)
   사용: BHGuide({calc: 계산기 묶음, step: function(){ return 지금 안내할 요소 }})
         BHGuide.check(넣을곳, {title, no, yes, has, clear, onDone}) → '추가 옵션 없음/있음' 체크란 */
(function () {
  var HAND = '<i></i><svg viewBox="0 0 40 48"><path d="M12 2.5c2.2 0 3.8 1.7 3.8 3.9v13.2c.6-.5 1.5-.8 2.4-.8 1.6 0 2.9.9 3.4 2.2.6-.6 1.5-.9 2.5-.9 1.7 0 3 1 3.5 2.4.6-.4 1.3-.6 2.1-.6 2.1 0 3.6 1.6 3.6 3.7v8.6c0 6.6-4.6 11.8-11.4 11.8h-2.3c-3.8 0-6.4-1.6-8.6-4.6L4.4 31c-1.2-1.7-.9-3.9.7-5 1.5-1 3.4-.7 4.6.6l-1.5-1.8V6.4c0-2.2 1.6-3.9 3.8-3.9z" fill="#ffd9b8" stroke="#b9805a" stroke-width="1.6" stroke-linejoin="round"/><path d="M15.8 19.6v6.2M21.6 21v5.6M27.6 22.4v5" stroke="#b9805a" stroke-width="1.3" stroke-linecap="round" opacity=".7"/><path d="M10 6.2c.3-1.4 1.3-2.2 2.3-2.2" stroke="#fff" stroke-width="1.4" stroke-linecap="round" opacity=".8" fill="none"/></svg>';

  function BHGuide(o) {
    var calc = o.calc; if (!calc) return;
    var f = document.createElement('div'); f.className = 'bh-finger'; f.setAttribute('aria-hidden', 'true'); f.innerHTML = HAND;
    document.body.appendChild(f);
    var cv = document.createElement('canvas').getContext('2d'), cur = null;

    function tip(t, b) {
      if (t.__tip) return t.__tip();
      if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA') {
        var cs = getComputedStyle(t); cv.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
        var txt = t.value || t.placeholder || '', w = Math.min(cv.measureText(txt).width, b.width - 60);
        var y = t.tagName === 'TEXTAREA' ? b.top + parseFloat(cs.paddingTop) + parseFloat(cs.fontSize) * 0.9 : b.top + b.height * 0.62;
        return [b.left + parseFloat(cs.paddingLeft) + Math.max(w * 0.55, 18), y];
      }
      if (t.closest('.dock')) return [b.left + b.width * 0.62, b.top + b.height * 0.22];
      if (t.tagName === 'BUTTON' || t.tagName === 'A') return [b.left + b.width * 0.72, b.top + b.height * 0.6];
      var btn = null, bs = t.querySelectorAll('button:not([disabled])');
      for (var i = 0; i < bs.length; i++) { var r0 = bs[i].getBoundingClientRect(); if (r0.width && r0.bottom > 60 && r0.top < innerHeight) { btn = bs[i]; break; } }
      if (btn) { var r = btn.getBoundingClientRect(); return [r.left + r.width * 0.55, r.top + r.height * 0.62]; }
      return [b.left + Math.min(150, b.width * 0.4), b.top + b.height * 0.5];
    }
    var begun = false;
    function place() {
      /* 12/17 대표: 고객정보(첫 입력칸)가 화면에 나오고 나서부터 손가락 안내 시작 */
      if (!begun) { var n0 = calc.querySelector('input:not([type=hidden]):not([type=checkbox])'), q0 = n0 ? n0.getBoundingClientRect() : calc.getBoundingClientRect(); if (q0.top < innerHeight - 80 && q0.bottom > 0) begun = true; else { f.classList.remove('show'); return; } }
      var t = o.step();
      if (t !== cur) {
        if (cur) cur.classList.remove('bh-on', 'bh-blink');
        cur = t;
        if (t) { t.classList.add('bh-on'); if (t.dataset.blink) { var rb = t.getBoundingClientRect(); if (rb.bottom > innerHeight - (innerWidth < 861 ? 160 : 20)) t.scrollIntoView({ behavior: 'smooth', block: 'center' }); void t.offsetWidth; t.classList.add('bh-blink'); setTimeout(function () { t.classList.remove('bh-blink'); }, 3000); } }
      }
      if (t && t.dataset.nofinger) { f.classList.remove('show'); return; }
      if (!t) { f.classList.remove('show'); return; }
      var r = calc.getBoundingClientRect(), vh = innerHeight;
      if (r.bottom < 0 || r.top > vh) { f.classList.remove('show'); return; }
      var b = t.getBoundingClientRect();
      var bottomGap = innerWidth < 861 && !document.body.classList.contains('bh-typing') ? 170 : 40;
      var hh = document.querySelector('header'); hh = hh ? hh.offsetHeight : 64;
      var fixedT = !!t.closest('.dock');
      if (!fixedT && (b.top < hh + 4 || b.top > vh - bottomGap)) { f.classList.remove('show'); return; }
      var p = tip(t, b);
      f.style.left = (p[0] + scrollX - 12) + 'px'; f.style.top = (p[1] + scrollY - 2) + 'px'; f.classList.add('show');
    }
    setInterval(place, 400); addEventListener('scroll', place, { passive: true }); addEventListener('resize', place);
    calc.addEventListener('input', place); calc.addEventListener('click', function () { setTimeout(place, 30); });
    calc.addEventListener('focusout', function () { setTimeout(place, 60); });

    /* 칸을 누르면 칸 제목까지 화면 맨 위로 */
    var hd = document.querySelector('header'), tmr;
    calc.addEventListener('focusin', function (e) {
      var el = e.target; if (!el.matches('input:not([type=hidden]):not([type=checkbox]),textarea')) return;
      document.body.classList.add('bh-typing');
      clearTimeout(tmr);
      var go = function () { var top = el.getBoundingClientRect().top + scrollY - ((hd ? hd.offsetHeight : 64) + 42); window.scrollTo({ top: top, behavior: 'smooth' }); };
      go(); tmr = setTimeout(go, 350); setTimeout(go, 700);
    });
    calc.addEventListener('focusout', function () {
      setTimeout(function () { var a = document.activeElement; if (!a || !calc.contains(a) || !a.matches('input:not([type=checkbox]),textarea')) document.body.classList.remove('bh-typing'); }, 120);
    });
    /* 전화번호 11자리 다 쓰면 자동으로 다음 칸 안내 */
    /* 다 쓰면 키패드를 내리지 않고 바로 다음 칸으로 커서 이동 (천지인 키패드 유지) */
    function nextField(el) {
      var all = [].slice.call(calc.querySelectorAll('input:not([type=hidden]):not([type=checkbox]),textarea'));
      var i = all.indexOf(el); return i > -1 ? all[i + 1] : null;
    }
    calc.querySelectorAll('input:not([type=hidden]):not([type=checkbox])').forEach(function (t) {
      if (!t.getAttribute('enterkeyhint')) t.setAttribute('enterkeyhint', 'next');
      t.addEventListener('keydown', function (e) { if (e.key === 'Enter') { var n = nextField(t); if (n) { e.preventDefault(); n.focus(); } } });
    });
    calc.querySelectorAll('input[type=tel]').forEach(function (t) {
      t.addEventListener('input', function () { if (t.value.replace(/\D/g, '').length >= 11) { var n = nextField(t); if (n && !n.value) n.focus(); } });
    });
    return { place: place };
  }

  /* 마지막 단계: 휴대폰은 아래 고정 '문자 견적요청 발송' 버튼, PC는 계산기 버튼 */
  BHGuide.sendBtn = function (btn) { var d = document.querySelector('.dock .bh-sms-go'); return (innerWidth < 861 && d && d.offsetParent) ? d : btn; };
  BHGuide.filled = function (el, n) { return el.value.replace(/\s/g, '').length >= (n || 2) && document.activeElement !== el; };
  BHGuide.telOk = function (el) { var d = el.value.replace(/\D/g, ''); return d.length >= 11 || (d.length >= 10 && document.activeElement !== el); };

  BHGuide.check = function (host, o) {
    var box = document.createElement('div'); box.className = 'bh-opchk';
    box.innerHTML = '<p></p><div class="b2"></div>';
    box.querySelector('p').innerHTML = o.title + ' <small>' + (o.no ? '둘 중 하나를 눌러 주세요' : '다 고르셨으면 눌러 주세요') + '</small>';
    var wrap = box.querySelector('.b2'), val = '';
    function mk(c, label) { var b = document.createElement('button'); b.type = 'button'; b.dataset.c = c; b.innerHTML = '<span class="ck"></span>'; b.appendChild(document.createTextNode(label)); wrap.appendChild(b); return b; }
    var bNo = o.no ? mk('no', o.no) : null, bYes = mk('yes', o.yes);
    if (!o.no) wrap.classList.add('one');
    function sync() {
      if (val === 'no' && o.has()) val = '';
      if (val === 'yes' && !o.has()) val = '';
      bYes.disabled = !o.has();
      [bNo, bYes].forEach(function (b) { if (b) b.classList.toggle('on', b.dataset.c === val); });
    }
    function pick(c) {
      if (c === 'no' && o.clear) o.clear();
      val = c; sync();
      if (api.done() && o.onDone) o.onDone();
    }
    if (bNo) bNo.onclick = function () { pick('no'); };
    bYes.onclick = function () { pick('yes'); };
    box.__tip = function () { var b = (!o.has() && bNo) ? bNo : bYes, r = b.getBoundingClientRect(); return [r.left + r.width * 0.62, r.top + r.height * 0.6]; };
    host.appendChild(box);
    var api = { el: box, sync: sync, done: function () { return val === 'no' || (val === 'yes' && o.has()); } };
    sync();
    return api;
  };
  /* 휴대폰 아래 고정 칸: '예상가격 알아보기' 대신 지금 금액을 실시간으로 보여줌 (누르면 계산기로 이동) */
  function liveTot() {
    document.querySelectorAll('.bh-live-tot').forEach(function (a) {
      var src = document.getElementById(a.dataset.src); if (!src) return;
      var v = a.querySelector('.v'), t = src.textContent.trim();
      if (v.textContent !== t) { v.textContent = t; a.classList.remove('pop'); void a.offsetWidth; a.classList.add('pop'); }
    });
  }
  if (!document.getElementById('bh-live-css')) {
    var st = document.createElement('style'); st.id = 'bh-live-css';
    st.textContent = '.dock .bh-live-tot{display:flex!important;align-items:center;justify-content:center;gap:10px}.bh-live-tot small{font-size:14px;font-weight:700;opacity:.9}.bh-live-tot .v{font-size:21px;font-weight:900;letter-spacing:-.02em}.bh-live-tot.pop .v{animation:bhPop .35s ease}@keyframes bhPop{0%{transform:scale(1)}50%{transform:scale(1.12)}100%{transform:scale(1)}}';
    document.head.appendChild(st);
  }
  setInterval(liveTot, 300); document.addEventListener('DOMContentLoaded', liveTot); liveTot();
  /* 링크로 들어올 때 위치 바로잡기: #calc 면 계산기 제목에 딱 맞추고, 아니면 맨 위 (브라우저가 예전 위치 기억하는 것 막음) */
  try { if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; } catch (e) {}
  function fixLanding() {
    var c = document.getElementById('calc');
    /* 12/17 대표: 어느 주소로 들어와도 맨 위 첫 화면부터 (계산기는 버튼을 눌러야 이동) */
    if (location.hash === '#calc') { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} }
    if (location.hash !== '#calc' && location.hash) return;
    window.scrollTo(0, 0);
  }
  fixLanding(); addEventListener('DOMContentLoaded', fixLanding); addEventListener('load', function () { setTimeout(fixLanding, 50); });
  /* 화면 가운데 아래 '아래로' 화살표: 처음 들어왔을 때와 계산기 제목이 보일 때 */
  var arw = document.createElement('div'); arw.className = 'bh-arrows'; arw.setAttribute('aria-hidden', 'true'); arw.innerHTML = '<span><svg viewBox="0 0 64 64"><path d="M22 24 L32 34 L42 24"/><path d="M22 34 L32 44 L42 34"/></svg></span><span><svg viewBox="0 0 64 64"><path d="M22 24 L32 34 L42 24"/><path d="M22 34 L32 44 L42 34"/></svg></span><span><svg viewBox="0 0 64 64"><path d="M22 24 L32 34 L42 24"/><path d="M22 34 L32 44 L42 34"/></svg></span>';
  var acss = document.createElement('style');
  acss.textContent = '.bh-arrows{position:fixed;left:50%;transform:translateX(-50%);bottom:26px;z-index:58;width:196px;height:56px;display:flex;justify-content:space-between;pointer-events:none;opacity:0;transition:opacity .4s}.bh-arrows span{position:relative;width:56px;height:56px;border-radius:50%;border:1px solid rgba(255,255,255,.9);background:rgba(255,255,255,.62);-webkit-backdrop-filter:blur(10px) saturate(1.4);backdrop-filter:blur(10px) saturate(1.4);box-shadow:0 8px 24px rgba(15,23,42,.18),inset 0 1px 0 rgba(255,255,255,.9)}.bh-arrows.show{opacity:1}.bh-arrows span:nth-child(2) svg{animation-delay:.18s}.bh-arrows span:nth-child(3) svg{animation-delay:.36s}.bh-arrows svg{position:absolute;left:0;top:0;width:100%;height:100%;animation:bhArwF 1.6s ease-in-out infinite}.bh-arrows path{fill:none;stroke:#dc2626;stroke-width:3.4;stroke-linecap:round;stroke-linejoin:round}.bh-arrows path+path{opacity:.4}@keyframes bhArwF{0%,100%{transform:translateY(-3px)}50%{transform:translateY(4px)}}@media(prefers-reduced-motion:reduce){.bh-arrows svg{animation:none}}@media(max-width:860px){.bh-arrows{bottom:186px}}@media(min-width:861px){.bh-arrows{bottom:96px}}';
  document.head.appendChild(acss);
  var t0 = Date.now(), touched = false, chase = false;
  document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a[href$="#calc"]'); if (a) { chase = true; setTimeout(arrows, 60); } }, true);
  /* 12/17 대표: 스크롤하는 동안엔 숨기고, 2초 이상 멈춰 있으면 다시 아래 화살표 (고객정보 칸이 나올 때까지) */
  var lastScroll = 0;
  function arrows() {
    if (!arw.parentNode && document.body) document.body.appendChild(arw);
    var c = document.getElementById('calc'), show = false;
    if (c) {
      var nm = c.querySelector('input:not([type=hidden]):not([type=checkbox])'), q = (nm || c).getBoundingClientRect();
      if (q.top > innerHeight - (innerWidth < 861 ? 190 : 110) && Date.now() - lastScroll >= 2000) show = true;
    }
    if (document.body.classList.contains('bh-typing') || document.body.classList.contains('bh-sheet-on')) show = false;
    arw.classList.toggle('show', show);
  }
  addEventListener('scroll', function () { lastScroll = Date.now(); arw.classList.remove('show'); }, { passive: true });
  setInterval(arrows, 500);
  /* 오른쪽에 따라다니는 버튼: 블로그 + 예상견적 바로계산, 오른쪽 끝에 전체 페이지 현재 위치 게이지 */
  (function () {
    var css = document.createElement('style');
    css.textContent = '.bh-side{position:fixed;right:8px;top:50%;transform:translateY(-50%);z-index:62;display:flex;flex-direction:column;gap:8px;transition:opacity .25s}.bh-side a{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;width:62px;padding:9px 4px;border-radius:14px;color:#fff!important;text-decoration:none;font-size:11.5px;font-weight:800;line-height:1.25;text-align:center;box-shadow:0 6px 16px rgba(15,23,42,.25);word-break:keep-all}.bh-side a .i{font-size:19px;line-height:1}.bh-side .bl{background:#03c75a}.bh-side .bl .i{display:grid;place-items:center;width:22px;height:22px;border-radius:6px;background:#fff;color:#03c75a;font-size:14px;font-weight:900}.bh-side .ca{background:#dc2626}.bh-side{right:14px}.bh-gauge{position:fixed;right:3px;top:96px;bottom:150px;width:5px;border-radius:9px;background:rgba(15,23,42,.10);z-index:61;pointer-events:none}.bh-gauge i{position:absolute;left:0;right:0;top:0;height:0;border-radius:9px;background:linear-gradient(180deg,#60a5fa,#1d4ed8)}.bh-gauge b{position:absolute;right:7px;transform:translateY(-50%);background:#1d4ed8;color:#fff;font-size:10.5px;font-weight:800;padding:2px 6px;border-radius:999px;white-space:nowrap;box-shadow:0 3px 8px rgba(15,23,42,.25);opacity:0;transition:opacity .3s}.bh-gauge.act b{opacity:1}@media(min-width:861px){.bh-side{right:22px}.bh-gauge{right:6px;width:6px;top:110px;bottom:110px}}body.bh-typing .bh-side,.bh-side.off{opacity:0;pointer-events:none}@media(min-width:861px){.bh-side{right:16px}.bh-side a{width:76px;font-size:13px;padding:12px 6px}}.float{display:none!important}.bh-side2{position:fixed;right:16px;bottom:24px;z-index:70;display:flex;flex-direction:column;gap:8px;align-items:center}.bh-side2 a,.bh-side2 .chat-fab{position:static!important;display:flex!important;flex-direction:column;align-items:center;justify-content:center;gap:3px!important;width:76px;padding:12px 6px!important;border-radius:14px!important;color:#fff!important;text-decoration:none;font-family:inherit;font-size:13px!important;font-weight:800;line-height:1.25;text-align:center;box-shadow:0 6px 16px rgba(15,23,42,.25);word-break:keep-all;border:0;cursor:pointer}.bh-side2 .chat-fab[style*="none"]{display:none!important}.bh-side2 .i{font-size:19px;line-height:1}.bh-side2 .tl{background:#2563eb}.bh-side2 .bl{background:#03c75a}.bh-side2 .bl .i{display:grid;place-items:center;width:22px;height:22px;border-radius:6px;background:#fff;color:#03c75a;font-size:14px;font-weight:900}.bh-side2 .ca{background:#dc2626}.bh-side2 .ca.off{display:none!important}.bh-side2 .ap{background:linear-gradient(135deg,#f97316,#dc2626)}.bh-side2 .ap.off,body.bh-typing .bh-side2 .ap{display:none!important}body.bh-typing .bh-side2 .bl,body.bh-typing .bh-side2 .ca{display:none!important}.bh-side2 .chat-fab{background:#0f172a!important;position:relative!important;left:auto!important;right:auto!important;top:auto!important;bottom:auto!important}.bh-side2 .chat-fab .dot{width:auto!important;height:auto!important;background:none!important;font-size:19px!important;line-height:1}.bh-side2 .chat-fab .live{position:absolute!important;top:6px!important;right:6px!important}@media(max-width:860px){.bh-side2{right:14px;bottom:184px}.bh-side2 .tl{display:none!important}.bh-side2 a,.bh-side2 .chat-fab{width:62px;padding:9px 4px!important;font-size:11.5px!important}}';
    document.head.appendChild(css);
    function mount() {
      if (document.querySelector('.bh-side2') || !document.getElementById('calc')) return;
      var d = document.createElement('div'); d.className = 'bh-side';
      d.innerHTML = '<a class="bl" href="https://blog.naver.com/jesoon0917" target="_blank" rel="noopener"><span class="i">N</span>블로그<br>현장보기</a><a class="ca" href="#calc"><span class="i">🧾</span>예상견적<br>바로계산</a>';
      var hb = document.querySelector('.bh-hd-est'); if (hb) { var bg = getComputedStyle(hb).backgroundImage, bc = getComputedStyle(hb).backgroundColor; var ca = d.querySelector('.ca'); if (bg && bg !== 'none') ca.style.backgroundImage = bg; else if (bc) ca.style.background = bc; }
      var d2 = document.createElement('div'); d2.className = 'bh-side2';
      d2.innerHTML = d.innerHTML + '<a class="tl" href="tel:010-8293-4151" aria-label="블링하우스 전화하기"><span class="i">📞</span>블링하우스<br>전화하기</a>';
      var ca2 = d2.querySelector('.ca'), ca1 = d.querySelector('.ca'); if (ca2 && ca1) ca2.style.cssText = ca1.style.cssText;
      /* 12/20 대표: 입주청소 페이지 오른쪽에 '가전 분해세척 견적 바로가기' (계산기 안 가전 칸으로 이동) */
      var ap = document.getElementById('fd-appl');
      if (ap) { var apb = document.createElement('a'); apb.className = 'ap'; apb.href = '#fd-appl'; apb.innerHTML = '<span class="i">🧺</span>가전분해<br>세척견적<br>바로가기';
        apb.addEventListener('click', function (e) { e.preventDefault(); var hd = document.querySelector('header,.bh-hd,.top'); var off = (hd && getComputedStyle(hd).position.match(/fixed|sticky/) ? hd.offsetHeight : 0) + 12; scrollTo({ top: ap.getBoundingClientRect().top + pageYOffset - off, behavior: 'smooth' }); });
        var caEl = d2.querySelector('.ca'); if (caEl && caEl.nextSibling) d2.insertBefore(apb, caEl.nextSibling); else d2.appendChild(apb);
        var apTog = function () { var r = ap.getBoundingClientRect(); apb.classList.toggle('off', r.top < innerHeight * 0.7 && r.bottom > innerHeight * 0.3); };
        addEventListener('scroll', apTog, { passive: true }); setInterval(apTog, 600); }
      var fab = document.getElementById('chatFab');
      if (fab) { fab.innerHTML = '<span class="dot">🤖</span>AI챗<br>문의하기<span class="live"></span>'; d2.appendChild(fab); }
      document.body.appendChild(d2);
      var g = document.createElement('div'); g.className = 'bh-gauge'; g.setAttribute('aria-hidden', 'true'); g.innerHTML = '<i></i><b>0%</b>'; document.body.appendChild(g);
      var gi = g.querySelector('i'), gb = g.querySelector('b'), gt;
      var gu = function () { var m = document.documentElement.scrollHeight - innerHeight, p = m > 0 ? Math.min(1, Math.max(0, pageYOffset / m)) : 0; gi.style.height = (p * 100) + '%'; gb.style.top = (p * 100) + '%'; gb.textContent = Math.round(p * 100) + '%'; g.classList.add('act'); clearTimeout(gt); gt = setTimeout(function () { g.classList.remove('act'); }, 1200); };
      addEventListener('scroll', gu, { passive: true }); addEventListener('resize', gu); gu();
    }
    /* 계산기 안에서는 숨김 (카드 + 버튼을 가리지 않게) */
    function sideTog() { var d = document.querySelector('.bh-side2 .ca'), c = document.getElementById('calc'); if (!d || !c) return; var r = c.getBoundingClientRect(); d.classList.toggle('off', r.top < innerHeight * 0.6 && r.bottom > innerHeight * 0.4); }
    addEventListener('scroll', sideTog, { passive: true }); setInterval(sideTog, 600);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
    addEventListener('load', mount);
  })();
  /* 12/17 대표: 오른쪽 '예상견적 바로계산' 버튼을 손가락이 계속 깜빡이며 가리키다가, 고객정보 입력칸이 화면에 나오면 사라짐 */
  (function () {
    var css = document.createElement('style');
    css.textContent = '.bh-fca{position:fixed;z-index:70;width:40px;height:48px;pointer-events:none;filter:drop-shadow(0 4px 5px rgba(0,0,0,.3));opacity:0;transition:opacity .3s}.bh-fca.show{animation:bhFcaB 1.2s ease-in-out infinite}.bh-fca svg{display:block;width:100%;height:100%;transform-origin:12px 2px}@keyframes bhFcaB{0%,100%{opacity:1}50%{opacity:.25}}.bh-side2 .ca.bh-fca-on{box-shadow:0 0 0 3px #fff,0 0 0 6px rgba(220,38,38,.75)}';
    document.head.appendChild(css);
    var fg = null, done = false;
    function tick() {
      var ca = document.querySelector('.bh-side2 .ca'), c = document.getElementById('calc');
      if (!ca || !c) return;
      if (!fg) { fg = document.createElement('div'); fg.className = 'bh-fca'; fg.setAttribute('aria-hidden', 'true'); fg.innerHTML = HAND.replace('<i></i>', ''); document.body.appendChild(fg); }
      if (!done) { var nm = c.querySelector('input:not([type=hidden]):not([type=checkbox])'); if (nm) { var q = nm.getBoundingClientRect(); if (q.bottom > 0 && q.top < innerHeight) done = true; } }
      var r = ca.getBoundingClientRect(), vis = !done && r.width > 0 && !ca.classList.contains('off') && getComputedStyle(ca).opacity !== '0' && !document.body.classList.contains('bh-typing');
      ca.classList.toggle('bh-fca-on', vis);
      if (!vis) { fg.classList.remove('show'); return; }
      fg.style.left = (r.left + r.width * 0.55 - 12) + 'px'; fg.style.top = (r.top + r.height * 0.84) + 'px'; fg.classList.add('show');
    }
    document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('.bh-side2 .ca, a[href$="#calc"]')) done = true; }, true);
    setInterval(tick, 300); addEventListener('scroll', tick, { passive: true }); addEventListener('resize', tick);
  })();
  window.BHGuide = BHGuide;
})();
