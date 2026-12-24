// 블링 포스팅: PC나 Claude에서 허용이 필요할 때 휴대폰 알림을 띄운다. 화면이나 파일은 저장해 두지 않는다
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
// 글이 "[Claude] "로 시작하면 Claude 앱에서 누를 허용이고, 아니면 PC 화면에서 누를 허용이다
var CLAUDE = '[Claude] ', CHAT = 'https://claude.ai/code/project/chan_01Da5UnVmMQX3pUGv2DmyJ5L';
self.addEventListener('push', function (e) {
  var text = e.data ? e.data.text() : '', claude = text.indexOf(CLAUDE) === 0;
  e.waitUntil(self.registration.showNotification(claude ? 'Claude 앱에서 허용이 필요합니다' : 'PC에서 허용이 필요합니다', {
    body: claude ? text.slice(CLAUDE.length) + '\n누르면 Claude가 열립니다.' : text + '\n누르면 "구글 데스크톱 열기" 버튼이 나옵니다.', icon: '/favicon-192.png',
    tag: claude ? 'claude' : 'pc', renotify: true, requireInteraction: true, vibrate: [300, 150, 300]
  }));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  if (e.notification.tag === 'claude') { e.waitUntil(self.clients.openWindow(CHAT)); return; }
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (all) {
    var c = all.filter(function (x) { return x.url.indexOf(self.registration.scope) === 0; })[0];
    return c ? c.focus() : self.clients.openWindow(self.registration.scope);
  }));
});
