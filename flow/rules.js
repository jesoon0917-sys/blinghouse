/* 방문 한 건이 어느 경로인지 정하는 규칙. 서버에는 받은 그대로 적혀 있어서, 여기를 고치면 지난 방문도 새 규칙으로 다시 나뉨.
   순서: 링크에 붙인 표시(?f=) → 광고가 붙여 주는 값 → 들어온 곳의 주소 → 앱 이름 */
(function () {
  'use strict';
  /* 묶음(색). 순서는 색이 서로 잘 구분되는지 검사한 순서라 바꾸지 말 것 */
  var GROUPS = [['nv', '네이버'], ['sg', '숨고'], ['dg', '당근'], ['gg', '구글'], ['kk', '카카오'], ['sm', '문자'], ['yt', '유튜브'], ['et', '직접·기타']];
  /* 경로. 표시용 코드 = [묶음, 이름, 링크 만들기에 보일 설명(없으면 안 보임)] */
  var CH = {
    'nv-search': ['nv', '네이버 검색'],
    'nv-ad': ['nv', '네이버 검색광고', '네이버 광고의 연결 주소에'],
    'nv-place': ['nv', '네이버 플레이스', '스마트플레이스의 홈페이지 주소에'],
    'nv-map': ['nv', '네이버 지도'],
    'nv-blog': ['nv', '네이버 블로그', '블로그 글 속 링크에'],
    'nv-talk': ['nv', '네이버 톡톡 채팅', '톡톡으로 보내는 링크에'],
    'nv-book': ['nv', '네이버 예약', '네이버 예약 안내 글에'],
    'nv-clip': ['nv', '네이버 클립', '클립 영상 링크에'],
    'nv-cafe': ['nv', '네이버 카페·지식인', '카페나 지식인 글에'],
    'nv-etc': ['nv', '네이버 (자세한 곳 모름)'],
    'dg-ad': ['dg', '당근 광고', '당근 광고의 연결 주소에 (광고마다 이름을 다르게)'],
    'dg-profile': ['dg', '당근 비즈프로필', '비즈프로필의 홈페이지 주소에'],
    'dg-news': ['dg', '당근 소식 글', '소식 글 속 링크에'],
    'dg-chat': ['dg', '당근 채팅', '당근 채팅으로 보내는 링크에'],
    'dg-etc': ['dg', '당근 (자세한 곳 모름)'],
    'sg-chat': ['sg', '숨고 채팅', '숨고 채팅으로 보내는 링크에'],
    'sg-profile': ['sg', '숨고 프로필', '숨고 프로필에 적는 링크에'],
    'sg-etc': ['sg', '숨고 (자세한 곳 모름)'],
    'kk-channel': ['kk', '카카오채널', '카카오채널 홈과 소식에'],
    'kk-chat': ['kk', '카카오톡 채팅', '카카오톡으로 보내는 링크에'],
    'kk-daum': ['kk', '다음 검색'],
    'gg-search': ['gg', '구글 검색'],
    'gg-map': ['gg', '구글 지도', '구글 비즈니스 프로필의 웹사이트 주소에'],
    'gg-ad': ['gg', '구글 광고', '구글 광고의 연결 주소에'],
    'yt-video': ['yt', '유튜브 영상', '영상 설명과 댓글에'],
    'yt-profile': ['yt', '유튜브 채널 소개', '유튜브 채널 프로필 링크에'],
    'yt-etc': ['yt', '유튜브 (자세한 곳 모름)'],
    'sms': ['sm', '문자로 보낸 링크', '고객에게 보내는 문자에'],
    'insta': ['et', '인스타그램', '인스타그램 프로필과 스토리에'],
    'facebook': ['et', '페이스북', '페이스북 글에'],
    'print': ['et', '명함·전단 QR', '명함이나 전단의 QR 코드에'],
    'ai': ['et', 'AI 검색 (챗GPT 등)'],
    'site': ['et', '다른 사이트'],
    'direct': ['et', '직접 입력·알 수 없음']
  };
  /* 예전부터 흔히 쓰는 utm_source 이름도 알아봄 */
  var UTM = [[/naver.*(cpc|ad|power)/, 'nv-ad'], [/naver.*place|smartplace/, 'nv-place'], [/naver.*blog/, 'nv-blog'], [/talktalk/, 'nv-talk'], [/naver/, 'nv-etc'],
    [/(daangn|karrot|danggeun).*(ad|cpc|display|native)/, 'dg-ad'], [/daangn|karrot|danggeun/, 'dg-etc'], [/soomgo/, 'sg-etc'], [/kakao/, 'kk-chat'],
    [/google.*(cpc|ad)/, 'gg-ad'], [/youtube/, 'yt-video'], [/insta|^ig/, 'insta'], [/facebook|^fb/, 'facebook'], [/chatgpt|openai/, 'ai']];
  /* 들어온 곳 주소. 앞에서부터 먼저 맞는 것 */
  var HOST = [
    [/^(m\.)?ad(er|cr)\d*\.naver\.com$/, 'nv-ad'], [/(^|\.)search\.naver\.com$/, 'nv-search'],
    [/place\.naver\.com$|^smartplace\.naver/, 'nv-place'], [/map\.naver\.com$/, 'nv-map'], [/^naver\.me$/, 'nv-etc'],
    [/blog\.naver\.com$|^post\.naver/, 'nv-blog'], [/talk\.naver\.com$/, 'nv-talk'], [/booking\.naver\.com$/, 'nv-book'],
    [/cafe\.naver\.com$|kin\.naver\.com$/, 'nv-cafe'], [/clip\.naver\.com$|tv\.naver\.com$/, 'nv-clip'], [/(^|\.)naver\.com$/, 'nv-etc'],
    [/^business-chat\.daangn\.com$|^chat\.daangn/, 'dg-chat'], [/(^|\.)(daangn|karrotmarket)\.com$/, 'dg-etc'],
    [/(^|\.)soomgo\.com$/, 'sg-etc'],
    [/^pf\.kakao\.com$/, 'kk-channel'], [/(^|\.)kakao\.com$|^com\.kakao\.talk$/, 'kk-chat'], [/(^|\.)daum\.net$/, 'kk-daum'],
    [/googleadservices|doubleclick|googlesyndication/, 'gg-ad'], [/^maps\.google|^maps\.app\.goo/, 'gg-map'],
    [/(^|\.)youtube\.com$|^youtu\.be$|youtube/, 'yt-etc'], [/(^|\.)google\.[a-z.]+$|googlequicksearchbox/, 'gg-search'],
    [/instagram/, 'insta'], [/facebook|^fb\.|messenger/, 'facebook'],
    [/chatgpt|openai|perplexity|claude\.ai|gemini|copilot/, 'ai']
  ];
  /* 들어온 곳 주소가 비었을 때 앱 이름으로 판단 */
  var APP = [[/KAKAOTALK/i, 'kk-chat', '카카오톡 앱'], [/TowneersApp|karrot|daangn/i, 'dg-etc', '당근 앱'], [/NAVER\(inapp/i, 'nv-etc', '네이버 앱'],
    [/soomgo/i, 'sg-etc', '숨고 앱'], [/Instagram/i, 'insta', '인스타그램 앱'], [/FBAN|FBAV/i, 'facebook', '페이스북 앱']];
  var NAD = { '01': '파워링크', '02': '쇼핑검색', '03': '파워콘텐츠', '04': '브랜드검색', '06': '플레이스 광고' };

  function clean(s) { try { return decodeURIComponent(String(s).replace(/\+/g, ' ')).trim(); } catch (e) { return String(s); } }
  function params(qs) {
    var o = {};
    String(qs || '').replace(/^\?/, '').split('&').forEach(function (x) { var i = x.indexOf('='); if (i > 0) o[x.slice(0, i)] = clean(x.slice(i + 1)).slice(0, 120); });
    return o;
  }
  function find(list, s) { for (var i = 0; i < list.length; i++) if (list[i][0].test(s)) return list[i]; return null; }

  /* 돌려주는 값: c 경로 코드, d 자세한 내용(광고 이름, 검색어, 사이트), sure 확실한지 */
  function classify(v) {
    var q = params(v.qs), m = String(v.ref || '').match(/^([a-z-]+):\/\/([^\/?#]+)([^#]*)/i);
    var host = m ? m[2].toLowerCase().replace(/^www\./, '').replace(/:\d+$/, '') : '';
    if (/(^|\.)blinghouse\.kr$/.test(host)) host = '';
    var rq = m ? params((m[3].split('?')[1] || '')) : {};
    var word = clean(rq.query || rq.q || '').slice(0, 60);
    var app = find(APP, v.ua || '');

    if (q.f) {
      var i = q.f.indexOf('.'), code = i < 0 ? q.f : q.f.slice(0, i), name = i < 0 ? '' : q.f.slice(i + 1);
      if (Object.prototype.hasOwnProperty.call(CH, code)) return { c: code, d: name, sure: true };
      return { c: 'site', d: '표시 "' + q.f + '"', sure: true };
    }
    if (q.n_media || q.n_ad || q.n_keyword_id || q.n_ad_group) {
      var type = NAD[((q.n_ad_group || q.n_ad || '').match(/^[a-z]+-a\d+-(\d\d)/) || [])[1]] || '';
      return { c: 'nv-ad', d: [type, q.n_query || q.n_keyword ? '검색어 ' + (q.n_query || q.n_keyword) : ''].filter(Boolean).join(' · '), sure: true };
    }
    if (q.utm_source) {
      var s = (q.utm_source + ' ' + (q.utm_medium || '')).toLowerCase(), u = find(UTM, s);
      return { c: u ? u[1] : 'site', d: [u ? '' : q.utm_source, q.utm_campaign, q.utm_content].filter(Boolean).join(' · '), sure: true };
    }
    if (q.gclid || q.gbraid || q.wbraid) return { c: 'gg-ad', d: '', sure: true };
    if (q.NaPm) return { c: 'nv-ad', d: '', sure: true };
    if (host) {
      var h = find(HOST, host);
      if (h && h[1] === 'nv-etc' && /m\.place|\/place\//.test(m[3])) return { c: 'nv-place', d: '', sure: true };
      if (h && h[1] === 'gg-search' && /^\/maps/.test(m[3])) return { c: 'gg-map', d: '', sure: true };
      if (h) return { c: h[1], d: word ? '검색어 ' + word : /-etc$/.test(h[1]) ? host : '', sure: true };
      if (app) return { c: app[1], d: app[2], sure: false };
      return { c: 'site', d: host, sure: true };
    }
    if (app) return { c: app[1], d: app[2], sure: false };
    return { c: 'direct', d: '', sure: false };
  }
  var api = { GROUPS: GROUPS, CH: CH, classify: classify };
  if (typeof module !== 'undefined') module.exports = api; else window.FlowRules = api;
})();
