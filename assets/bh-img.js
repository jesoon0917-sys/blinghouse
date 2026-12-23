/* 사진 다시 불러오기 (12/24 대표: 휴대폰에서 드럼세탁기 사진이 깨짐)
   인터넷이 잠깐 끊겨 사진이 깨지면 1초·3초·7초 뒤 새 주소(?r=)로 다시 불러옴. 화면에 다시 연결됐을 때도 한 번 더 */
(function(){
  var WAIT=[1000,3000,7000];
  function again(im){
    var n=+(im.dataset.retry||0),s=im.getAttribute('src');
    if(n>=WAIT.length||!s||/^(data|blob):/.test(s))return;
    im.dataset.retry=n+1;
    setTimeout(function(){im.src=s.replace(/([?&])r=\d+$/,'').replace(/$/,function(){return (/\?/.test(s.replace(/([?&])r=\d+$/,''))?'&':'?')+'r='+(n+1);});},WAIT[n]);
  }
  function broken(im){return im.complete&&!im.naturalWidth&&im.getAttribute('src');}
  document.addEventListener('error',function(e){if(e.target&&e.target.tagName==='IMG')again(e.target);},true);
  function scan(){[].forEach.call(document.images,function(im){if(broken(im)&&!im.dataset.retry)again(im);});}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',scan);else scan();
  addEventListener('online',function(){[].forEach.call(document.images,function(im){if(broken(im)){im.dataset.retry=0;again(im);}});});
})();
