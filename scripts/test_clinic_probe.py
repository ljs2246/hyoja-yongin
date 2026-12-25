# [시험 전용 · 운영 미반영] 용인 일반 병·의원 자료 받기 시험 (2026-12-24, 작성: 클로드)
# 국립중앙의료원_전국 병·의원 찾기 서비스(B552657/HsptlAsembySearchService)가
# 기존 인증키로 호출되는지, 용인 3개 구 건수·칸 채움 비율·진료과목 필터가 되는지만 확인한다.
# - 인증키는 환경변수로만 읽고 출력하지 않는다.
# - 결과 파일에는 건수·칸 이름·비율만 남긴다. 전화번호·자유 서술 칸 내용은 저장하지 않는다.
import json, os, re, time, urllib.parse, urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone, timedelta

KEY = os.environ.get("DATA_GO_KR_KEY", "").strip()
BASE = "https://apis.data.go.kr/B552657/HsptlAsembySearchService"
GU = ["처인구", "기흥구", "수지구"]
KST = timezone(timedelta(hours=9))
OUT = os.path.join(os.path.dirname(__file__), "..", "data_test")
MOBILE = re.compile(r"01[016789][\s\-.)]*\d{3,4}[\s\-.]*\d{4}")
calls = 0

def get(op, params, rows=100, page=1):
    global calls
    q = {"serviceKey": KEY, "pageNo": str(page), "numOfRows": str(rows)}
    q.update(params)
    url = f"{BASE}/{op}?" + urllib.parse.urlencode(q, safe=":/")
    last = None
    for _ in range(3):
        try:
            calls += 1
            with urllib.request.urlopen(url, timeout=30) as r:
                root = ET.fromstring(r.read())
            code = (root.findtext(".//resultCode") or "").strip()
            if code not in ("00", ""):
                return None, None, "결과코드 " + code + " " + (root.findtext(".//resultMsg") or "")[:80]
            items = [{c.tag: (c.text or "").strip() for c in it} for it in root.iter("item")]
            t = root.findtext(".//totalCount")
            return items, (int(t) if t else None), None
        except Exception as e:
            last = type(e).__name__
            time.sleep(3)
    return None, None, "요청 실패 " + last

def all_rows(params):
    rows, total, page = [], None, 1
    while page <= 60:
        items, t, err = get("getHsptlMdcncListInfoInqire", params, 200, page)
        if err:
            return None, None, err
        total = t
        rows += items
        if not items or (total is not None and len(rows) >= total):
            break
        page += 1
    return rows, total, None

res = {"시험": "용인 일반 병·의원 자료 받기 시험(시험 갈래, 운영 미반영)",
       "실행시각": datetime.now(KST).strftime("%Y-%m-%d %H:%M"),
       "구별": {}, "오류": []}
everything = []
for gu in GU:
    got = None
    for q1 in (f"용인시 {gu}", f"용인시{gu}"):
        rows, total, err = all_rows({"Q0": "경기도", "Q1": q1})
        if err:
            res["오류"].append(f"{gu} {q1}: {err}")
            continue
        if rows:
            got = (q1, rows, total)
            break
    if got:
        q1, rows, total = got
        res["구별"][gu] = {"검색어": q1, "totalCount": total, "받은건수": len(rows)}
        everything += rows
    else:
        res["구별"][gu] = {"받은건수": 0}

n = len(everything)
res["전체건수"] = n
if n:
    keys = sorted({k for r in everything for k in r})
    res["칸별채움비율(%)"] = {k: round(100 * sum(1 for r in everything if r.get(k)) / n, 1) for k in keys}
    div = {}
    for r in everything:
        d = r.get("dutyDivNam") or "(없음)"
        div[d] = div.get(d, 0) + 1
    res["기관구분별건수"] = dict(sorted(div.items(), key=lambda x: -x[1]))
    res["hpid중복"] = n - len({r.get("hpid") for r in everything})
    free = ("dutyEtc", "dutyInf", "dutyMapimg")
    res["자유서술칸_휴대폰모양_건수"] = sum(1 for r in everything if any(MOBILE.search(r.get(f, "")) for f in free))
    res["대표전화_휴대폰모양_건수"] = sum(1 for r in everything if MOBILE.search(r.get("dutyTel1", "")))
    res["진료시간_하루라도있음_건수"] = sum(1 for r in everything if any(r.get(f"dutyTime{i}s") for i in range(1, 9)))
    res["좌표있음_건수"] = sum(1 for r in everything if r.get("wgs84Lat") and r.get("wgs84Lon"))

# [v2 2026-12-24 14:2x] 받기 프로그램이 숨긴 대표전화의 '모양'만 확인(숫자는 9로 바꿔 저장, 실제 번호는 저장 안 함)
TEL_OK = re.compile(r"^0(?:2|[3-6][1-5]|70|80)-\d{3,4}-\d{4}$|^1[5-9]\d{2}-\d{4}$")
if n:
    shapes = {}
    for r in everything:
        t = r.get("dutyTel1", "")
        if not TEL_OK.match(t):
            sh = re.sub(r"[0-9]", "9", t)[:20] or "(빈 값)"
            if MOBILE.search(t):
                sh = "휴대폰 모양(010 등)"
            shapes[sh] = shapes.get(sh, 0) + 1
    res["숨긴대표전화_모양별건수"] = dict(sorted(shapes.items(), key=lambda x: -x[1]))
    res["숨긴대표전화_앞자리"] = {}
    for r in everything:
        t = r.get("dutyTel1", "")
        if not TEL_OK.match(t) and not MOBILE.search(t):
            k = t[:4] if t else "(빈 값)"
            res["숨긴대표전화_앞자리"][k] = res["숨긴대표전화_앞자리"].get(k, 0) + 1

# 진료과목 필터(QD) 시험: 처인구에서 과목별 건수만 확인
qd = {}
q1 = res["구별"].get("처인구", {}).get("검색어", "용인시 처인구")
for i in range(1, 81):   # v2: 치과·한방 과목 코드 범위 확인(D001~D080)
    code = f"D{i:03d}"
    items, t, err = get("getHsptlMdcncListInfoInqire", {"Q0": "경기도", "Q1": q1, "QD": code}, 1)
    qd[code] = t if not err else err
res["처인구_진료과목코드별건수(QD)"] = qd

# 기본정보(상세) 칸 이름: 첫 기관 1곳만, 값은 저장하지 않음
if n:
    items, t, err = get("getHsptlBassInfoInqire", {"HPID": everything[0].get("hpid", "")}, 1)
    res["상세조회_칸이름"] = sorted({k for r in (items or []) for k in r}) if not err else err
    if items:
        dg = items[0].get("dgidIdName", "")
        res["상세조회_진료과목칸_예시형식"] = "쉼표 구분 목록" if "," in dg else ("값 있음" if dg else "비어 있음")

res["호출횟수"] = calls
os.makedirs(OUT, exist_ok=True)
with open(os.path.join(OUT, "clinic_probe_summary.json"), "w", encoding="utf-8") as f:
    json.dump(res, f, ensure_ascii=False, indent=1)
print(json.dumps({k: res[k] for k in ("구별", "전체건수", "오류", "호출횟수") if k in res}, ensure_ascii=False))
