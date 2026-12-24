/* 「내 휴대폰에 효자 설치하기」 (시험 갈래 v1, 2026-12-24, 작성: 클로드)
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

  var STEPS = {
    inapp: ['지금은 카카오톡 같은 앱 안에서 열려 있어 바로 설치가 안 돼요.',
      '① 화면 오른쪽 위(또는 아래)의 점 세 개 ⋮ 를 누르세요.',
      '② 「다른 브라우저로 열기」를 누르세요.',
      '③ 새로 열린 화면에서 이 단추를 다시 눌러 주세요.'],
    ios: ['아이폰은 사파리에서 이렇게 해 주세요.',
      '① 화면 아래 가운데의 공유 단추(네모에 위쪽 화살표)를 누르세요.',
      '② 아래로 내려 「홈 화면에 추가」를 누르세요.',
      '③ 오른쪽 위 「추가」를 누르면 효자 아이콘이 생겨요.'],
    samsung: ['삼성 인터넷에서는 이렇게 해 주세요.',
      '① 화면 아래 오른쪽의 줄 세 개 ≡ 단추를 누르세요.',
      '② 「현재 페이지 추가」를 누르세요.',
      '③ 「홈 화면」을 고르면 효자 아이콘이 생겨요.'],
    android: ['크롬에서는 이렇게 해 주세요.',
      '① 화면 오른쪽 위의 점 세 개 ⋮ 를 누르세요.',
      '② 「홈 화면에 추가」 또는 「앱 설치」를 누르세요.',
      '③ 「설치」(또는 「추가」)를 누르면 효자 아이콘이 생겨요.'],
    pc: ['컴퓨터에서는 휴대폰으로 이 주소를 열어 설치해 주세요.',
      '주소: hyoja-yongin.com',
      '가족에게 보내 드리려면 첫 화면 아래 「가족에게 보내기」를 이용하세요.']
  };

  function standalone(win) {
    try {
      return !!((win.matchMedia && win.matchMedia('(display-mode: standalone)').matches) || win.navigator.standalone === true);
    } catch (e) { return false; }
  }

  var api = { kind: kind, STEPS: STEPS, standalone: standalone };
  if (typeof module === 'object' && module.exports) { module.exports = api; return; }
  root.HJInstall = api;

  var deferred = null;
  root.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();          // 브라우저가 멋대로 띄우지 않게 잡아 두고, 어르신이 단추를 눌렀을 때만 띄움
    deferred = e;
  });

  function start() {
    var btn = document.getElementById('hj-install');
    var box = document.getElementById('hj-install-help');
    if (!btn || !box) return;
    if (standalone(root)) { btn.hidden = true; box.hidden = true; return; }
    root.addEventListener('appinstalled', function () {
      deferred = null;
      box.hidden = false;
      box.textContent = '';
      var p = document.createElement('p'); p.textContent = '설치했어요. 휴대폰 첫 화면의 효자 아이콘을 누르면 바로 열려요.';
      box.appendChild(p);
      btn.hidden = true;
    });
    btn.addEventListener('click', function () {
      if (deferred) {
        var d = deferred; deferred = null;
        try {
          d.prompt();
          if (d.userChoice && d.userChoice.then) {
            d.userChoice.then(function (c) { if (!c || c.outcome !== 'accepted') show(); }, show);
          }
        } catch (e) { show(); }
        return;
      }
      show();
    });
    function show() {
      var k = kind(root.navigator.userAgent);
      box.textContent = '';
      STEPS[k].forEach(function (line, i) {
        var p = document.createElement('p');
        p.textContent = line;
        if (i === 0) p.style.fontWeight = '800';
        box.appendChild(p);
      });
      var close = document.createElement('button');
      close.type = 'button'; close.className = 'hj-install-close'; close.textContent = '안내 닫기';
      close.addEventListener('click', function () { box.hidden = true; btn.setAttribute('aria-expanded', 'false'); btn.focus(); });
      box.appendChild(close);
      box.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      box.focus();
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(typeof window !== 'undefined' ? window : this);
