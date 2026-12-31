# [시험 전용 2026-12-31 · 클로드] 4회차: 약국 기흥구 연결 끊김 원인 — 한 번에 받는 줄 수(200·100·50)와 User-Agent 유무 비교. 인증키 값 기록 0.
import os, urllib.request, urllib.parse, urllib.error, time
KEY = os.environ.get("DATA_GO_KR_KEY", "").strip()
URL = "https://apis.data.go.kr/B552657/ErmctInsttInfoInqireService/getParmacyListInfoInqire"
for rows in ("200", "100", "50"):
    for ua in (None, "Mozilla/5.0"):
        for gu in ("용인시 기흥구", "용인시 수지구"):
            q = {"serviceKey": KEY, "pageNo": "1", "numOfRows": rows, "Q0": "경기도", "Q1": gu}
            req = urllib.request.Request(URL + "?" + urllib.parse.urlencode(q, safe=":/"), headers={"User-Agent": ua} if ua else {})
            t0 = time.time()
            try:
                with urllib.request.urlopen(req, timeout=60) as r:
                    b = r.read(); res = f"HTTP={r.status} 크기={len(b)} 줄수={b.count(b'<item>')}"
            except urllib.error.HTTPError as e: res = f"HTTP={e.code}"
            except Exception as e: res = "실패 " + type(e).__name__
            print(f"[{gu}] 줄{rows} UA={'브라우저' if ua else '기본'} {res} {time.time()-t0:.1f}초")
            time.sleep(1)
