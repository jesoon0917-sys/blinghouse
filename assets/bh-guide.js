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
    function place() {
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
    calc.querySelectorAll('input[type=tel]').forEach(function (t) {
      t.addEventListener('input', function () { if (t.value.replace(/\D/g, '').length >= 11) t.blur(); });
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
  window.BHGuide = BHGuide;
})();
