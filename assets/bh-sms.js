/* 블링하우스 문자 문의 (v1, 2026-12-16)
   문의 창구는 문자 하나로 통일. 휴대폰에서는 문자 앱이 견적 내용이 채워진 채로 열리고,
   PC에서는 견적 내용을 복사해 두고 번호를 안내합니다. */
(function(){
  var TEL='01082934151', SHOW='010-8293-4151';
  var ua=navigator.userAgent;
  var ios=/iPhone|iPad|iPod/i.test(ua)||(/Macintosh/.test(ua)&&'ontouchend' in document);
  var mobile=ios||/Android|Mobile/i.test(ua);
  function url(body){return 'sms:'+TEL+(body?(ios?'&':'?')+'body='+encodeURIComponent(body):'');}
  function send(body,toast){
    if(mobile){location.href=url(body);return;}
    var msg='견적 내용이 복사됐어요. 휴대폰 문자로 '+SHOW+'에 붙여넣어 보내 주세요.';
    var t=function(){if(toast)toast(msg);else alert(msg);};
    try{navigator.clipboard.writeText(body).then(t,t);}catch(e){t();}
  }
  window.BHSMS={tel:TEL,show:SHOW,url:url,send:send,mobile:mobile};
  /* sms: 링크는 PC에서 번호 안내 */
  document.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('a[href^="sms:"]');
    if(!a||mobile)return;
    e.preventDefault();
    var b=document.createElement('div');b.textContent='문자 상담: '+SHOW+' (휴대폰 문자로 보내 주세요)';
    b.style.cssText='position:fixed;left:50%;bottom:120px;transform:translateX(-50%);background:#0f172a;color:#fff;font-weight:700;font-size:15px;padding:13px 18px;border-radius:12px;z-index:9999;max-width:90vw;text-align:center';
    document.body.appendChild(b);setTimeout(function(){b.remove();},3200);
  });
})();
