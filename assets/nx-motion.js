/* 모션 (12/24): 요금 숫자, 하루 한 집 장면, 전후 비교, 가전 사진, 금액 바뀜. 계산기 값은 건드리지 않음 */
(function(){
  var mo=document.documentElement.classList.contains('mo'),$=function(s,r){return [].slice.call((r||document).querySelectorAll(s));};
  /* 전후 비교: 손으로 밀기 (움직임 끔 설정에서도 작동) */
  $('.bas').forEach(function(c,k){
    var r=c.querySelector('input'),used=false,set=function(v){c.style.setProperty('--x',v+'%');};
    r.addEventListener('input',function(){used=true;set(r.value);});
    set(50);if(!mo)return;
    set(100);r.value=100;
    seen(c,.45,function(){var t0=0,d=1500,w=k%4*140;requestAnimationFrame(function f(t){if(used)return;if(!t0)t0=t+w;var p=Math.min(1,Math.max(0,(t-t0)/d)),e=1-Math.pow(1-p,4),v=100-e*50;set(v);r.value=v;if(p<1)requestAnimationFrame(f);});});
  });
  function seen(el,th,fn){var o=new IntersectionObserver(function(e){if(e.some(function(x){return x.isIntersecting;})){o.disconnect();fn();}},{threshold:th});o.observe(el);}
  if(!mo)return;
  /* 요금표 숫자 */
  $('.nx-price-r table').forEach(function(tb){
    $('tr',tb).forEach(function(tr,i){tr.style.setProperty('--i',i);});tb.classList.add('wait');
    seen(tb,.25,function(){tb.classList.remove('wait');tb.classList.add('go');
      $('b[data-py],b[data-price]',tb).forEach(function(b,i){var s=b.textContent,n=+s.replace(/,/g,'');if(!n||n<1000)return;var t0=0;
        requestAnimationFrame(function f(t){if(!t0)t0=t+i*75;var p=Math.min(1,Math.max(0,(t-t0)/1100)),e=1-Math.pow(1-p,4);b.textContent=p<1?(Math.round(n*(.55+.45*e)/1000)*1000).toLocaleString('ko-KR'):s;if(p<1)requestAnimationFrame(f);});});});
  });
  /* 가전 사진 */
  $('.nx-work-g').forEach(function(g){$('img',g).forEach(function(m,i){m.style.setProperty('--i',i);m.loading='eager';});g.classList.add('wait');seen(g,.3,function(){g.classList.remove('wait');});});
  /* 하루 한 집 장면 */
  var day=document.querySelector('.mo-day');
  if(day){var li=$('dl>div',day),q=false;
    var run=function(){q=false;var b=day.getBoundingClientRect(),h=innerHeight,p=Math.min(1,Math.max(0,-b.top/(b.height-h))),
        en=Math.min(1,Math.max(0,(h-b.top)/h)),e=Math.min(1,p/.3+Math.max(0,en-.55)*.5);e=1-Math.pow(1-e,2);
      day.style.setProperty('--e',e.toFixed(4));day.style.setProperty('--dim',(.7+.3*e).toFixed(3));
      var l=Math.min(1,Math.max(0,(p-.18)/.62));day.style.setProperty('--l',l.toFixed(4));
      li.forEach(function(d,i){d.classList.toggle('lit',l>i*.36+.03);});
      document.body.classList.toggle('mo-in',b.top<h*.35&&b.bottom>h*.65);};
    var ask=function(){if(!q){q=true;requestAnimationFrame(run);}};
    addEventListener('scroll',ask,{passive:true});addEventListener('resize',ask);run();}
  /* 계산기 금액이 바뀔 때 숫자만 살짝 올라옴 */
  ['t-won','cTot','stTot'].forEach(function(id){var el=document.getElementById(id);if(!el||!window.MutationObserver)return;var last=el.textContent;el.style.display='inline-block';
    new MutationObserver(function(){if(el.textContent===last)return;last=el.textContent;el.classList.remove('mo-tick');void el.offsetWidth;el.classList.add('mo-tick');}).observe(el,{childList:true,characterData:true,subtree:true});});
})();
/* 구역별 라인 그림: 화면에 들어오면 그려진 뒤 움직임 시작, 벗어나면 멈춤(배터리) */
(function(){
  if(!document.documentElement.classList.contains('mo'))return;
  [].forEach.call(document.querySelectorAll('.zf,.pl,.ws'),function(f){
    var own=!f.classList.contains('pl'),drawn=false;if(own)f.classList.add('wait');
    new IntersectionObserver(function(e){var on=e[e.length-1].isIntersecting;
      if(on&&!drawn){drawn=true;requestAnimationFrame(function(){requestAnimationFrame(function(){f.classList.remove('wait');});});setTimeout(function(){f.dataset.ok=1;if(f.dataset.on)f.classList.add('play');},f.classList.contains('iso')?2100:1400);}
      if(on)f.dataset.on=1;else delete f.dataset.on;
      f.classList.toggle('play',!!(on&&f.dataset.ok));
    },{threshold:.35}).observe(f);
  });
})();
/* 추가 작업 아이콘: 카드가 보이는 동안만 한 개씩 움직임 */
(function(){var b=document.getElementById('paidBox');if(b&&document.documentElement.classList.contains('mo'))new IntersectionObserver(function(e){b.classList.toggle('op-play',e[e.length-1].isIntersecting);},{threshold:.15}).observe(b);})();
/* 고객 정보 아래 가전 안내: 고른 대수 표시 */
window.__apNx=function(n){var s=function(q,a){[].forEach.call(document.querySelectorAll(q),function(e){if(e.textContent!==a)e.textContent=a;});};
  s('[data-ap]',n?'가전 분해세척 '+n+'대를 함께 고르셨어요':'아래에서 가전 분해세척도 고를 수 있어요');s('[data-aps]',n?n+'대 골랐어요':'아직 안 고르셨어요');s('[data-apb]',n?'바꾸기':'가전 고르기');};
