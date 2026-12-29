#!/usr/bin/env python3
"""[모의 03 수신 시험] 03 통합 대시보드가 받는다고 보고, 공통 양식 v1 그대로인지 읽기만 해서 검사.
사용: python3 -I check_received.py 대시보드요약_v1.json  → 통과 0 / 실패 1 (실패 이유는 고정 문구)"""
import json, sys
TOP = ["사업","기간","갱신시각","상태","수집","방문_회","지난달_방문_회","문의_건","지역","들어온곳_상위3"]
REG = ["지역이름","지역화면_방문_회","지난달_회","대상수","대상단위","대상출처","대상확인일","천당_방문"]
STATES = {"정상","주의","문제","자료 없음","갱신 지연"}
def num(v): return v is None or (isinstance(v,(int,float)) and not isinstance(v,bool) and v >= 0)
def check(d):
    if not isinstance(d, dict) or list(d) != TOP: return "맨 위 칸이 양식과 다름"
    if d["사업"] not in ("효자","효숲","살림과 장부"): return "사업 이름"
    if d["상태"] not in STATES: return "상태 값"
    for k in ("방문_회","지난달_방문_회","문의_건"):
        if not num(d[k]): return "숫자 칸"
    if d["수집"] == "실패" and any(d[k] is not None for k in ("방문_회","지난달_방문_회","문의_건")): return "수집 실패인데 숫자 있음"
    if d["수집"] == "실패" and d["상태"] == "정상": return "수집 실패인데 정상"
    for r in d["지역"]:
        if not isinstance(r, dict) or list(r) != REG: return "지역 칸이 양식과 다름"
        if not (num(r["지역화면_방문_회"]) and num(r["지난달_회"]) and num(r["대상수"]) and num(r["천당_방문"])): return "지역 숫자 칸"
        if r["대상수"] in (None, 0) and r["천당_방문"] is not None: return "대상 없음인데 천당 있음"
        if r["천당_방문"] is not None and (r["대상단위"] != "명" or not r["대상출처"] or not r["대상확인일"]): return "천당 근거 부족"
    if len(d["들어온곳_상위3"]) > 3: return "들어온 곳 3개 초과"
    for s in d["들어온곳_상위3"]:
        if not isinstance(s, dict) or list(s) != ["이름","회"] or not num(s["회"]) or s["회"] is None: return "들어온 곳 칸"
    if "달성률" in json.dumps(d, ensure_ascii=False): return "달성률 칸 있음"
    return None
if __name__ == "__main__":
    try: d = json.load(open(sys.argv[1], encoding="utf-8"))
    except Exception: print("수신 실패: 읽을 수 없음"); sys.exit(1)
    e = check(d); print("수신 통과" if not e else "수신 실패: " + e); sys.exit(1 if e else 0)
