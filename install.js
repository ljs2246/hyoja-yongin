/* 「내 휴대폰에 효자 설치하기」 (시험 갈래 v1, 2026-12-24, 작성: 클로드 · v04 2026-12-25: 다른 앱 안 화면(왼쪽 위 ✕) 먼저 안내)
   - 설치하면 휴대폰 첫 화면에 효자 아이콘이 생겨 한 번에 열 수 있음(앱 장터 앱이 아니라 이 누리집을 바로 여는 아이콘).
   - 휴대폰이 바로 설치를 지원하면(안드로이드 크롬·삼성 인터넷 등) 누르면 설치 창이 뜸.
   - 지원하지 않으면(아이폰, 카카오톡 안 화면 등) 큰 글씨로 따라 하는 방법을 보여 줌.
   - 이미 설치한 아이콘으로 열었으면 단추를 숨김.
   - 개인정보를 모으거나 보내지 않음. 설치 여부도 저장·전송하지 않음. */
(function (root) {
  'use strict';

  /* 어떤 안내를 보여 줄지 정함(화면과 떨어진 순수 함수 — 시험용) */
  function kind(ua) {
    ua = ua || '';
    if (/KAKAOTALK|NAVER\(inapp|Instagram|FBAN|FBAV|Line\//i.test(ua)) return 'inapp';
    if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
    if (/SamsungBrowser/i.test(ua)) return 'samsung';
    if (/Android/i.test(ua)) return 'android';
    return 'pc';
  }

  /* 기기별 안내(v1-2, HJ-014 피트 P3 — Apple·Google 한국어 공식 안내 표현 기준, 삼성·카카오 메뉴 이름은 실기기 확인 전) */
  var STEPS = {
    inapp: ['지금은 카카오톡 같은 앱 안에서 열려 있어 바로 설치가 안 돼요.',
      '① 화면 위나 아래의 점 세 개 ⋮ (또는 공유 단추)를 누르세요.',
      '② 「다른 브라우저로 열기」(또는 「삼성 인터넷에서 열기」·「Chrome에서 열기」)를 누르세요. 없으면 「주소 복사」를 누른 뒤 크롬·삼성 인터넷·사파리에 붙여 넣으세요.',
      '③ 새로 열린 화면에서 이 단추를 다시 눌러 주세요.'],
    ios: ['아이폰은 사파리에서 이렇게 해 주세요.',
      '① 화면의 공유 단추(네모에 위쪽 화살표)를 누르세요. 안 보이면 주소창 옆 「…」(페이지 메뉴)를 먼저 누르세요.',
      '② 「홈 화면에 추가」를 누르세요. 안 보이면 목록 맨 아래 「동작 편집」에서 추가할 수 있어요.',
      '③ 「웹 앱으로 열기」가 보이면 켜 두고, 「추가」를 누르면 효자 아이콘이 생겨요.'],
    samsung: ['삼성 인터넷에서는 이렇게 해 주세요(휴대폰마다 이름이 조금 다를 수 있어요).',
      '① 화면 아래의 줄 세 개 ≡ 단추를 누르세요.',
      '② 「현재 페이지 추가」(또는 「페이지 추가」)를 누르세요.',
      '③ 「홈 화면」을 고르면 효자 아이콘이 생겨요.'],
    android: ['크롬에서는 이렇게 해 주세요.',
      '① 화면 오른쪽 위의 점 세 개 ⋮ 를 누르세요.',
      '② 「설치 및 바로가기 만들기」를 누르세요. 예전 크롬은 「앱 설치」 또는 「홈 화면에 추가」로 보여요.',
      '③ 「설치」를 누르면 효자 아이콘이 생겨요.'],
    pc: ['컴퓨터에서는 휴대폰으로 이 주소를 열어 설치해 주세요.',
      '주소: hyoja-yongin.com',
      '가족에게 알려 드리려면 첫 화면 메뉴 바로 아래 「가족에게 보내기」 단추를 누르세요.']
  };
  /* [v04, 대표 갤럭시 영상 12-25 08:24] 안드로이드에서 설치 창이 안 뜨는 가장 흔한 까닭은 다른 앱(클로드·카카오톡·문자 등) 안에서 열린 화면이다.
     이런 화면은 겉으로 삼성 인터넷·크롬과 구별이 어려워, 바로 설치가 안 될 때는 이 확인을 맨 먼저 보여 준다. */
  var TAB_FIRST = ['먼저 확인해 주세요: 화면 맨 위 왼쪽에 ✕ 단추가 있나요?',
    '있다면 다른 앱 안에서 열린 화면이라 여기서는 설치가 안 돼요.',
    '① 화면 오른쪽 위 점 세 개 ⋮ 를 누르세요.',
    '② 「삼성 인터넷에서 열기」 또는 「Chrome에서 열기」를 누르세요(휴대폰마다 「다른 브라우저로 열기」로 보여요).',
    '③ 새로 열린 화면에서 이 단추를 다시 눌러 주세요.',
    '✕ 단추가 없다면 아래 방법을 따라 하세요.'];
  var CHOICES = [['ios', '아이폰'], ['samsung', '갤럭시 · 삼성 인터넷'], ['android', '갤럭시 · 크롬'], ['inapp', '카카오톡 등 앱 안에서 열었어요']];

  function standalone(win) {
    try {
      return !!((win.matchMedia && win.matchMedia('(display-mode: standalone)').matches) || win.navigator.standalone === true);
    } catch (e) { return false; }
  }

  function lines(k, forced) { return (!forced && (k === 'samsung' || k === 'android')) ? TAB_FIRST.concat(STEPS[k]) : STEPS[k]; }
  var api = { kind: kind, STEPS: STEPS, CHOICES: CHOICES, TAB_FIRST: TAB_FIRST, lines: lines, standalone: standalone };
  if (typeof module === 'object' && module.exports) { module.exports = api; return; }
  root.HJInstall = api;

  var deferred = null;
  root.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();          // 브라우저가 멋대로 띄우지 않게 잡아 두고, 어르신이 단추를 눌렀을 때만 띄움
    deferred = e;
  });

  function start() {
    var busy = false;
    var btn = document.getElementById('hj-install');
    var box = document.getElementById('hj-install-help');
    if (!btn || !box) return;
    if (standalone(root)) { btn.hidden = true; box.hidden = true; return; }
    var installed = false;                // [HJ-014 v03 P1] 설치 끝난 뒤에는 늦게 온 이전 요청 응답을 무시
    root.addEventListener('appinstalled', function () {
      installed = true; deferred = null; busy = false;
      box.hidden = false;
      box.textContent = '';
      var p = document.createElement('p'); p.textContent = '설치했어요. 휴대폰 첫 화면의 효자 아이콘을 누르면 바로 열려요.';
      box.appendChild(p);
      btn.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
      box.focus();
    });
    btn.addEventListener('click', function () {
      if (busy || installed) return;                     // 두 번 눌러도 설치 창은 한 번만(HJ-014 P1)
      if (deferred) {
        var d = deferred; deferred = null; busy = true;
        var done = function (accepted) { busy = false; if (!accepted && !installed) show(); };
        try {
          var p = d.prompt();                 // 설치 창 띄우기 실패(약속 거절 포함)·취소면 따라 하기 안내를 보여 줌
          var choice = d.userChoice;
          Promise.resolve(p).then(function () { return choice; })
            .then(function (c) { done(!!c && c.outcome === 'accepted'); }, function () { done(false); });
        } catch (e) { done(false); }
        return;
      }
      show();
    });
    function show(forced) {
      if (installed) return;
      var k = forced || kind(root.navigator.userAgent);
      box.textContent = '';
      var L = lines(k, forced), first = L.length - STEPS[k].length;
      L.forEach(function (line, i) {
        var p = document.createElement('p');
        p.textContent = line;
        if (i === 0 || i === first) p.style.fontWeight = '800';
        if (first > 0 && i === first) { p.style.marginTop = '14px'; p.style.paddingTop = '10px'; p.style.borderTop = '2px dashed #9FC5AE'; }
        box.appendChild(p);
      });
      var other = document.createElement('p');
      other.textContent = '다른 휴대폰 안내 보기:';
      other.style.marginTop = '10px';
      box.appendChild(other);
      CHOICES.forEach(function (c) {             // 휴대폰을 잘못 알아본 경우 직접 고르기(HJ-014 P3)
        if (c[0] === k) return;
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'hj-install-close'; b.textContent = c[1];
        b.style.margin = '0 8px 8px 0';
        b.addEventListener('click', function () { show(c[0]); });
        box.appendChild(b);
      });
      var close = document.createElement('button');
      close.type = 'button'; close.className = 'hj-install-close'; close.textContent = '안내 닫기';
      close.style.display = 'block'; close.style.marginTop = '6px';
      close.addEventListener('click', function () { box.hidden = true; btn.setAttribute('aria-expanded', 'false'); btn.focus(); });
      box.appendChild(close);
      box.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      box.focus();
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(typeof window !== 'undefined' ? window : this);
