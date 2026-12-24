/* 12/23 상단 바로가기 버튼 + 접이식 안내: 한 번에 하나만 펼침. 주소 끝에 #scope 처럼 붙이면 그 칸이 열린 채로 시작 */
(function(){
  var F=[].slice.call(document.querySelectorAll('.mf')),nav=document.querySelector('.mtabs'),tabs=[].slice.call(nav.querySelectorAll('a'));
  function set(f,on){
    var p=f.querySelector('.mf-p0');
    if(on)p.removeAttribute('hidden');else p.setAttribute('hidden','until-found');
    f.classList.toggle('open',on);
    f.querySelector('.mf-h button').setAttribute('aria-expanded',on?'true':'false');
    tabs.forEach(function(a){if(a.hash==='#'+f.id)a.classList.toggle('on',on);});
  }
  function only(f){F.forEach(function(x){if(x!==f&&x.classList.contains('open'))set(x,false);});set(f,true);}
  function off(){return document.querySelector('header').offsetHeight+nav.offsetHeight+10;}
  function to(el,b){scrollTo({top:pageYOffset+el.getBoundingClientRect().top-off(),behavior:b||'smooth'});}
  function keep(f,y){scrollBy({top:f.getBoundingClientRect().top-y,behavior:'instant'});}
  function back(f){var y=f._at;set(f,false);if(y==null)to(f,'instant');else keep(f,y);f._at=null;}
  function byHash(h){var el=h&&h.length>1&&document.getElementById(h.slice(1));return el&&el.closest('.mf')?el:null;}
  F.forEach(function(f){
    var h=f.querySelector('.mf-h button');
    /* 12/24 대표: 접으면 펼치기 전에 보던 자리로. at = 펼칠 때 제목이 있던 화면 높이 */
    h.addEventListener('click',function(){
      if(f.classList.contains('open')){back(f);return;}
      var y=f.getBoundingClientRect().top;
      only(f);keep(f,y);f._at=y;
      if(y<off()-10||y>innerHeight*.45)to(f);
    });
    f.querySelector('.mf-x').addEventListener('click',function(){back(f);h.focus({preventScroll:true});});
    f.querySelector('.mf-p0').addEventListener('beforematch',function(){only(f);});
  });
  document.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('a[href^="#"]'),el=a&&byHash(a.hash);if(!el)return;
    e.preventDefault();var f=el.closest('.mf');f._at=null;only(f);to(el);
  });
  var s=byHash(location.hash);
  if(s){only(s.closest('.mf'));addEventListener('load',function(){[120,600].forEach(function(ms){setTimeout(function(){to(s,'instant');},ms);});});}
})();
