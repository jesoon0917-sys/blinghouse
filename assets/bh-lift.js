/* 직렬(2단 적재·워시타워) 고른 고객에게 견적서 보기 전에 리프트 작업 설명을 한 번 더 보여줌 (12/24 대표)
   사용: if(window.BHLift&&BHLift({one:1대 수량, both:둘 다 수량, next:견적서 여는 함수}))return;
   견적서로 넘어간 뒤 같은 선택이면 다시 띄우지 않음, 직렬 선택이 바뀌면 다시 보여줌 */
(function(){
  if(window.BHLift)return;
  var css=document.createElement('style');
  css.textContent='.lfq{position:fixed;inset:0;z-index:410;display:flex;align-items:center;justify-content:center;padding:14px;background:rgba(10,19,23,.55);opacity:0;transition:opacity .25s}.lfq.on{opacity:1}'+
  '.lfq *{box-sizing:border-box;margin:0;padding:0}.lfq .b{display:flex;flex-direction:column;width:100%;max-width:680px;max-height:calc(100vh - 28px);max-height:calc(100dvh - 28px);border-radius:12px;background:#fff;color:#0a1317;text-align:left;word-break:keep-all;transform:translateY(60px);transition:transform .55s cubic-bezier(.22,1,.36,1);overflow:hidden}.lfq.on .b{transform:none}'+
  '.lfq .c{overflow:auto;padding:26px 26px 18px}.lfq h3{font-size:24px;font-weight:800;line-height:1.3;letter-spacing:-.035em;color:#0a1317;outline:0}.lfq .s{margin-top:6px;font-size:16px;line-height:1.55;color:#445564}'+
  '.lfq .g{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:18px}.lfq .g i{display:block;aspect-ratio:585/345;border-radius:8px;background:url(assets/images/lifter_space.jpg) 0 50%/204% auto no-repeat}.lfq .g i+i{background-position:100% 50%}'+
  '.lfq ul{list-style:none;margin-top:16px;border-top:1px solid #dfe5eb}.lfq li{display:flex;gap:14px;padding:12px 0;border-bottom:1px solid #dfe5eb;font-size:16px;line-height:1.5;color:#0a1317}.lfq li b{flex:none;width:92px;font-weight:700;color:#0064e0}'+
  '.lfq .f{display:grid;grid-template-columns:auto 1fr;gap:10px;padding:14px 26px 20px;border-top:1px solid #dfe5eb}.lfq button{height:54px;padding:0 22px;border:1px solid #878d95;border-radius:8px;background:#fff;color:#0a1317;font:inherit;font-size:17px;font-weight:700;cursor:pointer;white-space:nowrap}.lfq .ok{border-color:#0064e0;background:#0064e0;color:#fff}.lfq .ok:hover{background:#0050b5}.lfq button:focus-visible{outline:3px solid #0a1317;outline-offset:2px}'+
  '@media(max-width:560px){.lfq{align-items:flex-end;padding:0}.lfq .b{max-height:92vh;max-height:92dvh;border-radius:12px 12px 0 0}.lfq .c{padding:22px 18px 14px}.lfq h3{font-size:21px}.lfq .s,.lfq li{font-size:15px}.lfq .g{grid-template-columns:1fr}.lfq li b{width:78px}.lfq .f{padding:12px 18px calc(14px + env(safe-area-inset-bottom))}.lfq button{padding:0 16px;font-size:16px}}'+
  '@media(prefers-reduced-motion:reduce){.lfq,.lfq .b{transition:none}}';
  document.head.appendChild(css);
  var seen='';
  window.BHLift=function(o){
    var k=(o.one||0)+'/'+(o.both||0);if(k==='0/0'){seen='';return false;}if(k===seen)return false;
    var w=document.createElement('div'),last=document.activeElement,ov=document.documentElement.style.overflow;w.className='lfq';w.setAttribute('role','dialog');w.setAttribute('aria-modal','true');w.setAttribute('aria-label','직렬 세탁기 리프트 작업 안내');
    var li=function(a,b){return '<li><b>'+a+'</b><span>'+b+'</span></li>';};
    w.innerHTML='<div class="b"><div class="c"><h3 tabindex="-1">직렬 설치 제품은 리프트로 작업해요</h3><p class="s">2단 적재·워시타워를 고르셨어요. 견적서를 보시기 전에 작업 공간을 한 번만 확인해 주세요.</p>'+
      '<div class="g"><i role="img" aria-label="작업에 쓰는 전동 리프터"></i><i role="img" aria-label="세탁실 출입문 폭 75cm 이상, 제품 앞 작업 공간 2m 이상"></i></div><ul>'+
      li('필요 공간','세탁실 출입문 폭 75cm 이상, 제품 앞 2m 이상')+
      li('작업 방법','전동 리프터로 위 제품을 내려 분해세척하고, 다시 올려 고정해요.')+
      (o.one?li('1대 요금','170,000원에 리프트 사용료 40,000원이 들어 있어요. 약 3시간 내외 걸려요.'):'')+
      (o.both?li('둘 다 요금','260,000원이에요. 따로 할 때보다 리프트 사용료 80,000원이 할인돼요. 약 5시간 내외 걸려요.'):'')+
      li('사진 확인','모델과 설치 환경에 따라 작업이 어려울 수 있어, 예약 전에 설치 사진을 확인해요.')+
      '</ul></div><div class="f"><button type="button" class="no">다시 고르기</button><button type="button" class="ok">확인했어요, 견적서 보기</button></div></div>';
    document.body.appendChild(w);document.documentElement.style.overflow='hidden';void w.offsetWidth;w.classList.add('on');w.querySelector('h3').focus({preventScroll:true});
    function key(e){if(e.key==='Escape')close();else if(e.key==='Tab'){var b=w.querySelectorAll('button'),a=document.activeElement;if(e.shiftKey?a!==b[1]:a===b[1]){e.preventDefault();b[e.shiftKey?1:0].focus();}}}
    function close(){document.removeEventListener('keydown',key);document.documentElement.style.overflow=ov;w.classList.remove('on');setTimeout(function(){w.remove();},260);if(last&&last.focus)last.focus({preventScroll:true});}
    document.addEventListener('keydown',key);
    w.addEventListener('click',function(e){if(e.target===w||e.target.closest('.no'))close();else if(e.target.closest('.ok')){seen=k;close();o.next();}});
    return true;
  };
})();
