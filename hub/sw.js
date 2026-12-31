// 블링하우스 통합관: 화면 파일을 휴대폰에 두어 바로 열리게 하고, 허용이 필요할 때 알림을 띄운다
// 고객 정보나 상황판 자료는 여기에 두지 않는다. 화면 파일, 글꼴, 유입경로 규칙만 둔다
var SHELL = 'hub-shell-1';
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (all) { return Promise.all(all.filter(function (k) { return /^hub-shell-/.test(k) && k !== SHELL; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
function mine(u) { return (u.origin === location.origin && (u.pathname.indexOf('/hub/') === 0 || u.pathname === '/flow/rules.js' || /^\/favicon/.test(u.pathname))) || u.hostname === 'cdn.jsdelivr.net'; }
self.addEventListener('fetch', function (e) {
  var r = e.request, u = new URL(r.url), page = r.mode === 'navigate' || u.pathname === '/hub/';
  if (r.method !== 'GET' || !mine(u)) return;
  var key = page ? '/hub/' : r.url;
  e.respondWith(caches.open(SHELL).then(function (c) {
    function net() { return fetch(page ? new Request('/hub/', { cache: 'no-store' }) : r).then(function (res) { return res.ok || res.type === 'opaque' ? c.put(key, res.clone()).then(function () { return res; }) : res; }); }
    if (r.cache === 'no-store') return net();   // 새 버전이 있는지 물어볼 때
    return c.match(key).then(function (old) {
      if (!old) return net();
      if (page) e.waitUntil(net().catch(function () {}));
      return old;
    });
  }));
});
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
