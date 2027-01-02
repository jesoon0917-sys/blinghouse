/* 입주청소 예약의 '집 정보' 단계 맨 위에 "집 평면도 선택" 단추를 넣고, 고른 집의 평수와 방 개수를 계산기에 채움 (2026-12-29) */
(function(){
  var $=function(i){return document.getElementById(i);},box=$('rooms'),M=window.__mv;if(!box||!M)return;
  var css=document.createElement('style');css.textContent='.bhpl{display:flex;align-items:center;gap:12px;width:100%;margin:0 0 14px;padding:14px 16px;border:2px solid #0b62e0;border-radius:14px;background:#eef5ff;color:#0b2a6b;font:inherit;text-align:left;cursor:pointer}.bhpl svg{flex:none;width:44px;height:44px}.bhpl b{display:block;font-size:17px;font-weight:800}.bhpl span{display:block;font-size:14px;line-height:1.45;color:#3b4d6b;font-weight:600;margin-top:2px}.bhpl:hover{background:#dfecff}.bhpl:focus-visible{outline:3px solid #ffd84d;outline-offset:2px}.bhpl.on{border-color:#15803d;background:#effaf2}.bh-est #rooms2 .item.ok .step span{color:#1d4ed8}@media(min-width:1081px){#rooms2{display:grid;grid-template-columns:1fr 1fr}#rooms2>.item:nth-child(-n+2){border-top:0}#rooms2>.item:nth-child(2n){border-left:1px solid var(--line)}}.bhfill .in-card{outline:3px solid #15803d;outline-offset:3px;border-radius:14px}dialog.bhpd{border:0;padding:0;margin:auto;width:min(1240px,96vw);height:min(860px,94vh);max-width:none;max-height:none;border-radius:16px;overflow:hidden;background:#fff}dialog.bhpd::backdrop{background:rgba(10,20,45,.6)}dialog.bhpd iframe{border:0;width:100%;height:100%;display:block}dialog.bhpd p{position:absolute;inset:0;display:grid;place-content:center;margin:0;font-size:17px;font-weight:700;color:#3b4d6b;text-align:center}@media(max-width:640px){dialog.bhpd{width:100vw;height:100dvh;border-radius:0}}';
  document.head.appendChild(css);
  var btn=document.createElement('button');btn.type='button';btn.className='bhpl';
  btn.innerHTML='<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M5 9h38v30H5z" fill="#fff" stroke="#0b2a6b" stroke-width="3"/><path d="M5 25h17V9M30 39V25h13" fill="none" stroke="#0b2a6b" stroke-width="3"/><path d="M22 32v7" stroke="#e23a1c" stroke-width="4"/></svg><div><b></b><span></span></div>';
  var B=btn.querySelector('b'),T=btn.querySelector('span');B.textContent='집 평면도 선택';T.textContent='아파트 이름을 찾아 고르면 평수와 방, 화장실, 베란다 개수가 저절로 들어가요.';
  var sec=box.closest('.wzp'),top=sec&&sec.querySelector('.fg');(top||box).before(btn);
  /* 첫 단계(고객 정보)에도 같은 단추를 두어 처음부터 보이게 함 (2027-01-02 대표: "평면도 선택 버튼이 없어") */
  var s1=document.querySelector('.wz-s .wzp'),b1=btn.cloneNode(true),tip=document.createElement('p');
  b1.setAttribute('data-bhplan','');if(s1&&s1!==sec){(s1.querySelector('.fg')||s1.lastChild).before(b1);}
  tip.className='sub';tip.style.cssText='margin:6px 0 0;color:#1d4ed8;font-weight:700';tip.textContent='아파트 이름을 넣어 두었어요. 동·호수를 이어서 적어 주세요.';tip.hidden=true;$('f-area').after(tip);
  $('f-area').addEventListener('input',function(){if(!this.__bh)tip.hidden=true;});
  /* 다른 곳에 둔 [data-bhplan] 단추를 눌러도 같은 창이 열림 */
  document.addEventListener('click',function(e){var t=e.target.closest&&e.target.closest('[data-bhplan]');if(t)btn.click();});
  var d=document.createElement('dialog');d.className='bhpd';d.setAttribute('aria-label','집 평면도 선택');document.body.appendChild(d);var fr=null;
  btn.onclick=function(){d.showModal();if(fr)return;d.innerHTML='<p>집 평면도를 여는 중이에요</p>';
    Promise.all([fetch('plan/app.txt').then(function(r){return r.text();}),fetch('plan/apts.json').then(function(r){return r.text();})]).then(function(a){
      fr=document.createElement('iframe');fr.title='집 평면도 선택';fr.setAttribute('sandbox','allow-scripts');
      fr.srcdoc=a[0].replace('<script>',function(){return '<script>window.PLAN_EMBED=1;window.APTS_DATA='+a[1].replace(/</g,'\\u003c')+'<\/script><script>';});
      d.innerHTML='';d.appendChild(fr);
    }).catch(function(){fr=null;d.innerHTML='<p>열지 못했어요. 창을 닫고 다시 눌러 주세요.</p>';d.onclick=function(){d.close();d.onclick=null;};});};
  /* 고른 평면도를 예약에 함께 실어 보냄. 통합관 스케줄이 이 줄을 읽어 그림으로 보여 줌 */
  var plan='',wrapped=false;
  function carry(){if(wrapped||typeof window.BHReserve!=='function')return;wrapped=true;var f=window.BHReserve;window.BHReserve=function(o){if(plan&&o&&o.svc==='movein'&&(String(o.body||'').length+plan.length)<2850)o=Object.assign({},o,{body:String(o.body||'').trim()+'\n\n'+plan});return f.call(this,o);};}
  /* 고른 뒤 '집 정보' 단계로 옮겨 자동으로 채운 방 구조를 보여 줌 */
  function show(){var tab=[].filter.call(document.querySelectorAll('.wz-t button'),function(x){return x.textContent.trim()==='집 정보';})[0],wait=sec&&sec.hidden?1900:60,f=box.previousElementSibling||box;if(tab&&sec.hidden)tab.click();
    setTimeout(function(){f.style.scrollMarginTop=((document.querySelector('header')||{}).offsetHeight||64)+70+'px';f.scrollIntoView({behavior:'smooth',block:'start'});var c=box.parentElement;c.classList.add('bhfill');setTimeout(function(){c.classList.remove('bhfill');},2600);},wait);}
  var last='';
  addEventListener('message',function(e){
    if(!fr||e.source!==fr.contentWindow||!e.data||e.data.bling!=='plan')return;var p=e.data;d.close();if(p.close)return;
    var n=function(v,m){v=Math.round(+v)||0;return Math.max(0,Math.min(m,v));},s=function(v){return String(v||'').slice(0,60);};
    var one=document.querySelector('#mode [data-v="py"]');if(M.st.mode!=='py')one.click();
    var h=document.querySelector('#house [data-v="'+(p.house==='빌라·주택'?'빌라·주택':'아파트')+'"]');if(h)h.click();
    [p.rooms,p.bath,p.ver,p.util].forEach(function(v,i){var r=M.ROOMS[i];r.v=n(v,r.max);if(i>1)r.none=!r.v;r.draw();});
    M.ROOMS[2].x=p.on&&M.ROOMS[2].v?'확장':'';M.ROOMS[2].draw();
    (M.EXTRA||[]).forEach(function(r){r.v=n((p.more||{})[r.k],r.max);r.draw();});
    var py=n(p.py,80),i=$('py');if(py){i.value=py;i.dispatchEvent(new Event('input',{bubbles:true}));}
    var nm=s(p.name),ty=s(p.type),memo=$('f-memo'),line='[집 평면도] '+[nm&&nm+(ty?' '+ty:''),n(p.py,300)&&(p.about?'약 ':'')+n(p.py,300)+'평형'].filter(Boolean).join(', ');
    memo.value=(last&&memo.value.indexOf(last)>-1?memo.value.replace(last,line):(memo.value.trim()?memo.value.trim()+'\n':'')+line);last=line;memo.dispatchEvent(new Event('input',{bubbles:true}));
    var a=$('f-area');if(nm&&!a.value.trim()){a.value=(s(p.dong)+' '+nm+' ').trimStart();a.__bh=1;a.dispatchEvent(new Event('input',{bubbles:true}));a.__bh=0;tip.hidden=false;}
    plan=/^P[A-Za-z]+$/.test(p.code||'')?'평면도: '+([nm||'고른 배치',py?py+'평형':'',ty,p.on?'확장형':'',p.real?'실제 평면도':'비슷한 모양',p.ed?'고객이 고침':''].filter(Boolean).join(' ')).replace(/[\/\n<>]/g,' ')+' / '+String(p.names||'').replace(/[\/\n<>]/g,' ').slice(0,400)+' / '+p.code:'';carry();
    btn.classList.add('on');B.textContent='✓ '+(nm||'고른 배치')+(py?' '+py+'평':'')+', 방 '+M.ROOMS[0].v+' · 화장실 '+M.ROOMS[1].v;show();
    document.querySelectorAll('[data-bhplan]').forEach(function(x){(x.querySelector('b')||x).textContent=B.textContent;x.classList.add('on');var y=x.querySelector('span');if(y)y.textContent='누르면 다시 고칠 수 있어요.';});
    T.textContent=(p.about&&py?'평수는 넉넉하게 어림한 값이라 실제보다 클 수 있어요. 계약서의 분양평수(공급면적)와 다르면 아래 분양평수를 고쳐 주세요.':'아래 숫자가 맞는지 확인해 주세요.')+' 누르면 다시 고칠 수 있어요.';
  });
})();
