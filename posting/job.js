// 뒤에서 올리는 현장 하나의 기록. 화면(app.js)과 서비스 워커(sw.js)가 같이 쓴다. 이 휴대폰 안에만 저장된다
var Job = {
  box: function () { return caches.open('bp-job'); },
  load: async function () { var r = await (await Job.box()).match('/posting/job'); return r ? r.json() : null; },
  save: async function (job) { await (await Job.box()).put('/posting/job', new Response(JSON.stringify(job))); },
  clear: async function () { await (await Job.box()).delete('/posting/job'); },
  call: async function (job, action, data) {
    var res = await fetch(job.api, { method: 'POST', body: JSON.stringify(Object.assign({ key: job.key, action: action, folder: job.folder }, data)) });
    if (!res.ok) throw new Error('저장소 응답 ' + res.status);
    var r = await res.json();
    if (r.error) throw new Error(r.error);
    return r;
  },
  // 드라이브에 실제로 들어온 것과 비교해, 다 있으면 현장정보를 남기고 끝낸다
  settle: async function (job) {
    var have = (await Job.call(job, 'files')).files;
    job.missing = job.files.filter(function (f) { return !have.some(function (h) { return h.name === f.name && h.size === f.size; }); }).length;
    if (job.missing) job.state = 'stop';
    else {
      var end = await Job.call(job, 'finish', { svc: job.svc, memo: job.memo });
      job.state = 'done'; job.link = end.link; job.start = end.start;
    }
    await Job.save(job);
    return job;
  }
};
