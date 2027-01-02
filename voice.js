/* 효자 목소리 (시험 갈래 v4, 2026-12-25, 작성: 클로드)
   v1: 버튼 읽기(say.js)·화면 전체 읽기(read.js)가 같은 목소리·빠르기·숫자 읽기 규칙.
   v2: 짧은 문장으로 나눠 읽기, 그림 글자(이모지)·기호는 소리 내지 않음.
   v3 (피트·제미나이 1회차 보완):
   - [P1-1] 자동으로는 "휴대폰 안"이 확인된 한국어 목소리(localService === true)만 씀.
     확인이 안 되면(목록이 비었거나 온라인 목소리만 있음) 읽지 않고, 한 번 묻는다:
     「이 휴대폰 기본 목소리로 듣기」를 눌러야 읽음(이 휴대폰에만 기억). 사용자가 목소리 고르기 화면에서 직접 고른 목소리는 씀.
   - [P1-2] 읽기 조종기를 하나로 합침(play/stop). 새 읽기·멈추기·화면 떠남 때 요청 번호(세대)를 올려
     예약된 타이머·남은 문장·늦게 오는 끝남/오류 알림을 모두 무효로 함. 대기열은 언제나 1개 이하.
   - [P2-1] 전화번호를 먼저 통째로 읽고(한 자리씩), 따로 떨어진 119·112·129만 일일구·일일이·일이구.
   - [P2-3] 일일구·일일이가 들어간 문장은 앞뒤 쉼 없이 바로 읽음. 응급 화면 전체 읽기는 119 안내를 맨 먼저 읽음(read.js).
   v4 (피트 2회차 보완):
   - [P1] 가족 이름·전화번호처럼 사용자가 저장한 개인정보(비공개 표시)는 "휴대폰 안" 목소리로만 읽음.
     기본 목소리 동의나 직접 고른 온라인 목소리로는 읽지 않음. 문장마다 휴대폰 안 목소리를 다시 확인함.
     공개 안내 글도 문장마다 다시 확인해, 목록이 바뀌어 읽을 근거가 없어지면 멈춤.
   - [P1] 묻는 상자도 조종기에 묶음: 멈춤·화면 떠남·다른 읽기가 오면 상자를 닫고, 늦게 「듣기」를 눌러도 옛 요청은 읽지 않음.
   고른 목소리·빠르기·동의는 이 휴대폰에만 저장(localStorage, 실패해도 동작). 서버로 보내지 않음. */
(function () {
  if (window.hjVoice) return;
  var OK = ('speechSynthesis' in window) && !!window.SpeechSynthesisUtterance;
  var KEY_V = 'hj-voice-uri', KEY_R = 'hj-voice-rate', KEY_OK = 'hj-voice-default-ok';
  var RATES = { slow: 0.8, normal: 0.9, fast: 1.0 };
  var memOk = false;   // 저장이 안 되는 휴대폰에서는 이 화면에서만 동의 기억
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; } catch (e) { return false; } }

  function all() { if (!OK) return []; var v = []; try { v = speechSynthesis.getVoices() || []; } catch (e) {} return v; }
  function list() { return all().filter(function (x) { return /^ko([-_]|$)/i.test(x.lang || ''); }); }
  function score(x) {
    var n = (x.name || '') + ' ' + (x.voiceURI || ''), s = 0;
    if (x.localService === true) s += 100;
    if (/network|online|cloud/i.test(n)) s -= 50;
    if (/natural|neural|enhanced|premium|고급|프리미엄|자연/i.test(n)) s += 10;
    if (/ko[-_]KR/i.test(x.lang || '')) s += 5;
    if (x['default']) s += 1;
    return s;
  }
  /* [P1-1] 자동 선택: localService가 정확히 true인 한국어 목소리만. 이름에 온라인 표시가 있으면 제외 */
  function auto() {
    var v = list().filter(function (x) { return x.localService === true && !/network|online|cloud/i.test((x.name || '') + ' ' + (x.voiceURI || '')); });
    v.sort(function (a, b) { return score(b) - score(a); });
    return v[0] || null;
  }
  function chosen() {
    var uri = get(KEY_V); if (!uri) return null;
    var v = list(); for (var i = 0; i < v.length; i++) if (v[i].voiceURI === uri) return v[i];
    return null;
  }
  function pick() { return chosen() || auto(); }
  /* 휴대폰 안이 확인된 목소리: 직접 고른 목소리가 휴대폰 안이면 그것, 아니면 자동 */
  function localVoice() { var c = chosen(); if (c && c.localService === true && !/network|online|cloud/i.test((c.name || '') + ' ' + (c.voiceURI || ''))) return c; return auto(); }
  function defaultOk() { return memOk || get(KEY_OK) === '1'; }
  /* 읽어도 되는가: 고른 목소리 또는 휴대폰 안 목소리가 있거나, 기본 목소리로 듣기에 동의함 */
  function allowed() { return !!pick() || defaultOk(); }
  function rateKey() { var r = get(KEY_R); return RATES[r] ? r : 'normal'; }

  /* [P2-1] 숫자 읽기: 전화번호 전체를 먼저 찾아 한 자리씩 → 따로 떨어진 119·112·129만 긴급번호 읽기 */
  var D = { '0': '공', '1': '일', '2': '이', '3': '삼', '4': '사', '5': '오', '6': '육', '7': '칠', '8': '팔', '9': '구' };
  var EM = { '119': '일일구', '112': '일일이', '129': '일이구' };
  function digits(s) { return s.split('').map(function (c) { return D[c] || c; }).join(' '); }
  var NUM = /\d{2,4}-\d{3,4}-\d{4}|\d{4}-\d{4}|\d{7,}|\b1\d{2,3}\b(?![\d월일년명원개번회시분세%])/g;
  function text(t) {
    t = String(t || '').replace(/([가-힣A-Za-z)])(\d)/g, '$1 $2');
    return t.replace(NUM, function (m) { return EM[m] || m.split('-').map(digits).join(', '); })
      .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]/gu, ' ')   /* 그림 글자(🔊·📞 등)는 소리 내지 않음 */
      .replace(/[›↗→←▶▷●○■□◆◇※★☆|]/g, ' ').replace(/[!「」『』]/g, ' ').replace(/·/g, ', ')
      .replace(/\s*[()]\s*/g, ', ').replace(/(,\s*){2,}/g, ', ').replace(/\s+/g, ' ').replace(/\s+([.,?!])/g, '$1').replace(/^[,\s]+|[,\s]+$/g, '').trim();
  }
  /* 짧은 문장으로 나누기: 문장 끝(. ? !)에서 나누고, 60자를 넘으면 쉼표에서 한 번 더 */
  function chunks(t, max) {
    max = max || 60;
    var out = [], parts = String(t || '').split(/(?<=[.?!])\s+/);
    parts.forEach(function (p) {
      p = p.trim(); if (!p) return;
      if (p.length <= max) { out.push(p); return; }
      var cur = '';
      p.split(/(?<=,)\s+/).forEach(function (q) {
        if (cur && (cur + ' ' + q).length > max) { out.push(cur); cur = q; } else cur = cur ? cur + ' ' + q : q;
      });
      if (cur) out.push(cur);
    });
    return out;
  }
  function urgent(s) { return /일일구|일일이/.test(s); }
  /* [미리 녹음 소리 v1, 2027-01-02] 화면 문장이 녹음한 문장과 글자 그대로 같을 때만 녹음 파일을 틂.
     window.HJ_CLIPS = { '띄어쓰기·문장부호 뺀 문장': '파일 주소' } — 이 표가 있는 화면에서만 씀. 다르면 지금처럼 휴대폰 목소리 */
  function ckey(x) { return String(x || '').replace(/[\s.,!?·]/g, ''); }
  function clipAt(list, i) {
    var C = window.HJ_CLIPS; if (!C) return null;
    for (var k = Math.min(3, list.length - i); k >= 1; k--) { var u = C[ckey(list.slice(i, i + k).join(' '))]; if (u && typeof u === 'string') return { url: u, n: k }; }
    return null;
  }
  function allClips(t) { if (!window.HJ_CLIPS) return false; var l = Array.isArray(t) ? t.filter(Boolean) : chunks(t), i = 0; while (i < l.length) { var c = clipAt(l, i); if (!c) return false; i += c.n; } return l.length > 0; }
  var curAudio = null;
  function stopAudio() { var a = curAudio; curAudio = null; if (a) { try { a.onended = a.onerror = null; a.pause(); } catch (e) {} } }
  /* 목소리 정하기. 정해야 할 목소리를 정하지 못하면 false (읽는 쪽에서 멈춤) */
  function apply(u, voice) {
    u.lang = 'ko-KR'; u.rate = RATES[rateKey()]; u.pitch = 1;
    var v = voice || pick(); if (!v) return true;
    try { u.voice = v; u.lang = v.lang || 'ko-KR'; return u.voice === v; } catch (e) { u.lang = 'ko-KR'; return false; }
  }

  /* ───── [P1-2] 하나뿐인 읽기 조종기 ───── */
  var gen = 0, timers = [], curDone = null;
  function later(f, ms, g) { var id = setTimeout(function () { timers = timers.filter(function (x) { return x !== id; }); if (g === gen) f(); }, ms); timers.push(id); }
  function finish(g, ok) { if (g !== gen) return; var d = curDone; curDone = null; gen++; if (d) try { d(ok); } catch (e) {} }
  /* 멈추기: 세대 번호를 올려 예약·남은 문장·늦은 알림을 모두 무효로 */
  function stop() {
    gen++; timers.forEach(function (id) { clearTimeout(id); }); timers = [];
    hideAsk();
    var d = curDone; curDone = null;
    stopAudio();
    try { if (OK) speechSynthesis.cancel(); } catch (e) {}
    if (d) try { d(false); } catch (e) {}
  }
  /* 읽기: text는 글 또는 문장 배열. opt = {done(ok), voice(들어 보기용), delay(처음 기다림 ms), gap(문장 사이 ms)}.
     읽기 전에 이전 읽기를 멈춤. 읽을 수 없으면(동의 필요 등) false를 돌려주고 읽지 않음 */
  function play(t, opt) {
    opt = opt || {};
    stop();
    if (!OK) return false;
    if (opt['private'] && !localVoice()) { notice('가족 이름과 전화번호는 「휴대폰 안」 목소리로만 읽어요. 이 휴대폰에서는 확인하지 못해 읽지 않았어요.'); if (opt.done) try { opt.done(false); } catch (e) {} return false; }
    if (!opt['private'] && !opt.voice && !allowed() && !allClips(t)) {
      /* 묻는 동안도 같은 조종기 차례(세대)로 묶음: 멈춤·떠남·다른 읽기가 오면 상자가 닫히고 끝남 알림은 한 번(false) */
      var ag = ++gen; curDone = opt.done || null;
      ask(function () { if (ag !== gen) return; curDone = null; play(t, opt); },
          function () { finish(ag, false); });
      return true;
    }
    var list = Array.isArray(t) ? t.filter(Boolean) : chunks(t), i = 0, g = ++gen;
    var noClip = false;
    curDone = opt.done || null;
    var gap = opt.gap == null ? 180 : opt.gap;
    function next() {
      if (g !== gen) return;
      if (i >= list.length) { finish(g, true); return; }
      var cp = noClip ? null : clipAt(list, i);
      if (cp) {
        var a; try { a = new Audio(cp.url); } catch (e) { a = null; }
        if (a) {
          var at = i; i += cp.n; curAudio = a; var done = false;
          a.onended = function () { if (done || g !== gen) return; done = true; curAudio = null; later(next, gap, g); };
          a.onerror = function () { if (done || g !== gen) return; done = true; curAudio = null; i = at; noClip = true; next(); };   /* 파일이 안 나오면 그 문장부터 휴대폰 목소리로 */
          try { var pr = a.play(); if (pr && pr.catch) pr.catch(function () { if (a.onerror) a.onerror(); }); } catch (e) { a.onerror(); }
          return;
        }
      }
      noClip = false;
      /* 문장마다 다시 확인: 비공개는 휴대폰 안 목소리만, 공개는 읽을 근거(고른·휴대폰 안·동의)가 있을 때만 */
      var lv = opt['private'] ? localVoice() : null;
      if (opt['private'] && !lv) { finish(g, false); notice('휴대폰 안 목소리를 다시 확인하지 못해 가족 연락처 읽기를 멈췄어요.'); return; }
      if (!opt['private'] && !opt.voice && !allowed()) { finish(g, false); return; }
      var s = list[i++], u = new SpeechSynthesisUtterance(s);
      /* 정해야 할 목소리를 정하지 못하면 읽지 않음(기본 목소리로 넘어가지 않게). 공개 글 + 기본 목소리 동의만 예외 */
      if (!apply(u, lv || opt.voice) && (opt['private'] || opt.voice || !defaultOk())) { finish(g, false); return; }
      var settled = false;
      u.onend = function () { if (settled || g !== gen) return; settled = true; var nx = list[i]; later(next, (urgent(s) || (nx && urgent(nx))) ? 0 : gap, g); };
      u.onerror = function (ev) {
        if (settled || g !== gen) return; settled = true;
        var er = ev && ev.error; if (er && er !== 'interrupted' && er !== 'canceled') { try { window.__hjSayErr = er; } catch (e) {} }
        finish(g, false);
      };
      try { speechSynthesis.speak(u); } catch (e) { finish(g, false); }
    }
    var first = list[0] || '';
    later(next, opt.delay != null ? opt.delay : (urgent(first) ? 0 : 120), g);   // cancel 직후 바로 말하면 끊기는 휴대폰이 있어 잠깐 기다림(긴급 문장은 바로)
    return true;
  }
  function hideAsk() { try { var n = document.getElementById('hj-voice-ask'); if (n) n.hidden = true; } catch (e) {} }
  function notice(msg) {
    try {
      var n = document.getElementById('hj-voice-note');
      if (!n) { n = document.createElement('div'); n.id = 'hj-voice-note'; n.setAttribute('role', 'status');
        n.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(88px + env(safe-area-inset-bottom,0px));z-index:99999;background:#3B2A20;color:#fff;padding:14px 16px;border-radius:14px;font-size:17px;line-height:1.5;box-shadow:0 4px 16px rgba(0,0,0,.3)';
        document.body.appendChild(n); }
      n.textContent = msg; n.hidden = false; clearTimeout(n._t); n._t = setTimeout(function () { n.hidden = true; }, 7000);
    } catch (e) {}
  }
  /* 휴대폰 안 목소리를 확인하지 못했을 때 한 번 묻기 (공개 안내 글만. 가족 연락처는 묻지 않고 읽지 않음) */
  function ask(go, cancel) {
    try {
      var n = document.getElementById('hj-voice-ask');
      if (!n) {
        n = document.createElement('div'); n.id = 'hj-voice-ask'; n.setAttribute('role', 'dialog'); n.setAttribute('aria-label', '목소리 확인');
        n.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(88px + env(safe-area-inset-bottom,0px));z-index:99999;background:#3B2A20;color:#fff;padding:14px 16px;border-radius:14px;font-size:17px;line-height:1.5;box-shadow:0 4px 16px rgba(0,0,0,.3)';
        var p = document.createElement('p'); p.style.margin = '0 0 10px';
        p.textContent = '이 휴대폰에서 「휴대폰 안」 한국어 목소리를 확인하지 못했어요. 기본 목소리는 인터넷으로 글을 보내 읽을 수도 있어요. 보내는 글은 화면의 공개 안내 글뿐이고, 가족 이름·전화번호는 보내지 않아요. 고르신 것은 이 휴대폰에 기억되고, 「목소리 고르기」 화면에서 언제든 거둘 수 있어요. 기본 목소리로 들을까요?';
        var row = document.createElement('div'); row.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap';
        var yes = document.createElement('button'); yes.type = 'button'; yes.id = 'hj-voice-ask-yes'; yes.textContent = '기본 목소리로 듣기';
        var no = document.createElement('button'); no.type = 'button'; no.id = 'hj-voice-ask-no'; no.textContent = '그만두기';
        [yes, no].forEach(function (b) { b.style.cssText = 'flex:1 1 8em;min-height:52px;border-radius:26px;border:2px solid #fff;background:#fff;color:#3B2A20;font-size:18px;font-weight:700;font-family:inherit'; });
        no.style.background = 'transparent'; no.style.color = '#fff';
        row.appendChild(yes); row.appendChild(no); n.appendChild(p); n.appendChild(row); document.body.appendChild(n);
      }
      n.hidden = false;
      document.getElementById('hj-voice-ask-yes').onclick = function () { memOk = true; set(KEY_OK, '1'); n.hidden = true; if (go) go(); };
      document.getElementById('hj-voice-ask-no').onclick = function () { n.hidden = true; if (cancel) cancel(); };
      document.getElementById('hj-voice-ask-yes').focus();
    } catch (e) {}
  }
  /* 화면을 떠나거나 가려지면 멈춤 */
  try {
    window.addEventListener('pagehide', stop);
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); });
  } catch (e) {}

  /* 목소리 목록은 늦게 채워지는 경우가 있어(안드로이드 크롬), 바뀌면 알림 */
  var waiters = [];
  function ready(fn) { if (list().length) { fn(); return; } waiters.push(fn); }
  if (OK) {
    try {
      speechSynthesis.addEventListener('voiceschanged', function () { var w = waiters; waiters = []; w.forEach(function (f) { try { f(); } catch (e) {} }); });
    } catch (e) {}
  }
  window.hjVoice = {
    ok: OK, list: list, pick: pick, auto: auto, chosen: chosen, score: score, text: text, apply: apply, ready: ready,
    chunks: chunks, play: play, ckey: ckey, clipAt: clipAt, stop: stop, allowed: allowed, defaultOk: defaultOk, localVoice: localVoice, busy: function () { return !!curDone || !!curAudio; },
    rates: RATES, rateKey: rateKey,
    choose: function (uri) { return set(KEY_V, uri || null); },
    setRate: function (k) { return set(KEY_R, RATES[k] ? k : null); },
    forgetDefault: function () { memOk = false; return set(KEY_OK, null); }
  };
})();
