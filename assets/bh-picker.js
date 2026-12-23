/* 블링하우스 예약 날짜·시간 선택기 v7 (2026-12-23 대표: 가전 방문 시간을 채팅 안내와 같은 A~D타임으로)
   - 구글 캘린더 '바쁨' 시간(/busy)을 읽어 이미 예약된 날짜·시간을 막습니다.
   - 모든 서비스: 일요일 선택 불가, 월이 바뀌면 'YYYY년 M월' 작은 제목.
   - care(가전): 방문 시간대 A 9~10 / B 12~13 / C 15~16 / D 18~19. 시작 30분 전부터 작업이 끝날 때까지 일정이 있으면 불가.
     입주청소 일정(오전 8~10시에 시작해 3시간 이상)이 있는 날은 D타임만 남김.
     단, 그 일정이 저녁 8시 이후까지면(27평 초과 입주청소) 그날 가전 전부 마감.
   - movein(입주): 오전 9시 시작 고정, 하루 한 집 → 그날 일정이 있으면 날짜 불가.
   - stair(계단 현장 확인): 날짜만 선택, 방문 시간은 연락 후 협의.
   사용: BHPicker.mount({mode, days, slots, status, need, onChange}) */
(function () {
  var API = 'https://blingi.jesoon0917-c48.workers.dev/busy';
  var DW = ['일', '월', '화', '수', '목', '금', '토'];
  var css = document.createElement('style');
  css.textContent =
    '.bhp-days{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x proximity;padding:2px 2px 10px;outline:none;-webkit-overflow-scrolling:touch}' +
    '.bhp-m{flex:none;display:flex;flex-direction:column;gap:4px}' +
    '.bhp-m>small{position:sticky;left:0;align-self:flex-start;font-size:11.5px;font-weight:800;color:#fff!important;background:#1d4ed8;border-radius:999px;padding:1px 9px;letter-spacing:-.01em;white-space:nowrap}' +
    '.bhp-m:nth-child(2n)>small{background:#ea580c}.bhp-m:nth-child(2n) .bhp-d:not(:disabled){border-color:#fdba74}' +
    '.bhp-m+.bhp-m{border-left:1.5px dashed #cbd5e1;padding-left:10px}' +
    '.bhp-row{display:flex;gap:7px}' +
    '.bhp-d{flex:0 0 58px;scroll-snap-align:start;font-family:inherit;border:1.5px solid #dbe4f3;background:#fff;border-radius:14px;padding:7px 0 8px;cursor:pointer;color:#0f172a;text-align:center}' +
    '.bhp-d small{display:block;font-size:11.5px;color:#5b6577;font-weight:700}' +
    '.bhp-d b{display:block;font-size:19px;font-weight:800;line-height:1.25}' +
    '.bhp-d i{display:block;font-style:normal;font-size:10.5px;font-weight:700;color:#16a34a;min-height:13px}' +
    '.bhp-d.sat small{color:#2563eb}.bhp-d.sun small{color:#dc2626}' +
    '.bhp-d.on{background:#2563eb;border-color:#2563eb;color:#fff}.bhp-d.on small,.bhp-d.on i{color:#dbeafe}' +
    '.bhp-d:disabled{background:#f1f5f9;border-color:#eef2f7;color:#b6c0ce;cursor:not-allowed}.bhp-d:disabled small,.bhp-d:disabled i{color:#b6c0ce}' +
    '.bhp-slots{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;padding:2px 0 6px;outline:none}' +
    '@media(max-width:480px){.bhp-slots{grid-template-columns:repeat(2,minmax(0,1fr))}}' +
    '.bhp-s{font-family:inherit;font-size:15.5px;font-weight:800;border:1.5px solid #dbe4f3;background:#fff;border-radius:12px;padding:10px 0;cursor:pointer;color:#0f172a}' +
    '.bhp-s small{display:block;font-size:11px;font-weight:600;color:#5b6577}' +
    '.bhp-s.on{background:#2563eb;border-color:#2563eb;color:#fff}.bhp-s.on small{color:#dbeafe}' +
    '.bhp-s:disabled{background:#f1f5f9;border-color:#eef2f7;color:#b6c0ce;cursor:not-allowed;text-decoration:line-through}.bhp-s:disabled small{text-decoration:none;color:#b6c0ce}' +
    '.bhp-hint{grid-column:1/-1;font-size:13.5px;color:#5b6577;margin:4px 2px;line-height:1.5}' +
    '.bhp-fixed{grid-column:1/-1;display:flex;align-items:center;gap:10px;background:#eff5ff;border:1.5px solid #bfdbfe;border-radius:12px;padding:11px 14px;font-size:14.5px;font-weight:700;color:#1e3a8a}' +
    '.bhp-bad{box-shadow:0 0 0 2px #ef4444;border-radius:12px}';
  document.head.appendChild(css);

  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  function kst(d) { return new Date(d.getTime() + 9 * 3600000); }
  function keyOf(d) { var k = kst(d); return k.getUTCFullYear() + '-' + pad(k.getUTCMonth() + 1) + '-' + pad(k.getUTCDate()); }
  function at(k, min) { return new Date(k + 'T' + pad(Math.floor(min / 60)) + ':' + pad(min % 60) + ':00+09:00').getTime(); }
  /* 12/23 대표: 보라색(알림용) 일정은 예약을 막지 않음. 앱스크립트가 보라색만 있는 시간을 알려 주면 '바쁨'에서 뺌. 못 읽으면 지금처럼 막음 */
  var FREE = 'https://script.google.com/macros/s/AKfycbydQ3LwaH4uERY0RZJtDAztGpa1V2AEXrI3aiHN6e7buQrRhxAf2syHyAU2sbhM9L72/exec?free=1';
  function loadFree() { return fetch(FREE).then(function (r) { return r.json(); }).then(function (j) { return j && j.ok && j.free || []; }).catch(function () { return []; }); }
  function minus(list, free) {
    free.forEach(function (f) {
      var next = [];
      list.forEach(function (b) {
        if (f[1] <= b[0] || f[0] >= b[1]) { next.push(b); return; }
        if (b[0] < f[0]) next.push([b[0], f[0]]);
        if (b[1] > f[1]) next.push([f[1], b[1]]);
      });
      list = next;
    });
    return list;
  }
  var busyP = null;
  function loadBusy() {
    if (!busyP) busyP = fetch(API, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      if (!j || !j.ok) throw 0;
      return j.busy.map(function (x) { return [new Date(x.s).getTime(), new Date(x.e).getTime()]; });
    });
    return busyP;
  }

  /* 12/21 대표: PC에서 마우스로 좌우 끌어서 넘기기 (휴대폰은 원래대로 손가락으로 밀기) */
  function bhDrag(tr){
    var down=false,moved=false,x0=0,s0=0;
    tr.style.cursor='grab';
    tr.addEventListener('pointerdown',function(e){if(e.pointerType!=='mouse'||e.button!==0)return;down=true;moved=false;x0=e.clientX;s0=tr.scrollLeft;});
    window.addEventListener('pointermove',function(e){if(!down)return;var dx=e.clientX-x0;if(!moved&&Math.abs(dx)>5){moved=true;tr.style.scrollSnapType='none';tr.style.cursor='grabbing';tr.style.userSelect='none';}if(moved){tr.scrollLeft=s0-dx;e.preventDefault();}});
    window.addEventListener('pointerup',function(){if(!down)return;down=false;tr.style.cursor='grab';tr.style.userSelect='';if(moved){setTimeout(function(){tr.style.scrollSnapType='';},50);}});
    tr.addEventListener('click',function(e){if(moved){e.preventDefault();e.stopPropagation();moved=false;}},true);
    tr.addEventListener('dragstart',function(e){e.preventDefault();});
  }
  window.BHDrag = bhDrag;
  /* 대표가 정한 특별 휴무일 (일요일은 자동 휴무). 추가할 땐 날짜만 넣기 */
  var OFF = ['2026-12-25'];
  function isOff(k, w) { return w === 0 || OFF.indexOf(k) > -1; }
  function mount(o) {
    var mode = o.mode || 'care', DAYS = o.daysAhead || 35;
    var WIN = mode === 'care' ? [[9, 10, 'A'], [12, 13, 'B'], [15, 16, 'C'], [18, 19, 'D']] : [];
    var END_LIMIT = 22 * 60, BUF = 30, LEAD = mode === 'movein' ? 18 : 3; // 시간 단위 여유
    var busy = [], loaded = false, selD = '', selT = null;
    var daysEl = o.days, slotsEl = o.slots;
    daysEl.classList.add('bhp-days'); bhDrag(daysEl); if (slotsEl) slotsEl.classList.add('bhp-slots');
    function need() { return Math.min(300, Math.max(90, (o.need && o.need()) || 90)); /* 최소 90분(다음 집 이동 포함) */ }
    function overlap(a, b) { for (var i = 0; i < busy.length; i++) { if (busy[i][0] < b && busy[i][1] > a) return true; } return false; }
    function moveinDay(k) { // 입주청소로 보이는 일정: 08~10시 시작, 3시간 이상
      for (var i = 0; i < busy.length; i++) {
        var b = busy[i];
        if (b[0] >= at(k, 8 * 60) && b[0] <= at(k, 10 * 60) && b[1] - b[0] >= 3 * 3600000) return true;
      }
      return false;
    }
    /* 12/20 대표: 그날 일정이 오전 짧은 일(계단청소 등, 11시 전에 끝남)뿐이면 입주청소 오후 1시 시작 가능 */
    function noonOnly(k) {
      if (!loaded) return false;
      var lo = at(k, 8 * 60 + 30), hi = at(k, 20 * 60), any = false;
      for (var i = 0; i < busy.length; i++) { var x = busy[i]; if (x[0] < hi && x[1] > lo) { any = true; if (x[1] > at(k, 11 * 60) || x[0] < at(k, 5 * 60)) return false; } }
      return any;
    }
    function slotFree(k, w) {
      var s = w[0] * 60, e = s + need(); // 작업이 끝나는 시간까지 비어 있어야 함
      if (e > END_LIMIT) return false;
      if (at(k, s) < Date.now() + LEAD * 3600000) return false;
      if (!loaded) return true;
      if (w[0] < 16 && moveinDay(k)) return false;
      var a = at(k, s) - BUF * 60000, b = at(k, e), cut = at(k, 16 * 60);
      for (var i = 0; i < busy.length; i++) {
        var x = busy[i], end = x[1], from = a;
        // 입주청소 일정은 16시까지만 막음 (D타임 가전 가능)
        // 12/23 대표: 27평 넘는 입주청소(일정이 저녁 8시 이후까지)는 하루 통 마감 → 자르지 않음
        if (x[0] >= at(k, 8 * 60) && x[0] <= at(k, 10 * 60) && x[1] - x[0] >= 3 * 3600000 && x[1] < at(k, 20 * 60)) { end = Math.min(end, cut); from = at(k, s); }
        if (x[0] < b && end > from) return false;
      }
      return true;
    }
    function dayOk(k, dow) {
      if (isOff(k, dow)) return false;
      if (mode === 'care') return WIN.some(function (w) { return slotFree(k, w); });
      if (at(k, 9 * 60) < Date.now() + LEAD * 3600000) return false;
      if (mode === 'movein') return !loaded || !overlap(at(k, 8 * 60 + 30), at(k, 20 * 60)) || noonOnly(k);
      return true; // stair
    }
    function emit() { if (o.onChange) o.onChange(selD, mode === 'care' ? (selT === null ? '' : WIN[selT][2] + '타임 ' + WIN[selT][0] + '~' + WIN[selT][1] + '시 방문') : mode === 'movein' ? (selD ? '오전 9시 시작' : '') : (selD ? '방문 시간 연락 후 협의' : '')); }
    function drawDays() {
      daysEl.innerHTML = '';
      var now = new Date(), cur = '', grp = null, row = null;
      for (var i = 0; i < DAYS; i++) {
        var d = new Date(now.getTime() + i * 86400000), k = keyOf(d), kd = kst(d), w = kd.getUTCDay();
        var mk = kd.getUTCFullYear() + '년 ' + pad(kd.getUTCMonth() + 1) + '월';
        if (mk !== cur) {
          cur = mk; grp = document.createElement('div'); grp.className = 'bhp-m';
          var lb = document.createElement('small'); lb.textContent = mk; grp.appendChild(lb);
          row = document.createElement('div'); row.className = 'bhp-row'; grp.appendChild(row); daysEl.appendChild(grp);
        }
        var b = document.createElement('button'); b.type = 'button'; b.dataset.k = k;
        b.className = 'bhp-d' + (isOff(k, w) ? ' sun' : w === 6 ? ' sat' : '') + (k === selD ? ' on' : '');
        var ok = dayOk(k, w);
        b.innerHTML = '<small></small><b></b><i></i>';
        b.querySelector('small').textContent = i === 0 ? '오늘' : i === 1 ? '내일' : DW[w];
        b.querySelector('b').textContent = kd.getUTCDate();
        b.querySelector('i').textContent = isOff(k, w) ? '휴무' : !ok ? '마감' : mode === 'movein' && noonOnly(k) ? '오후만' : loaded || mode === 'stair' ? '가능' : '';
        b.disabled = !ok;
        b.setAttribute('aria-label', mk + ' ' + kd.getUTCDate() + '일 ' + DW[w] + '요일 ' + (isOff(k, w) ? '휴무' : ok ? '예약 가능' : '예약 마감'));
        b.onclick = function () { selD = this.dataset.k; selT = null; daysEl.classList.remove('bhp-bad'); drawDays(); drawSlots(); emit(); };
        row.appendChild(b);
      }
      if (selD) { var dw = new Date(selD + 'T12:00:00+09:00').getUTCDay(); if (!dayOk(selD, dw)) { selD = ''; selT = null; emit(); } }
    }
    function drawSlots() {
      if (!slotsEl) return;
      slotsEl.innerHTML = '';
      if (mode === 'movein') { slotsEl.innerHTML = '<div class="bhp-fixed">🕘 오전 9시 시작 <small style="font-weight:600;color:#3b5bab">(하루 한 집만 작업해요)</small></div>'; return; }
      if (mode === 'stair') { slotsEl.innerHTML = '<div class="bhp-fixed">📞 방문 예정 시간은 연락드려 협의해요 <small style="font-weight:600;color:#3b5bab">(보통 오후 5시 이후)</small></div>'; return; }
      if (!selD) { slotsEl.innerHTML = '<p class="bhp-hint">날짜를 먼저 골라 주세요</p>'; return; }
      WIN.forEach(function (w, idx) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'bhp-s' + (selT === idx ? ' on' : '');
        b.innerHTML = w[2] + '타임<small>' + w[0] + '~' + w[1] + '시 방문</small>';
        b.disabled = !slotFree(selD, w);
        b.onclick = function () { selT = idx; slotsEl.classList.remove('bhp-bad'); drawSlots(); emit(); };
        slotsEl.appendChild(b);
      });
      if (selT !== null && !slotFree(selD, WIN[selT])) { selT = null; drawSlots(); emit(); }
    }
    /* 12/20 대표: 날짜 줄이 예약 가능한 가장 빠른 날부터 보이게 (마감·휴무만 보이는 첫 화면 방지) */
    var jumped = false;
    function jump(force) {
      if (selD || (jumped && !force) || !daysEl.clientWidth) return;
      var b = daysEl.querySelector('button.bhp-d:not(:disabled)'); if (!b) return;
      var g = b.closest('.bhp-m'), first = g && g.querySelector('button.bhp-d') === b ? g : b;
      var x = daysEl.scrollLeft + first.getBoundingClientRect().left - daysEl.getBoundingClientRect().left - 2;
      daysEl.scrollLeft = Math.max(0, x); jumped = true;
    }
    drawDays(); drawSlots();
    loadBusy().then(function (b) {
      busy = b; loaded = true; if (o.status) o.status.textContent = '· 실시간 예약 현황 반영'; drawDays(); drawSlots();
      requestAnimationFrame(function () { jump(true); });
      loadFree().then(function (f) { if (!f.length) return; busy = minus(b, f); drawDays(); drawSlots(); emit(); });
    }).catch(function () { if (o.status) o.status.textContent = '· 고르신 날짜는 대표가 확인 후 확정해 드려요'; requestAnimationFrame(function () { jump(true); }); });
    return {
      refresh: function () { drawDays(); drawSlots(); },
      jump: function () { jump(true); },
      date: function () { return selD; },
      noonOnly: function (k) { return mode === 'movein' && noonOnly(k || selD); },
      time: function () { return mode === 'care' ? (selT === null ? null : WIN[selT]) : selD ? 9 : null; },
      flag: function (which) { var el = which === 'slots' ? slotsEl : daysEl; el.classList.add('bhp-bad'); el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    };
  }
  /* 캘린더에 넣을 시간: 방문 시간대가 아니라 작업이 끝나는 시간까지 (예: B타임 드럼 → 12~15시). 품목을 모르면 2시간 */
  function span(t, need) {
    var m = String(t || '').match(/(\d{1,2})~\d{1,2}시/); if (!m) return t;
    return m[1] + '~' + (+m[1] + Math.ceil(Math.min(300, need || 120) / 60)) + '시 (' + t + ')';
  }
  window.BHPicker = { mount: mount, span: span };
})();
