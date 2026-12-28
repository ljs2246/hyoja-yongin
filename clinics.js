/* 동네 병·의원 찾기 (시험 갈래 v7 — v7 = 피트 v06 P2-4 근본 보완: 공백·글자 수 규칙을 수집기와 한 기준으로, 무작위 대조 시험 0건 차이 / v6 = HJ-013 v05 피트 P2-3: 휴대폰 모양 검사를 수집기와 같게(전각 숫자·특수 공백) / v5 = HJ-013 v04 피트 P2-1(허용 종류를 hasOwnProperty로 정확히)·P2-2(출처 200자 제한 수집기와 같게)
   (이전 표기: 시험 갈래 v4, 2026-12-24, 작성: 클로드)
   - v4 = HJ-013 v03 피트 재검수 P1·P2 반영: 절전 뒤 경과 시간이 멈출 수 있어 화면 복귀·시계 어긋남 때 서버 시각을 다시 받고,
     받기 전·실패 때는 전화·진료시간을 숨김(119 안내는 그대로). 숨길 때 화면 읽기 이름표에서도 번호 제거.
     공개용 줄 검사 통일: 종류 필수·허용 목록, 부속(공백 무시)·번호 가림·보류 표시 줄이 있으면 자료 전체를 쓰지 않음.
     대표 결정 12-24 17:41: 0507·050 안심번호는 전화로 띄우지 않음(고정 규칙).
   - v3 = HJ-013 v02 피트 재검수 P1·P2·P3 반영: 휴대폰 시계 대신 자료를 받을 때의 서버 시각(Date 머리글)+경과 시간으로 판단,
     1분마다·화면 다시 볼 때 다시 판정해 오래되면 전화·시간을 함께 숨김, 서버 시각이 없으면 숨김.
     좌표 범위·출처·이름 길이 검사, 부속·번호 가림·같은 이름+주소 다른 코드는 보류 표시가 없어도 화면이 따로 뺌.
   - 자료: data/clinics.json (국립중앙의료원 전국 병·의원 찾기 서비스, 공공데이터포털)
   - 규칙(대표 결정 2026-12-24 10:00): 공식 대표번호만 · 날짜 표시 · 「가기 전에 전화로 다시 확인」
     · 자료 받은 날로부터 30일(한국 날짜)이 지나면 전화번호와 진료시간을 숨김 · 「지금 진료 중」은 표시하지 않음
   - v2 = HJ-013 v01 피트 P1~P5·제미나이 P1·P5 반영:
     P1 050 안심번호·모르는 모양은 전화 표시 안 함(수집기와 같은 규칙)
     P2 실제 달력 날짜·한국 시각·미래 날짜 검사, 30일째까지 표시/31일째 숨김, 전화 누르는 순간 다시 검사,
        진료시간은 00:00~23:59·시작<끝만(자정 넘김 표시 안 함)
     P3 자료 전체 엄격 검사 — 한 줄이라도 어긋나면 목록 전체를 쓰지 않음
     P4 진료과목은 공식 코드표 대조 전까지 화면에서 뺌
     P5 '보류' 표시가 있는 기관(부속의원·조산원·구급차·이름·주소 같은 다른 코드 등)은 보여 주지 않음
   - 화면에 넣는 글자는 모두 textContent(글자 그대로)로만 넣음 */
(function (root) {
  'use strict';
  var GU = ['처인구', '기흥구', '수지구'];
  var KINDS = [
    { key: 'clinic', label: '동네 의원', test: function (d) { return d === '의원'; } },
    { key: 'hospital', label: '병원', test: function (d) { return d === '병원' || d === '종합병원' || d === '요양병원'; } },
    { key: 'dental', label: '치과', test: function (d) { return d === '치과의원' || d === '치과병원'; } },
    { key: 'korean', label: '한의원', test: function (d) { return d === '한의원' || d === '한방병원'; } },
    { key: 'health', label: '보건소', test: function (d) { return d === '보건소' || d === '보건지소' || d === '보건진료소'; } }
  ];
  var PUBLIC = { '의원': 1, '병원': 1, '종합병원': 1, '요양병원': 1, '치과의원': 1, '치과병원': 1, '한의원': 1, '한방병원': 1, '보건소': 1, '보건지소': 1, '보건진료소': 1 };
  var DAYS = ['월', '화', '수', '목', '금', '토', '일', '공휴일'];
  var HOLD_DAYS = 30;
  var PAGE = 20;
  var TEL = /^0(?:2|[3-6][1-5]|70|80)-\d{3,4}-\d{4}$|^1[5-9]\d{2}-\d{4}$/;
  /* [v7 근본 보완] 수집기(파이썬)와 글자 규칙을 한 곳에서 같게: 공백 = 파이썬 str.isspace() 29글자 그대로, 글자 수 = 코드 포인트(이모지 1글자) */
  var WS = '[\t-\r\x1c-\x20\x85\xa0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]';
  function pyLen(v) { return Array.from(v).length; }
  function pyStrip(v) { return v.replace(new RegExp('^' + WS + '+|' + WS + '+$', 'g'), ''); }
  function noWs(v) { return v.replace(new RegExp(WS + '+', 'g'), ''); }
  var GU_RE = new RegExp('^경기도' + WS + '*용인시' + WS + '*(처인구|기흥구|수지구)(?=' + WS + '|,|\\(|$)');
  var HPID = /^[A-Z][0-9]{7}$/;
  var CTRL = /[\x00-\x1f\x7f]/;
  /* [v6 P2-3] 수집기 fetch_data._MOB_WIDE·_norm과 같은 규칙: NFKC로 전각 숫자 등을 바꾸고 특수 공백을 띄어쓰기로, 숫자는 유니코드 숫자 전체 */
  var MOB = /(?<![0-9])(?:\+?82\P{Nd}{0,4}0?|0)\P{Nd}{0,3}1[016789](?:\P{Nd}{0,3}\p{Nd}){7,8}(?![0-9])/u;
  var SP = /[\u00a0\u1680\u2000-\u200b\u202f\u205f\u3000\ufeff]/g;
  function norm(v) { return (v.normalize ? v.normalize('NFKC') : v).replace(SP, ' '); }
  var TIME = /^dutyTime[1-8][sc]$/;
  var ROWKEYS = /^(hpid|dutyName|dutyAddr|dutyDivNam|dutyTel1|wgs84Lat|wgs84Lon|dutyTime[1-8][sc]|보류)$/;
  var HOLD_NAME = new RegExp('부속' + WS + '*(의원|치과)|\\[번호 가림\\]');

  function isPublic(k) { return typeof k === 'string' && Object.prototype.hasOwnProperty.call(PUBLIC, k); }   // [v5 P2-1] 'constructor' 같은 이름이 통과하지 않게
  function guOf(addr) { var m = GU_RE.exec(addr || ''); return m ? m[1] : null; }

  /* 'YYYY-MM-DD HH:MM'(한국 시각)을 실제 달력 날짜로 읽음. 없는 날짜·24시 이상이면 null */
  function parseWhen(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(typeof s === 'string' ? s : '');
    if (!m) return null;
    var y = +m[1], mo = +m[2], d = +m[3], h = +m[4], mi = +m[5];
    if (h > 23 || mi > 59) return null;
    var dt = new Date(Date.UTC(y, mo - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
    return { day: Date.UTC(y, mo - 1, d) / 86400000, at: Date.UTC(y, mo - 1, d, h - 9, mi) };
  }

  /* 한국 날짜 기준 지난 날수. 읽을 수 없거나 미래(지금보다 뒤)면 null */
  function ageDays(when, now) {
    var p = parseWhen(when);
    if (!p || !now || isNaN(now.getTime())) return null;
    if (p.at > now.getTime() + 5 * 60000) return null;            // 자료 시각이 휴대폰 시각보다 앞서면(시계 이상) 믿지 않음
    var today = Math.floor((now.getTime() + 9 * 3600000) / 86400000);
    return today - p.day;
  }

  function fresh(when, now) { var a = ageDays(when, now); return a !== null && a >= 0 && a <= HOLD_DAYS; }

  /* 믿을 수 있는 지금 시각: 자료를 받을 때 서버가 알려 준 시각(Date 머리글) + 그 뒤 흐른 시간(휴대폰 시계를 되돌려도 영향 없음).
     서버 시각이 없거나 읽을 수 없으면 null → 전화·진료시간 숨김 */
  function trustedClock(dateHeader, perfNow) {
    var t = Date.parse(typeof dateHeader === 'string' ? dateHeader : '');
    if (!dateHeader || isNaN(t)) return null;
    var p0 = typeof perfNow === 'number' ? perfNow : 0;
    return function (perfLater) { return new Date(t + Math.max(0, (typeof perfLater === 'number' ? perfLater : p0) - p0)); };
  }

  function mins(t) {
    var m = /^(\d{2})(\d{2})$/.exec(typeof t === 'string' ? t : '');
    if (!m || +m[1] > 23 || +m[2] > 59) return null;
    return +m[1] * 60 + +m[2];
  }
  function fmt(t) { return t.slice(0, 2) + ':' + t.slice(2); }

  /* 요일별 진료시간 글줄. 값이 없거나 이상한 요일은 '등록 안 됨'(쉬는 날이라고 단정하지 않음) */
  function hours(r) {
    var out = [];
    for (var i = 1; i <= 8; i++) {
      var s = r['dutyTime' + i + 's'], c = r['dutyTime' + i + 'c'];
      var a = mins(s), b = mins(c);
      out.push({ day: DAYS[i - 1], text: (a !== null && b !== null && a < b) ? (fmt(s) + ' ~ ' + fmt(c)) : '등록 안 됨' });
    }
    return out;
  }

  /* [2026-12-29 시험판] 자료(data/clinics.json)는 그대로 두고 화면에서만 바로잡는 번호. 병원 공식 누리집으로 확인한 것만 넣음.
     메디필드한강병원: 자료 031-1551-0077 → 병원 누리집 대표전화 1551-0077 (https://www.hanganghospital.com/sub/about/tel_info.php, 2026-12-29 확인) */
  var TELFIX = { '메디필드한강병원|031-1551-0077': '1551-0077' };
  function phone(r) { var t = r && r.dutyTel1; if (typeof t === 'string' && r && Object.prototype.hasOwnProperty.call(TELFIX, r.dutyName + '|' + t)) t = TELFIX[r.dutyName + '|' + t]; return (typeof t === 'string' && TEL.test(t)) ? t : null; }

  /* 한 줄 검사(수집기 final_check와 같은 규칙) */
  function rowOk(r) {
    if (!r || typeof r !== 'object' || Array.isArray(r)) return false;
    var ks = Object.keys(r);
    for (var i = 0; i < ks.length; i++) {
      var k = ks[i], v = r[k];
      if (!ROWKEYS.test(k) || typeof v !== 'string' || CTRL.test(v)) return false;
      if (k !== 'wgs84Lat' && k !== 'wgs84Lon' && MOB.test(norm(v))) return false;
    }
    if (!HPID.test(r.hpid || '') || !r.dutyName || pyLen(r.dutyName) > 200 || !guOf(r.dutyAddr) || pyLen(r.dutyAddr) > 200) return false;
    if ('dutyTel1' in r && !TEL.test(r.dutyTel1)) return false;
    if (!isPublic(r.dutyDivNam) || HOLD_NAME.test(r.dutyName) || HOLD_NAME.test(r.dutyAddr) || '보류' in r) return false;   // [v4 P2] 공개용 파일에는 공개 대상만(수집기 public_ok와 같은 규칙)
    if (('wgs84Lat' in r) !== ('wgs84Lon' in r)) return false;
    if ('wgs84Lat' in r) {
      var la = +r.wgs84Lat, lo = +r.wgs84Lon;
      if (!/^[0-9]{2}\.[0-9]{1,15}$/.test(r.wgs84Lat) || !/^[0-9]{3}\.[0-9]{1,15}$/.test(r.wgs84Lon) || la < 33 || la > 39 || lo < 124 || lo > 132) return false;
    }
    for (var d = 1; d <= 8; d++) {
      var s = r['dutyTime' + d + 's'], c = r['dutyTime' + d + 'c'];
      if ((s === undefined) !== (c === undefined)) return false;
      if (s !== undefined && !(mins(s) !== null && mins(c) !== null && mins(s) < mins(c))) return false;
    }
    return true;
  }

  /* 자료 전체 검사: 맨 바깥 칸 4개만, 날짜 실재, 건수 일치, 모든 줄 통과, 기관 코드 겹침 없음 */
  function validData(d) {
    if (!d || typeof d !== 'object' || Array.isArray(d)) return false;
    var top = Object.keys(d).sort().join('|');
    if (top !== ['건수', '목록', '자료 받은 때', '출처'].sort().join('|')) return false;
    if (!parseWhen(d['자료 받은 때']) || typeof d['출처'] !== 'string' || !pyStrip(d['출처']) || pyLen(d['출처']) > 200) return false;
    var L = d['목록'];
    if (!Array.isArray(L) || L.length === 0 || d['건수'] !== L.length) return false;
    var seen = {};
    for (var i = 0; i < L.length; i++) {
      if (!rowOk(L[i]) || seen[L[i].hpid]) return false;
      seen[L[i].hpid] = 1;
    }
    return true;
  }

  function sortKey(n) { return n.replace(/^(\s*[(（][^)）]{0,20}[)）]\s*)+/, ''); }

  /* 이름+주소가 같은데 기관 코드가 다른 줄(공식 확인 전 보류) */
  function dupKeys(list) {
    var seen = {}, dup = {};
    list.forEach(function (r) {
      if (!r || typeof r.dutyName !== 'string' || typeof r.dutyAddr !== 'string') return;
      var k = noWs(r.dutyName) + '|' + noWs(r.dutyAddr);
      if (seen[k] && seen[k] !== r.hpid) dup[k] = 1; else seen[k] = r.hpid;
    });
    return dup;
  }

  /* 고르기: 구·종류·이름(띄어쓰기 무시). 보류 표시·공개 대상 밖 종류·부속·번호 가림·같은 이름+주소 다른 코드는 언제나 뺌 */
  function filter(list, opt) {
    var dup = dupKeys(list);
    var kind = null;
    for (var k = 0; k < KINDS.length; k++) if (KINDS[k].key === opt.kind) kind = KINDS[k];
    var q = (opt.q || '').replace(/\s+/g, '');
    return list.filter(function (r) {
      if (!r || typeof r.dutyName !== 'string' || typeof r.dutyAddr !== 'string') return false;
      if ('보류' in r || !isPublic(r.dutyDivNam) || HOLD_NAME.test(r.dutyName) || HOLD_NAME.test(r.dutyAddr)) return false;
      if (dup[noWs(r.dutyName) + '|' + noWs(r.dutyAddr)]) return false;
      var g = guOf(r.dutyAddr);
      if (!g || (opt.gu && g !== opt.gu)) return false;
      if (kind && !kind.test(r.dutyDivNam)) return false;
      if (q && r.dutyName.replace(/\s+/g, '').indexOf(q) < 0) return false;
      return true;
    }).sort(function (a, b) { var x = sortKey(a.dutyName), y = sortKey(b.dutyName); return x < y ? -1 : x > y ? 1 : 0; });
  }

  var api = { trustedClock: trustedClock, guOf: guOf, ageDays: ageDays, fresh: fresh, hours: hours, phone: phone, filter: filter,
    validData: validData, rowOk: rowOk, KINDS: KINDS, GU: GU, HOLD_DAYS: HOLD_DAYS };
  if (typeof module === 'object' && module.exports) { module.exports = api; return; }
  root.HJClinics = api;

  /* ---------- 화면 ---------- */
  function el(tag, css, text) { var e = document.createElement(tag); if (css) e.style.cssText = css; if (text != null) e.textContent = text; return e; }
  var BTN = 'min-height:56px;padding:8px 14px;border-radius:16px;border:2px solid #D9A066;background:#fff;color:#3B2314;font-family:inherit;font-size:20px;font-weight:700';
  var ON = 'background:#B8501A;color:#fff;border-color:#B8501A';
  var OFFICIAL = 'https://www.e-gen.or.kr';

  function failBox(box, text) {
    box.textContent = '';
    box.appendChild(el('div', 'font-size:20px;line-height:1.5;color:#5A3300;background:#FFE7B5;border-radius:14px;padding:12px', text));
    var a = el('a', 'min-height:56px;display:flex;align-items:center;justify-content:center;border-radius:16px;border:2px solid #B8501A;color:#B8501A;font-size:20px;font-weight:800;text-align:center;padding:6px 10px', '응급의료포털에서 병·의원 찾기 (새 창)');
    a.href = OFFICIAL; a.target = '_blank'; a.rel = 'noopener';
    box.appendChild(a);
    box.appendChild(el('div', 'font-size:19px;line-height:1.5;color:#6A4A33', '숨이 차거나 가슴이 아프면 이 화면 맨 위의 119 단추를 눌러 주세요.'));
  }

  function start() {
    var box = document.getElementById('hj-clinics');
    if (!box) return;
    var state = { gu: '', kind: 'clinic', q: '', shown: PAGE };
    var data = null, clock = null;
    var wall0 = 0, perf0 = 0, syncing = false;
    function now() { return clock ? clock(performance.now()) : null; }
    function mark() { wall0 = Date.now(); perf0 = performance.now(); }
    /* [v4 P1] 서버 시각 다시 받기: 받는 동안·실패 때는 clock 없음 → 전화·진료시간 숨김 */
    function resync(after) {
      if (syncing) return; syncing = true; clock = null; after();
      fetch('data/clinics.json?hjfresh=' + Date.now(), { method: 'HEAD', cache: 'no-store' }).then(function (r) {
        if (r.ok && r.headers.get('x-hj-src') !== 'cache') { clock = trustedClock(r.headers.get('date'), performance.now()); mark(); }
      }).catch(function () {}).then(function () { syncing = false; after(); });
    }
    /* 휴대폰 시계와 경과 시간이 1분 넘게 어긋나면(절전 등으로 경과 측정이 멈춤) 다시 받음 */
    function drift() { return Math.abs((Date.now() - wall0) - (performance.now() - perf0)) > 60000; }
    var msg = el('div', 'font-size:20px;line-height:1.5;color:#6A4A33', '병·의원 목록을 불러오고 있어요…');
    box.appendChild(msg);

    fetch('data/clinics.json?hjfresh=' + Date.now(), { cache: 'no-store' }).then(function (r) {
      if (!r.ok || r.headers.get('x-hj-src') === 'cache') throw 0;
      clock = trustedClock(r.headers.get('date'), performance.now()); mark();
      return r.json();
    }).then(function (d) {
      if (!validData(d)) throw 0;
      data = d; box.removeChild(msg); build();
    }).catch(function () {
      failBox(box, '지금은 병·의원 목록을 불러오지 못했어요. 공식 응급의료포털에서 찾아보실 수 있어요.');
    });

    function build() {
      var ok = !!now() && fresh(data['자료 받은 때'], now());
      box.appendChild(el('div', 'font-size:20px;line-height:1.5;font-weight:800;color:#5A3300;background:#FFE7B5;border-radius:14px;padding:12px',
        '병원이 공공기관에 알린 시간표예요. 실제 진료·휴진은 꼭 전화로 확인하세요.'));
      var form = el('form', 'display:flex;flex-direction:column;gap:12px;margin:0');
      form.setAttribute('role', 'search'); form.setAttribute('aria-label', '병·의원 고르기');
      form.onsubmit = function (e) { e.preventDefault(); };
      box.appendChild(form);
      var guRow = el('div', 'display:flex;flex-wrap:wrap;gap:8px');
      var kindRow = el('div', 'display:flex;flex-wrap:wrap;gap:8px');
      form.appendChild(el('div', 'font-size:20px;font-weight:700', '① 사는 곳'));
      [''].concat(GU).forEach(function (g) {
        var b = el('button', BTN, g || '용인 전체'); b.type = 'button';
        b.onclick = function () { state.gu = g; state.shown = PAGE; draw(); };
        b.dataset.gu = g; guRow.appendChild(b);
      });
      form.appendChild(guRow);
      form.appendChild(el('div', 'font-size:20px;font-weight:700', '② 어떤 곳'));
      KINDS.forEach(function (k) {
        var b = el('button', BTN, k.label); b.type = 'button';
        b.onclick = function () { state.kind = k.key; state.shown = PAGE; draw(); };
        b.dataset.kind = k.key; kindRow.appendChild(b);
      });
      form.appendChild(kindRow);
      var nameIn = el('input', 'min-height:56px;font-size:20px;font-family:inherit;border-radius:14px;border:2px solid #D9A066;padding:0 12px;box-sizing:border-box;width:100%');
      nameIn.type = 'search'; nameIn.placeholder = '병원 이름으로 찾기'; nameIn.setAttribute('aria-label', '병원 이름으로 찾기');
      nameIn.oninput = function () { state.q = nameIn.value; state.shown = PAGE; draw(); };
      form.appendChild(nameIn);
      var oldNote = el('div', 'font-size:20px;line-height:1.5;background:#FFE7B5;border-radius:14px;padding:12px;color:#5A3300',
        '자료를 받은 지 ' + HOLD_DAYS + '일이 넘었거나 날짜를 확인할 수 없어 전화번호와 진료시간은 숨겼어요. 이름과 주소만 보여 드려요.');
      oldNote.hidden = ok;
      box.appendChild(oldNote);
      function recheck() {                 // 1분마다·화면을 다시 볼 때 다시 판정 — 오래되면 전화·시간을 함께 숨김
        var o = !!now() && fresh(data['자료 받은 때'], now());
        if (o !== ok) { ok = o; oldNote.hidden = ok; draw(); }
      }
      setInterval(function () { if (drift()) resync(recheck); else recheck(); }, 60000);
      document.addEventListener('visibilitychange', function () { if (!document.hidden) resync(recheck); });   // [v4 P1] 복귀하면 늘 서버 시각 다시 받기
      root.addEventListener('pageshow', function (e) { if (e && e.persisted) resync(recheck); else recheck(); });
      var count = el('div', 'font-size:20px;font-weight:700;color:#3B2314');
      count.setAttribute('aria-live', 'polite');
      var list = el('div', 'display:flex;flex-direction:column;gap:14px');
      var more = el('button', BTN + ';width:100%', '더 보기'); more.type = 'button';
      more.onclick = function () { state.shown += PAGE; draw(); };
      box.appendChild(count); box.appendChild(list); box.appendChild(more);

      function draw() {
        Array.prototype.forEach.call(guRow.children, function (b) { b.style.cssText = BTN + (b.dataset.gu === state.gu ? ';' + ON : ''); b.setAttribute('aria-pressed', b.dataset.gu === state.gu); });
        Array.prototype.forEach.call(kindRow.children, function (b) { b.style.cssText = BTN + (b.dataset.kind === state.kind ? ';' + ON : ''); b.setAttribute('aria-pressed', b.dataset.kind === state.kind); });
        var found = filter(data['목록'], state);
        count.textContent = found.length + '곳을 찾았어요.';
        list.textContent = '';
        found.slice(0, state.shown).forEach(function (r) { list.appendChild(card(r, ok, data['자료 받은 때'], now)); });
        more.style.display = found.length > state.shown ? 'block' : 'none';
      }
      draw();
      box.appendChild(el('div', 'font-size:18px;line-height:1.5;color:#6A4A33;overflow-wrap:anywhere',
        '출처: 국립중앙의료원 「전국 병·의원 찾기 서비스」(공공데이터포털, 이용허락범위 제한 없음 — 포털 표기) · 자료 받은 때 ' + data['자료 받은 때'] +
        '. 효자가 병원에 직접 확인한 것이 아니에요. 진료시간과 쉬는 날은 바뀔 수 있으니 가기 전에 꼭 전화로 다시 확인해 주세요.'));
    }
  }

  function card(r, ok, when, now) {
    var c = el('div', 'background:#fff;border:2px solid #F3C48E;border-radius:18px;padding:14px;display:flex;flex-direction:column;gap:8px');
    c.appendChild(el('div', 'font-size:22px;font-weight:900;color:#3B2314;overflow-wrap:anywhere', r.dutyName));
    if (r.dutyDivNam) c.appendChild(el('div', 'font-size:18px;color:#8A4B1F', r.dutyDivNam));
    c.appendChild(el('div', 'font-size:19px;line-height:1.45;color:#3B2314;overflow-wrap:anywhere', r.dutyAddr));
    if (!ok) return c;
    var det = el('details', 'font-size:19px');
    det.appendChild(el('summary', 'min-height:44px;display:flex;align-items:center;font-weight:700;color:#B8501A;cursor:pointer', '등록된 진료시간 보기'));
    hours(r).forEach(function (h) { det.appendChild(el('div', 'padding:2px 0', h.day + '  ' + h.text)); });
    det.appendChild(el('div', 'font-size:17px;color:#6A4A33;padding-top:4px', '병원이 공공기관에 알린 시간이에요. 점심시간·휴진은 다를 수 있어요.'));
    c.appendChild(det);
    var tel = phone(r);
    if (tel) {
      var a = el('a', 'min-height:56px;display:flex;align-items:center;justify-content:center;border-radius:16px;background:#2E7D4F;color:#fff;font-size:21px;font-weight:800;text-align:center', '☎ 전화로 확인하기 ' + tel);
      a.href = 'tel:' + tel.replace(/-/g, '');
      a.setAttribute('aria-label', r.dutyName + ' 대표번호 ' + tel + ' 로 전화하기');
      a.addEventListener('click', function (e) {           // P2: 누르는 순간 날짜를 다시 확인(화면을 오래 열어 둔 경우)
        var n = now();
        if (!n || !fresh(when, n)) {
          e.preventDefault();
          a.removeAttribute('href');
          a.setAttribute('aria-label', r.dutyName + ' 전화번호는 자료가 오래되어 숨겼어요');   // [v4 P1] 화면 읽기에서도 번호 제거
          a.textContent = '자료가 오래되어 전화번호를 숨겼어요';
          a.style.background = '#8A8A8A';
        }
      });
      c.appendChild(a);
    } else {
      c.appendChild(el('div', 'font-size:18px;color:#6A4A33', '대표번호가 확인되지 않아 표시하지 않았어요.'));
    }
    return c;
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(typeof window !== 'undefined' ? window : this);
