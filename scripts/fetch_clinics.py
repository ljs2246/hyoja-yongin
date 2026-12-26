# 용인 일반 병·의원 자료 받기 (시험 갈래 전용 v2, 2026-12-24, 작성: 클로드)
# [HJ-019 v4.1 2026-12-26] 피트 v4 보완 P1(예약 한 번만·Actions 안에서만)·P2(한국시각 자정 넘으면 중단)
# [HJ-019 v4 2026-12-26] 피트 v04 지적 2건: ① 예약 먼저(부르기 전에 호출 수를 저장·main 반영) ② 호출 기록 별도 파일·엄격 검사(없음·빈 파일·없는 날짜 거부)
# 출처: 국립중앙의료원 「전국 병·의원 찾기 서비스」(공공데이터포털 15000736, B552657/HsptlAsembySearchService)
# v5 = HJ-013 v04 피트 P2-2: 기준 파일 출처 200자 넘으면 손상(화면 validData와 같게)
# v4 = HJ-013 v03 피트 재검수 P2 반영(아래 [v4]): 없는 날짜 거부·부속 판단을 공백 무시 정규식으로·공개 대상 검사(public_ok)를 화면과 같게
#      + 대표 결정 12-24 17:41 「반영해」: 0507·050 안심번호는 전화로 띄우지 않음(고정 규칙, 공식 확인 안건 닫음)
# v3 = HJ-013 v02 피트 재검수 P1~P5 반영(아래 [v3] 표시) · v2 = HJ-013 v01 피트 P1~P6 · 제미나이 P1~P7 반영 (대표 결정 12-24 16:00 「피트 권장안대로 진행해」)
#  - P1 대표전화: 숫자·줄표·공백·괄호만 있는 '단일 번호'만 구분 기호를 맞춤. 글자·팩스·여러 번호(~ , / 등)·휴대폰은 보류.
#        050X 안심번호는 전화로 띄우지 않음(대표 결정 12-24 17:41 고정 규칙). 수집기·기준 파일·화면이 같은 규칙.
#  - P2 진료시간: 00:00~23:59, 시작 < 끝일 때만 그 요일을 남김(자정 넘김·24/25시는 보류). 보류 줄 수도 10% 기준에 셈.
#  - P3 저장 직전 최종 자료 전체를 다시 검사(허용 칸·모양·휴대폰 모양·기관 코드 겹침) — 어긋나면 저장 안 함.
#  - P4 진료과목: 공식 코드표 대조 전까지 받지 않음(과목 80개 조회 중단 → 호출 약 3~6번).
#  - P5 공개 대상 분리: 종류 허용 목록 밖(조산원·구급차 등)·회사 부속의원·이름+주소가 같은 다른 코드·번호 가림이 든 이름/주소는
#        '보류' 표시로 원본에 남기고 화면에서는 뺌. 이유별 건수를 상태 파일에 기록.
#  - P6 종료 번호: 0 저장 성공 / 1 보류·실패(자료 파일 그대로, 상태 파일만) / 2 복구 실패(사람 확인, 아무것도 올리지 않음).
# - 인증키는 환경변수 DATA_GO_KR_KEY 로만 읽고 출력하지 않는다(받기 함수는 fetch_data.py 것을 그대로 씀).
# - 결과(data/clinics.json, data/clinics_status.json)는 약국·응급 자료와 따로 저장한다.
import importlib.util, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request
import xml.etree.ElementTree as ET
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
# [v3 P2] ASCII 숫자만(파이썬 \\d는 전각 숫자도 받으므로 [0-9]와 re.ASCII 사용). 지역번호·대표번호(15XX 등)만, 050X 안심번호는 보류
_TEL_OK = re.compile(r"^0(?:2|[3-6][1-5]|70|80)-[0-9]{3,4}-[0-9]{4}$|^1[5-9][0-9]{2}-[0-9]{4}$", re.ASCII)
# [v3 P2] 구분 기호를 맞춰도 되는 원문 모양: (031)333-4444 · 031)333-4444 · 031-333-4444 · 031--333-4444 · 031 333 4444 · 숫자만 · 1588-1234
_TEL_RAW = re.compile(r"^(?:\(0[0-9]{1,2}\)|0[0-9]{1,2}\)?)[ -]*[0-9]{3,4}[ -]*[0-9]{4}$|^0[0-9]{8,10}$|^1[5-9][0-9]{2}[ -]?[0-9]{4}$", re.ASCII)
_COORD_LAT = re.compile(r"^[0-9]{2}\.[0-9]{1,15}$", re.ASCII)
_COORD_LON = re.compile(r"^[0-9]{3}\.[0-9]{1,15}$", re.ASCII)
_SAFE_TEXT = re.compile(r"^[^\x00-\x1f\x7f]{1,200}$")
_HOLD_RE = re.compile(r"부속\s*(?:의원|치과)")   # [v4 P2] 공백 여러 개도 같게(화면 HOLD_NAME과 같은 규칙)
_WHEN_RE = re.compile(r"^[0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}$", re.ASCII)


def when_ok(v):
    """[v4 P2] 'YYYY-MM-DD HH:MM' 실제 달력 날짜·24시 미만만 (화면 parseWhen과 같은 규칙)."""
    if not isinstance(v, str) or not _WHEN_RE.fullmatch(v):
        return False
    try:
        datetime.strptime(v, "%Y-%m-%d %H:%M")
        return True
    except ValueError:
        return False


def public_ok(r):
    """[v4 P2] 공개용 줄 검사(화면 filter·validData와 같은 규칙): 허용 종류·부속·번호 가림·보류 표시 없음."""
    return ("보류" not in r and r.get("dutyDivNam") in PUBLIC_KINDS
            and not _HOLD_RE.search(r.get("dutyName", "")) and not _HOLD_RE.search(r.get("dutyAddr", ""))
            and "[번호 가림]" not in r.get("dutyName", "") and "[번호 가림]" not in r.get("dutyAddr", ""))

fd.MIN_FIRST.setdefault(NAME, 800)        # 첫 기준 자료: 800곳 이상 (12-24 시험 1,295곳)
fd.MIN_GU_FIRST.setdefault(NAME, 150)     # 첫 기준 자료: 세 구 모두 150곳 이상 (시험 291·507·497)


def normalize_tel(v):
    """P1: 단일 대표번호의 구분 기호만 맞춤. 글자·여러 번호·휴대폰·050·모르는 모양은 None(보류)."""
    if not isinstance(v, str) or not _TEL_RAW.fullmatch(v):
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
        m = re.fullmatch(r"([0-9]{2})([0-9]{2})", t, re.ASCII) if isinstance(t, str) else None
        if not m or int(m.group(1)) > 23 or int(m.group(2)) > 59:
            return None
        return int(m.group(1)) * 60 + int(m.group(2))
    a, b = mins(s), mins(c)
    return a is not None and b is not None and a < b


class ApiError(RuntimeError):
    """[v3 P4] 공공데이터 요청 실패 — 종류만 담음(주소·인증키는 담지 않음)."""
    def __init__(self, kind, detail=""):
        super().__init__(f"공공데이터 요청 실패({kind}{(': ' + detail) if detail else ''})")
        self.kind = kind


NO_RETRY_HTTP = {401, 403, 429}
NO_RETRY_CODES = {"20", "22", "30", "31", "32", "33"}   # 등록 안 됨·한도 초과·키 오류 등(포털 공통 오류 코드) — 다시 부르지 않음
CALLS = {"n": 0}
RES_DAY = {"day": ""}               # [HJ-019 v4.1 · 피트 v4 P2] 이번 실행 예약의 날짜(한국시각). 날짜가 바뀌면 더 부르지 않음


def kst_today():
    """한국시각(고정 +09:00, fd.KST) 오늘 날짜 — 실행 기계의 시간대(UTC)에 기대지 않음."""
    return datetime.now(fd.KST).strftime("%Y-%m-%d")
MAX_CALLS = 40                    # [v3 P4] 한 번 실행에 최대 호출 수(정상은 구마다 2~3쪽 × 3구 ≈ 9번)
DAILY_MAX = 120                   # [HJ-019 v2 · 피트 보완] 하루(한국시각) 전체 호출 상한 — 손 실행·다시 실행 포함. 한 번 실행 상한(40)이 남아 있을 때만 시작(공식 하루 한도는 미확인이라 보수적으로)


def page(params, n):
    """[v3 P4] 한 쪽 받기. HTTP 상태·결과 코드로 실패 종류를 나눠 기록, 인증·한도 오류는 다시 시도하지 않음."""
    q = {"serviceKey": fd.KEY, "pageNo": str(n), "numOfRows": "200"}
    q.update(params)
    url = f"{fd.BASE}/{LIST_OP}?" + urllib.parse.urlencode(q, safe=":/")
    last = ApiError("알 수 없음")
    for attempt in range(3):
        if CALLS["n"] >= MAX_CALLS:
            raise ApiError("호출 상한", str(MAX_CALLS))
        if not RES_DAY["day"] or kst_today() != RES_DAY["day"]:
            raise ApiError("예약 날짜 지남")       # [v4.1 P2] 한국시각 자정이 지나면 전날 예약으로 더 부르지 않음
        CALLS["n"] += 1
        try:
            with urllib.request.urlopen(url, timeout=30) as r:
                body = r.read()
            root = ET.fromstring(body)
            code = (root.findtext(".//resultCode") or root.findtext(".//returnReasonCode") or "").strip()
            if code not in ("00", ""):
                e = ApiError("결과코드", code[:4])
                if code in NO_RETRY_CODES:
                    raise e
                last = e
            else:
                items = [{c.tag: (c.text or "").strip() for c in it} for it in root.iter("item")]
                t = root.findtext(".//totalCount")
                return items, (int(t) if t and t.strip().isdigit() else None)
        except ApiError:
            raise
        except urllib.error.HTTPError as e:
            last = ApiError("HTTP", str(e.code))
            if e.code in NO_RETRY_HTTP:
                raise last
        except urllib.error.URLError:
            last = ApiError("연결")
        except ET.ParseError:
            last = ApiError("응답 모양")
        except Exception as e:
            last = ApiError(type(e).__name__)
        time.sleep(3)
    raise last


def call(params):
    """여러 쪽을 모두 받음(건수 일치·같은 쪽 반복 검사는 fetch_data.call과 같은 규칙)."""
    rows, total, prev = [], None, None
    for n in range(1, 31):
        items, t = page(params, n)
        if n == 1:
            total = t
        elif t != total:
            raise ApiError("건수 바뀜")
        if items and items == prev:
            raise ApiError("같은 쪽 반복")
        rows.extend(items)
        if total is not None:
            if len(rows) == total:
                return rows
            if not items or len(rows) > total:
                raise ApiError("건수 불일치")
        elif len(items) < 200:
            return rows
        prev = items
    raise ApiError("쪽 상한")


def fetch_gu():
    """세 구를 다 받아 (줄 목록, 구별 건수). 구마다 붙여 쓴 형식 먼저(시험 때 이 형식에서만 결과)."""
    rows, per = [], {}
    for gu in fd.GU:
        got = []
        for q1 in (f"용인시{gu}", f"용인시 {gu}"):
            got = call({"Q0": "경기도", "Q1": q1})
            if got:
                break
        per[gu] = len(got)
        for r in got:                       # [v3 P3] 구별 요청의 응답 지역 일치 검사
            r["__q"] = gu
        rows += got
    return rows, per


def clean_rows(rows):
    """허용 칸만 남기고 줄·칸 단위로 검사. (줄, 기록) — 기록에는 건수만(원래 값은 쓰지 않음)."""
    log = {"뺀 줄": {}, "보류 칸": {}, "고친 칸": {}}
    def add(part, key):
        log[part][key] = log[part].get(key, 0) + 1
    out = []
    for raw0 in rows:
        raw = {k: v for k, v in raw0.items() if k in CLINIC_FIELDS}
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
        if raw0.get("__q") and fd.gu_of(r["dutyAddr"]) != raw0["__q"]:
            add("뺀 줄", "요청한 구와 주소의 구가 다름"); continue
        if "dutyTel1" in r and not _TEL_OK.match(r["dutyTel1"]):
            fixed = normalize_tel(r["dutyTel1"])
            if fixed:
                r["dutyTel1"] = fixed; add("고친 칸", "대표전화 구분 기호")
            else:
                del r["dutyTel1"]; add("보류 칸", "대표전화")
        if "dutyDivNam" in r and not _DIV.match(r["dutyDivNam"]):
            del r["dutyDivNam"]; add("보류 칸", "종류")
        lat, lon = r.get("wgs84Lat"), r.get("wgs84Lon")
        ok_coord = (isinstance(lat, str) and isinstance(lon, str) and _COORD_LAT.fullmatch(lat) and _COORD_LON.fullmatch(lon)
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


def merge_same_code(rows):
    """[v3 P3] 같은 기관 코드: 내용이 같으면 하나만, 다르면 하나만 남기고 '보류'(어느 쪽이 맞는지 모름). (줄, 같은 것 수, 다른 것 수)"""
    by, order = {}, []
    for r in rows:
        if r["hpid"] not in by:
            by[r["hpid"]] = r; order.append(r["hpid"]); continue
        if by[r["hpid"]] != r:
            by[r["hpid"]].setdefault("보류", "같은 기관 코드에 다른 정보")
    same = len(rows) - len(order)
    diff = sum(1 for h in order if by[h].get("보류") == "같은 기관 코드에 다른 정보")
    return [by[h] for h in order], same, diff


def mark_public(rows):
    """P5: 공개하지 않을 줄에 '보류' 이유를 붙임(원본은 남김). 이유별 건수를 돌려줌."""
    cnt = {}
    for r in rows:                         # merge_same_code가 이미 붙인 보류도 셈
        if "보류" in r:
            cnt[r["보류"]] = cnt.get(r["보류"], 0) + 1
    def hold(r, why):
        if "보류" not in r:
            r["보류"] = why
            cnt[why] = cnt.get(why, 0) + 1
    for r in rows:
        if r.get("dutyDivNam") not in PUBLIC_KINDS:
            hold(r, "종류가 공개 대상 아님")
        elif _HOLD_RE.search(r["dutyName"]) or _HOLD_RE.search(r["dutyAddr"]):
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
        if len(r["dutyName"]) > 200 or len(r["dutyAddr"]) > 200:
            raise RuntimeError("이름·주소가 너무 길어 저장하지 않습니다.")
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
        if "wgs84Lat" in r and not (_COORD_LAT.fullmatch(r["wgs84Lat"]) and _COORD_LON.fullmatch(r["wgs84Lon"])
                                    and fd._LAT[0] <= float(r["wgs84Lat"]) <= fd._LAT[1] and fd._LON[0] <= float(r["wgs84Lon"]) <= fd._LON[1]):
            raise RuntimeError("좌표 모양·범위가 달라 저장하지 않습니다.")
    if fd.leftover_mobile(rows):
        raise RuntimeError("휴대폰 번호로 보이는 값이 남아 저장하지 않습니다.")
    return rows


def prepare(rows, per_gu_raw=None):
    """받은 줄 → (전체 줄, 기록). 기준 파일(v1) 변환에도 같은 길을 씀."""
    rows, log = clean_rows(rows)
    if per_gu_raw is not None:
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
    rows, same, diff = merge_same_code(rows)          # [v3 P3] 같은 코드 다른 정보는 보류(첫 줄만 남기지 않음)
    if same > n0 * fd.MAX_DUP_RATIO:
        raise RuntimeError(f"같은 기관이 {same}건 겹쳐 수집 이상으로 보고 저장하지 않습니다.")
    held = mark_public(rows)
    if sum(held.values()) > len(rows) * MAX_PUBLIC_HOLD:
        raise RuntimeError(f"공개 제외 줄이 {sum(held.values())}건으로 많아 저장하지 않습니다. 사람 확인 필요.")
    final_check(rows)
    log.update({"겹친 줄": same, "같은 코드 다른 정보": diff, "공개 제외": held})
    return rows, log


def build(now):
    """받기 → 검사 → (공개용 자료, 상태). [v3 P3] 공개용 파일에는 공개 대상만, 보류한 곳은 상태 파일에 기관 코드·이유만."""
    try:
        rows, per_gu_raw = fetch_gu()
    except Exception as e:
        raise RuntimeError("기관 목록 받기 실패: " + str(e)[:120])
    if not rows:
        raise RuntimeError("0건")
    rows, log = prepare(rows, per_gu_raw)
    pub = [r for r in rows if "보류" not in r]
    if not all(public_ok(r) for r in pub):
        raise RuntimeError("공개 대상 검사 실패")
    status = {"상태": "수집 성공", "전체": len(rows), "공개 대상": len(pub), "구별": fd.gu_counts(rows),
              "공개 대상(구별)": fd.gu_counts(pub), "받은 건수(구별)": per_gu_raw, "호출 수": CALLS["n"],
              "뺀 줄": log["뺀 줄"], "보류 칸": log["보류 칸"], "고친 칸": log["고친 칸"], "공개 제외": log["공개 제외"],
              "공개 제외 목록": [{"기관 코드": r["hpid"], "이유": r["보류"]} for r in rows if "보류" in r],
              "겹친 줄": log["겹친 줄"], "같은 코드 다른 정보": log["같은 코드 다른 정보"],
              "과목": "받지 않음(공식 코드표 대조 전)"}
    data = {"자료 받은 때": now, "출처": "국립중앙의료원 전국 병·의원 찾기 서비스(공공데이터포털)",
            "건수": len(pub), "목록": pub}
    return data, status


def read_prev(path):
    """기준 파일 읽기 — 새 자료와 같은 검사. (공개 대상 줄, '없음'/'정상'/'손상'/'v1 변환')
    [v3 P3] v1 형식(12-24 시험 자료)은 버리지 않고 같은 규칙으로 변환해 비교 기준으로 씀(큰 감소를 그냥 통과시키지 않게)."""
    if not os.path.exists(path):
        return [], "없음"
    d = fd._read_json(path)
    try:
        L, n = d["목록"], d["건수"]
        if not isinstance(L, list) or not L or type(n) is not int or n != len(L):
            return [], "손상"
        if "확인한 때" in d and "자료 받은 때" not in d:
            rows, _ = prepare([dict(r) for r in L if isinstance(r, dict)])
            return [r for r in rows if "보류" not in r], "v1 변환"
        if set(d) != {"자료 받은 때", "출처", "건수", "목록"} or not isinstance(d["출처"], str) or not d["출처"].strip() or len(d["출처"]) > 200 \
                or not when_ok(d["자료 받은 때"]):
            return [], "손상"
        final_check([dict(r) for r in L])
        if not all(public_ok(r) for r in L):
            return [], "손상"
        return L, "정상"
    except Exception:
        return [], "손상"


CALLS_FILE = "clinics_calls.json"   # [HJ-019 v4] 하루 호출 기록을 상태 파일에서 떼어 낸 별도 파일 — 늘 저장소에 있어야 함(없으면 그날은 부르지 않음)
_RUN_ID = re.compile(r"^[A-Za-z0-9._-]{1,80}$", re.ASCII)


def run_id():
    """[HJ-019 v4.1 · 피트 v4 P1] 이번 실행 이름(워크플로의 실행 번호-시도 번호). 없으면 '' — 손 실행용 기본값 없음."""
    v = os.environ.get("CLINIC_RUN_ID", "")
    return v if _RUN_ID.fullmatch(v) else ""


def consume_reservation(rid):
    """[HJ-019 v4.1 · 피트 v4 P1] 예약 1개는 한 번만 씀. 실행 기계의 임시 폴더(RUNNER_TEMP)에 '이 예약 썼음' 표시를
    O_EXCL(이미 있으면 실패)로 만들고, 만들지 못하면 부르지 않음. 다른 실행·다시 실행은 실행 이름이 달라 새 예약이 필요."""
    d = os.environ.get("RUNNER_TEMP", "")
    if not d or not os.path.isdir(d):
        return False
    try:
        fdno = os.open(os.path.join(d, f"hyoja_clinic_reservation_used_{rid}"), os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
        os.close(fdno)
        return True
    except OSError:
        return False


def read_calls(path, today):
    """[HJ-019 v4 · 피트 v04 지적 2] 호출 기록 엄격 검사. (기록, 문제 이유) — 문제가 있으면 그날은 부르지 않음(0번으로 치지 않음).
    - 파일 없음·빈 파일·읽지 못함·모양 다름(칸이 정확히 날짜·수·실행이 아님)
    - 날짜: 'YYYY-MM-DD' ASCII 숫자이면서 실제 달력 날짜(2026-13-45 거부), 오늘보다 뒤면 거부
    - 수: 정수(참/거짓 아님) 0~하루 상한 · 실행: 정해진 글자 1~80자"""
    if not os.path.exists(path):
        return None, "호출 기록 파일이 없음"
    try:
        with open(path, encoding="utf-8") as f:
            txt = f.read()
    except Exception:
        return None, "호출 기록 파일을 읽지 못함"
    if not txt.strip():
        return None, "호출 기록 파일이 비어 있음"
    try:
        d = json.loads(txt)
    except Exception:
        return None, "호출 기록 파일이 깨짐"
    if not isinstance(d, dict) or set(d) != {"날짜", "수", "실행"}:
        return None, "호출 기록 모양이 다름"
    day, n, rid = d["날짜"], d["수"], d["실행"]
    if not (isinstance(day, str) and re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", day, re.ASCII)):
        return None, "호출 기록 날짜 모양이 다름"
    try:
        datetime.strptime(day, "%Y-%m-%d")
    except ValueError:
        return None, "호출 기록 날짜가 없는 날짜"
    if day > today:
        return None, "호출 기록 날짜가 오늘보다 뒤"
    if not (type(n) is int and 0 <= n <= DAILY_MAX):
        return None, "호출 기록 수가 이상함"
    if not (isinstance(rid, str) and _RUN_ID.fullmatch(rid)):
        return None, "호출 기록 실행 이름이 이상함"
    return d, ""


def main(out=None, mode="all"):
    """종료 번호(P6): 0 저장 성공(예약만 할 때는 예약 성공) / 1 보류·실패(자료 파일 그대로, 상태 파일만) / 2 복구 실패·예약 저장 실패(사람 확인).
    [HJ-019 v4 · 피트 v04 지적 1] 예약 먼저: mode='reserve'는 부르기 전에 '오늘 최대 40번'을 호출 기록에 먼저 저장만 하고 끝냄
    (워크플로가 이 기록을 main에 올린 뒤에야) mode='run'이 실제로 부름. 부른 뒤 저장이 실패해도 예약이 이미 남아 하루 상한을 넘지 않음.
    run은 호출 기록 파일을 절대 바꾸지 않음. mode='all'은 시험·손 실행용(예약 → 받기를 한 번에)."""
    if mode not in ("all", "reserve", "run"):
        return 2
    # [v4.1 · 피트 v4 P1] 실제 자료 갱신은 GitHub Actions 워크플로(예약 자동 실행·손 실행 버튼) 안에서만. 이 기계에서 직접 돌리면 부르지 않음(가상 시험은 호출 함수를 바꿔 끼워 씀)
    if os.environ.get("GITHUB_ACTIONS") != "true":
        print("GitHub Actions 밖에서는 받지 않습니다(가상 시험 전용).")
        return 2
    out = out or fd.OUT
    os.makedirs(out, exist_ok=True)
    data_path, status_path = os.path.join(out, "clinics.json"), os.path.join(out, "clinics_status.json")
    calls_path = os.path.join(out, CALLS_FILE)
    now = datetime.now(fd.KST).strftime("%Y-%m-%d %H:%M")
    old_st = fd._read_json(status_path)
    if not isinstance(old_st, dict):
        old_st = {}
    today = now[:10]
    CALLS["n"] = 0
    RES_DAY["day"] = ""
    def fail(msg, extra=None):
        st = {"자료 받은 때": now, "상태": "실패", "반영": "아니오", "이유": msg[:200], "호출 수": CALLS["n"]}
        # [HJ-019 v1 · 피트 HJ-017 원칙 3] 저장하지 못한 실행은 이전 급감 대기·사람 확인 기록을 지우지 않음(실제 저장 때만 해제)
        if old_st.get("급감대기") and not (extra or {}).get("급감대기"):
            st["급감대기"] = old_st["급감대기"]
        keep = list(old_st.get("사람확인필요") or [])
        st.update(extra or {})
        if keep:
            st["사람확인필요"] = sorted(set(keep) | set(st.get("사람확인필요") or []))
        if old_st.get("반영") == "예" and old_st.get("자료 받은 때"):
            st["공개 중인 자료 받은 때"] = old_st["자료 받은 때"]     # 지금 화면에 보이는 자료의 날짜(31일째 숨김 기준)
        elif old_st.get("공개 중인 자료 받은 때"):
            st["공개 중인 자료 받은 때"] = old_st["공개 중인 자료 받은 때"]
        try:
            fd.write_json_atomic(status_path, st)
        except Exception:
            print("상태 파일도 저장하지 못함")
            return 2                       # [v3 P4] 상태 쓰기 실패도 드러냄
        print("병·의원 보류:", msg[:200])
        return 1
    if not fd.KEY:
        return fail("인증키(DATA_GO_KR_KEY)를 찾지 못함")
    rid = run_id()
    if not rid:
        return fail("실행 이름(CLINIC_RUN_ID) 모양이 달라 부르지 않습니다.")
    rec, bad = read_calls(calls_path, today)
    if bad:
        return fail(f"호출 기록을 믿을 수 없어({bad}) 오늘은 받지 않습니다. 사람이 확인합니다.")
    if mode in ("all", "reserve"):
        used = rec["수"] if rec["날짜"] == today else 0
        if used + MAX_CALLS > DAILY_MAX:
            return fail(f"오늘 이미 {used}번을 예약해 하루 상한({DAILY_MAX})을 넘을 수 있어 받지 않습니다. 내일 다시 받습니다.")
        want = {"날짜": today, "수": used + MAX_CALLS, "실행": rid}
        try:
            fd.write_json_atomic(calls_path, want)
            back, bad2 = read_calls(calls_path, today)
        except Exception:
            back, bad2 = None, "쓰기 실패"
        if bad2 or back != want:
            print("호출 예약을 저장하지 못함 — 부르지 않음")
            return 2
        if mode == "reserve":
            print("병·의원 호출 예약:", want["수"], "/", DAILY_MAX)
            return 0
        rec = want
    # 여기부터 실제 호출: 오늘 날짜·이번 실행 이름으로 된 예약(최소 한 번 실행 상한만큼)이 있어야 함
    if rec["날짜"] != today or rec["실행"] != rid or rec["수"] < MAX_CALLS:
        return fail("오늘 이 실행의 호출 예약이 없어 부르지 않습니다.")
    if not consume_reservation(rid):
        return fail("이 예약은 이미 썼거나 '썼음' 표시를 남기지 못해 부르지 않습니다.")
    RES_DAY["day"] = rec["날짜"]
    _ps = fd._read_json(status_path)
    pending_old = (_ps.get("급감대기") if isinstance(_ps, dict) else None) or {}
    try:
        data, status = build(now)
    except Exception as e:
        return fail(str(e))
    prev, state = read_prev(data_path)
    if state == "손상":
        return fail("이전 병·의원 자료 파일이 검사를 통과하지 못해 비교할 수 없어 저장하지 않습니다. 사람 확인 필요.", {"사람확인필요": [NAME]})
    held = fd.check_drop(NAME, data["목록"], prev, len(prev), pending_old)     # 공개 대상 건수·구별 급감 검사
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
    print("병·의원 저장: 공개 대상", status["공개 대상"], "곳 / 전체", status["전체"], "곳", status["구별"], "호출", CALLS["n"])
    return 0


if __name__ == "__main__":
    # [v4.1] 명령으로는 reserve·run만(워크플로 두 단계). all은 가상 시험에서 함수로만 씀
    sys.exit(main(mode=sys.argv[1]) if len(sys.argv) == 2 and sys.argv[1] in ("reserve", "run") else 2)
