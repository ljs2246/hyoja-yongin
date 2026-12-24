# 용인 일반 병·의원 자료 받기 (시험 갈래 전용 v2, 2026-12-24, 작성: 클로드)
# 출처: 국립중앙의료원 「전국 병·의원 찾기 서비스」(공공데이터포털 15000736, B552657/HsptlAsembySearchService)
# v2 = HJ-013 v01 피트 P1~P6 · 제미나이 P1~P7 반영 (대표 결정 12-24 16:00 「피트 권장안대로 진행해」)
#  - P1 대표전화: 숫자·줄표·공백·괄호만 있는 '단일 번호'만 구분 기호를 맞춤. 글자·팩스·여러 번호(~ , / 등)·휴대폰은 보류.
#        050X 안심번호는 공식 근거 확인 전까지 보류. 수집기·기준 파일·화면이 같은 규칙.
#  - P2 진료시간: 00:00~23:59, 시작 < 끝일 때만 그 요일을 남김(자정 넘김·24/25시는 보류). 보류 줄 수도 10% 기준에 셈.
#  - P3 저장 직전 최종 자료 전체를 다시 검사(허용 칸·모양·휴대폰 모양·기관 코드 겹침) — 어긋나면 저장 안 함.
#  - P4 진료과목: 공식 코드표 대조 전까지 받지 않음(과목 80개 조회 중단 → 호출 약 3~6번).
#  - P5 공개 대상 분리: 종류 허용 목록 밖(조산원·구급차 등)·회사 부속의원·이름+주소가 같은 다른 코드·번호 가림이 든 이름/주소는
#        '보류' 표시로 원본에 남기고 화면에서는 뺌. 이유별 건수를 상태 파일에 기록.
#  - P6 종료 번호: 0 저장 성공 / 1 보류·실패(자료 파일 그대로, 상태 파일만) / 2 복구 실패(사람 확인, 아무것도 올리지 않음).
# - 인증키는 환경변수 DATA_GO_KR_KEY 로만 읽고 출력하지 않는다(받기 함수는 fetch_data.py 것을 그대로 씀).
# - 결과(data/clinics.json, data/clinics_status.json)는 약국·응급 자료와 따로 저장한다.
import importlib.util, os, re, sys
from datetime import datetime

_spec = importlib.util.spec_from_file_location("fetch_data", os.path.join(os.path.dirname(os.path.abspath(__file__)), "fetch_data.py"))
fd = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(fd)

NAME = "clinic"
LIST_OP = "HsptlAsembySearchService/getHsptlMdcncListInfoInqire"
TIME_DAYS = range(1, 9)            # 1~7 월~일, 8 공휴일
CLINIC_FIELDS = {"hpid", "dutyName", "dutyAddr", "dutyDivNam", "dutyTel1", "wgs84Lat", "wgs84Lon"} | {
    f"dutyTime{d}{x}" for d in TIME_DAYS for x in "sc"}
SAVED_FIELDS = CLINIC_FIELDS | {"보류"}
MAX_ROW_DROP = 0.05                # 이상해서 뺀 줄이 5%를 넘으면 저장 안 함
MAX_FIELD_HOLD = 0.10              # 한 종류(전화·좌표·종류·진료시간 보류가 있는 줄)가 10% 넘으면 저장 안 함
MAX_PUBLIC_HOLD = 0.10             # 공개 제외(보류 표시) 줄이 10%를 넘으면 수집 이상으로 보고 저장 안 함
PUBLIC_KINDS = {"의원", "병원", "종합병원", "요양병원", "치과의원", "치과병원", "한의원", "한방병원", "보건소", "보건지소", "보건진료소"}
_DIV = re.compile(r"^[가-힣()A-Za-z ]{1,20}$")
_TEL_OK = fd._TEL                  # 지역번호·대표번호(15XX 등)만. 050X 안심번호는 보류(P1)
_TEL_RAW = re.compile(r"^[0-9\-() ]{8,20}$")   # 구분 기호를 맞춰도 되는 원문: ASCII 숫자·줄표·괄호·공백만
_SAFE_TEXT = re.compile(r"^[^\x00-\x1f\x7f]{1,200}$")
_HOLD_WORDS = ("부속의원", "부속 의원", "부속치과", "부속 치과")

fd.MIN_FIRST.setdefault(NAME, 800)        # 첫 기준 자료: 800곳 이상 (12-24 시험 1,295곳)
fd.MIN_GU_FIRST.setdefault(NAME, 150)     # 첫 기준 자료: 세 구 모두 150곳 이상 (시험 291·507·497)


def normalize_tel(v):
    """P1: 단일 대표번호의 구분 기호만 맞춤. 글자·여러 번호·휴대폰·050·모르는 모양은 None(보류)."""
    if not isinstance(v, str) or not _TEL_RAW.match(v):
        return None
    if v.count("(") > 1 or v.count(")") > 1:
        return None
    d = re.sub(r"[^0-9]", "", v)
    if d.startswith("01") or d.startswith("050"):
        return None
    if d.startswith("02") and len(d) in (9, 10):
        out = f"02-{d[2:-4]}-{d[-4:]}"
    elif re.match(r"^0(?:[3-6][1-5]|70|80)", d) and len(d) in (10, 11):
        out = f"{d[:3]}-{d[3:-4]}-{d[-4:]}"
    elif re.match(r"^1[5-9]", d) and len(d) == 8:
        out = f"{d[:4]}-{d[4:]}"
    else:
        return None
    return out if _TEL_OK.match(out) else None


def day_ok(s, c):
    """P2: 시작·끝 모두 00:00~23:59이고 시작 < 끝."""
    def mins(t):
        m = re.match(r"^([0-9]{2})([0-9]{2})$", t) if isinstance(t, str) else None
        if not m or int(m.group(1)) > 23 or int(m.group(2)) > 59:
            return None
        return int(m.group(1)) * 60 + int(m.group(2))
    a, b = mins(s), mins(c)
    return a is not None and b is not None and a < b


def fetch_gu():
    """세 구를 다 받아 (줄 목록, 구별 건수). 구마다 붙여 쓴 형식 먼저(시험 때 이 형식에서만 결과)."""
    rows, per = [], {}
    for gu in fd.GU:
        got = []
        for q1 in (f"용인시{gu}", f"용인시 {gu}"):
            got = fd.call(LIST_OP, {"Q0": "경기도", "Q1": q1})
            if got:
                break
        per[gu] = len(got)
        rows += got
    return rows, per


def clean_rows(rows):
    """허용 칸만 남기고 줄·칸 단위로 검사. (줄, 기록) — 기록에는 건수만(원래 값은 쓰지 않음)."""
    log = {"뺀 줄": {}, "보류 칸": {}, "고친 칸": {}}
    def add(part, key):
        log[part][key] = log[part].get(key, 0) + 1
    out = []
    for raw in fd.keep_fields(rows, CLINIC_FIELDS):
        r, bad = {}, False
        for k, v in raw.items():
            if not isinstance(v, str) or fd._CTRL.search(v):
                bad = True
                break
            r[k] = v.strip()
        if bad:
            add("뺀 줄", "글자가 아닌 값·조절 문자"); continue
        if not fd._SAFE_FORMAT["hpid"].match(r.get("hpid", "")):
            add("뺀 줄", "기관 코드 모양 다름"); continue
        if not r.get("dutyName") or not r.get("dutyAddr") or not _SAFE_TEXT.match(r["dutyName"]) or not _SAFE_TEXT.match(r["dutyAddr"]):
            add("뺀 줄", "이름·주소 없음 또는 너무 김"); continue
        if fd.gu_of(r["dutyAddr"]) is None:
            add("뺀 줄", "주소에서 용인시 구를 못 찾음"); continue
        if "dutyTel1" in r and not _TEL_OK.match(r["dutyTel1"]):
            fixed = normalize_tel(r["dutyTel1"])
            if fixed:
                r["dutyTel1"] = fixed; add("고친 칸", "대표전화 구분 기호")
            else:
                del r["dutyTel1"]; add("보류 칸", "대표전화")
        if "dutyDivNam" in r and not _DIV.match(r["dutyDivNam"]):
            del r["dutyDivNam"]; add("보류 칸", "종류")
        lat, lon = r.get("wgs84Lat"), r.get("wgs84Lon")
        ok_coord = (isinstance(lat, str) and isinstance(lon, str) and fd._COORD_LAT.match(lat) and fd._COORD_LON.match(lon)
                    and fd._LAT[0] <= float(lat) <= fd._LAT[1] and fd._LON[0] <= float(lon) <= fd._LON[1])
        if not ok_coord:
            if lat or lon:
                add("보류 칸", "좌표")
            r.pop("wgs84Lat", None); r.pop("wgs84Lon", None)
        time_held = False
        for d in TIME_DAYS:
            s, c = r.get(f"dutyTime{d}s"), r.get(f"dutyTime{d}c")
            if s is None and c is None:
                continue
            if not day_ok(s, c):
                r.pop(f"dutyTime{d}s", None); r.pop(f"dutyTime{d}c", None); time_held = True
        if time_held:
            add("보류 칸", "진료시간(줄)")
        out.append(r)
    return out, log


def mark_public(rows):
    """P5: 공개하지 않을 줄에 '보류' 이유를 붙임(원본은 남김). 이유별 건수를 돌려줌."""
    cnt = {}
    def hold(r, why):
        if "보류" not in r:
            r["보류"] = why
            cnt[why] = cnt.get(why, 0) + 1
    for r in rows:
        if r.get("dutyDivNam") not in PUBLIC_KINDS:
            hold(r, "종류가 공개 대상 아님")
        elif any(w in r["dutyName"] for w in _HOLD_WORDS):
            hold(r, "회사·기관 부속 의원(일반 이용 근거 미확인)")
        elif "[번호 가림]" in r["dutyName"] or "[번호 가림]" in r["dutyAddr"]:
            hold(r, "이름·주소에 번호 가림")
    by = {}
    for r in rows:
        by.setdefault((re.sub(r"\s+", "", r["dutyName"]), re.sub(r"\s+", "", r["dutyAddr"])), []).append(r)
    for group in by.values():
        if len({g["hpid"] for g in group}) > 1:
            for r in group:
                hold(r, "이름·주소가 같은 다른 기관 코드")
    return cnt


def final_check(rows):
    """P3: 저장 직전 최종 자료 전체 검사(기준 파일 읽을 때도 같은 검사). 어긋나면 RuntimeError."""
    seen = set()
    for r in rows:
        if not isinstance(r, dict) or set(r) - SAVED_FIELDS:
            raise RuntimeError("허용하지 않은 칸이 있어 저장하지 않습니다.")
        for k in ("hpid", "dutyName", "dutyAddr"):
            if not isinstance(r.get(k), str) or not r[k]:
                raise RuntimeError("필수 칸이 빠진 줄이 있어 저장하지 않습니다.")
        if any(not isinstance(v, str) or fd._CTRL.search(v) for v in r.values()):
            raise RuntimeError("글자가 아닌 값이 있어 저장하지 않습니다.")
        if not fd._SAFE_FORMAT["hpid"].match(r["hpid"]) or r["hpid"] in seen:
            raise RuntimeError("기관 코드 모양이 다르거나 겹쳐 저장하지 않습니다.")
        seen.add(r["hpid"])
        if fd.gu_of(r["dutyAddr"]) is None:
            raise RuntimeError("용인 3개 구 밖 주소가 있어 저장하지 않습니다.")
        if "dutyTel1" in r and not _TEL_OK.match(r["dutyTel1"]):
            raise RuntimeError("대표전화 모양이 달라 저장하지 않습니다.")
        if "dutyDivNam" in r and not _DIV.match(r["dutyDivNam"]):
            raise RuntimeError("종류 모양이 달라 저장하지 않습니다.")
        for d in TIME_DAYS:
            s, c = r.get(f"dutyTime{d}s"), r.get(f"dutyTime{d}c")
            if (s is None) != (c is None) or (s is not None and not day_ok(s, c)):
                raise RuntimeError("진료시간 모양이 달라 저장하지 않습니다.")
        if ("wgs84Lat" in r) != ("wgs84Lon" in r):
            raise RuntimeError("좌표가 한쪽만 있어 저장하지 않습니다.")
        if "wgs84Lat" in r and not (fd._COORD_LAT.match(r["wgs84Lat"]) and fd._COORD_LON.match(r["wgs84Lon"])):
            raise RuntimeError("좌표 모양이 달라 저장하지 않습니다.")
    if fd.leftover_mobile(rows):
        raise RuntimeError("휴대폰 번호로 보이는 값이 남아 저장하지 않습니다.")
    return rows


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
        raise RuntimeError(f"이상한 줄이 {dropped}건으로 많아 저장하지 않습니다. 사람 확인 필요.")
    for what, cnt in log["보류 칸"].items():
        if cnt > len(rows) * MAX_FIELD_HOLD:
            raise RuntimeError(f"'{what}' 보류가 {cnt}건으로 많아 저장하지 않습니다. 사람 확인 필요.")
    rows = fd.mask_mobile(rows)
    if fd.leftover_mobile(rows):
        raise RuntimeError("휴대폰 번호로 보이는 값이 남아 저장하지 않습니다.")
    n0 = len(rows)
    rows, dup = fd.dedupe(rows)
    if dup > n0 * fd.MAX_DUP_RATIO:
        raise RuntimeError(f"같은 기관이 {dup}건 겹쳐 수집 이상으로 보고 저장하지 않습니다.")
    held = mark_public(rows)
    if sum(held.values()) > len(rows) * MAX_PUBLIC_HOLD:
        raise RuntimeError(f"공개 제외 줄이 {sum(held.values())}건으로 많아 저장하지 않습니다. 사람 확인 필요.")
    final_check(rows)
    pub = [r for r in rows if "보류" not in r]
    status = {"상태": "수집 성공", "건수": len(rows), "공개 대상": len(pub), "구별": fd.gu_counts(rows),
              "공개 대상(구별)": fd.gu_counts(pub), "받은 건수(구별)": per_gu_raw,
              "뺀 줄": log["뺀 줄"], "보류 칸": log["보류 칸"], "고친 칸": log["고친 칸"], "공개 제외": held,
              "과목": "받지 않음(공식 코드표 대조 전)"}
    if dup:
        status["겹친 줄"] = dup
    data = {"자료 받은 때": now, "출처": "국립중앙의료원 전국 병·의원 찾기 서비스(공공데이터포털)",
            "건수": len(rows), "목록": rows}
    return data, status


def read_prev(path):
    """기준 파일 읽기 — 새 자료와 같은 검사(P1·P3). (자료, '없음'/'정상'/'손상'/'v1 형식')
    v1 형식(12-24 13:59 시험 자료, '확인한 때'·과목 칸)은 비교 기준으로 쓰지 않고 첫 기준 규칙(800곳·구별 150곳)을 적용."""
    if not os.path.exists(path):
        return {}, "없음"
    d = fd._read_json(path)
    if isinstance(d, dict) and "확인한 때" in d and "자료 받은 때" not in d:
        return {}, "v1 형식"
    try:
        L, n = d["목록"], d["건수"]
        if not isinstance(L, list) or not L or type(n) is not int or n != len(L):
            return {}, "손상"
        final_check([dict(r) for r in L])
    except Exception:
        return {}, "손상"
    return d, "정상"


def main(out=None):
    """종료 번호(P6): 0 저장 성공 / 1 보류·실패(자료 파일 그대로, 상태 파일만) / 2 복구 실패(사람 확인)."""
    out = out or fd.OUT
    os.makedirs(out, exist_ok=True)
    data_path, status_path = os.path.join(out, "clinics.json"), os.path.join(out, "clinics_status.json")
    now = datetime.now(fd.KST).strftime("%Y-%m-%d %H:%M")
    def fail(msg, extra=None):
        st = {"자료 받은 때": now, "상태": "실패", "반영": "아니오", "이유": msg[:200]}
        st.update(extra or {})
        try:
            fd.write_json_atomic(status_path, st)
        except Exception:
            pass
        print("병·의원 보류:", msg[:200])
        return 1
    if not fd.KEY:
        return fail("인증키(DATA_GO_KR_KEY)를 찾지 못함")
    pending_old = fd._read_json(status_path).get("급감대기") or {}
    try:
        data, status = build(now)
    except Exception as e:
        return fail(str(e))
    prev, state = read_prev(data_path)
    if state == "손상":
        return fail("이전 병·의원 자료 파일이 검사를 통과하지 못해 비교할 수 없어 저장하지 않습니다. 사람 확인 필요.", {"사람확인필요": [NAME]})
    held = fd.check_drop(NAME, data["목록"], prev.get("목록") or [], int(prev.get("건수") or 0), pending_old)
    if held:
        return fail(held[0], {"급감대기": {NAME: held[1]}} if held[1] else {"사람확인필요": [NAME]})
    status.update({"자료 받은 때": now, "반영": "예", "출처": data["출처"], "기준 파일": state})
    try:
        fd.write_bundle([(data_path, data), (status_path, status)])
    except Exception as e:
        if "복구 실패" in str(e):
            print("병·의원 복구 실패:", str(e)[:200])
            return 2
        return fail("저장 중 오류(바꾼 파일은 원래대로 되돌림)")
    print("병·의원 저장:", data["건수"], "곳 · 공개 대상", status["공개 대상"], "곳", status["구별"])
    return 0


if __name__ == "__main__":
    sys.exit(main())
