# [HJ-019 v4.1 연습 2026-12-26 · 작성: 클로드] 실제 GitHub Actions에서 '한 번만 쓰기' 표시를 확인. 공공데이터를 부르지 않음.
# - 인증키 없음(가짜 글자) · fetch_clinics.call과 urllib.request.urlopen을 모두 '부르면 실패'로 바꿔 끼움 → 실제 네트워크 호출 0
import os, sys, json, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import fetch_clinics as fc

net = []
def no_net(*a, **k):
    net.append(1); raise RuntimeError("연습: 네트워크 금지")
urllib.request.urlopen = no_net
tried = []
def fake_call(params):
    tried.append(1); raise fc.ApiError("연습: 부르지 않음")
fc.call = fake_call
fc.fd.KEY = "연습용-가짜"           # fetch_clinics가 따로 읽어 둔 fetch_data에 넣음

out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")
rid = os.environ["CLINIC_RUN_ID"]
rt = os.environ.get("RUNNER_TEMP", "")
marker = os.path.join(rt, f"hyoja_clinic_reservation_used_{rid}")
res = {"GITHUB_ACTIONS": os.environ.get("GITHUB_ACTIONS"), "RUNNER_TEMP 있음": os.path.isdir(rt), "표시 전": os.path.exists(marker)}
status_path = os.path.join(out, "clinics_status.json")
before_status = open(status_path, encoding="utf-8").read() if os.path.exists(status_path) else None
rc1 = fc.main(out, "run")            # 1번째: 예약 사용 표시를 만들고 가짜 호출 1번에서 멈춤(종료 1)
res.update({"1번째 종료": rc1, "1번째 가짜 호출": len(tried), "표시 후": os.path.exists(marker)})
n = len(tried)
rc2 = fc.main(out, "run")            # 2번째: 같은 실행 이름 → 표시가 있어 부르지 않음
st = json.load(open(status_path, encoding="utf-8"))
res.update({"2번째 종료": rc2, "2번째 추가 호출": len(tried) - n, "2번째 이유": st.get("이유", "")[:60], "실제 네트워크 호출": len(net)})
if before_status is None:
    os.remove(status_path)
else:
    open(status_path, "w", encoding="utf-8").write(before_status)   # 연습이 바꾼 상태 파일은 원래대로(올리지 않음)
print(json.dumps(res, ensure_ascii=False))
ok = (res["GITHUB_ACTIONS"] == "true" and res["RUNNER_TEMP 있음"] and not res["표시 전"] and rc1 == 1 and res["1번째 가짜 호출"] >= 1
      and res["표시 후"] and rc2 == 1 and res["2번째 추가 호출"] == 0 and "이미 썼거나" in res["2번째 이유"] and len(net) == 0)
print("연습 결과:", "통과" if ok else "실패")
sys.exit(0 if ok else 1)
