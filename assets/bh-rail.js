/* 블링하우스 가전 선택 슬라이드 v3 (12/22 대표: flat:true 면 세탁기·에어컨 버튼 없이 두 줄 항상 펼침 — 입주·메인)
   v1 (2026-12-20 대표)
   '세탁기'(진한 파랑) / '에어컨'(하늘색) 버튼 두 개만 보이고, 누르면 사진 카드가 옆으로 밀리는 슬라이드로 열림.
   기존 계산기 품목(가격·수량·할인·견적서 연결)은 그대로 두고, 품목 칸만 슬라이드 안으로 옮겨 모양만 바꿉니다.
   사용: BHRail({box: 품목들이 들어있는 칸, item: '.item', qty: '.step span', hide: [숨길 제목·묶음 칸들]}) */
(function () {
  var css = document.createElement('style');
  css.textContent =
    '.bhr{grid-column:1/-1;padding:4px 0;width:100%;max-width:100%;min-width:0;contain:inline-size}' +
    '.bhr-cats{display:grid;grid-template-columns:1fr 1fr;gap:8px}' +
    '.bhr-cat{position:relative;font:inherit;border:2px solid;border-radius:14px;padding:12px 6px;cursor:pointer;text-align:center;background:#fff;line-height:1.3}' +
    '.bhr-cat b{display:block;font-size:17px;font-weight:900}' +
    '.bhr-cat small{display:block;font-size:11.5px;font-weight:700;opacity:.85;margin-top:2px}' +
    '.bhr-cat small:after{content:" ▾"}.bhr-cat.open small:after{content:" ▴"}' +
    '.bhr-cat em{position:absolute;right:-6px;top:-8px;min-width:24px;height:24px;border-radius:999px;color:#fff;font-style:normal;font-size:13px;font-weight:900;display:none;place-items:center;padding:0 6px;box-shadow:0 0 0 2px #fff}' +
    '.bhr-cat em.n{display:grid}' +
    '.bhr-cat.wa{border-color:#1e3a8a;color:#1e3a8a}.bhr-cat.wa em{background:#1e3a8a}' +
    '.bhr-cat.ac{border-color:#0ea5e9;color:#0369a1}.bhr-cat.ac em{background:#0ea5e9}' +
    '.bhr-cat.wa.open{background:#1e3a8a;color:#fff}.bhr-cat.ac.open{background:#0ea5e9;color:#fff}' +
    '.bhr-rail{display:none;position:relative;margin-top:10px;border-radius:14px;padding:8px 0 10px}' +
    '.bhr-rail.show{display:block}' +
    '.bhr.flat .bhr-cats{display:none}.bhr.flat .bhr-rail{display:block}.bhr.flat .bhr-rail+.bhr-rail{margin-top:12px}' +
    '.bhr-rh i{font-style:normal;font-size:14.5px;font-weight:900;margin-right:6px}.bhr-rail.wa .bhr-rh i{color:#1e3a8a}.bhr-rail.ac .bhr-rh i{color:#0369a1}' +
    '.bhr-rail.wa{background:#eef2ff}.bhr-rail.ac{background:#e0f2fe}' +
    '.bhr-rh{font-size:12px;font-weight:800;padding:0 12px 6px;color:#334155;margin:0}' +
    '.bhr-track{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;padding:2px 12px 6px;-webkit-overflow-scrolling:touch;scrollbar-width:thin}' +
    '.bhr-track>*{flex:0 0 46%!important;max-width:200px;scroll-snap-align:start;display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:4px!important;background:#fff!important;border:2px solid #e2e8f0!important;border-radius:14px!important;overflow:hidden;padding:0 0 8px!important;margin:0!important;text-align:center;grid-template-columns:none!important}' +
    '.bhr-track>* .zw{display:block!important;width:100%!important}' +
    '.bhr-track>* img{width:100%!important;height:auto!important;max-width:none!important;aspect-ratio:1/1;object-fit:cover;border-radius:0!important;display:block;background:#f1f5f9;margin:0!important}' +
    '.bhr-track>* .zi{right:6px!important;bottom:6px!important}' +
    '.bhr-track>* .tx{padding:4px 8px 0!important;text-align:center;flex:1}' +
    '.bhr-track>* .tx b{font-size:13.5px!important;line-height:1.3}' +
    '.bhr-track>* .lift{margin:0 8px!important;text-align:left}' +
    '.bhr-track>* .step,.bhr-track>* .stp{justify-content:center!important;margin:2px auto 0!important;align-self:center!important}' +
    '.bhr-rail.wa .bhr-track>.on{border-color:#1e3a8a!important;box-shadow:0 0 0 2px #1e3a8a inset}' +
    '.bhr-rail.ac .bhr-track>.on{border-color:#0ea5e9!important;box-shadow:0 0 0 2px #0ea5e9 inset}' +
    '.bhr-nav{display:none;position:absolute;top:50%;width:38px;height:38px;border-radius:50%;border:0;background:rgba(15,23,42,.72);color:#fff;font-size:22px;font-weight:900;cursor:pointer;z-index:2;line-height:1}' +
    '.bhr-nav.p{left:4px}.bhr-nav.n{right:4px}' +
    '@media(min-width:861px){.bhr-track>*{flex:0 0 190px!important}}@media(hover:hover) and (pointer:fine){.bhr-nav{display:block}.bhr-rh:after{content:" (마우스로 끌어도 돼요)"}}';
  document.head.appendChild(css);

  var CAT = {
    wa: { t: '세탁기', s: '건조기·워시타워 포함' },
    ac: { t: '에어컨', s: '공기청정기 포함' }
  };
  function catOf(el) {
    var im = el.querySelector('img'), src = im ? im.getAttribute('src') || '' : '';
    return /ac_|puri/.test(src) ? 'ac' : 'wa';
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
  window.BHRail = function (o) {
    var box = o.box; if (!box) return;
    var items = [].slice.call(box.querySelectorAll(o.item));
    if (!items.length) return;
    var w = document.createElement('div'); w.className = 'bhr' + (o.flat ? ' flat' : '');
    var cats = document.createElement('div'); cats.className = 'bhr-cats'; w.appendChild(cats);
    var rails = {}, ems = {};
    ['wa', 'ac'].forEach(function (c) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'bhr-cat ' + c;
      b.innerHTML = '<b></b><small></small><em></em>';
      b.querySelector('b').textContent = CAT[c].t; b.querySelector('small').textContent = CAT[c].s;
      cats.appendChild(b); ems[c] = b.querySelector('em');
      var r = document.createElement('div'); r.className = 'bhr-rail ' + c;
      r.innerHTML = '<p class="bhr-rh">' + (o.flat ? '<i>' + CAT[c].t + ' <small>(' + CAT[c].s + ')</small></i>' : '') + '옆으로 밀어서 골라 주세요 →</p><div class="bhr-track"></div><button type="button" class="bhr-nav p" aria-label="이전">‹</button><button type="button" class="bhr-nav n" aria-label="다음">›</button>';
      var tr = r.querySelector('.bhr-track'); bhDrag(tr);
      r.querySelector('.p').onclick = function () { tr.scrollBy({ left: -tr.clientWidth * 0.8, behavior: 'smooth' }); };
      r.querySelector('.n').onclick = function () { tr.scrollBy({ left: tr.clientWidth * 0.8, behavior: 'smooth' }); };
      rails[c] = { el: r, tr: tr };
      b.onclick = function () { var on = !r.classList.contains('show'); r.classList.toggle('show', on); b.classList.toggle('open', on); };
    });
    w.appendChild(rails.wa.el); w.appendChild(rails.ac.el);
    box.insertBefore(w, box.firstChild);
    items.forEach(function (el) { rails[catOf(el)].tr.appendChild(el); });
    (o.hide || []).forEach(function (h) { if (h) h.style.display = 'none'; });
    function count() {
      ['wa', 'ac'].forEach(function (c) {
        var n = 0;
        rails[c].tr.querySelectorAll(o.qty).forEach(function (q) { n += parseInt(q.textContent, 10) || 0; });
        ems[c].textContent = n; ems[c].classList.toggle('n', n > 0);
      });
    }
    var mo = new MutationObserver(count);
    ['wa', 'ac'].forEach(function (c) { mo.observe(rails[c].tr, { subtree: true, childList: true, characterData: true }); });
    count();
    return { open: function (c) { var r = rails[c]; if (r && !r.el.classList.contains('show')) cats.querySelector('.' + c).click(); } };
  };
})();
