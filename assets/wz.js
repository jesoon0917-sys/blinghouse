/* 단계별 계산기(12/24 대표 승인): 원래 계산기 칸을 단계별로 옮겨 담음. 금액·문자·예약 코드는 각 페이지 것을 그대로 씀.
   movein.html = 5단계, index.html(메인, #cInfo 있음) = 3단계 */
(function(){
  var $=function(i){return document.getElementById(i);},q=function(s,r){return (r||document).querySelector(s);},calc=$('calc'),M=!!$('cInfo'),host=q(M?'.calc-l':'.nx-est-m'),notes=M?null:q('.notes',host),IDS,S,sum,text,wonEl=$(M?'cTot':'t-won'),apSel=M?'a[href="#cApplBox"]':'a[href="#fd-appl"]',apStep=M?2:4;
  function mk(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e;}
  function setMovein(){
  var form=q('.card.form'),memo=$('f-memo'),paid=$('fd-paid'),ap=form.querySelector('.apnx');if(ap)ap.remove();
  paid.appendChild(q('.op-ring',paid));
  S=[
    {n:'고객 정보',h:'고객 정보를 적어 주세요',s:'다 적으시면 다음 칸이 자동으로 올라와요.',el:[q('.fg.f3',form)],m:['성함','연락처','주소'],auto:1},
    {n:'집 정보',h:'어떤 집인가요?',s:'평수와 엘리베이터를 고르면 금액이 바로 바뀌어요.',el:[$('houseBox').closest('.fg')],m:['엘리베이터 유무','분양평수']},
    {n:'날짜',h:'언제 찾아갈까요?',s:'청소 날짜와 이사 날짜를 골라 주세요.',el:[q('.f-dt',form)],m:['희망 날짜','청소 시작 시간','이사 일자·시간','이사 일정(작업 불가)'],auto:1},
    {n:'추가 작업',h:'더 필요한 작업이 있나요?',s:'없으면 바로 다음으로 넘어가셔도 돼요.',el:[paid,q('label[for="f-memo"]'),memo],m:[]},
    {n:'가전',h:'가전 분해세척도 함께 하시겠어요?',s:'세탁기·건조기·에어컨을 같은 날 분해해서 씻어 드려요.',el:[$('fd-appl'),$('f-vat').closest('label')],m:[]}];
  IDS={'성함':'f-name','연락처':'f-tel','주소':'f-area','엘리베이터 유무':'elev','분양평수':'py','희망 날짜':'days','청소 시작 시간':'clTimes','이사 일자·시간':'dt-mv','이사 일정(작업 불가)':'mvTimes'};
  sum=function(i){
    var st=window.__mv.st,X=window.__mvx;
    if(i===0)return [$('f-name').value.trim(),$('f-tel').value,$('f-area').value.trim()].filter(Boolean).join(' · ');
    if(i===1)return [(st.mode==='oneroom'?'원룸':(q('#house .on')||{}).textContent+' '+st.py+'평'),st.elev===null?'':String(st.elev)==='0'||st.elev===false?'엘리베이터 없음 '+st.fl+'층':'엘리베이터 있음'].filter(Boolean).join(' · ');
    if(i===2)return $('f-date').value?$('f-date').value.replace(/-/g,'.')+' '+X.clLab()+(X.mvText()?' · 이사 '+X.mvText().replace('날짜 미정 시간 미정','미정'):''):'';
    if(i===3){var a=[].map.call(document.querySelectorAll('#paidBox .op2.on .tx>b'),function(b){return b.firstChild.textContent.trim();});return a.length?a.join(', '):'추가 작업 없음';}
    var n=q('[data-aps]');return n?n.textContent:'';
  };
  text=function(c){var n=document.querySelectorAll('#paidBox .op2.on').length,a=/(\d+)대/.exec(q('[data-aps]').textContent);
    return c===3?(n?n+'개 선택 · 다음':'필요 없음 · 다음'):c===4?(innerWidth<861?'예상견적서 보기':a?a[1]+'대 선택 · 예상견적서 보기':'가전 없이 예상견적서 보기'):'다음';};
  }
  function setMain(){
    var ap=q('#cInfo .apnx');if(ap)ap.remove();
    var row=mk('div','row'),inc=$('cMv');row.append(mk('span','lb','입주청소'),inc);
    var deal=q('#cApplBox .deal-lg'),hint=q('#cApplBox>.hint');
    S=[
      {n:'고객 정보',h:'고객 정보를 적어 주세요',s:'다 적으시면 다음 칸이 자동으로 올라와요.',el:[q('#cInfo .ci')],m:['성함','연락처','주소'],auto:1},
      {n:'입주청소',h:'입주청소를 맡기시나요?',s:'평수와 엘리베이터를 고르면 금액이 바로 바뀌어요. 가전만 맡기시면 안 함을 눌러 주세요.',el:[row,$('cMvBody')],m:[]},
      {n:'가전',h:'가전 분해세척도 함께 하시겠어요?',s:'세탁기·건조기·에어컨을 같은 날 분해해서 씻어 드려요.',el:[deal,$('cAppl'),hint],m:[]}];
    [].forEach.call(host.querySelectorAll('.cc'),function(c){c.hidden=true;c.style.display='none';});
    IDS={'성함':'f-name','연락처':'f-tel','주소':'f-area'};
    var on=function(id){return (q('#'+id+' .on')||{}).textContent||'';};
    sum=function(i){
      if(i===0)return [$('f-name').value.trim(),$('f-tel').value,$('f-area').value.trim()].filter(Boolean).join(' · ');
      if(q('#cMv .on').dataset.v==='0')return '입주청소 안 함';
      return (q('#cMode .on').dataset.v==='oneroom'?'원룸':$('cPy').textContent)+' · 엘리베이터 '+on('cElev')+(q('#cElev .on').dataset.v==='0'?' '+$('cFl').textContent:'');};
    text=function(c){var a=/(\d+)대/.exec(q('[data-aps]').textContent);return c===2?(innerWidth<861?'예상견적 보기':a?a[1]+'대 선택 · 예상견적 보기':'가전 없이 예상견적 보기'):'다음';};
  }
  if(M)setMain();else setMovein();

  var wz=mk('div','wz'),top=mk('ol','wz-t'),done=mk('div','wz-d'),stage=mk('div','wz-s'),msg=mk('p','wz-m'),bar=mk('div','wz-b');msg.setAttribute('role','alert');
  var pv=mk('button','pv','이전'),am=mk('div','am','예상 금액'),amB=mk('b'),nx=mk('button','nx','다음');pv.type=nx.type='button';am.appendChild(amB);bar.append(pv,am,nx);
  var cur=0,max=0,busy=false,autoed={};
  S.forEach(function(s,i){
    var li=mk('li'),b=mk('button',null,s.n);b.type='button';b.onclick=function(){go(i);};li.appendChild(b);top.appendChild(li);s.li=li;
    s.p=mk('section','wzp form');s.p.hidden=i>0;s.p.setAttribute('aria-label',s.n);var h=mk('h3',null,s.h);h.tabIndex=-1;s.p.append(h,mk('p','sub',s.s));s.el.forEach(function(e){s.p.appendChild(e);});stage.appendChild(s.p);
  });
  wz.append(top,done,stage,msg,bar);host.insertBefore(wz,notes);document.body.classList.add('wz-on');if(M)top.style.gridTemplateColumns='repeat(3,1fr)';
  function missing(){if(!M)return window.__miss||[];var o=[];if(!$('f-name').value.trim())o.push('성함');if(!/^01[016789]\d{7,8}$/.test($('f-tel').value.replace(/\D/g,'')))o.push('연락처');if(!$('f-area').value.trim())o.push('주소');return o;}
  function miss(i){return missing().filter(function(k){return S[i].m.indexOf(k)>-1;});}
  function draw(fresh){
    S.forEach(function(s,i){var ok=i<=max&&i!==cur&&!miss(i).length&&(i<max||i<cur);s.li.className=i===cur?'now':ok?'ok':'';s.li.firstChild.setAttribute('aria-current',i===cur?'step':'false');});
    done.textContent='';
    for(var i=0;i<cur;i++)(function(i){var m=miss(i),b=mk('button',(m.length?'no':'')+(i===fresh?' new':''));b.type='button';b.append(mk('b',null,S[i].n),mk('span',null,m.length?m.join(', ')+' 남음':sum(i)),mk('em',null,'수정'));b.onclick=function(){go(i);};done.appendChild(b);})(i);
    pv.hidden=cur===0;label();
  }
  function label(){
    var t=text(cur);if(nx.textContent!==t)nx.textContent=t;
    var w=wonEl.textContent;if(amB.textContent!==w)amB.textContent=w;
  }
  function headH(){return (q('header')||{}).offsetHeight||64;}
  function go(i,focus){
    if(busy||i===cur)return;busy=true;msg.textContent='';var from=cur,o=S[cur].p,n=S[i].p;
    if(document.activeElement&&wz.contains(document.activeElement))document.activeElement.blur();
    o.classList.remove('up');o.classList.add('out');
    setTimeout(function(){
      stage.style.minHeight=o.offsetHeight+'px';o.hidden=true;o.classList.remove('out');cur=i;max=Math.max(max,i);n.hidden=false;n.classList.add('up');draw(i>from?from:-1);
      window.dispatchEvent(new Event('resize'));
      function place(){var t=innerWidth<861&&i>1?stage.getBoundingClientRect().top-70:wz.getBoundingClientRect().top-16,y=t+pageYOffset-headH();if(Math.abs(y-pageYOffset)>12)scrollTo({top:y,behavior:'smooth'});}
      place();setTimeout(place,760);n.querySelector('h3').focus({preventScroll:true});
      setTimeout(function(){stage.style.minHeight='';busy=false;n.classList.remove('up');},950);
    },matchMedia('(prefers-reduced-motion:reduce)').matches?0:230);
  }
  function need(i){var m=miss(i);m.forEach(function(k){var e=$(IDS[k]);if(e&&/^f-/.test(e.id))e.classList.add('bad');});
    msg.textContent=m[0]==='이사 일정(작업 불가)'?'같은 날 이사는 청소 시작부터 6시간 넘게 필요해요. 이사 시간을 바꿔 주세요.':'아직 남았어요: '+m.join(', ');
    var e=$(IDS[m[0]]);if(e)e.scrollIntoView({behavior:'smooth',block:'center'});}
  function next(){
    if(busy)return;if(miss(cur).length){need(cur);return;}
    if(!M&&cur===3&&!q('#paidBox .op2.on'))$('paidNone').click();
    if(cur<S.length-1){go(cur+1);return;}
    sheet();
  }
  function sheet(){for(var i=0;i<S.length;i++)if(miss(i).length){if(i===cur)need(i);else{go(i);(function(i){setTimeout(function(){need(i);},1250);})(i);}return;}if(M)$('cKakao').onclick();else window.bhSheet();}
  nx.onclick=next;pv.onclick=function(){go(cur-1);};
  /* 원래 있던 '예상견적 확인' 버튼도 남은 단계로 보내 줌 */
  document.addEventListener('click',function(e){var t=e.target.closest&&e.target.closest('#b-kakao,#cKakao,.dock .bh-sms-go,'+apSel);if(!t)return;e.preventDefault();e.stopImmediatePropagation();
    if(t.matches('a')){if(cur===apStep)wz.scrollIntoView({behavior:'smooth'});else go(apStep);}else sheet();},true);
  /* 다 적으면 자동으로 다음 칸 */
  function auto(){var s=S[cur];if(!s.auto||autoed[cur]||busy||cur<max||miss(cur).length)return;if(cur===0){var a=document.activeElement;if(a&&/^f-/.test(a.id)&&!a.__enter)return;if($('f-area').value.trim().length<2)return;}
    autoed[cur]=1;var c=cur;setTimeout(function(){if(cur===c&&!miss(c).length)go(c+1);else autoed[c]=0;},cur?700:350);}
  $('f-area').addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();e.stopImmediatePropagation();this.blur();setTimeout(auto,60);}},true);
  calc.addEventListener('focusout',function(){setTimeout(auto,120);});calc.addEventListener('click',function(){setTimeout(function(){auto();label();if(msg.textContent&&!miss(cur).length)msg.textContent='';},80);});
  if(M)$('f-area').addEventListener('input',function(){var a=this;setTimeout(function(){if(/\d호\s*$/.test(a.value)&&document.activeElement===a)a.blur();},700);});
  calc.addEventListener('input',function(){setTimeout(function(){label();if(msg.textContent&&!miss(cur).length)msg.textContent='';},20);});setInterval(label,500);
  /* 지금 적을 칸 빨간 테두리 */
  window.__wzStep=function(){if(cur===0&&document.activeElement&&/^f-/.test(document.activeElement.id)&&miss(0).length>0&&miss(0).length<2&&document.activeElement===$(IDS[miss(0)[0]]))return document.activeElement;var m=miss(cur);if(!m.length)return null;var e=$(IDS[m[0]]);if(e&&e.id==='days')return q('#days button.bhp-d:not([disabled])')||e;return e;};
  function seen(){var r=wz.getBoundingClientRect();document.body.classList.toggle('wz-in',r.top<innerHeight*.75&&r.bottom>90);}
  addEventListener('scroll',seen,{passive:true});addEventListener('resize',seen);seen();draw(-1);
})();
