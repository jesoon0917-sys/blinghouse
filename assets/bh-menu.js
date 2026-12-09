/* 블링하우스 공통 상단 3줄 메뉴 (v2.9) */
(function(){
  var btn=document.querySelector('.bh-burger');
  var menu=document.getElementById('bhMenu');
  if(!btn||!menu)return;
  var dim=document.createElement('div');
  dim.className='bh-dim';
  document.body.appendChild(dim);
  var root=document.documentElement;
  function open(){
    menu.hidden=false;
    requestAnimationFrame(function(){root.classList.add('bh-open');});
    document.body.classList.add('bh-lock');
    btn.setAttribute('aria-expanded','true');
    btn.setAttribute('aria-label','메뉴 닫기');
    var first=menu.querySelector('.bh-close');
    if(first)first.focus();
  }
  function close(back){
    root.classList.remove('bh-open');
    document.body.classList.remove('bh-lock');
    btn.setAttribute('aria-expanded','false');
    btn.setAttribute('aria-label','메뉴 열기');
    setTimeout(function(){if(!root.classList.contains('bh-open'))menu.hidden=true;},300);
    if(back)btn.focus();
  }
  btn.addEventListener('click',function(){root.classList.contains('bh-open')?close(true):open();});
  dim.addEventListener('click',function(){close(true);});
  menu.querySelector('.bh-close').addEventListener('click',function(){close(true);});
  menu.addEventListener('click',function(e){var a=e.target.closest('a');if(a)close(false);});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&root.classList.contains('bh-open'))close(true);});
})();
