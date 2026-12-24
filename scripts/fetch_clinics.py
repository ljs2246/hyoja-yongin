# 용인 일반 병·의원 자료 받기 (시험 갈래 전용 v1, 2026-12-24, 작성: 클로드)
# 출처: 국립중앙의료원 「전국 병·의원 찾기 서비스」(공공데이터포털, B552657/HsptlAsembySearchService)
# - 인증키는 환경변수 DATA_GO_KR_KEY 로만 읽고 출력하지 않는다(받기 함수는 fetch_data.py 것을 그대로 씀).
# - 약국 받기(HJ-009)의 안전장치를 재사용: 허용 칸만 · 휴대폰 번호 가림 · 남으면 저장 안 함 · 건수 급감 차단 · 한 묶음 저장.
# - 병·의원은 1,300곳 가까이라, 한 곳의 이상한 값 때문에 전체를 버리지 않고 그 칸만 '보류'(삭제)한다.
#   다만 보류된 줄·칸이 많으면(수집 이상 의심) 저장하지 않는다.
# - 자유 서술 칸(기타 안내·병원 소개·약도)은 받지 않는다(시험에서 휴대폰 번호 모양 1건 확인).
# - 진료과목은 과목 코드(QD)로 거른 목록을 모아 붙이고, 코드 이름은 같은 서비스의 상세 조회(진료과목 칸)로 매번 대조해
#   하나로 확정된 코드만 쓴다(확정 안 된 코드는 버림).
# - 이 파일과 결과(data/clinics.json, data/clinics_status.json)는 약국·응급 자료와 따로 저장한다(서로 영향 없음).
import importlib.util, json, os, re, sys
from datetime import datetime

_spec = importlib.util.spec_from_file_location("fetch_data", os.path.join(os.path.dirname(os.path.abspath(__file__)), "fetch_data.py"))
fd = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(fd)

NAME = "clinic"
LIST_OP = "HsptlAsembySearchService/getHsptlMdcncListInfoInqire"
INFO_OP = "HsptlAsembySearchService/getHsptlBassInfoInqire"
DEPT_CODES = [f"D{i:03d}" for i in range(1, 81)]   # v1-2: 치과·한방 과목(D035~D056 확인)까지 넓힘. 건수 0인 코드는 건너뜀
SAMPLES_PER_CODE = 5
TIME_DAYS = range(1, 9)            # 1~7 월~일, 8 공휴일
CLINIC_FIELDS = {"hpid", "dutyName", "dutyAddr", "dutyDivNam", "dutyTel1", "wgs84Lat", "wgs84Lon"} | {
    f"dutyTime{d}{x}" for d in TIME_DAYS for x in "sc"}
MAX_ROW_DROP = 0.05                # 이상해서 뺀 줄이 5%를 넘으면 저장 안 함
MAX_FIELD_HOLD = 0.10              # 한 종류의 칸(전화·좌표·종류)이 10% 넘게 보류되면 저장 안 함
MAX_DEPT_HOLD = 0.34               # 과목 코드의 1/3 넘게 이름을 확정 못 하면 과목 자료는 저장 안 함
_DIV = re.compile(r"^[가-힣()A-Za-z ]{1,20}$")
_TEL_OK = re.compile(fd._TEL.pattern + r"|^050[2-8]-\d{4}-\d{4}$")   # v1-2: 050X 안심번호(병원이 등록한 대표번호)도 허용


def normalize_tel(v):
    """[v1-2] 대표전화 모양 맞추기: 숫자만 붙어 있거나 괄호·겹친 줄표·'~9'(여러 회선)로 적힌 번호를 표준 모양으로.
    휴대폰(01X)은 절대 고치지 않고 None. 고칠 수 없으면 None."""
    t = v.split("~")[0]
    d = re.sub(r"[^0-9]", "", t)
    if d.startswith("01"):
        return None
    if d.startswith("02") and len(d) in (9, 10):
        out = f"02-{d[2:-4]}-{d[-4:]}"
    elif re.match(r"^050[2-8]", d) and len(d) == 12:
        out = f"{d[:4]}-{d[4:8]}-{d[8:]}"
    elif re.match(r"^0(?:[3-6][1-5]|70|80)", d) and len(d) in (10, 11):
        out = f"{d[:3]}-{d[3:-4]}-{d[-4:]}"
    elif re.match(r"^1[5-9]", d) and len(d) == 8:
        out = f"{d[:4]}-{d[4:]}"
    else:
        return None
    return out if _TEL_OK.match(out) else None


_SAFE_TEXT = re.compile(r"^[^\x00-\x1f\x7f]{1,200}$")

fd.MIN_FIRST.setdefault(NAME, 800)        # 첫 기준 자료: 800곳 이상 (12-24 시험 1,295곳)
fd.MIN_GU_FIRST.setdefault(NAME, 150)     # 첫 기준 자료: 세 구 모두 150곳 이상 (시험 291·507·497)


_Q1 = {}   # [v1-5] 구마다 결과가 나온 검색어 형식을 기억 — 과목 조회 때 빈 결과로 두 번 부르지 않게


def fetch_gu(params=None):
    """세 구를 다 받아 (줄 목록, 구별 건수). 구마다 띄어쓰기 두 형식을 시도(시험 때는 붙여 쓴 형식에서만 결과가 나옴).
    과목 조회(params 있음)는 기관 목록 때 결과가 나온 형식 하나만 씀."""
    rows, per = [], {}
    for gu in fd.GU:
        got = []
        forms = [_Q1[gu]] if (params and gu in _Q1) else [f"용인시{gu}", f"용인시 {gu}"]
        for q1 in forms:
            got = fd.call(LIST_OP, dict({"Q0": "경기도", "Q1": q1}, **(params or {})))
            if got:
                if not params:
                    _Q1[gu] = q1
                break
        per[gu] = len(got)
        rows += got
    return rows, per


def clean_rows(rows):
    """허용 칸만 남기고 줄·칸 단위로 검사. (깨끗한 줄, 기록) — 기록에는 건수만 남김(원래 값은 쓰지 않음)."""
    log = {"뺀 줄": {}, "보류 칸": {}}
    def drop(why):
        log["뺀 줄"][why] = log["뺀 줄"].get(why, 0) + 1
    def hold(what):
        log["보류 칸"][what] = log["보류 칸"].get(what, 0) + 1
    out = []
    for raw in fd.keep_fields(rows, CLINIC_FIELDS):
        r = {}
        bad = False
        for k, v in raw.items():
            if not isinstance(v, str) or fd._CTRL.search(v):
                bad = True
                break
            r[k] = v.strip()
        if bad:
            drop("글자가 아닌 값·조절 문자"); continue
        if not fd._SAFE_FORMAT["hpid"].match(r.get("hpid", "")):
            drop("기관 코드 모양 다름"); continue
        if not r.get("dutyName") or not r.get("dutyAddr") or not _SAFE_TEXT.match(r["dutyName"]) or not _SAFE_TEXT.match(r["dutyAddr"]):
            drop("이름·주소 없음 또는 너무 김"); continue
        if fd.gu_of(r["dutyAddr"]) is None:
            drop("주소에서 용인시 구를 못 찾음"); continue
        if "dutyTel1" in r and not _TEL_OK.match(r["dutyTel1"]):
            fixed = normalize_tel(r["dutyTel1"])
            if fixed:
                r["dutyTel1"] = fixed; log.setdefault("고친 칸", {}); log["고친 칸"]["대표전화 모양"] = log["고친 칸"].get("대표전화 모양", 0) + 1
            else:
                del r["dutyTel1"]; hold("대표전화")
        if "dutyDivNam" in r and not _DIV.match(r["dutyDivNam"]):
            del r["dutyDivNam"]; hold("종류")
        lat, lon = r.get("wgs84Lat"), r.get("wgs84Lon")
        ok_coord = (isinstance(lat, str) and isinstance(lon, str) and fd._COORD_LAT.match(lat) and fd._COORD_LON.match(lon)
                    and fd._LAT[0] <= float(lat) <= fd._LAT[1] and fd._LON[0] <= float(lon) <= fd._LON[1])
        if not ok_coord:
            if lat or lon:
                hold("좌표")
            r.pop("wgs84Lat", None); r.pop("wgs84Lon", None)
        for d in TIME_DAYS:
            s, c = r.get(f"dutyTime{d}s"), r.get(f"dutyTime{d}c")
            if s is None and c is None:
                continue
            good = True
            for t in (s, c):
                m = fd._TIME.match(t or "")
                if not m or int(m.group(1)) > 25 or int(m.group(2)) > 59:
                    good = False
            if not good:
                r.pop(f"dutyTime{d}s", None); r.pop(f"dutyTime{d}c", None); hold("진료시간(하루)")
        out.append(r)
    return out, log


def map_departments(dept_rows, info_lookup):
    """과목 코드 → 이름 확정. dept_rows: {코드: [hpid,...]}, info_lookup(hpid) → 진료과목 이름 목록.
    코드마다 과목 수가 적은 기관부터 최대 5곳의 상세 조회 과목 이름을 모아 '모두에 들어 있는 이름'을 구하고,
    다른 코드로 이미 확정된 이름을 빼서 하나만 남을 때만 확정한다. (확정 표, 확정 못 한 코드 목록)"""
    codes_of = {}
    for code, ids in dept_rows.items():
        for h in ids:
            codes_of.setdefault(h, set()).add(code)
    common = {}
    for code, ids in dept_rows.items():
        if not ids:
            continue
        pick = sorted(set(ids), key=lambda h: (len(codes_of.get(h, ())), h))[:SAMPLES_PER_CODE]
        sets = []
        for h in pick:
            names = info_lookup(h)
            if names:
                sets.append(set(names))
        if sets:
            common[code] = set.intersection(*sets)
    fixed = {}
    changed = True
    while changed:
        changed = False
        taken = set(fixed.values())
        for code, names in common.items():
            if code in fixed:
                continue
            left = names - taken
            if len(left) == 1:
                fixed[code] = next(iter(left))
                changed = True
    used = [c for c, ids in dept_rows.items() if ids]
    return fixed, sorted(c for c in used if c not in fixed)


def info_names(hpid):
    """상세 조회의 진료과목 칸(dgidIdName, 쉼표 구분)을 이름 목록으로. 실패하면 빈 목록."""
    try:
        items, _ = fd.call_page(INFO_OP, {"HPID": hpid}, 1)
    except Exception:
        return []
    if not items:
        return []
    names = [n.strip() for n in (items[0].get("dgidIdName") or "").split(",")]
    return [n for n in names if n and _SAFE_TEXT.match(n) and len(n) <= 20]


def build(now):
    """받기 → 검사 → (자료, 상태). 실패하면 RuntimeError."""
    try:
        rows, per_gu_raw = fetch_gu()
    except Exception as e:
        raise RuntimeError("기관 목록 받기 실패: " + str(e)[:120])
    if not rows:
        raise RuntimeError("0건")
    rows, log = clean_rows(rows)
    n_raw = sum(per_gu_raw.values())
    dropped = sum(log["뺀 줄"].values())
    if dropped > n_raw * MAX_ROW_DROP:
        fd_need = "이상한 줄이 {}건으로 많아 저장하지 않습니다. 사람 확인 필요.".format(dropped)
        raise RuntimeError(fd_need)
    for what, cnt in log["보류 칸"].items():
        if what != "진료시간(하루)" and cnt > len(rows) * MAX_FIELD_HOLD:
            raise RuntimeError(f"'{what}' 칸 보류가 {cnt}건으로 많아 저장하지 않습니다. 사람 확인 필요.")
    rows = fd.mask_mobile(rows)
    if fd.leftover_mobile(rows):
        raise RuntimeError("휴대폰 번호로 보이는 값이 남아 저장하지 않습니다.")
    n0 = len(rows)
    rows, dup = fd.dedupe(rows)
    if dup > n0 * fd.MAX_DUP_RATIO:
        raise RuntimeError(f"같은 기관이 {dup}건 겹쳐 수집 이상으로 보고 저장하지 않습니다.")
    # 진료과목
    dept_rows, dept_fail = {}, []
    for code in DEPT_CODES:
        fd.time.sleep(0.3)          # [v1-3] 호출 간격(240번 넘게 부르므로 한꺼번에 몰리지 않게)
        try:
            got, _ = fetch_gu({"QD": code})
        except Exception:
            dept_fail.append(code)  # [v1-4] 과목 하나 조회가 실패해도 기관 목록은 살림 — 그 과목만 빼고 기록
            continue
        dept_rows[code] = [g.get("hpid") for g in got if isinstance(g.get("hpid"), str)]
    table, unsure = map_departments(dept_rows, info_names)
    used = [c for c, ids in dept_rows.items() if ids]
    dept_ok = bool(used) and len(unsure) <= len(used) * MAX_DEPT_HOLD and len(dept_fail) <= len(DEPT_CODES) * MAX_DEPT_HOLD
    ids = {r["hpid"] for r in rows}
    if dept_ok:
        by = {}
        for code in table:
            for h in dept_rows[code]:
                if h in ids:
                    by.setdefault(h, set()).add(code)
        for r in rows:
            if r["hpid"] in by:
                r["과목"] = sorted(by[r["hpid"]])
    status = {"상태": "수집 성공", "건수": len(rows), "구별": fd.gu_counts(rows), "받은 건수(구별)": per_gu_raw,
              "뺀 줄": log["뺀 줄"], "보류 칸": log["보류 칸"], "고친 칸": log.get("고친 칸", {}),
              "과목": {"반영": "예" if dept_ok else "아니오", "확정 코드 수": len(table), "확정 못 한 코드": unsure, "조회 실패 코드": dept_fail}}
    if dup:
        status["겹친 줄"] = dup
    data = {"확인한 때": now, "출처": "국립중앙의료원 전국 병·의원 찾기 서비스(공공데이터포털)",
            "건수": len(rows), "과목표": table if dept_ok else {}, "목록": rows}
    return data, status


def main(out=None):
    out = out or fd.OUT
    os.makedirs(out, exist_ok=True)
    data_path, status_path = os.path.join(out, "clinics.json"), os.path.join(out, "clinics_status.json")
    now = datetime.now(fd.KST).strftime("%Y-%m-%d %H:%M")
    if not fd.KEY:
        fd.write_json_atomic(status_path, {"확인한 때": now, "상태": "실패", "반영": "아니오", "이유": "인증키(DATA_GO_KR_KEY)를 찾지 못함"})
        return 1
    pending_old = fd._read_json(status_path).get("급감대기") or {}
    try:
        data, status = build(now)
        prev_data, prev_state = fd._read_prev(data_path, CLINIC_FIELDS)
        if prev_state == "손상":
            raise RuntimeError("이전 병·의원 자료 파일이 검사를 통과하지 못해 비교할 수 없어 저장하지 않습니다. 사람 확인 필요.")
        held = fd.check_drop(NAME, data["목록"], prev_data.get("목록") or [], int(prev_data.get("건수") or 0), pending_old)
        if held:
            fail = {"확인한 때": now, "상태": "실패", "반영": "아니오", "이유": held[0][:200]}
            if held[1]:
                fail["급감대기"] = {NAME: held[1]}
            else:
                fail["사람확인필요"] = [NAME]
            fd.write_json_atomic(status_path, fail)
            print("병·의원 보류:", held[0][:200])
            return 1
        status.update({"확인한 때": now, "반영": "예", "출처": data["출처"]})
        fd.write_bundle([(data_path, data), (status_path, status)])
        print("병·의원 저장:", data["건수"], "곳", status["구별"])
        return 0
    except Exception as e:
        fail = {"확인한 때": now, "상태": "실패", "반영": "아니오", "이유": str(e)[:200]}
        try:
            fd.write_json_atomic(status_path, fail)
        except Exception:
            pass
        print("병·의원 실패:", str(e)[:200])
        return 1


if __name__ == "__main__":
    sys.exit(main())
