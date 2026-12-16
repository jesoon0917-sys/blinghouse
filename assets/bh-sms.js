/* 블링하우스 문자 문의 (v2, 2026-12-16: 누르면 복사 + 문자 창 바로 열기)
   문의 창구는 문자 하나로 통일. 휴대폰에서는 문자 앱이 견적 내용이 채워진 채로 열리고,
   PC에서는 견적 내용을 복사해 두고 번호를 안내합니다. */
(function(){
  var TEL='01082934151', SHOW='010-8293-4151';
  var ua=navigator.userAgent;
  var ios=/iPhone|iPad|iPod/i.test(ua)||(/Macintosh/.test(ua)&&'ontouchend' in document);
  var mobile=ios||/Android|Mobile/i.test(ua);
  function url(body){return 'sms:'+TEL+(body?(ios?'&':'?')+'body='+encodeURIComponent(body):'');}
  /* 클립보드 복사: 버튼 누른 순간 바로(동기) 복사 → 문자 앱으로 넘어가도 복사가 남음 */
  function copy(text){
    var ok=false;
    try{var ta=document.createElement('textarea');ta.value=text;ta.setAttribute('readonly','');ta.style.cssText='position:fixed;top:0;left:0;opacity:0;font-size:16px';document.body.appendChild(ta);ta.select();ta.setSelectionRange(0,text.length);ok=document.execCommand('copy');ta.remove();}catch(e){}
    try{if(navigator.clipboard)navigator.clipboard.writeText(text).catch(function(){});}catch(e){}
    return ok;
  }
  function send(body,toast){
    copy(body||'');
    if(mobile){
      if(toast)toast('견적 내용을 복사했어요. 문자 창에서 전송만 눌러 주세요.');
      setTimeout(function(){location.href=url(body);},150);
      return;
    }
    var msg='견적 내용이 복사됐어요. 휴대폰 문자로 '+SHOW+'에 붙여넣어 보내 주세요.';
    if(toast)toast(msg);else alert(msg);
  }
  window.BHSMS={tel:TEL,show:SHOW,url:url,send:send,mobile:mobile};
  /* 문자 버튼은 어디서 눌러도 지금까지 쓴 견적 내용이 채워진 채로 열림 */
  document.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('a[href^="sms:"]');
    if(!a)return;
    var go=document.querySelector('[data-sms-send]');
    if(a.classList.contains('bh-sms-go')&&go){e.preventDefault();go.click();return;}
    var body=a.getAttribute('data-sms-body')||window.__stText||window.__body||'';
    if(mobile){ if(body){e.preventDefault();send(body,null);} return; }
    e.preventDefault();
    if(body)copy(body);
    var b=document.createElement('div');b.textContent=body?(a.getAttribute('data-sms-body')?'문자 내용을 복사했어요.':'견적 내용을 복사했어요.')+' 휴대폰 문자로 '+SHOW+'에 붙여넣어 보내 주세요.':'문자 상담: '+SHOW+' (휴대폰 문자로 보내 주세요)';
    b.style.cssText='position:fixed;left:50%;bottom:120px;transform:translateX(-50%);background:#0f172a;color:#fff;font-weight:700;font-size:15px;padding:13px 18px;border-radius:12px;z-index:9999;max-width:90vw;text-align:center';
    document.body.appendChild(b);setTimeout(function(){b.remove();},3200);
  });
})();
