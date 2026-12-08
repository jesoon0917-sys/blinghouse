/* 첫 화면 반복 영상: 일시정지 버튼, 움직임 줄이기 설정 존중, 화면 밖에서는 멈춤 */
(function(){
  document.querySelectorAll('.hv').forEach(function(box){
    var v=box.querySelector('video'),b=box.querySelector('.hv-pause');if(!v)return;
    var user=false,reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
    function label(){if(b){b.textContent=v.paused?'▶ 재생':'❚❚ 멈춤';b.setAttribute('aria-label',v.paused?'영상 재생':'영상 일시정지');}}
    if(reduce){v.removeAttribute('autoplay');v.pause();user=true;}
    v.addEventListener('play',label);v.addEventListener('pause',label);label();
    if(b)b.onclick=function(){if(v.paused){user=false;v.play().catch(function(){});}else{user=true;v.pause();}};
    if('IntersectionObserver' in window){new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){if(!user)v.play().catch(function(){});}else v.pause();});},{threshold:.15}).observe(v);}
  });
})();
