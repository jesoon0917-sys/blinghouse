/* 블링하우스 예약 날짜·시간 선택기 v1 (2026-12-09)
   - 구글 캘린더 '바쁨' 시간(/busy)을 읽어 이미 예약된 날짜·시간을 막습니다.
   - 모든 서비스: 일요일 선택 불가, 월이 바뀌면 'YYYY년 M월' 작은 제목.
   - care(가전): 시작 16·17·18·19시, 작업시간+앞뒤 30분이 일정과 겹치거나 21시를 넘으면 불가.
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
    '.bhp-m>small{font-size:11.5px;font-weight:800;color:#5b6577;padding-left:2px;letter-spacing:-.01em;white-space:nowrap}' +
    '.bhp-m+.bhp-m{border-left:1.5px dashed #cbd5e1;padding-left:10px}' +
    '.bhp-row{display:flex;gap:7px}' +
    '.bhp-d{flex:0 0 58px;scroll-snap-align:start;font-family:inherit;border:1.5px solid #dbe4f3;background:#fff;border-radius:14px;padding:7px 0 8px;cursor:pointer;color:#0f172a;text-align:center}' +
    '.bhp-d small{display:block;font-size:11.5px;color:#5b6577;font-weight:700}' +
    '.bhp-d b{display:block;font-size:19px;font-weight:800;line-height:1.25}' +
    '.bhp-d i{display:block;font-style:normal;font-size:10.5px;font-weight:700;color:#16a34a;min-height:13px}' +
    '.bhp-d.sat small{color:#2563eb}.bhp-d.sun small{color:#dc2626}' +
    '.bhp-d.on{background:#2563eb;border-color:#2563eb;color:#fff}.bhp-d.on small,.bhp-d.on i{color:#dbeafe}' +
    '.bhp-d:disabled{background:#f1f5f9;border-color:#eef2f7;color:#b6c0ce;cursor:not-allowed}.bhp-d:disabled small,.bhp-d:disabled i{color:#b6c0ce}' +
    '.bhp-slots{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;padding:2px 0 6px;outline:none}' +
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
  var busyP = null;
  function loadBusy() {
    if (!busyP) busyP = fetch(API, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      if (!j || !j.ok) throw 0;
      return j.busy.map(function (x) { return [new Date(x.s).getTime(), new Date(x.e).getTime()]; });
    });
    return busyP;
  }

  function mount(o) {
    var mode = o.mode || 'care', DAYS = o.daysAhead || 35;
    var START = mode === 'care' ? [16, 17, 18, 19] : [];
    var END_LIMIT = 21 * 60, BUF = 30, LEAD = mode === 'movein' ? 18 : 3; // 시간 단위 여유
    var busy = [], loaded = false, selD = '', selT = null;
    var daysEl = o.days, slotsEl = o.slots;
    daysEl.classList.add('bhp-days'); if (slotsEl) slotsEl.classList.add('bhp-slots');
    function need() { return Math.max(60, (o.need && o.need()) || 60); }
    function overlap(a, b) { for (var i = 0; i < busy.length; i++) { if (busy[i][0] < b && busy[i][1] > a) return true; } return false; }
    function slotFree(k, h) {
      var s = h * 60, n = need();
      if (s + n > END_LIMIT) return false;
      if (at(k, s) < Date.now() + LEAD * 3600000) return false;
      return !loaded || !overlap(at(k, s) - BUF * 60000, at(k, s + n) + BUF * 60000);
    }
    function dayOk(k, dow) {
      if (dow === 0) return false;
      if (mode === 'care') return START.some(function (h) { return slotFree(k, h); });
      if (at(k, 9 * 60) < Date.now() + LEAD * 3600000) return false;
      if (mode === 'movein') return !loaded || !overlap(at(k, 8 * 60 + 30), at(k, 20 * 60));
      return true; // stair
    }
    function emit() { if (o.onChange) o.onChange(selD, mode === 'care' ? (selT === null ? '' : selT + ':00 시작') : mode === 'movein' ? (selD ? '오전 9시 시작' : '') : (selD ? '방문 시간 연락 후 협의' : '')); }
    function drawDays() {
      daysEl.innerHTML = '';
      var now = new Date(), cur = '', grp = null, row = null;
      for (var i = 0; i < DAYS; i++) {
        var d = new Date(now.getTime() + i * 86400000), k = keyOf(d), kd = kst(d), w = kd.getUTCDay();
        var mk = kd.getUTCFullYear() + '년 ' + (kd.getUTCMonth() + 1) + '월';
        if (mk !== cur) {
          cur = mk; grp = document.createElement('div'); grp.className = 'bhp-m';
          var lb = document.createElement('small'); lb.textContent = mk; grp.appendChild(lb);
          row = document.createElement('div'); row.className = 'bhp-row'; grp.appendChild(row); daysEl.appendChild(grp);
        }
        var b = document.createElement('button'); b.type = 'button'; b.dataset.k = k;
        b.className = 'bhp-d' + (w === 0 ? ' sun' : w === 6 ? ' sat' : '') + (k === selD ? ' on' : '');
        var ok = dayOk(k, w);
        b.innerHTML = '<small></small><b></b><i></i>';
        b.querySelector('small').textContent = i === 0 ? '오늘' : i === 1 ? '내일' : DW[w];
        b.querySelector('b').textContent = kd.getUTCDate();
        b.querySelector('i').textContent = w === 0 ? '휴무' : !ok ? '마감' : loaded || mode === 'stair' ? '가능' : '';
        b.disabled = !ok;
        b.setAttribute('aria-label', mk + ' ' + kd.getUTCDate() + '일 ' + DW[w] + '요일 ' + (w === 0 ? '휴무' : ok ? '예약 가능' : '예약 마감'));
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
      var n = need();
      START.forEach(function (h) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'bhp-s' + (selT === h ? ' on' : '');
        var e = h * 60 + n; b.innerHTML = h + ':00<small>~' + pad(Math.floor(e / 60)) + ':' + pad(e % 60) + ' 예상</small>';
        b.disabled = !slotFree(selD, h);
        b.onclick = function () { selT = h; slotsEl.classList.remove('bhp-bad'); drawSlots(); emit(); };
        slotsEl.appendChild(b);
      });
      if (selT !== null && !slotFree(selD, selT)) { selT = null; drawSlots(); emit(); }
      if (!START.some(function (h) { return slotFree(selD, h); })) {
        var p = document.createElement('p'); p.className = 'bhp-hint';
        p.textContent = '고르신 제품은 작업시간이 길어 이 날 가능한 시작 시간이 없어요. 다른 날을 골라 주세요.';
        slotsEl.appendChild(p);
      }
    }
    drawDays(); drawSlots();
    loadBusy().then(function (b) {
      busy = b; loaded = true; if (o.status) o.status.textContent = '· 실시간 예약 현황 반영'; drawDays(); drawSlots();
    }).catch(function () { if (o.status) o.status.textContent = '· 고르신 날짜는 대표가 확인 후 확정해 드려요'; });
    return {
      refresh: function () { drawDays(); drawSlots(); },
      date: function () { return selD; },
      time: function () { return mode === 'care' ? selT : selD ? 9 : null; },
      flag: function (which) { var el = which === 'slots' ? slotsEl : daysEl; el.classList.add('bhp-bad'); el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    };
  }
  window.BHPicker = { mount: mount };
})();
