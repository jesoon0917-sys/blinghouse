// 블링 포스팅: PC에서 허용이 필요할 때 휴대폰 알림을 띄운다. 화면이나 파일은 저장해 두지 않는다
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('push', function (e) {
  e.waitUntil(self.registration.showNotification('PC에서 허용이 필요합니다', {
    body: (e.data ? e.data.text() : '') + '\n누르면 "구글 데스크톱 열기" 버튼이 나옵니다.', icon: '/favicon-192.png',
    tag: 'pc', renotify: true, requireInteraction: true, vibrate: [300, 150, 300]
  }));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (all) {
    var c = all.filter(function (x) { return x.url.indexOf(self.registration.scope) === 0; })[0];
    return c ? c.focus() : self.clients.openWindow(self.registration.scope);
  }));
});
