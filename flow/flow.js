(function () {
  'use strict';
  var API = 'https://bh-flow.jesoon0917-c48.workers.dev', R = window.FlowRules, CH = R.CH, HOUR = 3600000, DAY = 24 * HOUR, KST = 9 * HOUR;
  var PAGES = { main: '메인', movein: '입주청소', care: '가전케어', stairs: '계단청소', date: '날짜 예약', reserve: '예약 안내', price: '요금 안내', faq: '자주 묻는 질문', about: '대표 소개' };
  var ACT = { tel: '전화', sms: '문자', book: '예약신청', chat: 'AI 상담', calc: '견적 계산' };
  var WD = '일월화수목금토';
  var GN = {}; R.GROUPS.forEach(function (g) { GN[g[0]] = g[1]; });
  var DEMO = /[?&]demo=1/.test(location.search);
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  var num = function (n) { return Math.round(n).toLocaleString('ko-KR'); };
  var pct = function (a, b) { return b ? (a / b * 100).toFixed(a && a / b < .1 ? 1 : 0) + '%' : '-'; };
  var two = function (n) { return (n < 10 ? '0' : '') + n; };
  var kst = function (t) { return new Date(t + KST); };
  var iso = function (t) { return kst(t).toISOString().slice(0, 10); };
  var day0 = function (t) { return Math.floor((t + KST) / DAY) * DAY - KST; };
  var md = function (t) { var d = kst(t); return (d.getUTCMonth() + 1) + '/' + d.getUTCDate(); };
  var span = function (ms) { var s = Math.round(ms / 1000); return s < 60 ? s + '초' : Math.floor(s / 60) + '분 ' + s % 60 + '초'; };
  var color = function (g) { return 'var(--' + g + ')'; };

  var st = { tab: 'home', period: '7', page: '', ch: '', grp: '', metric: 'n' }, all = [], costs = [], first = null, more = false, at = 0, busy = false, err = '';
  var key = '';
  try {
    var k = (location.hash.match(/key=([\w-]+)/) || [])[1];
    if (k) { localStorage.setItem('bh_flow_key', k); history.replaceState(null, '', location.pathname + location.search); }
    key = localStorage.getItem('bh_flow_key') || '';
  } catch (e) {}

  /* ── 기간 ── */
  var PERIOD = [['0', '오늘'], ['1', '어제'], ['7', '7일'], ['30', '30일'], ['m', '이번 달'], ['90', '90일'], ['c', '직접']];
  function range() {
    var now = Date.now(), t0 = day0(now), a = t0, b = now;
    if (st.period === '1') { a = t0 - DAY; b = t0; }
    else if (st.period === 'm') a = Date.parse(iso(now).slice(0, 8) + '01T00:00:00+09:00');
    else if (st.period === 'c') { a = Date.parse($('d1').value + 'T00:00:00+09:00') || t0; b = Math.min(now, (Date.parse($('d2').value + 'T00:00:00+09:00') || t0) + DAY); if (b <= a) b = a + DAY; }
    else if (+st.period > 1) a = t0 - (+st.period - 1) * DAY;
    /* 앞 기간은 같은 길이만큼, 오늘처럼 아직 안 끝난 기간은 같은 시각까지만 견줌 */
    var len = Math.ceil((b - a) / DAY) * DAY;
    return { a: a, b: b, pa: a - len, pb: b - len, days: len / DAY };
  }

  /* ── 자료 ── */
  function prep(v) {
    var o = { id: v.id, uid: v.uid, at: v.at, again: v.again, ms: v.ms, ua: v.ua, steps: [], pages: {}, act: {} }, c = R.classify(v);
    String(v.path || '').split(' ').forEach(function (x) {
      var m = x.match(/^(\d+):(!?)(\w+)$/); if (!m) return;
      o.steps.push([+m[1], m[2] ? ACT[m[3]] : PAGES[m[3]], !!m[2]]);
      if (m[2]) o.act[m[3]] = 1; else o.pages[m[3]] = 1;
    });
    o.c = CH[c.c] ? c.c : 'site'; o.d = c.d; o.g = CH[o.c][0];
    /* 대표 기기(bh_me=1 표시). 목록에는 '대표접속'으로 보이고 숫자에는 안 들어감 */
    o.own = /[?&]bh_me=1(&|$)/.test(v.qs || '');
    o.ask = o.act.tel || o.act.sms || o.act.book ? 1 : 0;
    return o;
  }
  function load(quiet) {
    if (busy) return; busy = true; if (!quiet) state();
    var r = range(), job = DEMO ? Promise.resolve(demo(r)) : fetch(API + '/data?from=' + r.pa + '&to=' + r.b, { headers: { 'x-flow-key': key } }).then(function (x) {
      if (x.status === 403) { key = ''; try { localStorage.removeItem('bh_flow_key'); } catch (e) {} throw new Error('key'); }
      return x.json();
    });
    job.then(function (j) {
      if (j.error) throw new Error(j.error);
      all = j.visits.map(prep); mark(); costs = j.costs; first = j.first; more = j.more; at = Date.now(); err = '';
      /* 이 화면을 여는 기기는 대표 것이므로 처음 한 번 대표 기기로 정함 */
      try { if (!DEMO && localStorage.getItem('bh_me') === null) localStorage.setItem('bh_me', '1'); } catch (e) {}
    }).catch(function (e) { err = e.message === 'key' ? 'key' : '기록을 불러오지 못했어요. 인터넷을 확인하고 새로 고침을 눌러 주세요.'; })
      .then(function () { busy = false; if (!quiet || !document.activeElement || !/INPUT|SELECT/.test(document.activeElement.tagName)) draw(); else state(); });
  }
  /* 같은 기기 번호로 들어온 지난 방문도 대표접속으로. 이 기기가 대표 기기면 이 기기 번호도 */
  function mark() {
    var u = {}; all.forEach(function (v) { if (v.own) u[v.uid] = 1; });
    try { if (!DEMO && localStorage.getItem('bh_me') === '1' && localStorage.getItem('bh_uid')) u[localStorage.getItem('bh_uid')] = 1; } catch (e) {}
    all.forEach(function (v) { if (u[v.uid]) v.own = true; });
  }
  function pick(a, b, own) {
    return all.filter(function (v) { return (own || !v.own) && v.at >= a && v.at < b && (!st.page || v.pages[st.page]) && (!st.ch || v.c === st.ch) && (!st.grp || v.g === st.grp); });
  }
  var val = function (list) { return st.metric === 'n' ? list.length : list.filter(function (v) { return v.ask; }).length; };
  function group(list, f) { var o = {}; list.forEach(function (v) { var x = f(v); (o[x] = o[x] || []).push(v); }); return o; }

  /* ── 그림 ── */
  var tipOf = [];
  function tip(html) { tipOf.push(html); return ' data-tip="' + (tipOf.length - 1) + '"'; }
  function nice(m) { if (m <= 4) return 4; var p = Math.pow(10, Math.floor(Math.log10(m))); return [1, 2, 4, 5, 10].map(function (x) { return x * p; }).filter(function (x) { return x >= m; })[0]; }
  function columns(cols, w, h, every) {
    var L = 34, B = 20, T = 8, max = nice(Math.max.apply(null, cols.map(function (c) { return c.sum; }).concat(1))), ph = h - B - T, sw = (w - L) / cols.length, bw = Math.min(24, Math.max(2, sw - 2)), s = '';
    [0, .25, .5, .75, 1].forEach(function (q) {
      var v = max * q, y = T + ph * (1 - q); if (v % 1) return;
      s += '<line x1="' + L + '" x2="' + w + '" y1="' + y + '" y2="' + y + '" stroke="var(--' + (q ? 'line' : 'axis') + ')"/><text x="' + (L - 7) + '" y="' + (y + 4) + '" text-anchor="end">' + num(v) + '</text>';
    });
    cols.forEach(function (c, i) {
      var x = L + sw * i + (sw - bw) / 2, y = T + ph, top = c.parts.length - 1;
      c.parts.forEach(function (p, j) {
        var ht = ph * p.n / max, hh = Math.max(1, ht - (j < top ? 2 : 0)), r = j === top ? Math.min(4, hh, bw / 2) : 0; y -= ht;
        var yy = y + (ht - hh);
        s += '<path fill="' + p.color + '" d="M' + x + ' ' + (yy + hh) + 'V' + (yy + r) + 'q0 ' + -r + ' ' + r + ' ' + -r + 'h' + (bw - 2 * r) + 'q' + r + ' 0 ' + r + ' ' + r + 'V' + (yy + hh) + 'z"/>';
      });
      if (i % every === 0) s += '<text x="' + (L + sw * (i + .5)) + '" y="' + (h - 4) + '" text-anchor="middle">' + esc(c.label) + '</text>';
      s += '<rect class="hit" x="' + (L + sw * i) + '" y="' + T + '" width="' + sw + '" height="' + ph + '"' + tip(c.tip) + '/>';
    });
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" height="' + h + '" role="img" aria-label="막대그래프, 자세한 숫자는 자세한 경로 화면의 표에 있음">' + s + '</svg>';
  }
  function donut(parts, sum) {
    var a = -Math.PI / 2, s = '', R1 = 70, R0 = 46, shown = parts.filter(function (p) { return p.n; });
    shown.forEach(function (p) {
      var e = a + p.n / sum * Math.PI * 2, pt = function (r, t) { return (74 + r * Math.cos(t)).toFixed(2) + ' ' + (74 + r * Math.sin(t)).toFixed(2); }, big = e - a > Math.PI ? 1 : 0;
      s += shown.length === 1 ? '<circle cx="74" cy="74" r="58" fill="none" stroke-width="24" stroke="' + color(p.g) + '"' + tip(row(p)) + '/>'
        : '<path fill="' + color(p.g) + '" stroke="var(--paper)" stroke-width="2" d="M' + pt(R1, a) + 'A' + R1 + ' ' + R1 + ' 0 ' + big + ' 1 ' + pt(R1, e) + 'L' + pt(R0, e) + 'A' + R0 + ' ' + R0 + ' 0 ' + big + ' 0 ' + pt(R0, a) + 'z"' + tip(row(p)) + '/>';
      a = e;
    });
    function row(p) { return '<b>' + p.name + '</b>' + unit() + ' ' + num(p.n) + '건, ' + pct(p.n, sum); }
    return '<svg viewBox="0 0 148 148" role="img" aria-label="경로별 비중 원그래프">' + s + '<text class="big" x="74" y="80" text-anchor="middle">' + num(sum) + '</text><text x="74" y="97" text-anchor="middle">' + unit() + '</text></svg>';
  }
  var unit = function () { return st.metric === 'n' ? '방문' : '문의'; };
  function tipCount(title, list) {
    var g = group(list, function (v) { return v.g; });
    return '<b>' + title + '</b><div>' + unit() + ' 전체<em>' + num(val(list)) + '</em></div>' + R.GROUPS.filter(function (x) { return g[x[0]] && val(g[x[0]]); }).map(function (x) {
      return '<div><i class="dot" style="background:' + color(x[0]) + '"></i>' + x[1] + '<em>' + num(val(g[x[0]])) + '</em></div>';
    }).join('');
  }
  function stackOf(list) { var g = group(list, function (v) { return v.g; }); return R.GROUPS.map(function (x) { return { n: val(g[x[0]] || []), color: color(x[0]) }; }).filter(function (p) { return p.n; }); }
  function bars(items, attr) {
    var max = Math.max.apply(null, items.map(function (x) { return x.n; }).concat(1));
    return '<ul class="bars">' + items.map(function (x) {
      return '<li><button ' + attr + '="' + x.k + '"' + tip(x.tip) + '><span class="n">' + esc(x.name) + '</span><span class="t">' + (x.n ? '<i style="width:' + x.n / max * 100 + '%;background:' + x.color + '"></i>' : '') + '</span><span class="v">' + num(x.n) + '</span></button></li>';
    }).join('') + '</ul>';
  }
  function chanTip(name, list) {
    var a = list.filter(function (v) { return v.ask; }).length;
    return '<b>' + esc(name) + '</b><div>방문<em>' + num(list.length) + '</em></div><div>문의<em>' + num(a) + '</em></div><div>문의율<em>' + pct(a, list.length) + '</em></div>';
  }

  /* ── 한눈에 ── */
  function home(m) {
    var r = range(), list = pick(r.a, r.b), prev = first && first <= r.pa ? pick(r.pa, r.pb) : null;
    var cnt = function (l) { var u = {}; l.forEach(function (v) { u[v.uid] = 1; }); return Object.keys(u).length; }, ask = function (l) { return l.filter(function (v) { return v.ask; }).length; };
    var diff = function (f) { if (!prev) return ''; var d = f(list) - f(prev); return '<i class="' + (d > 0 ? 'up' : d < 0 ? 'down' : '') + '">' + (d > 0 ? '▲ ' + num(d) : d < 0 ? '▼ ' + num(-d) : '같음') + ' (앞 기간보다)</i>'; };
    var n = list.length, q = ask(list), sum = val(list);
    var tile = function (name, v, more, metric) {
      return metric ? '<button class="card tile" data-metric="' + metric + '" aria-pressed="' + (st.metric === metric) + '"><span>' + name + '</span><b>' + v + '</b>' + more + '</button>' : '<div class="card tile"><span>' + name + '</span><b>' + v + '</b>' + more + '</div>';
    };
    var acts = function (k) { return list.filter(function (v) { return v.act[k]; }).length; };
    var h = '<div class="grid"><div class="tiles">' + tile('방문', num(n), diff(function (l) { return l.length; }), 'n') + tile('문의 (전화·문자·예약 누름)', num(q), diff(ask), 'q')
      + tile('방문한 사람', num(cnt(list)), diff(cnt)) + tile('문의율', pct(q, n), '<i>전화 ' + acts('tel') + ' · 문자 ' + acts('sms') + ' · 예약 ' + acts('book') + '</i>') + '</div>';
    h += '<section class="card w8"><h2>' + (r.days === 1 ? '시각별 ' : '날짜별 ') + unit() + '<small>막대에 손을 올리면 자세히</small></h2><div id="g1"></div><div class="legend">' + R.GROUPS.map(function (g) { return '<button data-grp="' + g[0] + '"><i class="dot" style="background:' + color(g[0]) + '"></i>' + g[1] + '</button>'; }).join('') + '</div></section>';
    var by = group(list, function (v) { return v.g; }), parts = R.GROUPS.map(function (g) { return { g: g[0], name: g[1], n: val(by[g[0]] || []) }; });
    h += '<section class="card w4"><h2>매체별 비중</h2>' + (sum ? '<div class="donut">' + donut(parts, sum) + '<div class="legend">' + parts.slice().sort(function (a, b) { return b.n - a.n; }).map(function (p) { return '<button data-grp="' + p.g + '"><i class="dot" style="background:' + color(p.g) + '"></i>' + p.name + '<em>' + pct(p.n, sum) + '</em></button>'; }).join('') + '</div></div>' : none(list)) + '</section>';
    var bc = group(list, function (v) { return v.c; }), rows = Object.keys(bc).map(function (c) { return { k: c, name: CH[c][1], n: val(bc[c]), color: color(CH[c][0]), tip: chanTip(CH[c][1], bc[c]) }; }).sort(function (a, b) { return b.n - a.n; });
    h += '<section class="card w4"><h2>들어온 경로<small>' + (rows.length > 8 ? '많은 순 8곳' : '누르면 그 경로만') + '</small></h2>' + (rows.length ? bars(rows.slice(0, 8), 'data-ch') : none(list)) + '</section>';
    h += '<section class="card w4"><h2>시간대별 ' + unit() + '<small>하루 24시간</small></h2><div id="g2"></div></section>';
    var pg = Object.keys(PAGES).map(function (p) { var l = list.filter(function (v) { return v.pages[p]; }); return { k: p, name: PAGES[p], n: val(l), color: 'var(--one)', tip: chanTip(PAGES[p], l) }; });
    h += '<section class="card w4"><h2>본 페이지<small>누르면 그 페이지만</small></h2>' + bars(pg, 'data-page') + '</section></div>';
    m.innerHTML = h;
    var w1 = $('g1').clientWidth, w2 = $('g2').clientWidth, cols = [], i;
    if (r.days === 1) for (i = 0; i < 24; i++) cols.push({ a: r.a + i * HOUR, b: r.a + (i + 1) * HOUR, label: i + '시', t: md(r.a) + ' ' + i + '시' });
    else { var step = r.days > 62 ? 7 : 1; for (i = 0; i < r.days; i += step) { var x = r.a + i * DAY; cols.push({ a: x, b: Math.min(r.b, x + step * DAY), label: md(x), t: step > 1 ? md(x) + '부터 7일' : md(x) + ' (' + WD[kst(x).getUTCDay()] + ')' }); } }
    cols.forEach(function (c) { var l = list.filter(function (v) { return v.at >= c.a && v.at < c.b; }); c.parts = stackOf(l); c.sum = val(l); c.tip = tipCount(c.t, l); });
    $('g1').innerHTML = columns(cols, w1, 200, Math.ceil(cols.length * 40 / w1));
    var hr = []; for (i = 0; i < 24; i++) { var l = list.filter(function (v) { return kst(v.at).getUTCHours() === i; }); hr.push({ label: i + '시', sum: val(l), parts: val(l) ? [{ n: val(l), color: 'var(--one)' }] : [], tip: tipCount(i + '시~' + (i + 1) + '시', l) }); }
    $('g2').innerHTML = columns(hr, w2, 212, Math.ceil(24 * 34 / w2) > 3 ? 6 : 3);
  }
  function none(list) { return '<p class="empty">' + (list.length ? '이 기간에는 문의가 없어요.' : '이 기간에는 방문이 없어요.') + '</p>'; }

  /* ── 자세한 경로 ── */
  function detail(m) {
    var r = range(), list = pick(r.a, r.b), g = group(list, function (v) { return v.c + '\n' + v.d; });
    var rows = Object.keys(g).map(function (k) {
      var l = g[k], u = {}, c = { l: l, c: k.split('\n')[0], d: k.split('\n')[1], n: l.length, ms: 0, pg: 0 };
      ['tel', 'sms', 'book', 'calc', 'chat'].forEach(function (a) { c[a] = l.filter(function (v) { return v.act[a]; }).length; });
      l.forEach(function (v) { u[v.uid] = 1; c.ms += v.ms; c.pg += Object.keys(v.pages).length; }); c.u = Object.keys(u).length; c.q = l.filter(function (v) { return v.ask; }).length;
      return c;
    }).sort(function (a, b) { return b.n - a.n; });
    var h = '<div class="stack"><section class="card"><h2>경로별 성적표<small>' + rows.length + '줄</small></h2>' + (rows.length ? '<div class="scroll"><table><thead><tr><th class="l">경로</th><th class="l">광고 이름·검색어·앱</th><th>방문</th><th>사람</th><th>본 페이지</th><th>머문 시간</th><th>견적 계산</th><th>AI 상담</th><th>전화</th><th>문자</th><th>예약신청</th><th>문의율</th></tr></thead><tbody>'
      + rows.map(function (c) { return '<tr><td class="l">' + chan(c.c) + '</td><td class="l wrap">' + (esc(c.d) || '<span class="sub">-</span>') + '</td><td><b>' + num(c.n) + '</b></td><td>' + num(c.u) + '</td><td>' + (c.pg / c.n).toFixed(1) + '</td><td>' + span(c.ms / c.n) + '</td><td>' + c.calc + '</td><td>' + c.chat + '</td><td>' + c.tel + '</td><td>' + c.sms + '</td><td>' + c.book + '</td><td><b>' + pct(c.q, c.n) + '</b></td></tr>'; }).join('') + '</tbody></table></div>' : none(list)) + '</section>';
    var heat = [], max = 1; list.forEach(function (v) { var d = kst(v.at), k = d.getUTCDay() * 24 + d.getUTCHours(); heat[k] = (heat[k] || 0) + 1; max = Math.max(max, heat[k]); });
    h += '<section class="card"><h2>요일과 시간<small>진할수록 방문이 많음</small></h2><div class="scroll"><table class="heat"><thead><tr><th class="l"></th>';
    for (var i = 0; i < 24; i++) h += '<th>' + i + '</th>';
    h += '</tr></thead><tbody>' + [1, 2, 3, 4, 5, 6, 0].map(function (d) { var s = '<tr><th class="l">' + WD[d] + '</th>'; for (var i = 0; i < 24; i++) { var n = heat[d * 24 + i] || 0; s += '<td><i' + (n ? ' style="background:rgba(var(--heat),' + (.18 + .82 * n / max).toFixed(2) + ')"' : '') + tip('<b>' + WD[d] + '요일 ' + i + '시</b>방문 ' + n + '건') + '></i></td>'; } return s + '</tr>'; }).join('') + '</tbody></table></div></section></div>';
    m.innerHTML = h;
  }
  var chan = function (c) { return '<i class="dot" style="background:' + color(CH[c][0]) + '"></i>' + CH[c][1]; };

  /* ── 방문 기록 ── */
  var shown = 100;
  function log(m) {
    var r = range(), list = pick(r.a, r.b, true), own = list.filter(function (v) { return v.own; }).length;
    var device = function (ua) { return /iPhone|iPad/.test(ua) ? '아이폰' : /Android/.test(ua) ? '안드로이드' : /Windows|Macintosh|Linux/.test(ua) ? 'PC' : '-'; };
    m.innerHTML = '<section class="card"><h2>방문 한 건씩 보기<small>최근 순</small></h2><p class="note">고객 이름과 연락처는 기록하지 않아요. "다시 옴"은 같은 기기로 전에도 들어온 방문이에요.' + (own ? ' 대표접속 ' + own + '건은 여기에만 보이고 방문과 문의 숫자에는 넣지 않아요.' : '') + '</p>' + (list.length ? '<div class="scroll"><table><thead><tr><th class="l">시각</th><th class="l">경로</th><th class="l">광고 이름·검색어·앱</th><th class="l">본 순서</th><th class="l">누른 것</th><th>머문 시간</th><th class="l">기기</th></tr></thead><tbody>'
      + list.slice(0, shown).map(function (v) {
        var d = kst(v.at), seen = [], acts = {}; v.steps.forEach(function (s) { if (s[2]) acts[s[1]] = 1; else if (seen[seen.length - 1] !== s[1]) seen.push(s[1]); });
        return '<tr><td class="l">' + md(v.at) + ' (' + WD[d.getUTCDay()] + ') ' + two(d.getUTCHours()) + ':' + two(d.getUTCMinutes()) + '</td><td class="l">' + (v.own ? '<b class="own">대표접속</b>' : chan(v.c)) + '</td><td class="l wrap">' + (v.own ? '<span class="sub">' + esc(CH[v.c][1] + (v.d ? ' · ' + v.d : '')) + '</span>' : esc(v.d) || '<span class="sub">-</span>') + '</td><td class="l wrap">' + seen.join(' › ') + '</td><td class="l">' + (Object.keys(acts).map(function (a) { return '<span class="tag">' + a + '</span>'; }).join('') || '<span class="sub">-</span>') + '</td><td>' + span(v.ms) + '</td><td class="l">' + device(v.ua) + (v.again ? ' <span class="sub">다시 옴</span>' : '') + '</td></tr>';
      }).join('') + '</tbody></table></div>' + (list.length > shown ? '<p class="empty"><button class="btn l" id="moreLog">' + (list.length - shown) + '건 더 보기</button></p>' : '') : none(list)) + '</section>';
  }

  /* ── 광고비 ── */
  var PAID = ['dg-ad', 'nv-ad', 'gg-ad', 'yt-video', 'insta', 'print', 'site'];
  function cost(m) {
    var r = range(), d1 = iso(r.a), d2 = iso(r.b - 1), list = pick(r.a, r.b), old = false, mine = costs.filter(function (c) { return c.day >= d1 && c.day <= d2 && (!st.ch || c.ch === st.ch); }), g = group(mine, function (c) { return c.ch + '\n' + c.name; });
    var rows = Object.keys(g).map(function (k) {
      var p = k.split('\n'), l = list.filter(function (v) { return v.c === p[0] && (!p[1] || v.d === p[1]); }), won = 0, click = 0, inrec = 0;
      /* 방문을 기록하기 전 날의 광고비는 견줄 방문이 없으므로 1건당 계산에서 뺌 */
      g[k].forEach(function (c) { won += c.won; click += c.click; if (first && c.day >= iso(first)) inrec += c.won; else old = true; });
      return { c: CH[p[0]] ? p[0] : 'site', name: p[1], won: won, inrec: inrec, click: click, n: l.length, q: l.filter(function (v) { return v.ask; }).length };
    }).sort(function (a, b) { return b.won - a.won; });
    var each = function (w, n) { return n ? num(w / n) + '원' : '-'; }, tot = rows.reduce(function (s, x) { return s + x.won; }, 0);
    m.innerHTML = '<div class="stack"><section class="card"><h2>광고비와 성과<small>' + md(r.a) + ' ~ ' + md(r.b - 1) + ', 합계 ' + num(tot) + '원</small></h2><p class="note">방문 1건, 문의 1건을 얻는 데 든 돈이에요. 적을수록 잘되는 광고예요. 당근 비즈프로필로 보내는 광고는 홈페이지를 거치지 않아서 방문이 0으로 나와요.' + (old ? ' 방문 기록을 시작한 ' + (first ? md(first) : '날') + ' 전에 쓴 돈은 1건당 계산에서 뺐어요.' : '') + '</p>'
      + (rows.length ? '<div class="scroll"><table><thead><tr><th class="l">경로</th><th class="l">광고 이름</th><th>쓴 돈</th><th>광고 클릭</th><th>홈페이지 방문</th><th>방문 1건당</th><th>문의</th><th>문의 1건당</th></tr></thead><tbody>' + rows.map(function (x) { return '<tr><td class="l">' + chan(x.c) + '</td><td class="l wrap">' + (esc(x.name) || '-') + '</td><td><b>' + num(x.won) + '원</b></td><td>' + (x.click ? num(x.click) : '-') + '</td><td>' + x.n + '</td><td>' + (x.inrec ? each(x.inrec, x.n) : '-') + '</td><td>' + x.q + '</td><td><b>' + (x.inrec ? each(x.inrec, x.q) : '-') + '</b></td></tr>'; }).join('') + '</tbody></table></div>' : '<p class="empty">이 기간에 적은 광고비가 없어요. 아래에 적으면 계산돼요.</p>')
      + '</section><section class="card"><h2>광고비 적기</h2><form id="costForm"><label>날짜<input type="date" name="day" required value="' + iso(Date.now()) + '"></label><label>경로<select name="ch">' + PAID.map(function (c) { return '<option value="' + c + '">' + CH[c][1] + '</option>'; }).join('') + '</select></label><label>광고 이름<input name="name" maxlength="60" placeholder="링크 만들기의 이름과 같게"></label><label>쓴 돈(원)<input name="won" type="number" min="0" max="100000000" required></label><button class="btn">저장</button></form><p class="note">같은 날짜, 같은 광고를 다시 적으면 새 금액으로 바뀌어요. 0원으로 적으면 지워져요.</p></section></div>';
  }

  /* ── 링크 만들기 ── */
  var lk = { ch: 'nv-place', page: 'main', name: '' };
  function url() { return 'https://blinghouse.kr/' + (lk.page === 'main' ? '' : lk.page + '.html') + '?f=' + lk.ch + (lk.name.trim() ? '.' + encodeURIComponent(lk.name.trim()) : ''); }
  function link(m) {
    var me = false; try { me = localStorage.getItem('bh_me') === '1'; } catch (e) {}
    m.innerHTML = '<div class="stack"><section class="card"><h2>표시가 붙은 링크 만들기</h2><p class="note">링크를 올릴 곳을 고르면 주소가 나와요. 이 주소로 들어온 방문은 어디서 왔는지 정확히 나뉘어요. 광고는 광고마다 이름을 다르게 적어 주세요.</p><form id="linkForm"><label>올릴 곳<select name="ch">'
      + Object.keys(CH).filter(function (c) { return CH[c][2]; }).map(function (c) { return '<option value="' + c + '"' + (c === lk.ch ? ' selected' : '') + '>' + CH[c][1] + '</option>'; }).join('') + '</select></label><label>열릴 페이지<select name="page">' + Object.keys(PAGES).map(function (p) { return '<option value="' + p + '"' + (p === lk.page ? ' selected' : '') + '>' + PAGES[p] + '</option>'; }).join('') + '</select></label><label>이름 (안 적어도 됨)<input name="name" maxlength="40" value="' + esc(lk.name) + '" placeholder="예: 세탁기영상"></label></form><div class="out"><code id="url"></code><button class="btn" data-copy="url">복사</button></div><p class="note" id="where"></p></section>'
      + '<section class="card"><h2>곳마다 쓸 주소</h2><div class="scroll"><table><tbody>' + Object.keys(CH).filter(function (c) { return CH[c][2]; }).map(function (c) { return '<tr><td class="l">' + chan(c) + '</td><td class="l wrap sub">' + CH[c][2] + '</td><td class="l">https://blinghouse.kr/?f=' + c + '</td><td><button class="btn s l" data-copy="https://blinghouse.kr/?f=' + c + '">복사</button></td></tr>'; }).join('') + '</tbody></table></div><label class="chk"><input type="checkbox" id="me"' + (me ? ' checked' : '') + '> 이 기기는 대표접속으로 표시하고 숫자에서 빼기 (시험해 볼 때만 끄세요)</label></section></div>';
    showUrl();
  }
  function showUrl() { $('url').textContent = url(); $('where').textContent = CH[lk.ch][2] + ' 넣으세요.'; }

  /* ── 화면 ── */
  function seg(id, items, now, attr) { $(id).innerHTML = items.map(function (x) { return '<button ' + attr + '="' + x[0] + '" aria-pressed="' + (x[0] === now) + '">' + x[1] + '</button>'; }).join(''); }
  function state() {
    var t = kst(at);
    $('state').innerHTML = busy && !at ? '불러오는 중이에요' : err && err !== 'key' ? esc(err) + ' <button data-do="reload">새로 고침</button>' : at ? two(t.getUTCHours()) + ':' + two(t.getUTCMinutes()) + ' 기준' + (first ? ', ' + md(first) + '부터 기록' : '') + (more ? ', 너무 많아 최근 2만 건만 계산' : '') + ' <button data-do="reload">새로 고침</button>' : '';
  }
  function draw() {
    var m = $('main'); tipOf = []; hide(); state();
    if (!key && !DEMO) {
      $('filters').hidden = true; $('tabs').hidden = true;
      m.innerHTML = '<section class="card"><h2>대표 전용 화면이에요</h2><p class="note">받으신 열쇠 링크로 한 번 열면 그다음부터는 이 주소로 바로 열려요. 열쇠를 직접 넣어도 돼요.</p><form id="keyForm"><label>열쇠<input name="key" type="password" autocomplete="off" required></label><button class="btn">열기</button></form></section>';
      return;
    }
    $('tabs').hidden = false; $('filters').hidden = st.tab === 'link';
    [].forEach.call($('tabs').children, function (b) { if (b.dataset.t === st.tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    seg('period', PERIOD, st.period, 'data-period'); $('custom').hidden = st.period !== 'c';
    seg('page', [['', '전체 페이지']].concat(Object.keys(PAGES).map(function (p) { return [p, PAGES[p]]; })), st.page, 'data-page');
    var on = st.ch ? CH[st.ch][1] : st.grp ? GN[st.grp] : ''; $('only').hidden = !on; $('only').textContent = on + '만 보는 중  ✕';
    if (!at && st.tab !== 'link') { m.innerHTML = '<p class="empty">' + (err ? esc(err) : '기록을 불러오는 중이에요.') + '</p>'; return; }
    if (at && !first && st.tab !== 'link' && st.tab !== 'cost') { m.innerHTML = '<section class="card"><p class="empty">아직 기록된 방문이 없어요. 홈페이지에 손님이 들어오면 여기에 바로 나와요.</p></section>'; return; }
    ({ home: home, detail: detail, log: log, cost: cost, link: link })[st.tab](m);
  }
  function hide() { $('tip').hidden = true; }
  function toast(s) { var t = $('toast'); t.textContent = s; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.remove('on'); }, 2200); }

  document.addEventListener('pointermove', move); document.addEventListener('pointerdown', move);
  function move(e) {
    var el = e.target.closest && e.target.closest('[data-tip]'), t = $('tip'); if (!el || !tipOf[el.dataset.tip]) return hide();
    t.innerHTML = tipOf[el.dataset.tip]; t.hidden = false;
    var b = t.getBoundingClientRect(); t.style.left = Math.max(8, Math.min(innerWidth - b.width - 8, e.clientX + 14)) + 'px'; t.style.top = (e.clientY + b.height + 24 > innerHeight ? e.clientY - b.height - 12 : e.clientY + 16) + 'px';
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return; var d = b.dataset;
    if (d.t) { st.tab = d.t; draw(); }
    else if (d.period !== undefined) { st.period = d.period; if (d.period === 'c' && !$('d1').value) { $('d1').value = iso(Date.now() - 6 * DAY); $('d2').value = iso(Date.now()); } draw(); load(); }
    else if (d.page !== undefined) { st.page = st.page === d.page ? '' : d.page; draw(); }
    else if (d.ch) { st.ch = st.ch === d.ch ? '' : d.ch; st.grp = ''; draw(); }
    else if (d.grp) { st.grp = st.grp === d.grp ? '' : d.grp; st.ch = ''; draw(); }
    else if (d.metric) { st.metric = d.metric; draw(); }
    else if (d.do === 'reload') load();
    else if (b.id === 'only') { st.ch = st.grp = ''; draw(); }
    else if (b.id === 'moreLog') { shown += 200; draw(); }
    else if (d.copy) { var s = d.copy === 'url' ? url() : d.copy; navigator.clipboard.writeText(s).then(function () { toast('주소를 복사했어요'); }, function () { toast('복사가 안 됐어요. 주소를 길게 눌러 복사해 주세요'); }); }
  });
  document.addEventListener('input', function (e) { var f = e.target.form; if (f && f.id === 'linkForm') { lk = { ch: f.ch.value, page: f.page.value, name: f.name.value }; showUrl(); } });
  document.addEventListener('change', function (e) {
    if (e.target.id === 'd1' || e.target.id === 'd2') load();
    if (e.target.id === 'me') { try { localStorage.setItem('bh_me', e.target.checked ? '1' : '0'); } catch (x) {} toast(e.target.checked ? '이 기기는 대표접속으로 표시해요' : '이 기기도 세어요. 시험이 끝나면 다시 켜 주세요'); }
  });
  document.addEventListener('submit', function (e) {
    e.preventDefault(); var f = e.target, v = new FormData(f);
    if (f.id === 'keyForm') { key = String(v.get('key')).trim(); try { localStorage.setItem('bh_flow_key', key); } catch (x) {} err = ''; draw(); load(); }
    if (f.id === 'costForm') {
      if (DEMO) return toast('예시 화면에서는 저장되지 않아요');
      fetch(API + '/cost', { method: 'POST', headers: { 'content-type': 'application/json', 'x-flow-key': key }, body: JSON.stringify({ rows: [{ day: v.get('day'), ch: v.get('ch'), name: v.get('name').trim(), won: +v.get('won') }] }) })
        .then(function (r) { return r.json(); }).then(function (j) { if (j.error) throw new Error(j.error); toast('저장했어요'); f.reset(); document.activeElement.blur(); load(); }).catch(function () { toast('저장하지 못했어요. 다시 눌러 주세요'); });
    }
  });
  var rt; addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { if (st.tab === 'home') draw(); }, 150); });
  setInterval(function () { if (!document.hidden && (key || DEMO) && st.tab !== 'link') load(true); }, 60000);

  /* ── 예시 자료 (?demo=1) ── */
  function demo(r) {
    var s = 7, rnd = function () { s = (s * 16807) % 2147483647; return s / 2147483647; }, V = [], C = [];
    var src = [[22, 'https://m.search.naver.com/search.naver?query=수원 세탁기청소', ''], [14, '', '?f=nv-place'], [6, 'https://m.map.naver.com/', ''], [9, '', '?n_media=1&n_ad_group=grp-a001-01-1&n_query=수원입주청소'], [17, '', '?f=dg-ad.세탁기영상'], [7, '', '?f=dg-ad.건조기영상'], [5, '', '?f=dg-chat'], [6, '', '?f=sg-chat'], [4, '', '?f=nv-talk'], [4, 'https://m.blog.naver.com/', ''], [5, 'https://www.google.com/', ''], [5, 'https://www.youtube.com/', ''], [3, '', '?f=kk-channel'], [3, '', '?f=sms'], [9, '', '']], pages = ['main', 'care', 'movein', 'stairs', 'care', 'main', 'reserve'];
    for (var t = Date.now() - 200 * DAY; t < Date.now(); t += DAY) {
      if (t < r.pa - DAY || t > r.b + DAY) { continue; }
      var d0 = day0(t), n = 14 + Math.floor(rnd() * 22);
      for (var i = 0; i < n; i++) {
        var h = Math.floor(8 + (rnd() + rnd()) * 8), x = rnd() * 119, j = 0; while (x > src[j][0] && j < src.length - 1) x -= src[j++][0];
        var p = pages[Math.floor(rnd() * 7)], path = '0:' + p + (rnd() < .4 ? ' 40:' + pages[Math.floor(rnd() * 7)] : '') + (rnd() < .3 ? ' 60:!calc' : '') + (rnd() < .07 ? ' 90:!tel' : '') + (rnd() < .06 ? ' 100:!sms' : '') + (rnd() < .04 ? ' 120:!book' : '');
        var at = d0 + h * HOUR + rnd() * HOUR; if (at < Date.now()) V.push({ id: 'd' + V.length, uid: 'u' + Math.floor(rnd() * 900), at: at, again: rnd() < .25 ? 1 : 0, ref: src[j][1], qs: src[j][2], ua: rnd() < .55 ? 'Android' : rnd() < .7 ? 'iPhone' : 'Windows', path: path, ms: rnd() * 180000 });
      }
      C.push({ day: iso(t), ch: 'dg-ad', name: '세탁기영상', won: 9000 + Math.floor(rnd() * 1000), click: 30 }, { day: iso(t), ch: 'nv-ad', name: '', won: 6000, click: 9 });
    }
    return { visits: V.sort(function (a, b) { return b.at - a.at; }), costs: C, first: 1, more: false };
  }
  if (DEMO) { var b = document.createElement('div'); b.className = 'demo'; b.textContent = '모양을 보여 주는 예시 화면이에요. 숫자는 모두 지어낸 것이에요.'; document.body.prepend(b); first = 1; }
  draw(); if (key || DEMO) load();
})();
