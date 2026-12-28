/* 요금표 속 보기: 고른 제품의 그림만 내려받아, 화면에 보일 때만 재생 */
(function(){
  var box=document.getElementById('inside');if(!box)return;
  var tabs=[].slice.call(box.querySelectorAll('[role=tab]')),still=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  function panel(t){return document.getElementById(t.getAttribute('aria-controls'));}
  function pick(id,focus){
    tabs.forEach(function(t){
      var on=t.dataset.k===id,p=panel(t);t.setAttribute('aria-selected',on);t.tabIndex=on?0:-1;p.hidden=!on;
      if(on){if(focus)t.focus();p.querySelector('.bi-row').scrollLeft=0;}
      else [].forEach.call(p.querySelectorAll('video'),function(v){v.pause();});
    });
  }
  tabs.forEach(function(t,i){
    t.addEventListener('click',function(){pick(t.dataset.k);});
    t.addEventListener('keydown',function(e){var d=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(d){e.preventDefault();pick(tabs[(i+d+tabs.length)%tabs.length].dataset.k,true);}});
  });
  [].forEach.call(document.querySelectorAll('.bi-go'),function(b){
    b.addEventListener('click',function(){pick(b.dataset.k);box.scrollIntoView({behavior:still?'auto':'smooth',block:'start'});});
  });
  [].forEach.call(box.querySelectorAll('video'),function(v){
    if(still||!('IntersectionObserver' in window)){v.controls=true;return;}
    new IntersectionObserver(function(e){
      if(e[e.length-1].isIntersecting){var p=v.play();if(p&&p.catch)p.catch(function(){v.controls=true;});}else v.pause();
    },{threshold:.4}).observe(v);
  });
})();
