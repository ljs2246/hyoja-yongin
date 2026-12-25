# 용인 응급의료기관·약국 자료를 공공데이터포털에서 받아 data/ 폴더에 저장합니다.
# 인증키는 환경변수 DATA_GO_KR_KEY 로만 읽고, 화면·기록에 절대 출력하지 않습니다.
import json
import re, os, sys, time, urllib.parse, urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone, timedelta

KEY = os.environ.get("DATA_GO_KR_KEY", "").strip()
BASE = "https://apis.data.go.kr/B552657"
GU = ["처인구", "기흥구", "수지구"]
KST = timezone(timedelta(hours=9))
OUT = os.path.join(os.path.dirname(__file__), "..", "data")
RETRY_WAITS = (3, 10, 30, 60)   # [HJ-017] 쪽마다 다시 시도 전 기다림(초) — 최대 5번 시도
# [HJ-017 v02 · 피트 P1-1·P2-2] 다시 시도는 '잠깐 끊긴 경우'만. 인증·한도·결과 코드·자료 모양 오류는 바로 멈춤.
MAX_CALLS_PER_RUN = 40     # 받기 1번의 공공데이터 요청 상한(정상 약 7~8번: 2개 자료 × 3개 구 + 주소 표기 대체 조회. 다시 시도 포함, 8번 × 5번 시도 = 40)
MAX_CALLS_PER_DAY = 240    # 하루(한국시각) 요청 상한 — 넘으면 요청하지 않고 멈춤(상태 파일 셈과 GitHub 실행 이력 추정 중 큰 값)
TRANSIENT_EXIT = 75        # 일시적 연결 장애로만 실패했을 때의 종료 번호 — 워크플로는 이때만 10분 뒤 다시 실행
TRANSIENT_HTTP = {500, 502, 503, 504}
CALLS = {"run": 0, "day_base": 0}

class TransientError(RuntimeError):
    """서버 연결이 잠깐 끊긴 경우(다시 시도로 풀릴 수 있음)"""

class CallLimitError(RuntimeError):
    """요청 상한에 닿음 — 다시 시도하지 않음"""

def _is_transient(e):
    import http.client, socket, ssl, urllib.error
    if isinstance(e, urllib.error.HTTPError):        # URLError의 하위 — 먼저 봄. 429(한도)·401/403(인증)은 일시적 아님
        return e.code in TRANSIENT_HTTP
    # [HJ-017 v03 · 피트 v02 P2-1] 인증서 검증 실패 등 보안 연결 오류는 다시 시도하지 않음(urlopen은 URLError 안에 싸서 줌)
    if isinstance(e, ssl.SSLError) or isinstance(getattr(e, "reason", None), ssl.SSLError):
        return False
    return isinstance(e, (urllib.error.URLError, http.client.RemoteDisconnected, http.client.IncompleteRead,
                          ConnectionError, TimeoutError, socket.timeout))

def _count_call():
    if CALLS["run"] >= MAX_CALLS_PER_RUN:
        raise CallLimitError(f"한 번 실행 요청 상한({MAX_CALLS_PER_RUN}번)에 닿아 멈춥니다. 사람 확인 필요.")
    if CALLS["day_base"] + CALLS["run"] >= MAX_CALLS_PER_DAY:
        raise CallLimitError(f"하루 요청 상한({MAX_CALLS_PER_DAY}번)에 닿아 멈춥니다. 사람 확인 필요.")
    CALLS["run"] += 1

def call_page(path, params, page):
    q = {"serviceKey": KEY, "pageNo": str(page), "numOfRows": "200"}
    q.update(params)
    url = f"{BASE}/{path}?" + urllib.parse.urlencode(q, safe=":/")
    last = None
    # [HJ-017 2026-12-25] 12-25 예약 실행에서 수지구 약국 요청이 서버 쪽 연결 끊김(RemoteDisconnected)으로 실패.
    # 한 쪽(페이지)당 5번까지, 기다리는 시간을 3·10·30·60초로 늘려 다시 시도 — 잠깐 끊긴 경우에만(v02).
    waits = RETRY_WAITS
    for i in range(len(waits) + 1):
        _count_call()
        try:
            with urllib.request.urlopen(url, timeout=30) as r:
                body = r.read()
        except Exception as e:  # 키가 들어간 주소는 오류 문구에 넣지 않음
            name = type(e).__name__ + (" " + str(e.code) if hasattr(e, "code") and isinstance(getattr(e, "code"), int) else "")
            if not _is_transient(e):
                raise RuntimeError("공공데이터 요청 실패 (" + name + ") — 일시적 장애가 아니어서 다시 시도하지 않음")
            last = "공공데이터 요청 실패 (" + name + ")"
            if i < len(waits):
                time.sleep(waits[i])
            continue
        # 응답을 받은 뒤의 오류(결과 코드·모양)는 다시 시도하지 않음 — 인증·한도(예: 22)·자료 이상
        root = ET.fromstring(body)
        code = (root.findtext(".//resultCode") or "").strip()
        if code not in ("00", ""):
            raise RuntimeError("API 결과 코드 " + code + " " + (root.findtext(".//resultMsg") or "")[:80] + " — 다시 시도하지 않음")
        items = [{c.tag: (c.text or "").strip() for c in it} for it in root.iter("item")]
        total_text = root.findtext(".//totalCount")
        total = int(total_text) if total_text is not None else None
        if total is not None and total < 0:
            raise ValueError("invalid totalCount")
        return items, total
    raise TransientError(last)

def call(path, params):
    rows = []
    expected_total = None
    previous_page = None
    for page in range(1, 1001):
        items, total = call_page(path, params, page)
        if page == 1:
            expected_total = total
        elif total != expected_total:
            raise RuntimeError("조회 중 자료 건수가 바뀌어 기존 자료를 유지합니다.")
        if items and items == previous_page:
            raise RuntimeError("같은 페이지가 반복되어 기존 자료를 유지합니다.")
        rows.extend(items)
        if expected_total is not None:
            if len(rows) == expected_total:
                return rows
            if not items or len(rows) > expected_total:
                raise RuntimeError("전체 건수와 수집 건수가 달라 기존 자료를 유지합니다.")
        elif len(items) < 200:
            return rows
        previous_page = items
    raise RuntimeError("페이지 한도를 초과하여 기존 자료를 유지합니다.")

def fetch(path, label):
    rows = []
    for gu in GU:
        got = []
        for q1 in (f"용인시 {gu}", f"용인시{gu}"):
            got = call(path, {"Q0": "경기도", "Q1": q1})
            if got:
                break
        print(f"{label} {gu}: {len(got)}건")
        rows += got
    return rows

# 개인 휴대폰 번호 가림 (HJ-009 v02, 2026-12-18, 작성: 클로드)
# 1) 약국 자료는 화면에 쓰는 칸만 남긴다(자유 서술 칸 dutyEtc·dutyInf·dutyMapimg, 화면에 안 쓰는 전화·우편번호 칸 제거).
# 2) 남은 글자는 특수 공백·전각 숫자를 보통 글자로 바꾼 뒤 휴대폰 번호(010·011·016~019, +82 10 국제 표기, 괄호·점·하이픈·공백 변형)를 가린다.
#    'tel.010-…'처럼 글자+마침표 뒤의 번호도 가린다. 숫자+마침표 뒤(소수·좌표)는 건드리지 않는다. 긴 줄표·가운뎃점 등 구분 글자도 처리 (v02 2차 손질, 2026-12-19, 클로드검수 v01 Q1).
# 3) 저장 직전에 더 넓은 탐지식으로 다시 검사해 하나라도 남으면 저장하지 않고 기존 파일을 유지한다.
import unicodedata
import hashlib
_SEP = r"[\s\-.()/\u2010-\u2015\u2212\u00b7\u30fb~_,:]*"
_MOB = re.compile(r"(?<![0-9])(?:(?:\+|00)?82" + _SEP + r"(?:0" + _SEP + r")?|0)1[016789]" + _SEP + r"\d{3,4}" + _SEP + r"\d{4}(?![0-9])")
_MOB_WIDE = re.compile(r"(?<![0-9])(?:\+?82\D{0,4}0?|0)\D{0,3}1[016789](?:\D{0,3}\d){7,8}(?![0-9])")
# [v07 2026-12-21 · 피트 v06 P2] "숫자+마침표 뒤는 번호 아님" 예외를 뺌 — 좌표 칸은 _SAFE로 번호 검사에서 빠지고 따로 모양·범위를 검사하므로, 이름·주소 같은 글자 칸에는 예외를 두지 않음
_SAFE = {"wgs84Lat", "wgs84Lon", "hpid", "phpid", "rnum", "postCdn1", "postCdn2"}
_SPACES = re.compile("[\u00a0\u1680\u2000-\u200b\u202f\u205f\u3000\ufeff]")
PHARMACY_FIELDS = {"dutyName", "dutyAddr", "wgs84Lat", "wgs84Lon", "hpid"} | {f"dutyTime{d}{x}" for d in range(1, 9) for x in "sc"}
# [v05 2026-12-21 · 피트 v04 P3] 응급 자료도 허용 칸만 남김(지금 운영 자료의 11칸)
EMERGENCY_FIELDS = {"dutyName", "dutyAddr", "dutyEmcls", "dutyEmclsName", "dutyTel1", "dutyTel3", "hpid", "phpid", "rnum", "wgs84Lat", "wgs84Lon"}
# _SAFE 칸(번호 검사에서 빠지는 칸)은 값 모양을 따로 검사: 모양이 다르면 저장하지 않음(휴대폰 번호가 숨어 들어오는 길 막기)
_SAFE_FORMAT = {
    "hpid": re.compile(r"^[A-Z][0-9]{7}$"), "phpid": re.compile(r"^[A-Z][0-9]{7}$"),          # [v06 · 피트 v05 F3] 실제 기관 코드 모양(영문 1자+숫자 7자리)만
    "rnum": re.compile(r"^[0-9]{1,6}$"), "postCdn1": re.compile(r"^[0-9]{1,3}$"), "postCdn2": re.compile(r"^[0-9]{1,3}$"),
}
_LAT, _LON = (33.0, 39.0), (124.0, 132.0)
_COORD_LAT = re.compile(r"^[0-9]{2}\.[0-9]{1,15}$")   # [v08] 화면·저장 장치와 같은 좌표 모양(소수 자리 1~15, 실제 자료 최대 15)
_COORD_LON = re.compile(r"^[0-9]{3}\.[0-9]{1,15}$")
# [v06 2026-12-21 · 피트 v05 F3] 칸마다 모양 검사 — 숫자형 값은 좌표 칸만 글자로 바꿔 검사하고, 다른 칸은 글자가 아니면 거부.
#  전화 칸은 지역번호·대표번호 모양만(휴대폰 01X는 거부), 운영 시각은 4자리(HHMM, 시 0~25·분 0~59 — 2500은 화면에서 '보류').
_TEL = re.compile(r"^0(?:2|[3-6][1-5]|70|80)-\d{3,4}-\d{4}$|^1[5-9]\d{2}-\d{4}$")
_FIELD_FORMAT = {
    "dutyTel1": _TEL, "dutyTel3": _TEL,
    "dutyEmcls": re.compile(r"^[A-Z0-9]{1,10}$"), "dutyEmclsName": re.compile(r"^[가-힣A-Za-z0-9() ]{1,40}$"),
}
_TIME = re.compile(r"^([0-9]{2})([0-9]{2})$")
_CTRL = re.compile(r"[\x00-\x1f\x7f]")

def check_values(rows):
    """값 모양 검사: 글자가 아닌 값(목록·묶음·숫자형), 식별값·전화·운영 시각 모양 이상, 좌표 범위 밖이면 RuntimeError. 원래 값은 기록에 쓰지 않음."""
    for r in rows:
        for k, v in list(r.items()):
            if k in ("wgs84Lat", "wgs84Lon") and isinstance(v, (int, float)) and not isinstance(v, bool):
                v = r[k] = repr(float(v))   # 예: 37.5 → '37.5' (아래 좌표 모양 검사를 그대로 거침)
            if not isinstance(v, str):
                raise RuntimeError(f"'{k}' 칸에 글자가 아닌 값이 있어 저장하지 않습니다.")
            if _CTRL.search(v):
                raise RuntimeError(f"'{k}' 칸에 보이지 않는 조절 문자가 있어 저장하지 않습니다.")
            if k in _SAFE_FORMAT and not _SAFE_FORMAT[k].match(v):
                raise RuntimeError(f"'{k}' 칸의 값 모양이 식별값과 달라 저장하지 않습니다.")
            if k in _FIELD_FORMAT and not _FIELD_FORMAT[k].match(v):
                raise RuntimeError(f"'{k}' 칸의 값 모양이 정해진 모양과 달라 저장하지 않습니다.")
            if k.startswith("dutyTime"):
                m = _TIME.match(v)
                if not m or int(m.group(1)) > 25 or int(m.group(2)) > 59:
                    raise RuntimeError(f"'{k}' 칸이 운영 시각(4자리) 모양이 아니라 저장하지 않습니다.")
            if k in ("dutyName", "dutyAddr") and len(v) > 200:          # 빈 이름·주소 줄은 drop_blank_rows가 세어 뺌(5% 넘으면 저장 안 함)
                raise RuntimeError(f"'{k}' 칸이 너무 길어 저장하지 않습니다.")
            if k in ("wgs84Lat", "wgs84Lon"):
                lo, hi = _LAT if k == "wgs84Lat" else _LON
                # [v08 2026-12-22 · 취합 v04 ④1] 화면(medical-maps.js okField)·저장 장치와 같은 모양만: 위도 '숫자2.숫자1~15', 경도 '숫자3.숫자1~15'
                #  ('37e0'·' 37.1 '·'3_7.5'·'37'처럼 float()만 통과하는 모양은 화면이 약국 자료 전체를 거부하므로 여기서 먼저 막음)
                if not (_COORD_LAT if k == "wgs84Lat" else _COORD_LON).match(v):
                    raise RuntimeError(f"'{k}' 칸이 좌표 모양(소수)이 아니라 저장하지 않습니다.")
                f = float(v)
                if not (lo <= f <= hi):
                    raise RuntimeError(f"'{k}' 칸이 우리나라 범위 밖이라 저장하지 않습니다.")
    return rows

def dedupe(rows):
    """같은 기관이 두 번 들어오면 한 번만 남김(기관 코드, 없으면 이름+주소). (남은 줄, 뺀 수)"""
    seen, out = set(), []
    for r in rows:
        key = r.get("hpid") or ((r.get("dutyName") or "").strip(), (r.get("dutyAddr") or "").strip())
        if key in seen:
            continue
        seen.add(key)
        out.append(r)
    return out, len(rows) - len(out)

def code_conflicts(rows):
    """[v06 · 피트 v05 F2] 이름+주소가 같은데 기관 코드가 다른 줄의 수(같은 곳이 두 코드로 들어온 의심)."""
    by = {}
    for r in rows:
        k = (re.sub(r"\s+", "", r.get("dutyName") or ""), re.sub(r"\s+", "", r.get("dutyAddr") or ""))
        by.setdefault(k, set()).add(r.get("hpid") or "")
    return sum(len(v) - 1 for v in by.values() if len(v) > 1)

def write_json_atomic(path, obj):
    """임시 파일에 다 쓴 뒤 한 번에 바꿈 — 중간에 실패해도 기존 파일은 그대로."""
    tmp = path + ".tmp"
    try:
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(obj, f, ensure_ascii=False, indent=1)
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp, path)
    except Exception:
        if os.path.exists(tmp):
            os.remove(tmp)                # 우리가 방금 만든 임시 파일만 치움(기존 자료 파일은 손대지 않음)
        raise


def _read_bytes(path):
    with open(path, "rb") as f:
        return f.read()

def write_bundle(items):
    """[v07 · 피트 v06 P3] 여러 파일(약국·응급·상태)을 한 묶음으로 교체.
    1) 모두 임시 파일에 먼저 쓰고(하나라도 실패하면 아무것도 안 바꿈) 2) 차례로 교체하다 오류가 나면 이미 바꾼 파일을 원래 내용으로 되돌림.
    되돌리기도 실패하면 '복구 실패'로 알려 저장을 멈추게 함(워크플로가 커밋하지 않음)."""
    backups, tmps = {}, []
    try:
        for path, obj in items:
            backups[path] = _read_bytes(path) if os.path.exists(path) else None   # [v09 · 제미나이 v08 권고] 파일 닫기
            tmp = path + ".bundle.tmp"
            with open(tmp, "w", encoding="utf-8") as f:
                json.dump(obj, f, ensure_ascii=False, indent=1)
                f.flush()
                os.fsync(f.fileno())
            tmps.append((tmp, path))
    except Exception:
        for tmp, _ in tmps:
            if os.path.exists(tmp):
                os.remove(tmp)            # 방금 만든 임시 파일만 치움
        raise
    done = []
    try:
        for tmp, path in tmps:
            os.replace(tmp, path)
            done.append(path)
    except Exception as e:
        bad = []
        for path in done:
            try:
                if backups[path] is None:
                    os.remove(path)       # 이번 실행에서 처음 만든 파일이면 원래대로(없는 상태로)
                else:
                    rtmp = path + ".restore.tmp"
                    with open(rtmp, "wb") as f:
                        f.write(backups[path]); f.flush(); os.fsync(f.fileno())
                    os.replace(rtmp, path)
            except Exception:
                bad.append(os.path.basename(path))
                try:                       # [v08 · 클로드검수 v07 권고] 되돌리기 실패 때 남은 .restore.tmp 정리(원래 파일·복구 실패 기록은 그대로)
                    if os.path.exists(path + ".restore.tmp"):
                        os.remove(path + ".restore.tmp")
                except Exception:
                    pass
        for tmp, _ in tmps:
            if os.path.exists(tmp):
                os.remove(tmp)
        if bad:
            raise RuntimeError("자료 파일 교체 중 오류가 났고 되돌리기도 실패(복구 실패: " + ", ".join(bad) + "). 저장하지 않습니다. 사람 확인 필요.") from e
        raise RuntimeError("자료 파일 교체 중 오류가 나서 바꾼 파일을 원래대로 되돌렸습니다.") from e

def _norm(v):
    return _SPACES.sub(" ", unicodedata.normalize("NFKC", v))

def mask_mobile(rows):
    for r in rows:
        for k, v in list(r.items()):
            if k not in _SAFE and isinstance(v, str):
                n = _norm(v)
                if _MOB.search(n):  # 번호가 있을 때만 바꾼다(다른 글자는 원문 그대로 둠)
                    r[k] = _MOB.sub("[번호 가림]", n)
    return rows

def keep_fields(rows, allowed):
    return [{k: v for k, v in r.items() if k in allowed} for r in rows]

def leftover_mobile(rows):
    n = 0
    for r in rows:
        for k, v in r.items():
            if k not in _SAFE and isinstance(v, str) and _MOB_WIDE.search(_norm(v)):
                n += 1
    return n

# 건수 급감·빈 칸 확인 (HJ-009 v04 준비본, 2026-12-19, 작성: 클로드 — 제미나이 v03 Q2 반영)
# - 이름·주소 빠진 줄이 5%를 넘으면 저장하지 않는다. 5% 이하면 그 줄만 빼고, 뺀 줄 수와 이유를 status.json에 남긴다.
# - 비교 기준(직전 정상 자료)이 없으면 최소 건수(약국 200·응급 3)를 넘을 때만 저장한다. 못 넘으면 사람 확인.
# - 직전 정상 자료에 있던 구(처인·기흥·수지)가 통째로 0건이면 수집 오류로 보고, 몇 번이 와도 자동 저장하지 않는다.
# - 50% 넘게 줄면 같은 결과가 반복돼도 자동 저장하지 않는다(사람 확인 필요).
# - 30∼50% 줄면 비슷한 건수(±5%)가 2번 연달아(다음 날) 올 때 정상 감소로 보고 저장한다(v03의 3번 → 2번, 지연 최대 1일).
# [v04 정식판 2026-12-20 · 클로드검수 v03 Q2 반영]
# - 구마다도 따로 본다: 이전에 있던 구가 절반 넘게 줄면 자동 저장하지 않고(사람 확인), 30% 넘게 줄면 위의 '연달아 확인'을 거친다.
#   (전체로는 24%만 줄어도 처인구 108곳이 통째로 빠지는 경우를 막기 위함. 0건은 이미 사람 확인.)
# - '연달아'는 날짜가 다른 실행만 센다(같은 날 손으로 여러 번 돌려도 1번).
MIN_KEEP_RATIO = 0.7
HARD_DROP_RATIO = 0.5
MAX_BAD_RATIO = 0.05
CONFIRM_RUNS = 2
MIN_FIRST = {"pharmacy": 200, "emergency": 3}
MIN_GU_FIRST = {"pharmacy": 30}     # [v05 · 피트 v04 P2] 첫 기준 자료: 약국은 세 구 모두 30곳 이상이어야 함
MAX_DUP_RATIO = 0.05                # [v05] 같은 기관이 5% 넘게 겹치면 수집 이상으로 보고 저장 안 함
MISSING_OVERLAP = 0.9               # [v06 · 피트 v05 F1] 이틀 동안 빠진 기관이 90% 이상 같아야 '같은 감소'

def _read_json(path):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {}

def _read_prev(path, allowed=None):
    """(자료, 상태) — 상태: '없음' / '정상' / '손상'(못 읽음·모양 다름·건수 불일치·빈 목록·값 검사 실패·용인 3개 구 밖 주소)
    [v06 · 피트 v05 F2] 기준 파일도 새 자료와 같은 기준으로 엄격하게 검사."""
    if not os.path.exists(path):
        return {}, "없음"
    d = _read_json(path)
    try:
        L, n = d["목록"], d["건수"]
        if not isinstance(L, list) or not L or type(n) is not int or n <= 0 or n != len(L):
            return {}, "손상"
        if not all(isinstance(r, dict) for r in L):
            return {}, "손상"
        if allowed is not None:            # 예전 받기 프로그램이 남긴 칸(전화·우편번호 등)은 비교에 쓰지 않으므로 허용 칸만 남겨 검사
            L = keep_fields([dict(r) for r in L], allowed)
            d = dict(d, 목록=L)
        check_values([dict(r) for r in L])
        if any(gu_of(r.get("dutyAddr")) is None or not r.get("hpid") or not (r.get("dutyName") or "").strip() for r in L):
            return {}, "손상"
        if len({r["hpid"] for r in L}) != len(L):
            return {}, "손상"
    except Exception:
        return {}, "손상"
    return d, "정상"

def check_required(rows):
    """[v07 · 피트 v06 P1] 모든 줄에 기관 코드(hpid)가 있어야 함 — 화면(HJ-008)과 기준 자료 검사가 기관 코드 없는 자료를 통째로 거부하므로 받기 단계에서 먼저 막음(저장 안 함)."""
    miss = sum(1 for r in rows if not isinstance(r.get("hpid"), str) or not r.get("hpid").strip())
    if miss:
        raise RuntimeError(f"기관 코드가 없는 줄이 {miss}건 있어 저장하지 않고 기존 자료를 유지합니다.")
    return rows

def drop_blank_rows(rows):
    """(남은 줄, 뺀 줄 수)를 돌려준다."""
    bad = [r for r in rows if not (r.get("dutyName") or "").strip() or not (r.get("dutyAddr") or "").strip()]
    if len(bad) > len(rows) * MAX_BAD_RATIO:
        raise RuntimeError(f"이름·주소 빠진 자료가 {len(bad)}건이라 저장하지 않고 기존 자료를 유지합니다.")
    return [r for r in rows if r not in bad], len(bad)

_GU_RE = re.compile(r"^경기도\s*용인시\s*(처인구|기흥구|수지구)(?=\s|,|\(|$)")

def gu_of(addr):
    """[v06 · 피트 v05 F2] 주소 맨 앞 '경기도 용인시 ○○구'에서 구를 정확히 하나만 뽑음(본문에 다른 구 이름이 있어도 세지 않음). 없으면 None."""
    m = _GU_RE.match(addr or "") if isinstance(addr, str) else None
    return m.group(1) if m else None

def gu_counts(rows):
    c = {gu: 0 for gu in GU}
    for r in rows:
        g = gu_of(r.get("dutyAddr"))
        if g:
            c[g] += 1
    return c

def _fp(items):
    return hashlib.sha256("\n".join(sorted(items)).encode("utf-8")).hexdigest()[:16]

def _overlap(a, b):
    a, b = set(a), set(b)
    return 1.0 if not a and not b else len(a & b) / len(a | b)

def _today():
    return datetime.now(KST).strftime("%Y-%m-%d")

def _next_day(a, b):
    """b가 a의 정확히 다음 날(한국 날짜)인가"""
    try:
        return (datetime.strptime(b, "%Y-%m-%d") - datetime.strptime(a, "%Y-%m-%d")).days == 1
    except Exception:
        return False

def check_drop(name, rows, prev_rows, prev_count, pending, today=None):
    """저장해도 되면 None, 아니면 (이유, 대기 기록 또는 None)을 돌려준다. 대기 기록이 None이면 사람 확인 필요."""
    today = today or _today()
    n = len(rows)
    if not prev_count:
        if n < MIN_FIRST.get(name, 1):
            return (f"비교할 이전 자료가 없고 {n}건뿐이라(최소 {MIN_FIRST.get(name, 1)}건) 저장하지 않습니다. 사람 확인 필요.", None)
        need = MIN_GU_FIRST.get(name)
        if need:
            g = gu_counts(rows)
            few = [gu for gu in GU if g.get(gu, 0) < need]
            if few:
                return ("비교할 이전 자료가 없는데 {}가 {}곳 미만이라 저장하지 않습니다. 사람 확인 필요.".format("·".join(few), need), None)
        return None
    old_gu, new_gu = gu_counts(prev_rows), gu_counts(rows)
    gone = [gu for gu in GU if old_gu.get(gu) and not new_gu.get(gu)]
    if gone:
        return ("{}가 통째로 0건이라 수집 오류로 보고 이전 정상 자료를 유지합니다. 사람 확인 필요.".format("·".join(gone)), None)
    gu_hard = [gu for gu in GU if old_gu.get(gu) and new_gu.get(gu, 0) < old_gu[gu] * HARD_DROP_RATIO]
    if gu_hard:
        return ("{}의 건수가 절반 넘게 줄어 이전 정상 자료를 유지합니다. 사람 확인 필요.".format("·".join(
            f"{gu}({old_gu[gu]}→{new_gu.get(gu, 0)}건)" for gu in gu_hard)), None)
    gu_soft = [gu for gu in GU if old_gu.get(gu) and new_gu.get(gu, 0) < old_gu[gu] * MIN_KEEP_RATIO]
    if n >= prev_count * MIN_KEEP_RATIO and not gu_soft:
        return None
    if n < prev_count * HARD_DROP_RATIO:
        return (f"건수가 {prev_count}건에서 {n}건으로 절반 넘게 줄어 이전 정상 자료를 유지합니다. 사람 확인 필요.", None)
    # [v05 · 피트 v04 P1 · 클로드검수 v04 Q2] '연달아 확인'은 같은 기준 자료·같은 구가 같은 만큼 줄어든 결과가 정확히 다음 날 다시 올 때만 셈.
    #  다른 구가 줄었거나, 구별 건수가 5% 넘게 다르거나, 날짜가 건너뛰었거나 거꾸로면 1번부터 다시.
    p = pending.get(name) or {}
    g_new = {gu: new_gu.get(gu, 0) for gu in GU}
    def close(a, b):
        return abs(a - b) <= max(1, b * 0.05)
    # [v06 · 피트 v05 F1] 건수만이 아니라 '내용'도 같아야 함: 기준 자료의 기관 코드 지문이 같고, 빠진 기관이 90% 이상 겹쳐야 연달아로 인정.
    #  (같은 숫자로 다른 기관 목록이 오거나, 기준 자료가 건수는 같은데 내용이 바뀐 경우는 1번부터 다시)
    base_fp = _fp(r.get("hpid") or "" for r in prev_rows)
    missing = sorted({r.get("hpid") for r in prev_rows} - {r.get("hpid") for r in rows})
    same = (bool(p.get("건수")) and close(n, p["건수"]) and p.get("기준건수") == prev_count
            and p.get("기준지문") == base_fp
            and _overlap(missing, p.get("빠진 기관") or []) >= MISSING_OVERLAP
            and sorted(p.get("줄어든 구") or []) == sorted(gu_soft)
            and all(close(g_new[gu], (p.get("구별") or {}).get(gu, -999)) for gu in GU))
    if same and p.get("날짜") == today:
        times = p.get("횟수", 1)          # 같은 날 다시 돌린 것은 세지 않음
    elif same and _next_day(p.get("날짜", ""), today):
        times = p.get("횟수", 0) + 1
    else:
        times = 1
    if times >= CONFIRM_RUNS:
        return None
    where = (" ({} 30% 넘게 줄어듦)".format("·".join(gu_soft))) if gu_soft else ""
    return (f"건수가 {prev_count}건에서 {n}건으로 줄어{where} 수집 오류 의심, 이전 정상 자료를 유지합니다({times}/{CONFIRM_RUNS}번째).",
            {"건수": n, "횟수": times, "날짜": today, "기준건수": prev_count, "기준지문": base_fp, "빠진 기관": missing,
             "줄어든 구": sorted(gu_soft), "구별": g_new})

# [HJ-017 v03 · 피트 v02 P1-1·P1-2·P2-2] 모든 실패·성공 경로가 지나는 하나의 상태 마무리.
#  - 급감 대기·사람 확인 기록은 '실제로 저장한 실행'에서 그 자료를 판단했을 때만 해제. 그 밖에는 이전 기록을 그대로 이어감.
#  - 오늘 요청 수는 이전 기록·이번 실행·GitHub 실행 이력 추정값 가운데 큰 값으로 남김(인증키 없음·저장 실패로도 줄지 않음).
#  - '실패 종류'(일시적/확인 필요)를 남겨 낮 보조 예약이 판단에 씀.
def finalize_status(status, old_status, decided, saved, transient_only, day):
    saved = set(saved)
    released = set(decided) & saved
    if len(saved) == 2:            # 두 자료를 모두 검사 통과해 저장함 → 이전 사람 확인 기록(다른 이름 포함)도 해소
        released |= set(old_status.get("사람확인필요") or [])
    pend = dict(status.get("급감대기") or {})
    for n, rec in (old_status.get("급감대기") or {}).items():
        if n not in pend and n not in released:
            pend[n] = rec
    if pend:
        status["급감대기"] = pend
    else:
        status.pop("급감대기", None)
    human = list(status.get("사람확인필요") or [])
    for n in old_status.get("사람확인필요") or []:
        if n not in human and n not in released:
            human.append(n)
            status.setdefault("이어온 사람 확인", []).append(n)
    if human:
        status["사람확인필요"] = human
    prev = old_status.get("요청 수") or {}
    prev_n = int(prev.get("횟수") or 0) if prev.get("날짜") == day else 0
    status["요청 수"] = {"날짜": day, "횟수": max(prev_n, CALLS["day_base"] + CALLS["run"])}
    if saved and not human and len(saved) == 2:
        status.pop("실패 종류", None)
        return 0
    kind = "일시적" if (transient_only and not human) else "확인 필요"
    status["실패 종류"] = kind
    return TRANSIENT_EXIT if kind == "일시적" else 1

class BudgetUnknown(RuntimeError):
    """오늘 앞선 실행 수를 확인하지 못함 — 요청하지 않음"""

def _prior_runs_floor():
    """[HJ-017 v04 · 피트 v03 원칙 1·2] 요청 전에 쓸 수 있는 양을 GitHub 실행 이력(GitHub가 실행 시작 때 스스로 남기는 기록)으로 확정.
    오늘 앞선 실행·재실행 수 × 80(받기 2번 × 40). 값이 없거나 잘못되면 요청하지 않음."""
    raw = os.environ.get("PRIOR_RUNS_TODAY")
    if raw is None or not str(raw).strip().isdigit():
        raise BudgetUnknown("오늘 앞선 실행 수를 확인하지 못해 요청하지 않음(PRIOR_RUNS_TODAY 없음). 사람 확인 필요.")
    return int(raw) * MAX_CALLS_PER_RUN * 2

def _finish(status, old_status, decided, saved, transient_only, day):
    code = finalize_status(status, old_status, decided, saved, transient_only, day)
    write_json_atomic(os.path.join(OUT, "status.json"), status)
    sys.exit(code)

def main():
    os.makedirs(OUT, exist_ok=True)
    now = datetime.now(KST).strftime("%Y-%m-%d %H:%M")
    day = now[:10]
    old_status = _read_json(os.path.join(OUT, "status.json"))
    status = {"확인한 때": now, "출처": "국립중앙의료원(공공데이터포털)"}
    CALLS["run"] = 0
    prev_calls = old_status.get("요청 수") or {}
    prev_n = int(prev_calls.get("횟수") or 0) if prev_calls.get("날짜") == day else 0
    try:
        CALLS["day_base"] = max(prev_n, _prior_runs_floor())
    except BudgetUnknown as e:
        CALLS["day_base"] = prev_n
        status.update({"상태": "실패", "이유": str(e)})
        _finish(status, old_status, set(), set(), False, day)
    if not KEY:
        print("DATA_GO_KR_KEY 가 비어 있습니다.")
        status.update({"상태": "실패", "이유": "인증키(DATA_GO_KR_KEY)를 찾지 못함"})      # 실패 종류 '확인 필요'로 남음(다시 시도 없음)
        _finish(status, old_status, set(), set(), False, day)
    pending_old = old_status.get("급감대기") or {}
    pending_new = {}
    decided = set()        # 이번 실행에서 급감 판단까지 간 자료
    transient_only = True  # 실패가 모두 '잠깐 끊김'이었는지
    ok = True
    ready = {}
    for name, path, label in [
        ("emergency", "ErmctInfoInqireService/getEgytListInfoInqire", "응급의료기관"),
        ("pharmacy", "ErmctInsttInfoInqireService/getParmacyListInfoInqire", "약국"),
    ]:
        allowed = PHARMACY_FIELDS if name == "pharmacy" else EMERGENCY_FIELDS
        try:
            rows = fetch(path, label)
            rows = keep_fields(rows, allowed)
            check_values(rows)
            rows = mask_mobile(rows)
            if not rows:
                raise RuntimeError("0건")
            if leftover_mobile(rows):
                raise RuntimeError("휴대폰 번호로 보이는 값이 남아 저장하지 않고 기존 자료를 유지합니다.")
            rows, removed = drop_blank_rows(rows)
            check_required(rows)
            # [v06 · 피트 v05 F2] 주소에서 구를 정확히 하나 뽑지 못한 줄(용인 3개 구 밖·모양 이상)이 있으면 저장하지 않음
            outside = sum(1 for r in rows if gu_of(r.get("dutyAddr")) is None)
            if outside:
                status.setdefault("사람확인필요", []).append(name)
                raise RuntimeError(f"주소에서 용인시 구를 찾지 못한 줄이 {outside}건 있어 저장하지 않습니다. 사람 확인 필요.")
            n0 = len(rows)
            rows, dup = dedupe(rows)
            if dup > n0 * MAX_DUP_RATIO:
                raise RuntimeError(f"같은 기관이 {dup}건 겹쳐 수집 이상으로 보고 저장하지 않습니다.")
            cc = code_conflicts(rows)       # 실제 운영 자료에도 6건(1.4%) 있음 → 기록하고, 5% 넘을 때만 수집 이상으로 봄(화면은 이름·주소가 겹치는 약국을 이미 '보류'로 숨김)
            if cc > len(rows) * MAX_DUP_RATIO:
                status.setdefault("사람확인필요", []).append(name)
                raise RuntimeError(f"이름·주소가 같은데 기관 코드가 다른 줄이 {cc}건으로 많아 저장하지 않습니다. 사람 확인 필요.")
            prev_data, prev_state = _read_prev(os.path.join(OUT, name + ".json"), allowed)
            if prev_state == "손상":
                status.setdefault("사람확인필요", []).append(name)
                raise RuntimeError("이전 자료 파일이 손상됐거나 검사를 통과하지 못해 비교할 수 없어 저장하지 않습니다. 사람 확인 필요.")
            prev = int(prev_data.get("건수") or 0)
            held = check_drop(name, rows, prev_data.get("목록") or [], prev, pending_old)
            decided.add(name)
            if held:
                if held[1]:
                    pending_new[name] = held[1]
                else:
                    status.setdefault("사람확인필요", []).append(name)
                raise RuntimeError(held[0])
            ready[name] = rows
            status[name] = {"상태": "수집 성공", "건수": len(rows), "구별": gu_counts(rows)}
            if dup:
                status[name]["겹친 줄"] = dup
            if cc:
                status[name]["코드 다른 같은 기관"] = cc
            if removed:
                status[name]["빼낸 줄"] = {"건수": removed, "이유": "이름 또는 주소 없음"}
        except Exception as e:
            ok = False
            if not isinstance(e, TransientError):
                transient_only = False
            status[name] = {"상태": "실패", "반영": "아니오", "이유": str(e)[:200]}
            print(label, "실패:", str(e)[:200])
    # [v06 · 피트 v05 F4] 두 자료가 모두 통과했을 때만 함께 반영(하나라도 실패하면 아무 자료도 바꾸지 않음 → 상태 표시와 실제 게시 파일이 늘 같음)
    for name in ready:
        if ok:
            status[name]["상태"], status[name]["반영"] = "성공", "예"
        else:
            status[name]["반영"] = "아니오"
            status[name]["이유"] = "다른 자료가 실패해 함께 반영하지 않음(기존 게시 자료 유지)"
    if pending_new:
        status["급감대기"] = pending_new
    if ok:
        # [v07 · 피트 v06 P3] 약국·응급·상태 세 파일을 한 묶음으로 교체(중간 오류 시 모두 원래대로)
        finalize_status(status, old_status, decided, set(ready), True, day)   # 두 자료 저장 → 이전 기록 해소, 실패 종류 없음
        try:
            write_bundle([(os.path.join(OUT, n + ".json"), {"확인한 때": now, "건수": len(r), "목록": r}) for n, r in ready.items()]
                         + [(os.path.join(OUT, "status.json"), status)])
        except Exception as e:
            fail = {"확인한 때": now, "출처": status["출처"], "상태": "실패", "이유": str(e)[:200]}
            if pending_new:
                fail["급감대기"] = pending_new
            for n in ready:
                fail[n] = {"상태": "실패", "반영": "아니오", "이유": "묶음 저장 실패"}
            if "복구 실패" in str(e):
                fail["사람확인필요"] = sorted(ready)
            print("저장 실패:", str(e)[:200])
            _finish(fail, old_status, decided, set(), False, day)     # 저장 못 함 → 아무 기록도 해제하지 않음, 다시 시도 안 함
        sys.exit(0)   # [v04 · 피트 v03 원칙 3] 실제 저장에 성공한 경우에만, 그리고 이 경우엔 언제나 '성공'(저장한 자료가 워크플로에서 되돌려지는 일 없음)
    _finish(status, old_status, decided, set(), transient_only, day)

if __name__ == "__main__":
    main()
