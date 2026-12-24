/* 동네 병·의원 찾기 (시험 갈래 v1, 2026-12-24, 작성: 클로드)
   - 자료: data/clinics.json (국립중앙의료원 전국 병·의원 찾기 서비스, 공공데이터포털)
   - 규칙(대표 결정 2026-12-24 10:00): 공식 대표번호만 · 확인한 날 표시 · 「가기 전에 전화로 다시 확인」 안내
     · 확인한 날로부터 30일이 지나면 전화번호와 진료시간을 숨김 · 「지금 진료 중」은 표시하지 않음
   - 화면에 넣는 글자는 모두 textContent(글자 그대로)로만 넣음 */
(function (root) {
  'use strict';
  var GU = ['처인구', '기흥구', '수지구'];
  var KINDS = [
    { key: 'clinic', label: '동네 의원', test: function (d) { return d === '의원'; } },
    { key: 'hospital', label: '병원', test: function (d) { return d === '병원' || d === '종합병원' || d === '요양병원'; } },
    { key: 'dental', label: '치과', test: function (d) { return d === '치과의원' || d === '치과병원'; } },
    { key: 'korean', label: '한의원', test: function (d) { return d === '한의원' || d === '한방병원'; } },
    { key: 'health', label: '보건소', test: function (d) { return d === '보건소'; } }
  ];
  var DAYS = ['월', '화', '수', '목', '금', '토', '일', '공휴일'];
  var HOLD_DAYS = 30;
  var PAGE = 20;
  var TEL = /^0(?:2|[3-6][1-5]|70|80)-\d{3,4}-\d{4}$|^1[5-9]\d{2}-\d{4}$|^050[2-8]-\d{4}-\d{4}$/;
  var GU_RE = /^경기도\s*용인시\s*(처인구|기흥구|수지구)(?=\s|,|\(|$)/;

  function guOf(addr) { var m = GU_RE.exec(addr || ''); return m ? m[1] : null; }

  function parseWhen(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(s || '');
    if (!m) return null;
    return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4] - 9, +m[5]));   // 한국 시각
  }

  /* 확인한 날로부터 지난 날수(정수). 날짜를 못 읽으면 null → 전화·시간 숨김 */
  function ageDays(when, now) {
    var d = parseWhen(when);
    if (!d || !now) return null;
    return Math.floor((now.getTime() - d.getTime()) / 86400000);
  }

  function fresh(when, now) { var a = ageDays(when, now); return a !== null && a >= 0 && a <= HOLD_DAYS; }

  function hhmm(t) {
    var m = /^(\d{2})(\d{2})$/.exec(t || '');
    if (!m || +m[1] > 25 || +m[2] > 59) return null;
    return m[1] + ':' + m[2];
  }

  /* 요일별 진료시간 글줄. 값이 없는 요일은 '등록 안 됨'(쉬는 날이라고 단정하지 않음) */
  function hours(r) {
    var out = [];
    for (var i = 1; i <= 8; i++) {
      var s = hhmm(r['dutyTime' + i + 's']), c = hhmm(r['dutyTime' + i + 'c']);
      out.push({ day: DAYS[i - 1], text: (s && c) ? (s + ' ~ ' + c) : '등록 안 됨' });
    }
    return out;
  }

  /* 가나다순: 맨 앞 괄호 묶음((주)·(의)·(재) 등)은 빼고 비교 */
  function sortKey(n) { return n.replace(/^(\s*[(（][^)）]{0,20}[)）]\s*)+/, ''); }

  function phone(r) { var t = r && r.dutyTel1; return (typeof t === 'string' && TEL.test(t)) ? t : null; }

  /* 고르기: 구·종류·과목 코드·이름(띄어쓰기 무시) */
  function filter(list, opt) {
    var kind = null;
    for (var k = 0; k < KINDS.length; k++) if (KINDS[k].key === opt.kind) kind = KINDS[k];
    var q = (opt.q || '').replace(/\s+/g, '');
    return list.filter(function (r) {
      if (!r || typeof r.dutyName !== 'string' || typeof r.dutyAddr !== 'string') return false;
      var g = guOf(r.dutyAddr);
      if (!g || (opt.gu && g !== opt.gu)) return false;   // 용인 3개 구가 아니면 언제나 뺌
      if (kind && !kind.test(r.dutyDivNam)) return false;
      if (opt.dept && !(Array.isArray(r['과목']) && r['과목'].indexOf(opt.dept) >= 0)) return false;
      if (q && r.dutyName.replace(/\s+/g, '').indexOf(q) < 0) return false;
      return true;
    }).sort(function (a, b) { var x = sortKey(a.dutyName), y = sortKey(b.dutyName); return x < y ? -1 : x > y ? 1 : 0; });
  }

  /* 고른 종류에 실제로 있는 과목만, 많은 순 */
  function deptOptions(list, table, opt) {
    var cnt = {};
    filter(list, { gu: opt.gu, kind: opt.kind }).forEach(function (r) {
      (r['과목'] || []).forEach(function (c) { if (table[c]) cnt[c] = (cnt[c] || 0) + 1; });
    });
    return Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a] || (a < b ? -1 : 1); })
      .map(function (c) { return { code: c, name: table[c], n: cnt[c] }; });
  }

  function validData(d) {
    return d && Array.isArray(d['목록']) && typeof d['확인한 때'] === 'string' && d['건수'] === d['목록'].length &&
      d['과목표'] && typeof d['과목표'] === 'object';
  }

  var api = { guOf: guOf, ageDays: ageDays, fresh: fresh, hours: hours, phone: phone, filter: filter,
    deptOptions: deptOptions, validData: validData, KINDS: KINDS, GU: GU, HOLD_DAYS: HOLD_DAYS };
  if (typeof module === 'object' && module.exports) { module.exports = api; return; }
  root.HJClinics = api;

  /* ---------- 화면 ---------- */
  function el(tag, css, text) { var e = document.createElement(tag); if (css) e.style.cssText = css; if (text != null) e.textContent = text; return e; }
  var BTN = 'min-height:56px;padding:8px 14px;border-radius:16px;border:2px solid #D9A066;background:#fff;color:#3B2314;font-family:inherit;font-size:20px;font-weight:700';
  var ON = 'background:#B8501A;color:#fff;border-color:#B8501A';

  function start() {
    var box = document.getElementById('hj-clinics');
    if (!box) return;
    var state = { gu: '', kind: 'clinic', dept: '', q: '', shown: PAGE };
    var data = null, now = new Date();
    var msg = el('div', 'font-size:20px;line-height:1.5;color:#6A4A33', '병·의원 목록을 불러오고 있어요…');
    box.appendChild(msg);

    fetch('data/clinics.json?hjfresh=' + Date.now(), { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw 0; return r.json();
    }).then(function (d) {
      if (!validData(d)) throw 0;
      data = d; box.removeChild(msg); build();
    }).catch(function () {
      msg.textContent = '지금은 병·의원 목록을 불러오지 못했어요. 아래 「급할 때」 화면이나 119를 이용해 주세요.';
    });

    function build() {
      var ok = fresh(data['확인한 때'], now);
      var guRow = el('div', 'display:flex;flex-wrap:wrap;gap:8px');
      var kindRow = el('div', 'display:flex;flex-wrap:wrap;gap:8px');
      var deptSel = el('select', 'min-height:56px;font-size:20px;font-family:inherit;border-radius:14px;border:2px solid #D9A066;padding:0 10px;background:#fff;color:#3B2314;max-width:100%');
      deptSel.setAttribute('aria-label', '진료과목 고르기');
      var nameIn = el('input', 'min-height:56px;font-size:20px;font-family:inherit;border-radius:14px;border:2px solid #D9A066;padding:0 12px;box-sizing:border-box;width:100%');
      nameIn.type = 'search'; nameIn.placeholder = '병원 이름으로 찾기'; nameIn.setAttribute('aria-label', '병원 이름으로 찾기');
      var count = el('div', 'font-size:20px;font-weight:700;color:#3B2314');
      count.setAttribute('aria-live', 'polite');
      var list = el('div', 'display:flex;flex-direction:column;gap:14px');
      var more = el('button', BTN + ';width:100%', '더 보기');
      more.type = 'button';

      /* 고르는 단추들은 form 안에 둠 — 화면 공통 '듣기' 단추가 단추마다 붙지 않게(say.js가 form 안은 건너뜀) */
      var form = el('form', 'display:flex;flex-direction:column;gap:12px;margin:0');
      form.setAttribute('role', 'search'); form.setAttribute('aria-label', '병·의원 고르기');
      form.onsubmit = function (e) { e.preventDefault(); };
      box.appendChild(form);
      form.appendChild(el('div', 'font-size:20px;font-weight:700', '① 사는 곳'));
      [''].concat(GU).forEach(function (g) {
        var b = el('button', BTN, g || '용인 전체'); b.type = 'button';
        b.onclick = function () { state.gu = g; state.dept = ''; state.shown = PAGE; draw(); };
        b.dataset.gu = g; guRow.appendChild(b);
      });
      form.appendChild(guRow);
      form.appendChild(el('div', 'font-size:20px;font-weight:700', '② 어떤 곳'));
      KINDS.forEach(function (k) {
        var b = el('button', BTN, k.label); b.type = 'button';
        b.onclick = function () { state.kind = k.key; state.dept = ''; state.shown = PAGE; draw(); };
        b.dataset.kind = k.key; kindRow.appendChild(b);
      });
      form.appendChild(kindRow);
      var deptWrap = el('div', 'display:flex;flex-direction:column;gap:8px');
      deptWrap.appendChild(el('div', 'font-size:20px;font-weight:700', '③ 진료과목(고르지 않아도 돼요)'));
      deptWrap.appendChild(deptSel);
      form.appendChild(deptWrap);
      deptSel.onchange = function () { state.dept = deptSel.value; state.shown = PAGE; draw(); };
      form.appendChild(nameIn);
      nameIn.oninput = function () { state.q = nameIn.value; state.shown = PAGE; draw(); };
      if (!ok) {
        box.appendChild(el('div', 'font-size:20px;line-height:1.5;background:#FFE7B5;border-radius:14px;padding:12px;color:#5A3300',
          '자료를 확인한 지 ' + HOLD_DAYS + '일이 넘어 전화번호와 진료시간은 숨겼어요. 이름과 주소만 보여 드려요.'));
      }
      box.appendChild(count); box.appendChild(list); box.appendChild(more);
      more.onclick = function () { state.shown += PAGE; draw(); };

      function draw() {
        Array.prototype.forEach.call(guRow.children, function (b) { b.style.cssText = BTN + (b.dataset.gu === state.gu ? ';' + ON : ''); b.setAttribute('aria-pressed', b.dataset.gu === state.gu); });
        Array.prototype.forEach.call(kindRow.children, function (b) { b.style.cssText = BTN + (b.dataset.kind === state.kind ? ';' + ON : ''); b.setAttribute('aria-pressed', b.dataset.kind === state.kind); });
        var opts = deptOptions(data['목록'], data['과목표'], state);
        deptSel.textContent = '';
        var o0 = el('option', '', '모든 과목'); o0.value = ''; deptSel.appendChild(o0);
        opts.forEach(function (o) { var op = el('option', '', o.name + ' (' + o.n + '곳)'); op.value = o.code; deptSel.appendChild(op); });
        deptSel.value = state.dept;
        deptWrap.style.display = opts.length ? 'flex' : 'none';
        var found = filter(data['목록'], state);
        count.textContent = found.length + '곳을 찾았어요.';
        list.textContent = '';
        found.slice(0, state.shown).forEach(function (r) { list.appendChild(card(r, ok, data['과목표'])); });
        more.style.display = found.length > state.shown ? 'block' : 'none';
      }
      draw();
      var foot = el('div', 'font-size:18px;line-height:1.5;color:#6A4A33;overflow-wrap:anywhere',
        '출처: 국립중앙의료원 「전국 병·의원 찾기 서비스」(공공데이터포털) · 확인한 때 ' + data['확인한 때'] +
        '. 진료시간과 쉬는 날은 바뀔 수 있어요. 가기 전에 꼭 전화로 다시 확인해 주세요.');
      box.appendChild(foot);
    }
  }

  function card(r, ok, table) {
    var c = el('div', 'background:#fff;border:2px solid #F3C48E;border-radius:18px;padding:14px;display:flex;flex-direction:column;gap:8px');
    c.appendChild(el('div', 'font-size:22px;font-weight:900;color:#3B2314;overflow-wrap:anywhere', r.dutyName));
    var sub = [r.dutyDivNam].concat((r['과목'] || []).map(function (x) { return table[x]; }).filter(Boolean).slice(0, 4));
    c.appendChild(el('div', 'font-size:18px;color:#8A4B1F', sub.filter(Boolean).join(' · ')));
    c.appendChild(el('div', 'font-size:19px;line-height:1.45;color:#3B2314;overflow-wrap:anywhere', r.dutyAddr));
    if (ok) {
      var det = el('details', 'font-size:19px');
      var sm = el('summary', 'min-height:44px;display:flex;align-items:center;font-weight:700;color:#B8501A;cursor:pointer', '등록된 진료시간 보기');
      det.appendChild(sm);
      hours(r).forEach(function (h) { det.appendChild(el('div', 'padding:2px 0', h.day + '  ' + h.text)); });
      det.appendChild(el('div', 'font-size:17px;color:#6A4A33;padding-top:4px', '병원이 공공기관에 알린 시간이에요. 점심시간·휴진은 다를 수 있어요.'));
      c.appendChild(det);
      var tel = phone(r);
      if (tel) {
        var a = el('a', 'min-height:56px;display:flex;align-items:center;justify-content:center;border-radius:16px;background:#2E7D4F;color:#fff;font-size:21px;font-weight:800', '☎ 전화로 확인하기 ' + tel);
        a.href = 'tel:' + tel.replace(/-/g, '');
        a.setAttribute('aria-label', r.dutyName + ' 대표번호 ' + tel + ' 로 전화하기');
        c.appendChild(a);
      } else {
        c.appendChild(el('div', 'font-size:18px;color:#6A4A33', '대표번호가 확인되지 않아 표시하지 않았어요.'));
      }
    }
    return c;
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(typeof window !== 'undefined' ? window : this);
