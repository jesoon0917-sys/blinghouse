// 블링 포스팅: 화면을 떠나 있는 동안 끝난 올리기를 마무리한다
importScripts('job.js');
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

self.addEventListener('backgroundfetchsuccess', function (e) {
  e.waitUntil((async function () {
    var job = await Job.load(), title = '드라이브에 모두 저장했습니다';
    if (job && job.id === e.registration.id) {
      try { await Job.settle(job); if (job.state !== 'done') title = '빠진 파일이 있습니다. 눌러서 확인해 주세요'; }
      catch (x) { title = '올리기가 끝났습니다. 눌러서 확인해 주세요'; }
    }
    await e.updateUI({ title: title });
  })());
});
self.addEventListener('backgroundfetchfail', function (e) {
  e.waitUntil(e.updateUI({ title: '올리기가 멈췄습니다. 눌러서 이어 올려 주세요' }));
});
self.addEventListener('backgroundfetchclick', function (e) {
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (all) {
    var c = all.filter(function (x) { return x.url.indexOf(self.registration.scope) === 0; })[0];
    return c ? c.focus() : self.clients.openWindow(self.registration.scope);
  }));
});
