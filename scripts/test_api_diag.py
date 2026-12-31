# [시험 전용 2026-12-31 · 클로드] 자동 갱신 실패 원인 진단. 서비스마다 1번만(1쪽·1건) 요청하고
# HTTP 번호·결과 코드·응답 앞부분만 기록에 남긴다. 인증키는 어디에도 쓰지 않는다(응답에 섞여도 가림).
import os, urllib.request, urllib.parse, urllib.error, re, socket, time
KEY = os.environ.get("DATA_GO_KR_KEY", "")
import string
print("키 있음:", bool(KEY), "길이:", len(KEY), "앞뒤 공백·줄바꿈:", KEY != KEY.strip(), "정리 뒤 길이:", len(KEY.strip()))
_k = KEY.strip()
print("글자 종류 — 16진수만:", all(c in string.hexdigits for c in _k), "%포함:", "%" in _k, "+/= 포함:", any(c in "+/=" for c in _k), "가운데 공백:", any(c.isspace() for c in _k))
BASE = "https://apis.data.go.kr/B552657"
T = [("약국", "ErmctInsttInfoInqireService/getParmacyListInfoInqire"),
     ("응급", "ErmctInfoInqireService/getEgytListInfoInqire"),
     ("병의원", "HsptlAsembySearchService/getHsptlMdcncListInfoInqire")]
def hide(s):
    if KEY: s = s.replace(KEY, "[키]").replace(urllib.parse.quote(KEY, safe=""), "[키]")
    return re.sub(r"\s+", " ", s)[:300]
try:
    print("apis.data.go.kr 주소:", sorted({a[4][0] for a in socket.getaddrinfo("apis.data.go.kr", 443)}))
except Exception as e:
    print("주소 찾기 실패:", type(e).__name__)
for name, path in T:
    for keyed in ("그대로", "공백정리"):
        q = {"pageNo": "1", "numOfRows": "1", "Q0": "경기도", "Q1": "용인시 처인구"}
        q["serviceKey"] = KEY if keyed == "그대로" else KEY.strip()
        url = f"{BASE}/{path}?" + urllib.parse.urlencode(q, safe=":/")
        t0 = time.time()
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=30) as r:
                code, body, hd = r.status, r.read(600).decode("utf-8", "replace"), dict(r.headers)
        except urllib.error.HTTPError as e:
            code, body, hd = e.code, e.read(600).decode("utf-8", "replace"), dict(e.headers)
        except Exception as e:
            code, body, hd = "연결 실패 " + type(e).__name__ + " " + hide(str(e)), "", {}
        print(f"[{name}] 키{keyed} HTTP={code} {time.time()-t0:.1f}초 Server={hd.get('Server')} 본문={hide(body)}")
# 3회차 2026-12-31 10:20 키 교체 뒤 확인
