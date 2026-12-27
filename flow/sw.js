// 유입경로를 앱으로 설치할 수 있게 하는 파일. 화면이나 기록은 저장해 두지 않고, 인터넷이 끊겼을 때 안내만 보여 준다
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function (e) {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).catch(function () {
    return new Response('<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>블링하우스 유입경로</title><p style="font:16px sans-serif;padding:24px">인터넷이 연결되지 않았어요. 연결한 뒤 다시 열어 주세요.</p>', { headers: { 'content-type': 'text/html; charset=utf-8' } });
  }));
});
