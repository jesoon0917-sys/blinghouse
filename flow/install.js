/* 휴대폰과 PC에 앱으로 설치하기. 크롬이 설치할 수 있다고 알려 주면 단추 한 번으로 설치 창을 띄움.
   다른 앱 안에서 열린 화면은 설치가 안 되므로 크롬으로 옮겨 열고(열쇠도 함께), 거기서 설치 단추를 크게 보여 줌.
   처음 연 크롬은 화면을 한 번 누르고 30초쯤 지나야 설치 창을 허락하므로, 그 전에 누르면 크롬 메뉴로 하는 방법을 알려 줌 */
(function () {
  'use strict';
  if (navigator.serviceWorker) navigator.serviceWorker.register('sw.js').catch(function () {});
  var b = document.getElementById('install'), help = document.getElementById('installHelp'), ask = null, ua = navigator.userAgent;
  var moved = /[?&]app=1/.test(location.search);
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) return;
  b.hidden = false;
  if (moved) document.body.classList.add('big');
  addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); ask = e; if (!help.hidden) say('준비됐어요. "앱으로 설치"를 한 번 더 누르세요.'); });
  addEventListener('appinstalled', function () { b.hidden = true; document.body.classList.remove('big'); say('설치했어요. 이제 "유입경로" 아이콘으로 여세요.'); });
  function say(s) { help.textContent = s; help.hidden = false; }
  b.addEventListener('click', function () {
    if (ask) { var a = ask; ask = null; a.prompt(); return; }
    if (/iPhone|iPad/.test(ua)) return say('사파리 아래쪽 공유 단추를 누르고 "홈 화면에 추가"를 누르세요. 처음 한 번은 열쇠를 넣어야 해요.');
    if (/Android/.test(ua) && !moved) {
      var k = ''; try { k = localStorage.getItem('bh_flow_key') || ''; } catch (e) {}
      location.href = 'intent://blinghouse.kr/flow/?app=1' + (k ? '#key=' + k : '') + '#Intent;scheme=https;package=com.android.chrome;end';
      return;
    }
    say(/Android/.test(ua) ? '크롬 오른쪽 위 점 세 개를 누르고 "홈 화면에 추가"를 누르세요. 이미 설치되어 있으면 홈 화면에서 "유입경로"를 찾아 여세요.' : '이미 설치되어 있으면 "블링하우스 유입경로" 아이콘으로 여세요. 없으면 크롬 오른쪽 위 점 세 개에서 "전송, 저장, 공유"의 "페이지를 앱으로 설치"를 누르세요.');
  });
})();
