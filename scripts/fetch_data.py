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

def call_page(path, params, page):
    q = {"serviceKey": KEY, "pageNo": str(page), "numOfRows": "200"}
    q.update(params)
    url = f"{BASE}/{path}?" + urllib.parse.urlencode(q, safe=":/")
    last = None
    for i in range(3):
        try:
            with urllib.request.urlopen(url, timeout=30) as r:
                body = r.read()
            root = ET.fromstring(body)
            code = (root.findtext(".//resultCode") or "").strip()
            if code not in ("00", ""):
                raise RuntimeError("API 결과 코드 " + code + " " + (root.findtext(".//resultMsg") or ""))
            items = [{c.tag: (c.text or "").strip() for c in it} for it in root.iter("item")]
            total_text = root.findtext(".//totalCount")
            total = int(total_text) if total_text is not None else None
            if total is not None and total < 0:
                raise ValueError("invalid totalCount")
            return items, total
        except Exception as e:  # 키가 들어간 주소는 오류 문구에 넣지 않음
            last = "공공데이터 요청 실패 (" + type(e).__name__ + ")"
            time.sleep(3)
    raise RuntimeError(last)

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
_SEP = r"[\s\-.()/\u2010-\u2015\u2212\u00b7\u30fb~_,:]*"
_MOB = re.compile(r"(?<![0-9])(?<![0-9]\.)(?:(?:\+|00)?82" + _SEP + r"(?:0" + _SEP + r")?|0)1[016789]" + _SEP + r"\d{3,4}" + _SEP + r"\d{4}(?![0-9])")
_MOB_WIDE = re.compile(r"(?<![0-9])(?<![0-9]\.)(?:\+?82\D{0,4}0?|0)\D{0,3}1[016789](?:\D{0,3}\d){7,8}(?![0-9])")
_SAFE = {"wgs84Lat", "wgs84Lon", "hpid", "phpid", "rnum", "postCdn1", "postCdn2"}
_SPACES = re.compile("[\u00a0\u1680\u2000-\u200b\u202f\u205f\u3000\ufeff]")
PHARMACY_FIELDS = {"dutyName", "dutyAddr", "wgs84Lat", "wgs84Lon", "hpid"} | {f"dutyTime{d}{x}" for d in range(1, 9) for x in "sc"}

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

def _read_json(path):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {}

def drop_blank_rows(rows):
    """(남은 줄, 뺀 줄 수)를 돌려준다."""
    bad = [r for r in rows if not (r.get("dutyName") or "").strip() or not (r.get("dutyAddr") or "").strip()]
    if len(bad) > len(rows) * MAX_BAD_RATIO:
        raise RuntimeError(f"이름·주소 빠진 자료가 {len(bad)}건이라 저장하지 않고 기존 자료를 유지합니다.")
    return [r for r in rows if r not in bad], len(bad)

def gu_counts(rows):
    return {gu: sum(1 for r in rows if gu in (r.get("dutyAddr") or "")) for gu in GU}

def _today():
    return datetime.now(KST).strftime("%Y-%m-%d")

def check_drop(name, rows, prev_rows, prev_count, pending, today=None):
    """저장해도 되면 None, 아니면 (이유, 대기 기록 또는 None)을 돌려준다. 대기 기록이 None이면 사람 확인 필요."""
    today = today or _today()
    n = len(rows)
    if not prev_count:
        if n >= MIN_FIRST.get(name, 1):
            return None
        return (f"비교할 이전 자료가 없고 {n}건뿐이라(최소 {MIN_FIRST.get(name, 1)}건) 저장하지 않습니다. 사람 확인 필요.", None)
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
    p = pending.get(name) or {}
    same = p.get("건수") and abs(n - p["건수"]) <= max(1, p["건수"] * 0.05)
    if same and p.get("날짜") == today:
        times = p.get("횟수", 1)          # 같은 날 다시 돌린 것은 세지 않음
    else:
        times = (p.get("횟수", 0) + 1) if same else 1
    if times >= CONFIRM_RUNS:
        return None
    where = (" ({} 30% 넘게 줄어듦)".format("·".join(gu_soft))) if gu_soft else ""
    return (f"건수가 {prev_count}건에서 {n}건으로 줄어{where} 수집 오류 의심, 이전 정상 자료를 유지합니다({times}/{CONFIRM_RUNS}번째).",
            {"건수": n, "횟수": times, "날짜": today})

def main():
    os.makedirs(OUT, exist_ok=True)
    if not KEY:
        print("DATA_GO_KR_KEY 가 비어 있습니다.")
        with open(os.path.join(OUT, "status.json"), "w", encoding="utf-8") as f:
            json.dump({"상태": "실패", "이유": "인증키(DATA_GO_KR_KEY)를 찾지 못함"}, f, ensure_ascii=False, indent=1)
        sys.exit(1)
    now = datetime.now(KST).strftime("%Y-%m-%d %H:%M")
    status = {"확인한 때": now, "출처": "국립중앙의료원(공공데이터포털)"}
    pending_old = _read_json(os.path.join(OUT, "status.json")).get("급감대기") or {}
    pending_new = {}
    ok = True
    for name, path, label in [
        ("emergency", "ErmctInfoInqireService/getEgytListInfoInqire", "응급의료기관"),
        ("pharmacy", "ErmctInsttInfoInqireService/getParmacyListInfoInqire", "약국"),
    ]:
        try:
            rows = fetch(path, label)
            if name == "pharmacy":
                rows = keep_fields(rows, PHARMACY_FIELDS)
            rows = mask_mobile(rows)
            if not rows:
                raise RuntimeError("0건")
            if leftover_mobile(rows):
                raise RuntimeError("휴대폰 번호로 보이는 값이 남아 저장하지 않고 기존 자료를 유지합니다.")
            rows, removed = drop_blank_rows(rows)
            prev_data = _read_json(os.path.join(OUT, name + ".json"))
            prev = int(prev_data.get("건수") or 0)
            held = check_drop(name, rows, prev_data.get("목록") or [], prev, pending_old)
            if held:
                if held[1]:
                    pending_new[name] = held[1]
                else:
                    status.setdefault("사람확인필요", []).append(name)
                raise RuntimeError(held[0])
            with open(os.path.join(OUT, name + ".json"), "w", encoding="utf-8") as f:
                json.dump({"확인한 때": now, "건수": len(rows), "목록": rows}, f, ensure_ascii=False, indent=1)
            status[name] = {"상태": "성공", "건수": len(rows)}
            if removed:
                status[name]["빼낸 줄"] = {"건수": removed, "이유": "이름 또는 주소 없음"}
        except Exception as e:
            ok = False
            status[name] = {"상태": "실패", "이유": str(e)[:200]}
            print(label, "실패:", str(e)[:200])
    if pending_new:
        status["급감대기"] = pending_new
    with open(os.path.join(OUT, "status.json"), "w", encoding="utf-8") as f:
        json.dump(status, f, ensure_ascii=False, indent=1)
    sys.exit(0 if ok else 1)

if __name__ == "__main__":
    main()
