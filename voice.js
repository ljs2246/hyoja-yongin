/* 효자 목소리 고르기 (시험 갈래 v2, 2026-12-24, 작성: 클로드 — v2: 짧은 문장으로 나눠 읽기·그림 글자(이모지) 빼기)
   - 버튼 읽기(say.js)와 화면 전체 읽기(read.js)가 같은 목소리·같은 빠르기·같은 숫자 읽기 규칙을 쓰게 함.
   - 휴대폰 안에 들어 있는 목소리(localService)를 먼저 고름. 온라인 목소리(외부 서버로 글을 보낼 수 있음)는
     이름이 '고급·Natural'이어도 자동으로 고르지 않고, 사용자가 목소리 고르기 화면에서 직접 골랐을 때만 씀.
   - 고른 목소리·빠르기는 이 휴대폰에만 저장(localStorage, 실패해도 기본값으로 동작). 서버로 보내지 않음. */
(function () {
  if (window.hjVoice) return;
  var OK = ('speechSynthesis' in window) && !!window.SpeechSynthesisUtterance;
  var KEY_V = 'hj-voice-uri', KEY_R = 'hj-voice-rate';
  var RATES = { slow: 0.8, normal: 0.9, fast: 1.0 };
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; } catch (e) { return false; } }

  function list() {
    if (!OK) return [];
    var v = []; try { v = speechSynthesis.getVoices() || []; } catch (e) {}
    return v.filter(function (x) { return /^ko([-_]|$)/i.test(x.lang || ''); });
  }
  /* 기본 순서: 휴대폰 안 목소리 → (그중) 이름에 자연·고급 표시 → 한국어(대한민국) → 나머지. 온라인 목소리는 자동 선택 안 함 */
  function score(x) {
    var n = (x.name || '') + ' ' + (x.voiceURI || ''), s = 0;
    if (x.localService) s += 100;
    if (/network|online|cloud/i.test(n)) s -= 50;
    if (/natural|neural|enhanced|premium|고급|프리미엄|자연/i.test(n)) s += 10;
    if (/ko[-_]KR/i.test(x.lang || '')) s += 5;
    if (x['default']) s += 1;
    return s;
  }
  function auto() {
    var v = list().filter(function (x) { return x.localService !== false; });   // 휴대폰 안 목소리만(없으면 브라우저 기본 목소리)
    v.sort(function (a, b) { return score(b) - score(a); });
    return v[0] || null;
  }
  function chosen() {
    var uri = get(KEY_V); if (!uri) return null;
    var v = list(); for (var i = 0; i < v.length; i++) if (v[i].voiceURI === uri) return v[i];
    return null;
  }
  function pick() { return chosen() || auto(); }
  function rateKey() { var r = get(KEY_R); return RATES[r] ? r : 'normal'; }

  /* 숫자 읽기: 전화번호는 한 자리씩(공 삼 일, …), 119·112·129는 일일구·일일이·일이구 */
  var D = { '0': '공', '1': '일', '2': '이', '3': '삼', '4': '사', '5': '오', '6': '육', '7': '칠', '8': '팔', '9': '구' };
  function digits(s) { return s.split('').map(function (c) { return D[c] || c; }).join(' '); }
  function text(t) {
    t = String(t || '').replace(/([가-힣A-Za-z)])(\d)/g, '$1 $2');
    return t.replace(/\b119\b/g, '일일구').replace(/\b112\b/g, '일일이').replace(/\b129\b/g, '일이구')
      .replace(/\d{2,4}-\d{3,4}-\d{4}|\d{4}-\d{4}|\d{7,}|\b1\d{2,3}\b(?![\d월일년명원개번회시분세%])/g, function (m) { return m.split('-').map(digits).join(', '); })
      .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]/gu, ' ')   /* [v2] 그림 글자(🔊·📞 등)는 소리 내지 않음 */
      .replace(/[›↗→←▶▷●○■□◆◇※★☆|]/g, ' ').replace(/[!「」『』]/g, ' ').replace(/·/g, ', ')
      .replace(/\s*[()]\s*/g, ', ').replace(/(,\s*){2,}/g, ', ').replace(/\s+/g, ' ').replace(/^[,\s]+|[,\s]+$/g, '').trim();
  }
  /* [v2] 짧은 문장으로 나눠 읽기: 문장 끝(. ? !)에서 나누고, 너무 길면 쉼표에서 한 번 더 나눔.
     문장 사이에 잠깐 쉬어 덜 기계처럼 들리고, 긴 글이 중간에 끊기는 안드로이드 문제도 줄임 */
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
  /* [v2] 여러 문장을 차례로 읽기. 돌려주는 stop()으로 멈춤. done(끝까지 읽었는지)는 한 번만 부름 */
  function speakAll(t, done, gap, voice) {
    var list = chunks(t), i = 0, live = true, called = false;
    function fin(ok) { if (called) return; called = true; live = false; if (done) try { done(ok); } catch (e) {} }
    function next() {
      if (!live) return;
      if (i >= list.length) { fin(true); return; }
      var u = new SpeechSynthesisUtterance(list[i++]); apply(u);
      if (voice) { try { u.voice = voice; u.lang = voice.lang || 'ko-KR'; } catch (e) {} }   /* 목소리 고르기 화면에서 들어 보기용 */
      u.onend = function () { if (live) setTimeout(next, gap == null ? 180 : gap); };
      u.onerror = function (ev) { var er = ev && ev.error; fin(false); if (er && er !== 'interrupted' && er !== 'canceled') { try { window.__hjSayErr = er; } catch (e) {} } };
      try { speechSynthesis.speak(u); } catch (e) { fin(false); }
    }
    next();
    return { stop: function () { live = false; called = true; } };
  }
  function apply(u) {
    u.lang = 'ko-KR'; u.rate = RATES[rateKey()]; u.pitch = 1;
    var v = pick(); if (v) { try { u.voice = v; u.lang = v.lang || 'ko-KR'; } catch (e) { u.lang = 'ko-KR'; } }   // 목소리 지정이 안 돼도 기본 목소리로 읽음
    return u;
  }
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
    chunks: chunks, speakAll: speakAll,
    rates: RATES, rateKey: rateKey,
    choose: function (uri) { return set(KEY_V, uri || null); },
    setRate: function (k) { return set(KEY_R, RATES[k] ? k : null); }
  };
})();
