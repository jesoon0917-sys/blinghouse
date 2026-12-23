/* 견적서 창 (12/17 대표): 발송 전에 고객이 요청 내용 전체를 한눈에 보고, 창 안 '견적요청 발송'으로 보냄
   사용: BHSheet({title, sub, cust:[[이름,값]], items:[[이름,값,'dc'?]], total, notes:[...], onSend}) */
(function(){
  if(window.BHSheet)return;
  var css=document.createElement('style');
  css.textContent='.bh-sheet{position:fixed;inset:0;z-index:400;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;padding:14px;opacity:0;transition:opacity .3s}.bh-sheet.on{opacity:1}'+
  '.bh-sheet .pp{background:#fff;width:100%;max-width:460px;max-height:calc(100vh - 28px);overflow:auto;border-radius:18px;box-shadow:0 30px 70px rgba(0,0,0,.35);transform:translateY(18px);transition:transform .35s cubic-bezier(.2,.8,.2,1);font-size:14px;color:#0f172a;text-align:left}.bh-sheet.on .pp{transform:none}'+
  '.bh-sheet .ph{background:linear-gradient(90deg,#0b2a6b,#1d4ed8);color:#fff;padding:18px 20px;border-radius:18px 18px 0 0;position:sticky;top:0}.bh-sheet .ph b{display:block;font-size:19px;font-weight:900}.bh-sheet .ph small{font-size:12px;opacity:.85}'+
  '.bh-sheet .pb{padding:14px 20px 6px}.bh-sheet h4{font-size:13px;color:#1d4ed8;font-weight:900;margin:12px 0 6px}.bh-sheet table{width:100%;border-collapse:collapse}'+
  '.bh-sheet td{padding:6px 0;border-bottom:1px dashed #e2e8f0;vertical-align:top;line-height:1.4}.bh-sheet td:first-child{color:#64748b;font-weight:700;width:58%;padding-right:10px}.bh-sheet td.v{text-align:right;font-weight:800;color:#0f172a;word-break:keep-all}.bh-sheet tr.dc td{color:#dc2626!important;font-weight:900}'+
  '.bh-sheet .tot{display:flex;justify-content:space-between;align-items:baseline;margin:12px 0 4px;padding:12px 14px;background:#eff6ff;border-radius:12px;font-weight:900}.bh-sheet .tot b{font-size:24px;color:#1d4ed8}'+
  '.bh-sheet .nt{font-size:12px;color:#64748b;line-height:1.55;margin:8px 0 0;padding-left:16px}'+
  '.bh-sheet .pf{display:grid;grid-template-columns:1fr 2fr;gap:8px;padding:12px 20px 18px;position:sticky;bottom:0;background:#fff}.bh-sheet .pf button{font:inherit;font-weight:900;font-size:16px;border:0;border-radius:14px;padding:14px;cursor:pointer}.bh-sheet .pf .ed{background:#eef2ff;color:#1d4ed8}.bh-sheet .pf .go{background:#16a34a;color:#fff;box-shadow:0 8px 18px rgba(22,163,74,.35)}'+
  'body.bh-sheet-on .bh-finger{display:none!important}'+
  '.bh-sheet .rs{background:#ecfdf5;border:1.5px solid #86efac;border-radius:12px;padding:13px 14px;margin:0 0 12px;line-height:1.5}.bh-sheet .rs b{display:block;font-size:17px;color:#15803d}.bh-sheet .rs.no{background:#fef2f2;border-color:#fca5a5}.bh-sheet .rs.no b{color:#b91c1c}.bh-sheet .rs a{color:#1d4ed8;font-weight:800}.bh-sheet .pf button:disabled{opacity:.6;cursor:default}'+
  '.bh-sheet.red .ph{background:linear-gradient(90deg,#7f1d1d,#dc2626)}.bh-sheet.red h4{color:#b91c1c}.bh-sheet.red .tot{background:#fef2f2}.bh-sheet.red .tot b{color:#b91c1c}.bh-sheet.red .pf .ed{background:#fee2e2;color:#b91c1c}';
  document.head.appendChild(css);
  function esc(t){return String(t==null?'':t).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
  function rows(a){return (a||[]).map(function(r){return '<tr'+(r[2]?' class="'+esc(r[2])+'"':'')+'><td>'+esc(r[0])+'</td><td class="v">'+esc(r[1])+'</td></tr>';}).join('');}
  window.BHSheet=function(o){
    var now=new Date(),ds=now.getFullYear()+'.'+(now.getMonth()+1)+'.'+now.getDate();
    var w=document.createElement('div');w.className='bh-sheet'+(o.theme?' '+o.theme:'');w.setAttribute('role','dialog');w.setAttribute('aria-label',o.title||'견적서');
    w.innerHTML='<div class="pp"><div class="ph"><b>🧾 '+esc(o.title||'블링하우스 견적서')+'</b><small>'+ds+' · '+esc(o.sub||'예상 견적 (현장 확인 후 확정)')+'</small></div><div class="pb">'+
      (o.cust&&o.cust.length?'<h4>고객 정보</h4><table>'+rows(o.cust)+'</table>':'')+'<h4>견적 내역</h4><table>'+rows(o.items)+'</table>'+
      '<div class="tot"><span>예상 금액</span><b>'+esc(o.total)+'</b></div>'+(o.notes&&o.notes.length?'<ul class="nt">'+o.notes.map(function(n){return '<li>'+esc(n)+'</li>';}).join('')+'</ul>':'')+
      '</div><div class="pf"><button type="button" class="ed">수정하기</button><button type="button" class="go">'+(o.sendLabel||'💬 문자로 요청서 발송')+'</button></div></div>';
    document.body.appendChild(w);document.body.classList.add('bh-sheet-on');requestAnimationFrame(function(){w.classList.add('on');});
    function close(){w.classList.remove('on');document.body.classList.remove('bh-sheet-on');setTimeout(function(){w.remove();},300);}
    w.addEventListener('click',function(e){if(e.target===w)close();});
    w.querySelector('.ed').onclick=close;
    var go=w.querySelector('.go'),ed=w.querySelector('.ed');
    if(!o.onReserve){go.onclick=function(){close();if(o.onSend)setTimeout(o.onSend,60);};return;}
    /* 12/23 대표: 문자 대신 바로 캘린더에 등록. onReserve 는 BHReserve 결과를 돌려주고, okText 는 접수 안내(HTML) */
    function note(ok,h,t){var b=w.querySelector('.rs')||document.createElement('div');b.className='rs'+(ok?'':' no');b.setAttribute('role','status');b.innerHTML='<b>'+h+'</b><span>'+t+'</span>';w.querySelector('.pb').prepend(b);w.querySelector('.pp').scrollTop=0;}
    go.onclick=function(){
      go.disabled=ed.disabled=true;go.textContent='신청 중이에요…';
      o.onReserve().then(function(r){
        go.disabled=ed.disabled=false;
        if(r==='ok'){note(1,'✅ 예약신청이 접수됐어요',o.okText||'대표가 확인하고 연락드려요.');w.querySelector('.pf').style.gridTemplateColumns='1fr';ed.remove();go.textContent='확인';go.onclick=close;return;}
        note(0,'예약신청이 접수되지 않았어요',(r==='date'?'이 날짜는 아직 온라인 신청을 받지 못해요. ':r==='limit'?'오늘 온라인 신청 횟수를 넘었어요. ':r==='tel'?'연락처를 다시 확인해 주세요. ':'인터넷 연결을 확인하고 다시 눌러 주세요. ')+'전화 <a href="tel:010-8293-4151">010-8293-4151</a>로 말씀해 주시면 바로 도와드릴게요.');
        go.textContent='📅 다시 신청하기';
      });
    };
  };
  window.BHSheet.list=function(ul){var r=[];[].forEach.call(ul?ul.children:[],function(li){var a=li.querySelector('span'),b=li.querySelector('b');if(!a)return;r.push([a.textContent,b?b.textContent:'',(/disc/.test(li.className)||/^[-−]/.test(b?b.textContent.trim():''))?'dc':'']);});return r;};
})();
