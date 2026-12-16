/* 블링이 AI 상담 연결 (홈페이지 v2.2)
   - 상담창 질문을 블링이 서버(/web)로 보내 카톡 블링이와 같은 기준서로 답을 받습니다.
   - v2.3: 답에 나오는 카톡 채널 안내는 문자로 바꿔 보여줍니다.
   - 서버가 응답하지 않으면 각 페이지의 정해진 답(규칙형)으로 대신 답합니다. */
(function () {
  var API = 'https://blingi.jesoon0917-c48.workers.dev/web';
  var history = [];

  var css = document.createElement('style');
  css.textContent =
    '.msg.typing{color:#64748b}' +
    '.msg.typing i{display:inline-block;width:6px;height:6px;margin:0 2px;border-radius:50%;background:#94a3b8;animation:blTy 1s infinite}' +
    '.msg.typing i:nth-child(2){animation-delay:.15s}.msg.typing i:nth-child(3){animation-delay:.3s}' +
    '@keyframes blTy{0%,80%,100%{opacity:.3;transform:translateY(0)}40%{opacity:1;transform:translateY(-3px)}}' +
    '.msg.bl-img{padding:6px;max-width:92%}.msg.bl-img img{display:block;width:100%;border-radius:12px}' +
    '.bl-cards{display:flex;gap:8px;overflow-x:auto;scroll-snap-type:x mandatory;padding:2px 2px 6px;align-self:stretch;min-width:0}' +
    '.bl-card{flex:0 0 150px;scroll-snap-align:start;background:#fff;border:1px solid #e2e8f0;border-radius:14px;overflow:hidden;display:flex;flex-direction:column}' +
    '.bl-card img{width:100%;height:100px;object-fit:cover;display:block}' +
    '.bl-card b{font-size:13px;line-height:1.35;padding:8px 9px 2px}' +
    '.bl-card small{font-size:12px;color:#64748b;padding:0 9px}' +
    '.bl-card button,.bl-card a{margin:8px 9px 9px;font:inherit;font-size:12.5px;font-weight:700;text-align:center;border:0;border-radius:9px;padding:7px 0;background:#eff5ff;color:#1d4ed8;cursor:pointer;margin-top:auto}' +
    '.bl-ai-tag{font-size:11px;color:#94a3b8;margin-top:6px}';
  document.head.appendChild(css);

  function scroll(body) { body.scrollTop = body.scrollHeight; }

  function typing(body) {
    var d = document.createElement('div');
    d.className = 'msg bot typing';
    d.innerHTML = '<i></i><i></i><i></i>';
    body.appendChild(d); scroll(body);
    return d;
  }

  function image(body, img) {
    var d = document.createElement('div');
    d.className = 'msg bot bl-img';
    var im = document.createElement('img');
    im.src = img.url; im.alt = img.alt || ''; im.loading = 'lazy';
    im.onload = function () { scroll(body); };
    d.appendChild(im);
    body.appendChild(d); scroll(body);
  }

  function cards(body, list, send) {
    var wrap = document.createElement('div');
    wrap.className = 'bl-cards';
    list.forEach(function (c) {
      var card = document.createElement('div'); card.className = 'bl-card';
      var im = document.createElement('img'); im.src = c.img; im.alt = c.title; im.loading = 'lazy'; card.appendChild(im);
      var t = document.createElement('b'); t.textContent = c.title; card.appendChild(t);
      if (c.desc) { var s = document.createElement('small'); s.textContent = c.desc; card.appendChild(s); }
      var btn;
      if (c.url) { btn = document.createElement('a'); btn.href = c.url; btn.target = '_blank'; btn.rel = 'noopener'; }
      else { btn = document.createElement('button'); btn.type = 'button'; btn.onclick = function () { if (c.send) send(c.send); }; }
      btn.textContent = c.label || '선택';
      card.appendChild(btn);
      wrap.appendChild(card);
    });
    body.appendChild(wrap); scroll(body);
  }

  function ask(q, o) {
    var dot = typing(o.body);
    var msgs = history.concat([{ role: 'user', content: q }]);
    var ac = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ac) ac.abort(); }, 25000);
    fetch(API, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ page: o.page || '', messages: msgs }),
      signal: ac ? ac.signal : undefined
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (j) {
      clearTimeout(timer); dot.remove();
      if (!j || !j.text) throw new Error('empty');
      /* 문의 창구는 문자로 통일: 서버 답의 카톡 채널 안내를 문자로 바꿈 (계약 후 카톡방 안내는 유지) */
      j.text = String(j.text).replace(/카카오톡\s*채널|카톡\s*채널/g, '문자').replace(/카톡으로/g, '문자로').replace(/카톡 상담/g, '문자 상담').replace(/카톡에/g, '문자에');
      history = msgs.concat([{ role: 'assistant', content: j.text }]).slice(-10);
      o.add(j.text, 'bot', j.handoff ? 'kakao,tel' : null);
      if (j.image) image(o.body, j.image);
      if (j.cards && j.cards.length) cards(o.body, j.cards, o.send);
    }).catch(function () {
      clearTimeout(timer);
      if (dot.parentNode) dot.remove();
      o.fallback();
    });
  }

  window.BlingiAI = { ask: ask };
})();
