/* [미리 녹음 소리 v1, 2027-01-02] 급할 때 화면 고정 안내 녹음 (Higgsfield Eleven v4, Hana 목소리, AI 목소리)
   열쇠 = 휴대폰 목소리로 읽을 때와 같은 글(숫자는 한글로)에서 띄어쓰기·문장부호를 뺀 것. 화면 글이 바뀌면 열쇠가 안 맞아 휴대폰 목소리로 읽음.
   E01 급하시면 먼저 일일구로 전화해 주세요.
   E02 놀라지 않으셔도 괜찮아요. 아래 번호로 전화해 보세요.
   E04 일일구에 먼저 전화하고, 가족에게는 그다음에 알려요. */
(function () {
  var K = function (x) { return String(x).replace(/[\s.,!?·]/g, ''); };
  var M = {};
  M[K('급하시면 먼저 일일구로 전화해 주세요.')] = 'audio/emergency/E01.mp3?v=1';
  M[K('놀라지 않으셔도 괜찮아요. 아래 번호로 전화해 보세요.')] = 'audio/emergency/E02.mp3?v=1';
  M[K('일일구에 먼저 전화하고, 가족에게는 그다음에 알려요.')] = 'audio/emergency/E04.mp3?v=1';
  window.HJ_CLIPS = M;
})();
