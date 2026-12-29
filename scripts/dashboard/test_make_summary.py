#!/usr/bin/env python3
"""요약 파일 필수 시험 2건(가상 자료만): ① 대상 자료 없음·0 처리 ② 값 속 개인정보 검사"""
import copy, json, os, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import make_summary as M
base = json.load(open(os.path.join(HERE, "가상자료", "정상_v1.json"), encoding="utf-8"))
bad = 0
def ok(cond, msg):
    global bad
    print(("통과 " if cond else "실패 ") + msg); bad += (0 if cond else 1)

# ① 대상 자료 없음·0 처리
s = M.build(copy.deepcopy(base)); R = {r["지역이름"]: r for r in s["지역"]}
ok(R["용인시"]["천당_방문"] == 1.9, "용인 천당 = 380/200000*1000 = 1.9")
ok(R["수원시"]["대상수"] is None and R["수원시"]["천당_방문"] is None, "대상수 0 → 대상 null·천당 null")
ok(R["성남시"]["천당_방문"] is None, "대상수 빈칸 → 천당 null")
ok(R["안양시"]["천당_방문"] is None, "대상수 음수 → 천당 null")
x = copy.deepcopy(base); x["지역"][0]["대상수"] = "이십만"; ok(M.build(x)["지역"][0]["천당_방문"] is None, "대상수 문자 → 천당 null")
x = copy.deepcopy(base); x["지역"][0]["대상수"] = 1.5; ok(M.build(x)["지역"][0]["천당_방문"] is None, "대상수 소수 → 천당 null")
ok(M.rank(s) == ["용인시"], "순위는 대상 자료 있는 지역만(용인시 1곳)")
ok(R["수원시"]["대상출처"] is None, "대상 없음이면 출처·확인일도 비움")
ok([t["이름"] for t in s["들어온곳_상위3"]] == ["검색", "가족", "경로 미확인"], "들어온곳 상위 3개, 많은 순")
x = copy.deepcopy(base); x["수집"] = "실패"; f = M.build(x)
ok(f["방문_회"] is None and f["지역"][0]["지역화면_방문_회"] is None and f["들어온곳_상위3"] == [], "수집 실패 → 숫자 0이 아니라 null")
x = copy.deepcopy(base); x["방문_회"] = 0; ok(M.build(x)["방문_회"] == 0, "진짜 0은 0으로 유지")
ok("달성률" not in json.dumps(s, ensure_ascii=False), "달성률 칸 없음")
keys = set(s.keys()); ok(keys == {"사업","기간","갱신시각","상태","수집","방문_회","지난달_방문_회","문의_건","지역","들어온곳_상위3"}, "양식 밖 칸 없음")

# ② 값 속 개인정보 검사 — 막혀야 함
def blocked(mut, msg):
    x = copy.deepcopy(base); mut(x)
    try: M.build(x); ok(False, msg + " (안 막힘)")
    except M.Stop as e: ok(True, msg + " → 멈춤: " + str(e))
blocked(lambda x: x["들어온곳_상위3"].append({"이름": "010-1234-5678", "회": 1}), "전화번호")
blocked(lambda x: x.update({"상태": "주의 hong@example.com"}), "이메일")
blocked(lambda x: x["지역"][0].update({"대상출처": "900101-1234567"}), "주민번호 모양")
blocked(lambda x: x["들어온곳_상위3"].append({"이름": "김철수", "회": 1}), "사람 이름(허용 목록 밖)")
blocked(lambda x: x["들어온곳_상위3"].append({"이름": "치매 초기 증상 병원", "회": 1}), "검색어 원문(허용 목록 밖)")
blocked(lambda x: x["지역"][0].update({"지역이름": "용인시 처인구 금령로 20"}), "주소")
blocked(lambda x: x.update({"메모": "031 324 2114"}), "칸 이름 밖 값 속 전화(공백)")
blocked(lambda x: x.update({"사업": "효숲"}), "다른 사업 이름")

# [피트 보완 73a2aeb] 추가 시험
x = copy.deepcopy(base); del x["지역"][0]["대상출처"]; ok(M.build(x)["지역"][0]["천당_방문"] is None and M.rank(M.build(x)) == [], "P1 출처 없으면 대상 자료로 인정 안 함·순위 제외")
x = copy.deepcopy(base); del x["지역"][0]["대상확인일"]; ok(M.build(x)["지역"][0]["천당_방문"] is None, "P1 확인일 없으면 순위 제외")
x = copy.deepcopy(base); x["지역"][0]["대상출처"] = "어느 블로그"
try: M.build(x); ok(False, "P1 공식 출처 아님 막힘")
except M.Stop: ok(True, "P1 공식 출처 아님 막힘")
x = copy.deepcopy(base); x["수집"] = "실패"; x["상태"] = "정상"; ok(M.build(x)["상태"] == "갱신 지연", "P1 수집 실패인데 정상 → 갱신 지연")
x = copy.deepcopy(base); x["수집"] = "실패"; x["상태"] = "문제"; ok(M.build(x)["상태"] == "문제", "P1 수집 실패·문제는 문제 유지")
x = copy.deepcopy(base); x["수집"] = "부분(3개 중 2개)"; x["상태"] = "정상"; ok(M.build(x)["상태"] == "주의", "P1 부분 수집인데 정상 → 주의")
blocked(lambda x: x.update({"수집": "부분(3개 중 3개)"}), "P2 부분 수집 건수 모순")
blocked(lambda x: x.update({"갱신시각": "2027-02-30 07:50"}), "P2 없는 날짜")
blocked(lambda x: x.update({"기간": "2027-13"}), "P2 없는 달")
blocked(lambda x: x["지역"][1].update({"지역이름": "용인시"}), "P2 중복 지역")
blocked(lambda x: x["들어온곳_상위3"].append({"이름": "검색", "회": 1}), "P2 중복 들어온 곳")
blocked(lambda x: x["지역"][0].update({"대상확인일": "2027-01-32"}), "P2 확인일 없는 날짜")
x = copy.deepcopy(base); x["방문_회"] = 10**12; ok(M.build(x)["방문_회"] is None, "P1 숫자 범위 밖 → null")
x = copy.deepcopy(base); x["홍길동_010-1234-5678"] = 1
try: M.build(x); ok(False, "P1 양식 밖 칸")
except M.Stop as e: ok("홍길동" not in str(e) and "010" not in str(e), "P1 양식 밖 칸은 막고 기록에 칸 이름 원문을 남기지 않음")

# [피트 재검수 69b6bc1] 추가 시험
x = copy.deepcopy(base); x["지역"][0]["지역이름"] = {"홍길동": "x"}
try: M.build(x); ok(False, "재P1 중첩 자료")
except M.Stop as e: ok("홍길동" not in str(e), "재P1 잘못된 중첩 자료 막고 기록에 칸 이름 원문 없음")
x = copy.deepcopy(base); x["상태"] = "a 010-1234-5678"
try: M.build(x)
except M.Stop as e: ok("상태" not in str(e) and "010" not in str(e), "재P1 개인정보 멈춤 기록은 고정 문구만")
x = copy.deepcopy(base); x["지역"][0]["대상확인일"] = "2027-02-01"; ok(M.build(x)["지역"][0]["천당_방문"] is None, "재P1 갱신시각보다 미래 확인일은 인정 안 함")
x = copy.deepcopy(base); x["지역"][0]["대상단위"] = "가구"; ok(M.build(x)["지역"][0]["천당_방문"] is None and M.rank(M.build(x)) == [], "재P1 단위 가구는 순위 기준(명)과 달라 제외")
import unittest.mock as um
with tempfile.TemporaryDirectory() as d2:
    i2 = os.path.join(d2, "in.json"); o2 = os.path.join(d2, "out.json")
    json.dump(base, open(i2, "w", encoding="utf-8"), ensure_ascii=False); M.main(["", i2, o2]); keep = open(o2, encoding="utf-8").read()
    with um.patch.object(M.os, "replace", side_effect=OSError("교체 실패 흉내")):
        try: M.main(["", i2, o2])
        except OSError: pass
    ok(os.path.exists(o2) and open(o2, encoding="utf-8").read() == keep, "재P2 교체 도중 실패해도 현재 정상 파일 유지")

# 파일로 실행: 멈추면 파일을 만들지 않고 기록만
with tempfile.TemporaryDirectory() as d:
    x = copy.deepcopy(base); x["상태"] = "010-1234-5678"; i = os.path.join(d, "in.json"); o = os.path.join(d, "대시보드요약_v1.json")
    json.dump(x, open(i, "w", encoding="utf-8"), ensure_ascii=False)
    r = subprocess.run([sys.executable, "-I", os.path.join(HERE, "make_summary.py"), i, o], capture_output=True, text=True)
    ok(r.returncode == 2 and not os.path.exists(o) and os.path.exists(o + ".멈춤기록.txt"), "개인정보 있으면 파일 안 만들고 멈춤 기록 남김")
    j = os.path.join(d, "in2.json"); json.dump(base, open(j, "w", encoding="utf-8"), ensure_ascii=False)
    r = subprocess.run([sys.executable, "-I", os.path.join(HERE, "make_summary.py"), j, o], capture_output=True, text=True)
    ok(r.returncode == 0 and os.path.exists(o), "정상 가상 자료는 파일 만듦")
    first = open(o, encoding="utf-8").read()
    x = copy.deepcopy(base); x["방문_회"] = 500; json.dump(x, open(j, "w", encoding="utf-8"), ensure_ascii=False)
    r = subprocess.run([sys.executable, "-I", os.path.join(HERE, "make_summary.py"), j, o], capture_output=True, text=True)
    ok(r.returncode == 0 and open(o + ".이전.json", encoding="utf-8").read() == first and json.load(open(o, encoding="utf-8"))["방문_회"] == 500 and not os.path.exists(o + ".tmp"), "P2 새 파일로 바꿀 때 이전 정상 파일 보존·임시 파일 남지 않음")
    x["상태"] = "010-1234-5678"; json.dump(x, open(j, "w", encoding="utf-8"), ensure_ascii=False)
    subprocess.run([sys.executable, "-I", os.path.join(HERE, "make_summary.py"), j, o], capture_output=True, text=True)
    ok(json.load(open(o, encoding="utf-8"))["방문_회"] == 500 and "010" not in open(o + ".멈춤기록.txt", encoding="utf-8").read(), "P2 멈추면 기존 정상 파일 그대로, 기록에 값 원문 없음")
# 모의 03 수신 시험(읽기만)
import check_received as CR
ok(CR.check(M.build(copy.deepcopy(base))) is None, "모의 03 수신: 정상 가상 파일 통과")
for st in ("정상", "주의", "문제", "자료 없음", "갱신 지연"):
    x = copy.deepcopy(base); x["상태"] = st; x["수집"] = "실패"; ok(CR.check(M.build(x)) is None, "모의 03 수신: 수집 실패 · 입력 상태 " + st)
bad1 = M.build(copy.deepcopy(base)); bad1["달성률"] = 21; ok(CR.check(bad1) is not None, "모의 03 수신: 양식 밖 칸은 거부")
bad2 = M.build(copy.deepcopy(base)); bad2["지역"][1]["천당_방문"] = 3.0; ok(CR.check(bad2) is not None, "모의 03 수신: 대상 없음인데 천당 있으면 거부")
# [피트 2회차 753782d] 수신 검사 보완
g = M.build(copy.deepcopy(base))
b = copy.deepcopy(g); b["수집"] = "실패"; b["상태"] = "갱신 지연"; b["방문_회"] = b["지난달_방문_회"] = b["문의_건"] = None; b["들어온곳_상위3"] = []
ok(CR.check(b) is not None, "수신: 수집 실패인데 지역별 숫자 남으면 거부")
b = copy.deepcopy(g); b["지역"][0]["지역화면_방문_회"] = 380.5; ok(CR.check(b) is not None, "수신: 방문 소수점 거부")
b = copy.deepcopy(g); b["지역"][0]["천당_방문"] = 9.99; ok(CR.check(b) is not None, "수신: 잘못 계산된 천당 거부")
b = copy.deepcopy(g); b["지역"][0]["지역이름"] = 7; ok(CR.check(b) is not None, "수신: 글자 칸에 숫자 거부")
b = copy.deepcopy(g); b["지역"] = "용인"; ok(CR.check(b) is not None, "수신: 목록 칸 자료형 거부")
b = copy.deepcopy(g); b["방문_회"] = True; ok(CR.check(b) is not None, "수신: 참/거짓 값 거부")
with tempfile.TemporaryDirectory() as d3:
    fp = os.path.join(d3, "dup.json"); txtd = json.dumps(g, ensure_ascii=False)
    open(fp, "w", encoding="utf-8").write(txtd[:-1] + ', "상태": "정상"}')
    r = subprocess.run([sys.executable, "-I", os.path.join(HERE, "check_received.py"), fp], capture_output=True, text=True)
    ok(r.returncode == 1 and "두 번" in r.stdout, "수신: 중복 JSON 칸 거부")
    fp2 = os.path.join(d3, "ok.json"); json.dump(g, open(fp2, "w", encoding="utf-8"), ensure_ascii=False)
    r = subprocess.run([sys.executable, "-I", os.path.join(HERE, "check_received.py"), fp2], capture_output=True, text=True)
    ok(r.returncode == 0, "수신: 정상 파일은 파일로 읽어도 통과")
print("요약 파일 필수 시험 " + ("통과" if not bad else f"실패 {bad}건")); sys.exit(1 if bad else 0)
