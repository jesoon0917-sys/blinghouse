/**
 * 블링하우스 영상 관제실 - 서버 (구글 Apps Script)
 *
 * 화면: https://blinghouse.kr/sns/
 * 하는 일: 영상 보관(구글 드라이브) → 유튜브·인스타그램·페이스북에 올리기,
 *          조회수·댓글 모으기, 정한 규칙대로 답글 달기.
 * 비밀 열쇠와 메타 토큰은 이 스크립트의 '스크립트 속성'에만 저장되고 화면으로 다시 나가지 않는다.
 *
 * 처음 한 번: 위쪽 함수 목록에서 setup 을 고르고 [실행].
 */

const PAGE = 'https://blinghouse.kr/sns/';
const GRAPH = 'https://graph.facebook.com/v26.0';
const YT = 'https://www.googleapis.com/youtube/v3';
const YT_UPLOAD = 'https://www.googleapis.com/upload/youtube/v3/videos';
const DRIVE = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';

const MB = 1024 * 1024;
const YT_CHUNK = 32 * MB;        // 256KB 의 배수여야 함
const META_DIRECT_MAX = 45 * MB; // Apps Script 가 한 번에 보낼 수 있는 크기(50MB)보다 조금 작게
const MAX_SIZE = 300 * MB;       // 인스타그램 릴스 최대 용량
const AUTO_REPLY_PER_RUN = 10;

const AUTO = ['youtube', 'instagram', 'facebook'];
const MANUAL = ['naverclip', 'karrot', 'tiktok'];
const ACTIVE = ['wait', 'work'];

const DEFAULT_RULES = {
  auto: false,      // true 면 아래 규칙에 맞는 댓글에 바로 답글
  autoSince: '',    // 자동 답글을 켠 시각. 그 전 댓글에는 자동으로 달지 않음
  hideSpam: false,  // true 면 광고성 댓글을 자동으로 숨김
  caution: ['환불', '불만', '최악', '별로', '사기', '파손', '고장', '신고', '실망', '하자', '연락이 안', '연락 안'],
  spam: ['카지노', '토토', '바카라', '대출', '코인 리딩', '부업', '텔레그램', '팔로워 늘'],
  list: [
    { name: '가격 문의', words: ['가격', '얼마', '비용', '견적', '금액'],
      reply: '안녕하세요, 블링하우스입니다. 평수와 제품에 따라 금액이 달라요. blinghouse.kr 에서 예상견적을 바로 보실 수 있습니다.' },
    { name: '예약 문의', words: ['예약', '일정', '언제 가능', '날짜', '신청'],
      reply: '안녕하세요, 블링하우스입니다. blinghouse.kr/date 에서 가능한 날짜를 고르시면 대표가 확인 후 연락드릴게요.' },
    { name: '지역 문의', words: ['지역', '출장', '어디까지', '방문 가능'],
      reply: '안녕하세요, 블링하우스입니다. 수원을 중심으로 방문하고 있어요. 주소를 문자(010-8293-4151)로 남겨 주시면 가능 여부를 알려드릴게요.' },
    { name: '감사 인사', words: ['감사', '최고', '깨끗', '대박', '잘 봤', '좋아요', '멋져'],
      reply: '봐주셔서 감사합니다. 앞으로도 꼼꼼한 작업 보여드릴게요. 블링하우스 드림' }
  ]
};

/* ───────── 처음 설정 ───────── */

function setup() {
  const p = props_();
  if (!p.getProperty('KEY')) p.setProperty('KEY', newKey_());
  book_();
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('tick').timeBased().everyMinutes(10).create();
  ScriptApp.newTrigger('collect').timeBased().everyHours(1).create();
  collect(); // 유튜브 채널이 있는지 바로 확인
  const yt = json_('YT_INFO');
  Logger.log(yt ? '유튜브 채널 연결됨: ' + yt.name : '유튜브: ' + (props_().getProperty('ERR_youtube') || '연결 안 됨'));
  Logger.log('설정 완료. 관제실 비밀 열쇠: ' + p.getProperty('KEY'));
  Logger.log('이 열쇠는 비밀번호와 같습니다. 다른 사람에게 보내지 마세요.');
}

/** 열쇠가 새어 나갔을 때: 실행하면 예전 열쇠는 바로 못 쓰게 된다. */
function changeKey() {
  props_().setProperty('KEY', newKey_());
  Logger.log('새 비밀 열쇠: ' + props_().getProperty('KEY'));
}

function newKey_() {
  return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
}

/* ───────── 화면과 주고받기 ───────── */

function doGet() {
  return HtmlService.createHtmlOutput('블링하우스 영상 관제실 서버가 켜져 있습니다. 화면은 ' + PAGE + ' 입니다.');
}

function doPost(e) {
  let out;
  try {
    const q = JSON.parse(e.postData.contents);
    const key = props_().getProperty('KEY');
    if (!key || q.k !== key) throw new Error('열쇠가 맞지 않습니다.');
    if (!Object.prototype.hasOwnProperty.call(API, q.a)) throw new Error('모르는 요청입니다: ' + q.a);
    out = { ok: true, data: API[q.a](q.d || {}) };
  } catch (err) {
    out = { ok: false, error: String(err && err.message || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

const API = {
  state: function () { return state_(); },
  uploadStart: uploadStart_,
  uploadChunk: uploadChunk_,
  uploadStatus: function (d) { return driveOffset_(uploadGet_(d.id)); },
  create: create_,
  step: function (d) { return step_(d.id, d.ch); },
  retry: retry_,
  manual: manual_,
  cancel: cancel_,
  collect: function () { collect(); return state_(); },
  reply: function (d) { return reply_(d.key, d.text); },
  hide: function (d) { return hide_(d.key); },
  skip: function (d) { return setComment_(d.key, { status: 'skip' }); },
  rules: saveRules_,
  connectMeta: connectMeta_,
  disconnectMeta: function () {
    ['META_USER', 'META'].forEach(function (k) { props_().deleteProperty(k); });
    return state_();
  }
};

function state_() {
  return {
    now: new Date().toISOString(),
    accounts: accounts_(),
    posts: rows_('영상').slice(-60).reverse().map(publicPost_),
    channels: rows_('현황'),
    comments: rows_('댓글').slice(-300).reverse(),
    daily: daily_(),
    rules: rules_()
  };
}

function accounts_() {
  const m = meta_();
  const yt = json_('YT_INFO');
  return {
    youtube: { on: !!yt, name: yt ? yt.name : '', error: props_().getProperty('ERR_youtube') || '' },
    instagram: { on: !!(m && m.ig), name: m && m.ig ? '@' + m.ig.name : '', error: props_().getProperty('ERR_instagram') || '' },
    facebook: { on: !!m, name: m ? m.page.name : '', error: props_().getProperty('ERR_facebook') || '' }
  };
}

/** 업로드 주소 같은 내부 값은 화면으로 보내지 않는다. */
function publicPost_(p) {
  const o = JSON.parse(JSON.stringify(p));
  Object.keys(o.ch).forEach(function (c) {
    const s = o.ch[c];
    o.ch[c] = { s: s.s, msg: s.msg || '', url: s.url || '', id: s.id || '', pct: s.pct || 0, views: s.views, at: s.at || '' };
  });
  return o;
}

/* ───────── 1) 영상을 드라이브에 보관 ───────── */

function uploadStart_(d) {
  const size = Number(d.size);
  if (!(size > 0)) throw new Error('영상 용량을 읽지 못했습니다.');
  if (size > MAX_SIZE) throw new Error('영상이 300MB보다 큽니다. 용량을 줄여서 다시 골라 주세요.');
  if (!/^video\//.test(d.type || '')) throw new Error('영상 파일만 올릴 수 있습니다.');
  const r = fetch_(DRIVE_UPLOAD + '?uploadType=resumable&fields=id,size', {
    method: 'post', contentType: 'application/json; charset=UTF-8',
    headers: google_({ 'X-Upload-Content-Type': d.type, 'X-Upload-Content-Length': String(size) }),
    payload: JSON.stringify({ name: String(d.name || 'video.mp4').slice(0, 150), parents: [folder_()] })
  });
  const id = Utilities.getUuid();
  const up = { id: id, url: header_(r, 'Location'), size: size, type: d.type };
  props_().setProperty('UP_' + id, JSON.stringify(up));
  return { id: id };
}

function uploadGet_(id) {
  const up = json_('UP_' + id);
  if (!up) throw new Error('업로드 정보를 찾지 못했습니다. 영상을 다시 골라 주세요.');
  return up;
}

function uploadChunk_(d) {
  const up = uploadGet_(d.id);
  const bytes = Utilities.base64Decode(d.b64);
  return driveResult_(up, put_(up.url, bytes, up.type, Number(d.offset), up.size));
}

function driveOffset_(up) {
  if (up.fileId) return { offset: up.size, fileId: up.fileId };
  return driveResult_(up, putStatus_(up.url, up.size));
}

function driveResult_(up, r) {
  if (!r.done) return { offset: r.offset };
  up.fileId = r.body.id;
  props_().setProperty('UP_' + up.id, JSON.stringify(up));
  return { offset: up.size, fileId: up.fileId };
}

/** 구글 '이어 올리기' 한 조각. 끝나면 done, 아니면 다음 위치. */
function put_(url, bytes, type, offset, size) {
  return putResult_(UrlFetchApp.fetch(url, {
    method: 'put', contentType: type, payload: bytes, muteHttpExceptions: true, followRedirects: false,
    headers: { 'Content-Range': 'bytes ' + offset + '-' + (offset + bytes.length - 1) + '/' + size }
  }));
}

function putStatus_(url, size) {
  return putResult_(UrlFetchApp.fetch(url, {
    method: 'put', muteHttpExceptions: true, followRedirects: false, headers: { 'Content-Range': 'bytes */' + size }
  }));
}

function putResult_(r) {
  const code = r.getResponseCode();
  if (code === 200 || code === 201) return { done: true, body: JSON.parse(r.getContentText()) };
  if (code === 308) {
    const m = /(\d+)-(\d+)/.exec(header_(r, 'Range') || '');
    return { done: false, offset: m ? Number(m[2]) + 1 : 0 };
  }
  throw new Error(errorText_(r));
}

function driveBytes_(fileId, from, to) {
  return fetch_(DRIVE + '/' + fileId + '?alt=media', { headers: google_({ Range: 'bytes=' + from + '-' + to }) }).getContent();
}

/* ───────── 2) 게시물 만들기 ───────── */

function create_(d) {
  const chans = (d.channels || []).filter(function (c) { return AUTO.indexOf(c) >= 0 || MANUAL.indexOf(c) >= 0; });
  if (!chans.length) throw new Error('올릴 채널을 골라 주세요.');
  const acc = accounts_();
  const up = d.uploadId ? uploadGet_(d.uploadId) : null;
  const ch = {};
  chans.forEach(function (c) {
    const auto = AUTO.indexOf(c) >= 0 && acc[c].on;
    if (auto && !(up && up.fileId)) throw new Error('영상이 아직 다 올라오지 않았습니다.');
    ch[c] = { s: auto ? 'wait' : 'manual' };
  });
  const post = {
    id: Utilities.getUuid(), at: new Date().toISOString(),
    title: String(d.title || '').replace(/[<>]/g, '').trim().slice(0, 100) || '블링하우스',
    caption: String(d.caption || '').trim().slice(0, 2000),
    tags: String(d.tags || '').trim().slice(0, 300),
    ai: !!d.ai, when: d.when || '',
    fileId: up ? up.fileId : '', size: up ? up.size : 0, type: up ? up.type : '',
    ch: ch
  };
  if (post.when && isNaN(new Date(post.when))) throw new Error('예약 시간이 올바르지 않습니다.');
  save_('영상', post.id, post, [post.title, post.when || '바로']);
  if (up) props_().deleteProperty('UP_' + up.id);
  return publicPost_(post);
}

function text_(post) { return [post.caption, post.tags].filter(String).join('\n\n'); }

/* ───────── 3) 채널별로 한 걸음씩 올리기 ───────── */

/**
 * 한 번 부를 때마다 한 단계만 진행한다(Apps Script 는 한 번에 6분까지만 돌아감).
 * 각 단계 앞뒤로 상태를 저장하고, 끊겼다 이어질 때는 먼저 상대 서버에 물어봐서
 * 같은 영상이 두 번 올라가지 않게 한다.
 */
function step_(id, c) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return publicPost_(post_(id)); // 다른 단계가 진행 중
  try {
    const post = post_(id);
    const s = post.ch[c];
    if (!s || ACTIVE.indexOf(s.s) < 0) return publicPost_(post);
    if (post.when && new Date(post.when) > new Date()) return publicPost_(post);
    const keep = function () { save_('영상', post.id, post, [post.title, post.when || '바로']); };
    s.s = 'work';
    try {
      ({ youtube: stepYoutube_, instagram: stepInstagram_, facebook: stepFacebook_ })[c](post, s, keep);
      s.errs = 0;
    } catch (err) {
      s.errs = (s.errs || 0) + 1;
      s.msg = String(err.message || err);
      if (s.errs >= 3 || err.fatal) s.s = 'fail';
    }
    if (s.s === 'done') { s.msg = ''; s.pct = 100; s.at = new Date().toISOString(); }
    if (['done', 'fail'].indexOf(s.s) >= 0) closeShare_(post);
    keep();
    return publicPost_(post);
  } finally { lock.releaseLock(); }
}

function stepYoutube_(post, s, keep) {
  if (!s.up) {
    const r = fetch_(YT_UPLOAD + '?uploadType=resumable&part=snippet,status', {
      method: 'post', contentType: 'application/json; charset=UTF-8',
      headers: google_({ 'X-Upload-Content-Type': post.type, 'X-Upload-Content-Length': String(post.size) }),
      payload: JSON.stringify({
        snippet: {
          title: post.title, description: text_(post).replace(/[<>]/g, ''), categoryId: '26', defaultLanguage: 'ko',
          tags: post.tags.split(/[\s,#]+/).filter(String).slice(0, 15)
        },
        status: { privacyStatus: 'public', selfDeclaredMadeForKids: false, containsSyntheticMedia: post.ai }
      })
    });
    s.up = header_(r, 'Location'); s.off = 0; s.msg = '유튜브로 보내는 중';
    return;
  }
  let r;
  if (s.sending) r = putStatus_(s.up, post.size); // 지난번에 응답을 못 받았으면 어디까지 갔는지 먼저 확인
  else {
    s.sending = true; keep();
    const end = Math.min(s.off + YT_CHUNK, post.size) - 1;
    r = put_(s.up, driveBytes_(post.fileId, s.off, end), post.type, s.off, post.size);
  }
  s.sending = false;
  if (!r.done) { s.off = r.offset; s.pct = Math.round(100 * s.off / post.size); return; }
  s.id = r.body.id; s.url = 'https://www.youtube.com/watch?v=' + s.id; s.s = 'done';
}

function stepInstagram_(post, s, keep) {
  const m = needMeta_(); const ig = m.ig; const token = m.page.token;
  if (!ig) throw fatal_('연결된 인스타그램 비즈니스 계정이 없습니다.');
  if (!s.box) {
    const r = graph_('post', '/' + ig.id + '/media', {
      media_type: 'REELS', upload_type: 'resumable', caption: text_(post).slice(0, 2200),
      share_to_feed: 'true', is_ai_generated: post.ai ? 'true' : 'false'
    }, token);
    s.box = r.id; s.msg = '인스타그램으로 보내는 중'; s.pct = 10; return;
  }
  if (!s.sent) {
    sendMeta_('https://rupload.facebook.com/ig-api-upload/v26.0/' + s.box, post, token);
    s.sent = true; s.msg = '인스타그램이 영상을 확인하는 중'; s.pct = 60; return;
  }
  const st = graph_('get', '/' + s.box, { fields: 'status_code,status' }, token);
  if (st.status_code === 'IN_PROGRESS') { s.pct = 75; return; }
  if (st.status_code === 'ERROR' || st.status_code === 'EXPIRED') throw fatal_('인스타그램이 영상을 받지 않았습니다. ' + (st.status || ''));
  if (st.status_code === 'PUBLISHED') { // 게시는 됐는데 응답을 못 받은 경우
    s.s = 'done'; s.url = s.url || 'https://www.instagram.com/' + ig.name + '/'; return;
  }
  if (st.status_code !== 'FINISHED') return;
  const pub = graph_('post', '/' + ig.id + '/media_publish', { creation_id: s.box }, token);
  s.id = pub.id; s.s = 'done'; s.url = 'https://www.instagram.com/' + ig.name + '/'; keep();
  try { s.url = graph_('get', '/' + s.id, { fields: 'permalink' }, token).permalink || s.url; } catch (e) { /* 주소는 다음 수집 때 채움 */ }
}

function stepFacebook_(post, s, keep) {
  const page = needMeta_().page;
  if (!s.vid) {
    const r = graph_('post', '/' + page.id + '/video_reels', { upload_phase: 'start' }, page.token);
    s.vid = r.video_id; s.msg = '페이스북으로 보내는 중'; s.pct = 10; return;
  }
  if (!s.sent) {
    sendMeta_('https://rupload.facebook.com/video-upload/v26.0/' + s.vid, post, page.token);
    s.sent = true; s.pct = 60; s.msg = '페이스북이 영상을 확인하는 중'; return;
  }
  if (!s.fin) {
    s.fin = true; keep(); // 게시 요청은 한 번만
    graph_('post', '/' + page.id + '/video_reels', {
      video_id: s.vid, upload_phase: 'finish', video_state: 'PUBLISHED', title: post.title, description: text_(post)
    }, page.token);
    s.pct = 80; return;
  }
  const st = (graph_('get', '/' + s.vid, { fields: 'status' }, page.token).status) || {};
  const pub = (st.publishing_phase || {}).status;
  if (st.video_status === 'error' || pub === 'error') throw fatal_('페이스북이 영상을 받지 않았습니다. 세로 영상, 3~90초인지 확인해 주세요.');
  if (st.video_status === 'ready' || pub === 'complete') {
    s.id = s.vid; s.url = 'https://www.facebook.com/reel/' + s.vid; s.s = 'done';
  }
}

/** 45MB 까지는 직접 보내고, 더 크면 잠깐 링크를 열어 메타가 가져가게 한다(끝나면 닫음). */
function sendMeta_(url, post, token) {
  const h = { Authorization: 'OAuth ' + token };
  let payload = '';
  if (post.size <= META_DIRECT_MAX) {
    h.offset = '0'; h.file_size = String(post.size);
    payload = driveBytes_(post.fileId, 0, post.size - 1);
  } else {
    openShare_(post);
    h.file_url = 'https://drive.usercontent.google.com/download?id=' + post.fileId + '&export=download&confirm=t';
  }
  fetch_(url, { method: 'post', contentType: 'application/octet-stream', headers: h, payload: payload });
}

function openShare_(post) {
  if (post.share) return;
  const r = fetch_(DRIVE + '/' + post.fileId + '/permissions?fields=id', {
    method: 'post', contentType: 'application/json', headers: google_(), payload: JSON.stringify({ role: 'reader', type: 'anyone' })
  });
  post.share = JSON.parse(r.getContentText()).id;
}

function closeShare_(post) {
  if (!post.share) return;
  const busy = ['instagram', 'facebook'].some(function (c) { return post.ch[c] && ACTIVE.indexOf(post.ch[c].s) >= 0; });
  if (busy) return;
  try {
    fetch_(DRIVE + '/' + post.fileId + '/permissions/' + post.share, { method: 'delete', headers: google_() });
    post.share = '';
  } catch (e) { /* 다음 번에 다시 닫음 */ }
}

function retry_(d) {
  return editPost_(d.id, function (post) {
    const s = post.ch[d.ch];
    if (!s || s.s !== 'fail') return;
    // 페이스북은 게시 요청까지 보냈다면 결과만 다시 확인한다. 나머지는 처음부터.
    if (d.ch === 'facebook' && s.fin) { s.s = 'work'; s.errs = 0; s.msg = ''; return; }
    post.ch[d.ch] = { s: 'wait' };
  });
}

function cancel_(d) {
  return editPost_(d.id, function (post) {
    Object.keys(post.ch).forEach(function (c) { if (post.ch[c].s === 'wait') post.ch[c] = { s: 'cancel' }; });
  });
}

/** 직접 올리는 채널: 올렸다고 표시, 주소·조회수 적기 */
function manual_(d) {
  return editPost_(d.id, function (post) {
    const s = post.ch[d.ch];
    if (!s) return;
    if (d.done !== undefined) { s.s = d.done ? 'mdone' : 'manual'; s.at = d.done ? new Date().toISOString() : ''; }
    if (d.url !== undefined) s.url = /^https:\/\//.test(d.url) ? String(d.url).slice(0, 500) : '';
    if (d.views !== undefined) s.views = Math.max(0, Math.floor(Number(d.views) || 0));
  });
}

function editPost_(id, fn) {
  const lock = LockService.getScriptLock(); lock.waitLock(60000);
  try {
    const post = post_(id); fn(post);
    save_('영상', post.id, post, [post.title, post.when || '바로']);
    return publicPost_(post);
  } finally { lock.releaseLock(); }
}

function post_(id) {
  const p = rows_('영상').filter(function (x) { return x.id === id; })[0];
  if (!p) throw new Error('게시물을 찾지 못했습니다.');
  return p;
}

/** 10분마다: 화면을 닫아도 남은 업로드와 예약 업로드를 이어서 진행 */
function tick() {
  const until = Date.now() + 4 * 60 * 1000;
  rows_('영상').forEach(function (p) {
    if (p.when && new Date(p.when) > new Date()) return;
    AUTO.forEach(function (c) {
      let s = p.ch[c];
      while (s && ACTIVE.indexOf(s.s) >= 0 && Date.now() < until) {
        s = step_(p.id, c).ch[c];
        if (s && ACTIVE.indexOf(s.s) >= 0) Utilities.sleep(8000);
      }
    });
  });
}

/* ───────── 4) 조회수·댓글 모으기 ───────── */

/** 1시간마다 */
function collect() {
  const jobs = { youtube: collectYoutube_ };
  const m = meta_();
  if (m) jobs.facebook = collectFacebook_;
  if (m && m.ig) jobs.instagram = collectInstagram_;
  const fresh = [];
  Object.keys(jobs).forEach(function (c) {
    try {
      const r = jobs[c]();
      props_().deleteProperty('ERR_' + c);
      if (!r) return;
      const sum = function (k) { return r.videos.reduce(function (a, v) { return a + (v[k] || 0); }, 0); };
      const snap = { id: c, at: new Date().toISOString(), name: r.name, url: r.url, followers: r.followers,
        views: r.views === undefined ? sum('views') : r.views, likes: sum('likes'), comments: sum('comments'), videos: r.videos };
      save_('현황', c, snap, [r.name, snap.followers, snap.views]);
      saveDaily_(c, snap);
      r.found.forEach(function (x) { x.key = c + ':' + x.id; x.ch = c; fresh.push(x); });
    } catch (err) {
      props_().setProperty('ERR_' + c, String(err.message || err).slice(0, 300));
    }
  });
  if (fresh.length) saveComments_(fresh);
  autoReply_();
}

function cut_(s, n) { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n) + '…' : s; }

function yt_(path, q) {
  return JSON.parse(fetch_(YT + path + '?' + query_(q), { headers: google_() }).getContentText());
}

function collectYoutube_() {
  const me = (yt_('/channels', { part: 'snippet,statistics,contentDetails', mine: 'true' }).items || [])[0];
  if (!me) { props_().deleteProperty('YT_INFO'); throw new Error('이 구글 계정에 유튜브 채널이 없습니다. 채널을 먼저 만들어 주세요.'); }
  props_().setProperty('YT_INFO', JSON.stringify({ id: me.id, name: me.snippet.title }));
  let ids = [];
  try {
    ids = (yt_('/playlistItems', { part: 'contentDetails', maxResults: 25, playlistId: me.contentDetails.relatedPlaylists.uploads }).items || [])
      .map(function (i) { return i.contentDetails.videoId; });
  } catch (e) { /* 영상이 하나도 없는 새 채널은 목록이 없다고 답함 */ }
  const videos = !ids.length ? [] : yt_('/videos', { part: 'snippet,statistics', id: ids.join(',') }).items.map(function (v) {
    return { id: v.id, title: cut_(v.snippet.title, 60), at: v.snippet.publishedAt, url: 'https://www.youtube.com/watch?v=' + v.id,
      views: Number(v.statistics.viewCount || 0), likes: Number(v.statistics.likeCount || 0), comments: Number(v.statistics.commentCount || 0) };
  });
  let found = [];
  if (ids.length) {
    found = (yt_('/commentThreads', { part: 'snippet,replies', allThreadsRelatedToChannelId: me.id, maxResults: 100, order: 'time', textFormat: 'plainText' }).items || [])
      .map(function (t) {
        const c = t.snippet.topLevelComment; const mine = function (x) { return (x.snippet.authorChannelId || {}).value === me.id; };
        return { id: c.id, video: t.snippet.videoId || '', who: c.snippet.authorDisplayName, text: c.snippet.textDisplay, at: c.snippet.publishedAt,
          mine: mine(c), answered: ((t.replies || {}).comments || []).some(mine) };
      });
  }
  return { name: me.snippet.title, url: 'https://www.youtube.com/channel/' + me.id, followers: Number(me.statistics.subscriberCount || 0),
    views: Number(me.statistics.viewCount || 0), videos: videos, found: found };
}

function collectInstagram_() {
  const m = needMeta_(); const ig = m.ig; const token = m.page.token;
  const me = graph_('get', '/' + ig.id, { fields: 'username,followers_count' }, token);
  const list = graph_('get', '/' + ig.id + '/media', {
    fields: 'id,caption,media_product_type,permalink,timestamp,like_count,comments_count', limit: 25
  }, token).data || [];
  const found = [];
  const videos = list.map(function (v) {
    let views = 0;
    try { // 게시 직후에는 조회수를 못 주는 때가 있음
      const d = graph_('get', '/' + v.id + '/insights', { metric: 'views' }, token).data[0];
      views = Number((d.total_value || (d.values || [])[0] || {}).value || 0);
    } catch (e) { /* 0 으로 두고 다음 시간에 다시 */ }
    if (v.comments_count > 0) {
      (graph_('get', '/' + v.id + '/comments', { fields: 'id,text,username,timestamp,replies{username}', limit: 50 }, token).data || []).forEach(function (c) {
        found.push({ id: c.id, video: v.id, who: c.username || '', text: c.text || '', at: c.timestamp, mine: c.username === me.username,
          answered: ((c.replies || {}).data || []).some(function (r) { return r.username === me.username; }) });
      });
    }
    return { id: v.id, title: cut_(v.caption, 60) || '제목 없음', at: v.timestamp, url: v.permalink, views: views, likes: v.like_count || 0, comments: v.comments_count || 0 };
  });
  return { name: '@' + me.username, url: 'https://www.instagram.com/' + me.username + '/', followers: me.followers_count || 0, videos: videos, found: found };
}

function collectFacebook_() {
  const page = needMeta_().page;
  const me = graph_('get', '/' + page.id, { fields: 'name,followers_count,link' }, page.token);
  const base = 'id,title,description,created_time,permalink_url,likes.summary(true).limit(0),comments.summary(true).limit(0)';
  let list;
  try { list = graph_('get', '/' + page.id + '/videos', { fields: base + ',views', limit: 25 }, page.token).data || []; }
  catch (e) { list = graph_('get', '/' + page.id + '/videos', { fields: base, limit: 25 }, page.token).data || []; }
  const total = function (x) { return Number(((x || {}).summary || {}).total_count || 0); };
  const found = [];
  const videos = list.map(function (v) {
    if (total(v.comments) > 0) {
      (graph_('get', '/' + v.id + '/comments', { fields: 'id,message,from,created_time,comments.limit(10){from}', limit: 50 }, page.token).data || []).forEach(function (c) {
        const mine = function (x) { return (x.from || {}).id === page.id; };
        found.push({ id: c.id, video: v.id, who: (c.from || {}).name || '페이스북 사용자', text: c.message || '', at: c.created_time,
          mine: mine(c), answered: ((c.comments || {}).data || []).some(mine) });
      });
    }
    return { id: v.id, title: cut_(v.title || v.description, 60) || '제목 없음', at: v.created_time,
      url: v.permalink_url ? 'https://www.facebook.com' + v.permalink_url : 'https://www.facebook.com/reel/' + v.id,
      views: Number(v.views || 0), likes: total(v.likes), comments: total(v.comments) };
  });
  return { name: me.name, url: me.link || 'https://www.facebook.com/' + page.id, followers: me.followers_count || 0, videos: videos, found: found };
}

/* ───────── 5) 댓글 ───────── */

function rules_() { return Object.assign({}, DEFAULT_RULES, json_('RULES') || {}); }

function saveRules_(d) {
  const old = rules_();
  const words = function (a) { return (a || []).map(function (w) { return String(w).trim(); }).filter(String).slice(0, 50); };
  const r = {
    auto: !!d.auto, hideSpam: !!d.hideSpam,
    autoSince: d.auto ? (old.auto && old.autoSince ? old.autoSince : new Date().toISOString()) : '',
    caution: words(d.caution), spam: words(d.spam),
    list: (d.list || []).slice(0, 20).map(function (x) {
      return { name: String(x.name || '').slice(0, 30), words: words(x.words), reply: String(x.reply || '').trim().slice(0, 500) };
    }).filter(function (x) { return x.words.length && x.reply; })
  };
  props_().setProperty('RULES', JSON.stringify(r));
  return r;
}

function classify_(text, r) {
  const t = String(text).toLowerCase();
  const has = function (list) { return list.some(function (w) { return t.indexOf(w.toLowerCase()) >= 0; }); };
  if (has(r.spam)) return { kind: 'spam', reply: '' };
  if (has(r.caution)) return { kind: 'caution', reply: '' };
  for (let i = 0; i < r.list.length; i++) if (has(r.list[i].words)) return { kind: r.list[i].name, reply: r.list[i].reply };
  return { kind: '', reply: '' };
}

function saveComments_(fresh) {
  const lock = LockService.getScriptLock(); lock.waitLock(60000);
  try {
    const r = rules_(); const have = {};
    rows_('댓글').forEach(function (c) { have[c.key] = c; });
    fresh.sort(function (a, b) { return a.at < b.at ? -1 : 1; }).forEach(function (x) {
      if (x.mine) return;
      const old = have[x.key];
      if (old) {
        if (old.status === 'new' && x.answered) { old.status = 'done'; save_('댓글', old.key, old, [old.ch, old.who, old.text, old.status]); }
        return;
      }
      const k = classify_(x.text, r);
      const c = { key: x.key, ch: x.ch, id: x.id, video: x.video, who: cut_(x.who, 40), text: String(x.text).slice(0, 1000), at: x.at,
        kind: k.kind, draft: k.reply, status: x.answered ? 'done' : 'new' };
      save_('댓글', c.key, c, [c.ch, c.who, c.text, c.status]);
    });
  } finally { lock.releaseLock(); }
}

/** 켜 두었을 때만. 주의 단어가 있거나 규칙에 안 맞는 댓글은 대표가 직접 보도록 남긴다. */
function autoReply_() {
  const r = rules_();
  if (!r.auto && !r.hideSpam) return;
  let n = 0;
  rows_('댓글').forEach(function (c) {
    if (c.status !== 'new' || n >= AUTO_REPLY_PER_RUN) return;
    try {
      const k = classify_(c.text, r); // 지금 규칙으로 다시 판단
      if (k.kind === 'spam') { if (r.hideSpam) { n++; hide_(c.key); } return; }
      if (r.auto && k.reply && new Date(c.at) >= new Date(r.autoSince)) { n++; reply_(c.key, k.reply, true); }
    } catch (err) { /* 오류 내용은 댓글 줄에 남아 화면에 보인다 */ }
  });
}

function comment_(key) {
  const c = rows_('댓글').filter(function (x) { return x.key === key; })[0];
  if (!c) throw new Error('댓글을 찾지 못했습니다.');
  return c;
}

function setComment_(key, patch) {
  const c = Object.assign(comment_(key), patch);
  save_('댓글', key, c, [c.ch, c.who, c.text, c.status]);
  return c;
}

function reply_(key, text, auto) {
  text = String(text || '').trim();
  if (!text) throw new Error('답글 내용을 적어 주세요.');
  return act_(key, function (c) {
    if (c.ch === 'youtube') {
      fetch_(YT + '/comments?part=snippet', { method: 'post', contentType: 'application/json', headers: google_(),
        payload: JSON.stringify({ snippet: { parentId: c.id, textOriginal: text } }) });
    } else {
      graph_('post', '/' + c.id + (c.ch === 'instagram' ? '/replies' : '/comments'), { message: text }, needMeta_().page.token);
    }
    return { status: 'done', answer: text, auto: !!auto, error: '' };
  });
}

function hide_(key) {
  return act_(key, function (c) {
    if (c.ch === 'youtube') {
      fetch_(YT + '/comments/setModerationStatus?' + query_({ id: c.id, moderationStatus: 'heldForReview' }), { method: 'post', headers: google_() });
    } else {
      graph_('post', '/' + c.id, c.ch === 'instagram' ? { hide: 'true' } : { is_hidden: 'true' }, needMeta_().page.token);
    }
    return { status: 'hidden', error: '' };
  });
}

/** 같은 댓글에 두 번 답하지 않도록 'sending' 으로 표시한 뒤 보낸다. */
function act_(key, fn) {
  const lock = LockService.getScriptLock(); lock.waitLock(60000);
  try {
    const c = comment_(key);
    if (c.status === 'done' || c.status === 'hidden') return c;
    if (c.status === 'sending') throw new Error('지난번 답글이 올라갔는지 확인되지 않았습니다. 채널에서 직접 확인해 주세요.');
    setComment_(key, { status: 'sending' });
    try { return setComment_(key, fn(c)); }
    catch (err) {
      // 상대 서버가 거절한 것이 확실하면 다시 보낼 수 있게 돌려놓는다.
      setComment_(key, { status: err.rejected ? 'new' : 'sending', error: String(err.message || err).slice(0, 200) });
      throw err;
    }
  } finally { lock.releaseLock(); }
}

/* ───────── 6) 메타(인스타그램·페이스북) 연결 ───────── */

function connectMeta_(d) {
  const app = String(d.app || '').trim(), secret = String(d.secret || '').trim(), token = String(d.token || '').trim();
  if (!app || !secret || !token) throw new Error('앱 ID, 앱 시크릿 코드, 토큰을 모두 넣어 주세요.');
  const long = graph_('get', '/oauth/access_token', { grant_type: 'fb_exchange_token', client_id: app, client_secret: secret, fb_exchange_token: token }).access_token;
  const pages = graph_('get', '/me/accounts', { fields: 'id,name,access_token,instagram_business_account{id,username}', limit: 50 }, long).data || [];
  if (!pages.length) throw new Error('관리 중인 페이스북 페이지가 보이지 않습니다. 토큰을 만들 때 페이지를 선택했는지 확인해 주세요.');
  const pick = pages.filter(function (p) { return p.id === d.page; })[0]
    || (pages.length === 1 ? pages[0] : null);
  if (!pick) return { pages: pages.map(function (p) { return { id: p.id, name: p.name, ig: (p.instagram_business_account || {}).username || '' }; }) };
  const ig = pick.instagram_business_account;
  props_().setProperty('META', JSON.stringify({
    page: { id: pick.id, name: pick.name, token: pick.access_token }, ig: ig ? { id: ig.id, name: ig.username } : null
  }));
  ['ERR_instagram', 'ERR_facebook'].forEach(function (k) { props_().deleteProperty(k); });
  return state_();
}

function meta_() { return json_('META'); }
function needMeta_() { const m = meta_(); if (!m) throw fatal_('인스타그램·페이스북이 연결되어 있지 않습니다.'); return m; }

function graph_(method, path, q, token) {
  const h = token ? { Authorization: 'Bearer ' + token } : {};
  const r = method === 'get'
    ? fetch_(GRAPH + path + '?' + query_(q), { headers: h })
    : fetch_(GRAPH + path, { method: method, headers: h, payload: q });
  return JSON.parse(r.getContentText());
}

/* ───────── 저장소(구글 시트) ───────── */

function book_() {
  const id = props_().getProperty('BOOK');
  if (id) return SpreadsheetApp.openById(id);
  const b = SpreadsheetApp.create('블링하우스 영상 관제 장부');
  props_().setProperty('BOOK', b.getId());
  return b;
}

function sheet_(name) {
  const b = book_();
  let s = b.getSheetByName(name);
  if (!s) { s = b.insertSheet(name); s.appendRow(['번호', '데이터(지우지 마세요)', '저장 시각']); }
  return s;
}

function rows_(name) {
  const s = sheet_(name), n = s.getLastRow();
  if (n < 2) return [];
  return s.getRange(2, 2, n - 1, 1).getValues().map(function (r) { return JSON.parse(r[0]); });
}

/** 글자가 =, + 로 시작하면 시트가 수식으로 알아듣기 때문에 앞에 ' 를 붙여 막는다. */
function plain_(v) { v = v === undefined || v === null ? '' : v; return typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v; }

function save_(name, id, data, extra) {
  const s = sheet_(name), n = s.getLastRow();
  const row = [id, JSON.stringify(data), new Date()].concat((extra || []).map(plain_));
  if (row[1].length > 49000) throw new Error('저장할 내용이 너무 깁니다.');
  let at = 0;
  if (n > 1) {
    const ids = s.getRange(2, 1, n - 1, 1).getValues();
    for (let i = 0; i < ids.length; i++) if (ids[i][0] === id) { at = i + 2; break; }
  }
  if (at) s.getRange(at, 1, 1, row.length).setValues([row]); else s.appendRow(row);
}

function saveDaily_(c, snap) {
  const day = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd');
  save_('일별', c + ' ' + day, { day: day, ch: c, followers: snap.followers, views: snap.views, comments: snap.comments });
}
function daily_() { return rows_('일별').slice(-180); }

function folder_() {
  const id = props_().getProperty('FOLDER');
  if (id) return id;
  const r = fetch_(DRIVE + '?fields=id', { method: 'post', contentType: 'application/json', headers: google_(),
    payload: JSON.stringify({ name: '블링하우스 영상 원본', mimeType: 'application/vnd.google-apps.folder' }) });
  const made = JSON.parse(r.getContentText()).id;
  props_().setProperty('FOLDER', made);
  return made;
}

/* ───────── 공통 ───────── */

function props_() { return PropertiesService.getScriptProperties(); }
function json_(k) { const v = props_().getProperty(k); return v ? JSON.parse(v) : null; }
function google_(h) { return Object.assign({ Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, h || {}); }
function query_(q) { return Object.keys(q || {}).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(q[k]); }).join('&'); }
function fatal_(msg) { const e = new Error(msg); e.fatal = true; e.rejected = true; return e; }

function header_(r, name) {
  const h = r.getHeaders(); const k = Object.keys(h).filter(function (x) { return x.toLowerCase() === name.toLowerCase(); })[0];
  return k ? h[k] : '';
}

function fetch_(url, opt) {
  const r = UrlFetchApp.fetch(url, Object.assign({ muteHttpExceptions: true }, opt || {}));
  const code = r.getResponseCode();
  if (code >= 200 && code < 300) return r;
  const e = new Error(errorText_(r));
  e.rejected = code >= 400 && code < 500;
  throw e;
}

/** 자주 나는 오류는 쉬운 말로 바꾼다. */
function errorText_(r) {
  const code = r.getResponseCode(); let msg = '', no = 0, reason = '';
  try {
    const j = JSON.parse(r.getContentText()); const e = j.error || j.debug_info || {};
    msg = e.error_user_msg || e.message || (typeof e === 'string' ? e : ''); no = e.code; reason = ((e.errors || [])[0] || {}).reason || '';
  } catch (x) { /* 본문이 JSON 이 아님 */ }
  if (no === 190) return '페이스북 연결이 끊겼습니다. [연결] 화면에서 토큰을 새로 넣어 주세요.';
  if (reason === 'quotaExceeded' || reason === 'uploadLimitExceeded') return '오늘 유튜브 사용 한도를 다 썼습니다. 내일 다시 시도해 주세요.';
  if (reason === 'youtubeSignupRequired') return '이 구글 계정에 유튜브 채널이 없습니다. 채널을 먼저 만들어 주세요.';
  return (msg || '상대 서버가 응답하지 않았습니다.') + ' (' + code + ')';
}
