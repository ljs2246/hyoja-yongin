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

# 파일로 실행: 멈추면 파일을 만들지 않고 기록만
with tempfile.TemporaryDirectory() as d:
    x = copy.deepcopy(base); x["상태"] = "010-1234-5678"; i = os.path.join(d, "in.json"); o = os.path.join(d, "대시보드요약_v1.json")
    json.dump(x, open(i, "w", encoding="utf-8"), ensure_ascii=False)
    r = subprocess.run([sys.executable, "-I", os.path.join(HERE, "make_summary.py"), i, o], capture_output=True, text=True)
    ok(r.returncode == 2 and not os.path.exists(o) and os.path.exists(o + ".멈춤기록.txt"), "개인정보 있으면 파일 안 만들고 멈춤 기록 남김")
    j = os.path.join(d, "in2.json"); json.dump(base, open(j, "w", encoding="utf-8"), ensure_ascii=False)
    r = subprocess.run([sys.executable, "-I", os.path.join(HERE, "make_summary.py"), j, o], capture_output=True, text=True)
    ok(r.returncode == 0 and os.path.exists(o), "정상 가상 자료는 파일 만듦")
print("요약 파일 필수 시험 " + ("통과" if not bad else f"실패 {bad}건")); sys.exit(1 if bad else 0)
