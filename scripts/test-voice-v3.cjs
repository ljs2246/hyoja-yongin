// [목소리 v3] 피트·제미나이 1회차 보완 시험 — 가상 비동기 음성 엔진(실제 휴대폰 목소리·외부 호출 없음)
// 가상 엔진은 문장마다 30ms 뒤 끝남 알림을 보내고, 멈추기(cancel) 뒤에도 일부러 늦은 끝남 알림을 보낸다(안드로이드 크롬과 비슷한 경우).
const assert = require('assert');
const wait = ms => new Promise(r => setTimeout(r, ms));
function engine(voices) {
  const e = { said: [], active: 0, maxActive: 0, cur: [] };
  e.ss = {
    getVoices: () => voices, addEventListener() {},
    speak(u) {
      e.said.push(u.text); e.cur.push(u); e.active = e.cur.length; e.maxActive = Math.max(e.maxActive, e.active);
      u._t = setTimeout(() => { e.cur = e.cur.filter(x => x !== u); e.active = e.cur.length; u.onend && u.onend(); }, 30);
    },
    cancel() {
      const old = e.cur; e.cur = []; e.active = 0;
      old.forEach(u => { clearTimeout(u._t); setTimeout(() => u.onend && u.onend(), 5); });   // 늦게 오는 끝남 알림
    }
  };
  return e;
}
let prev = null;
function load(voices, store = {}) {
  if (prev) { try { prev.stop(); } catch (x) {} }   // 앞 시험의 읽기를 멈춰 다음 시험에 섞이지 않게
  const e = engine(voices);
  const ls = { getItem: k => k in store ? store[k] : null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
  const handlers = {};
  global.window = { localStorage: ls, speechSynthesis: e.ss, SpeechSynthesisUtterance: function (t) { this.text = t; }, addEventListener: (k, f) => { handlers[k] = f; } };
  global.localStorage = ls; global.speechSynthesis = e.ss; global.SpeechSynthesisUtterance = window.SpeechSynthesisUtterance;
  global.document = undefined;   // 묻는 상자는 화면이 없어 만들지 못함(시험에서는 묻기만 확인)
  delete require.cache[require.resolve('../voice.js')]; require('../voice.js');
  prev = window.hjVoice;
  return { V: window.hjVoice, e, store, fire: k => handlers[k] && handlers[k]() };
}
const net = { name: 'Korean Natural Online', voiceURI: 'ko-net', lang: 'ko-KR', localService: false };
const unk = { name: '한국어', voiceURI: 'ko-unk', lang: 'ko-KR' };   // localService 값이 없음(확인 안 됨)
const loc = { name: '삼성 한국어', voiceURI: 'ko-loc', lang: 'ko-KR', localService: true };
const T3 = '첫째 문장이에요. 둘째 문장이에요. 셋째 문장이에요.';
let fails = 0;
async function t(name, f) { try { await f(); console.log('통과', name); } catch (err) { fails++; console.log('실패', name, err.message); } }

(async () => {
  // ── P1-1 자동 원격 발화 0 ──
  for (const [nm, vs] of [['온라인만', [net]], ['빈 목록', []], ['localService 미확인', [unk]], ['영어 목소리만', [{ name: 'en', voiceURI: 'en', lang: 'en-US', localService: true }]]]) {
    await t('P1-1 ' + nm + ': 동의 전 자동 발화 0', async () => {
      const { V, e } = load(vs); const done = [];
      assert.equal(V.allowed(), false); V.play(T3, { done: ok => { done.push(ok); } });
      await wait(200); assert.equal(e.said.length, 0); assert.deepEqual(done, [], '묻는 동안은 끝남 알림 없음');
      V.stop(); V.stop(); await wait(50); assert.deepEqual(done, [false], '멈추면 끝남 알림 한 번(false)'); assert.equal(e.said.length, 0);
    });
  }
  await t('P1-1 목록 늦게 채워짐: 채워지기 전 0, 휴대폰 안 목소리가 생기면 읽음', async () => {
    const vs = []; const { V, e } = load(vs);
    V.play(T3); await wait(100); assert.equal(e.said.length, 0);
    vs.push(loc); assert.ok(V.play(T3)); await wait(900); assert.equal(e.said.length, 3);
  });
  await t('P1-1 고른 목소리가 사라지면 자동 원격으로 넘어가지 않음', async () => {
    const { V, e } = load([net], { 'hj-voice-uri': 'gone' }); V.play(T3); await wait(100); assert.equal(e.said.length, 0);
  });
  await t('P1-1 기본 목소리 동의 뒤에는 읽음 · 동의 거두면 다시 0', async () => {
    const { V, e, store } = load([], { 'hj-voice-default-ok': '1' }); assert.ok(V.play(T3)); await wait(900); assert.equal(e.said.length, 3);
    V.forgetDefault(); assert.ok(!('hj-voice-default-ok' in store)); const n = e.said.length; V.play(T3); await wait(300); assert.equal(e.said.length, n);
  });
  await t('P1-1 직접 고른 온라인 목소리는 그 목소리로 읽음', async () => {
    const { V, e } = load([net], { 'hj-voice-uri': 'ko-net' }); let used = null; e.ss.speak = u => { used = u.voice; }; V.play('하나예요.'); await wait(200); assert.equal(used && used.voiceURI, 'ko-net');
  });


  // ── v4 (피트 2회차) 가족 연락처(비공개)는 휴대폰 안 목소리로만 ──
  await t('v4 비공개: 기본 목소리 동의만 있으면 0', async () => {
    const { V, e } = load([], { 'hj-voice-default-ok': '1' }); assert.equal(V.play('엄마. 공 일 공.', { private: true }), false); await wait(300); assert.equal(e.said.length, 0);
  });
  await t('v4 비공개: 직접 고른 온라인 목소리로도 0', async () => {
    const { V, e } = load([net], { 'hj-voice-uri': 'ko-net' }); assert.equal(V.play('엄마. 공 일 공.', { private: true }), false); await wait(300); assert.equal(e.said.length, 0);
  });
  await t('v4 비공개: 휴대폰 안 목소리면 그 목소리를 정해서 읽음', async () => {
    const { V, e } = load([net, loc], { 'hj-voice-uri': 'ko-net' }); const used = []; const orig = e.ss.speak; e.ss.speak = u => { used.push(u.voice && u.voice.voiceURI); orig(u); };
    assert.ok(V.play('엄마예요. 아빠예요.', { private: true })); await wait(700); assert.deepEqual(used, ['ko-loc', 'ko-loc']);
  });
  await t('v4 비공개: 읽는 중 휴대폰 안 목소리가 사라지면 다음 문장 0', async () => {
    const vs = [loc]; const { V, e } = load(vs); let d = null; V.play('하나예요. 둘이에요. 셋이에요.', { private: true, done: ok => { d = ok; } });
    await wait(160); vs.length = 0; vs.push(net); await wait(600); assert.equal(e.said.length, 1); assert.equal(d, false);
  });
  await t('v4 공개: 읽는 중 읽을 근거가 없어지면 멈춤(온라인으로 넘어가지 않음)', async () => {
    const vs = [loc]; const { V, e } = load(vs); V.play(T3); await wait(160); vs.length = 0; vs.push(net); await wait(600); assert.equal(e.said.length, 1);
  });

  await t('v4 목소리를 정하지 못하면(지정 실패) 읽지 않음 — 동의 없음', async () => {
    const { V, e } = load([loc]); global.SpeechSynthesisUtterance = function (t) { this.text = t; Object.defineProperty(this, 'voice', { set() { throw new Error('x'); }, get() { return null; } }); };
    let d = null; V.play(T3, { done: ok => { d = ok; } }); await wait(300); assert.equal(e.said.length, 0); assert.equal(d, false);
    global.SpeechSynthesisUtterance = window.SpeechSynthesisUtterance;
  });
  // ── P1-2 멈춤 경쟁 ──
  await t('P1-2(a) 같은 단추 120ms 안에 시작→멈춤→시작: 첫 문장 1번만', async () => {
    const { V, e } = load([loc]); V.play(T3); await wait(40); V.stop(); V.play(T3); await wait(900);
    assert.deepEqual(e.said, ['첫째 문장이에요.', '둘째 문장이에요.', '셋째 문장이에요.']);
  });
  await t('P1-2(b) 시작 직후 화면 떠남(pagehide): 떠난 화면 문장 0', async () => {
    const { V, e, fire } = load([loc]); V.play(T3); await wait(40); fire('pagehide'); await wait(400); assert.equal(e.said.length, 0);
  });
  await t('P1-2(c) 문장 사이 쉼 동안 멈춤→다시 시작: 처음부터 한 번씩, 늦은 알림 무시', async () => {
    const { V, e } = load([loc]); V.play(T3, { gap: 100 }); await wait(170); assert.equal(e.said.length, 1);   // 첫 문장 끝, 쉬는 중
    V.stop(); V.play(T3, { gap: 100 }); await wait(700);
    assert.deepEqual(e.said, ['첫째 문장이에요.', '첫째 문장이에요.', '둘째 문장이에요.', '셋째 문장이에요.']);
  });
  await t('P1-2(d) 들어 보기 첫 문장 끝→화면 떠남: 둘째 문장 0', async () => {
    const { V, e, fire } = load([loc]); V.play(T3, { voice: loc, gap: 100 }); await wait(170); fire('pagehide'); await wait(400); assert.equal(e.said.length, 1);
  });
  // 화면 가려짐(visibilitychange) 멈춤은 문서가 있는 실제 브라우저 시험(e2e check_v3)에서 확인
  await t('P1-2 다른 읽기 시작(전체↔개별): 앞 읽기는 끝남 알림 1번(false), 뒤 읽기만 진행, 동시 발화 1개 이하', async () => {
    const { V, e } = load([loc]); const log = [];
    V.play(T3, { done: ok => log.push('A' + ok), gap: 50 }); await wait(160);
    V.play('다른 문장이에요. 또 다른 문장이에요.', { done: ok => log.push('B' + ok), gap: 50 }); await wait(500);
    assert.deepEqual(log, ['Afalse', 'Btrue']); assert.ok(e.maxActive <= 1, '동시 ' + e.maxActive);
    assert.ok(!e.said.slice(-2).includes('셋째 문장이에요.') && e.said.includes('또 다른 문장이에요.'));
  });
  await t('P1-2 늦은 오류 알림이 새 읽기를 끝내지 않음', async () => {
    const { V, e } = load([loc]); let old = null; const orig = e.ss.speak; e.ss.speak = u => { if (!old) old = u; orig(u); };
    V.play('옛 문장이에요.'); await wait(130); V.stop(); let done = null; V.play(T3, { done: ok => { done = ok; } });
    old.onerror && old.onerror({ error: 'interrupted' }); await wait(900); assert.equal(done, true); assert.equal(e.said.filter(x => x === '셋째 문장이에요.').length, 1);
  });
  await t('P1-2 오류면 멈추고 실패 알림 1번', async () => {
    const { V, e } = load([loc]); e.ss.speak = u => { e.said.push(u.text); setTimeout(() => u.onerror({ error: 'synthesis-failed' }), 10); };
    let n = 0, d = null; V.play(T3, { done: ok => { n++; d = ok; } }); await wait(300); assert.equal(e.said.length, 1); assert.equal(n, 1); assert.equal(d, false);
  });

  // ── P2-1 번호 ──
  await t('P2-1 전화번호 먼저, 따로 떨어진 긴급번호만 긴급 읽기', async () => {
    const { V } = load([loc]);
    assert.equal(V.text('가상 031-119-1234'), '가상 공 삼 일, 일 일 구, 일 이 삼 사');
    assert.equal(V.text('가상 031-112-5678'), '가상 공 삼 일, 일 일 이, 오 육 칠 팔');
    assert.equal(V.text('가상 02-129-0000'), '가상 공 이, 일 이 구, 공 공 공 공');
    assert.equal(V.text('응급은 119, 범죄는 112, 복지는 129'), '응급은 일일구, 범죄는 일일이, 복지는 일이구');
    assert.equal(V.text('대표 031-123-4567'), '대표 공 삼 일, 일 이 삼, 사 오 육 칠');
    assert.equal(V.text('1577-1122'), '일 오 칠 칠, 일 일 이 이');
    assert.equal(V.text('119에 전화'), '일일구 에 전화'.replace(' 에', '에'));
    assert.equal(V.text('🔊 119 (24시간)'), '일일구, 24시간');
    assert.equal(V.text('3월 15일'), '3월 15일');
  });
  // ── P2-3 응급 문장은 쉼 없이 ──
  await t('P2-3 긴급 문장은 처음 기다림·문장 사이 쉼 0', async () => {
    const { V, e } = load([loc]); const at = []; const orig = e.ss.speak; const t0 = Date.now(); e.ss.speak = u => { at.push(Date.now() - t0); orig(u); };
    V.play(['응급상황에는 바로 일일구로 전화하세요.', '보통 문장이에요.', '또 보통 문장이에요.'], { gap: 150 }); await wait(500);
    assert.ok(at[0] < 20, '처음 ' + at[0]); assert.ok(at[1] - at[0] < 60, '긴급 뒤 쉼 ' + (at[1] - at[0])); assert.ok(at[2] - at[1] >= 170, '보통 쉼 ' + (at[2] - at[1]));
  });
  // ── 문장 나누기(v2 유지) ──
  await t('문장 나누기·그림 글자 빼기', async () => {
    const { V } = load([loc]);
    assert.deepEqual(V.chunks('안녕하세요. 효자 용인이에요.'), ['안녕하세요.', '효자 용인이에요.']);
    const long = '가'.repeat(30) + ', ' + '나'.repeat(30) + ', ' + '다'.repeat(30);
    assert.ok(V.chunks(long).every(x => x.length <= 62) && V.chunks(long).length === 3);
    assert.equal(V.text('🔊 듣기 📞 전화'), '듣기 전화'); assert.equal(V.text('약국(무료) 안내'), '약국, 무료, 안내');
  });
  console.log(fails ? `목소리 v3 시험 실패 ${fails}건` : '목소리 v3 시험 전부 통과');
  process.exit(fails ? 1 : 0);
})();
