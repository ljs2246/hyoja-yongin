# [시험 전용 2026-12-31 · 클로드] 5회차: 약국 기흥구 0줄 응답의 본문 확인(1건만). 인증키 값 기록 0.
import os, urllib.request, urllib.parse, re
KEY = os.environ.get("DATA_GO_KR_KEY", "").strip()
URL = "https://apis.data.go.kr/B552657/ErmctInsttInfoInqireService/getParmacyListInfoInqire"
for gu in ("용인시 기흥구", "용인시 처인구"):
    q = {"serviceKey": KEY, "pageNo": "1", "numOfRows": "10", "Q0": "경기도", "Q1": gu}
    try:
        with urllib.request.urlopen(URL + "?" + urllib.parse.urlencode(q, safe=":/"), timeout=60) as r:
            b = r.read().decode("utf-8", "replace")
            print(f"[{gu}] HTTP={r.status} 줄수={b.count('<item>')} 머리={re.sub(r'<items>.*', '', b, flags=re.S)[:400].replace(KEY,'[키]')}")
    except Exception as e:
        print(f"[{gu}] 실패 {type(e).__name__}")
