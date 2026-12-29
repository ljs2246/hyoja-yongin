#!/usr/bin/env python3
"""[모의 03 수신 시험] 03 통합 대시보드가 받는다고 보고, 공통 양식 v1 그대로인지 읽기만 해서 검사.
사용: python3 -I check_received.py 대시보드요약_v1.json  → 통과 0 / 실패 1 (실패 이유는 고정 문구)"""
import json, sys
TOP = ["사업","기간","갱신시각","상태","수집","방문_회","지난달_방문_회","문의_건","지역","들어온곳_상위3"]
REG = ["지역이름","지역화면_방문_회","지난달_회","대상수","대상단위","대상출처","대상확인일","천당_방문"]
STATES = {"정상","주의","문제","자료 없음","갱신 지연"}
def num(v): return v is None or (isinstance(v,int) and not isinstance(v,bool) and v >= 0)          # [피트 2회차] 횟수·대상은 정수만
def fnum(v): return v is None or (isinstance(v,(int,float)) and not isinstance(v,bool) and v >= 0)
def txt(v): return v is None or isinstance(v,str)
class Dup(Exception): pass
def no_dup(pairs):
    keys=[k for k,_ in pairs]
    if len(keys)!=len(set(keys)): raise Dup()
    return dict(pairs)
def check(d):
    try:
        return _check(d)
    except Exception:
        return "형식이 잘못됨"
def _check(d):
    if not isinstance(d, dict) or list(d) != TOP: return "맨 위 칸이 양식과 다름"
    if d["사업"] not in ("효자","효숲","살림과 장부"): return "사업 이름"
    for k in ("기간","갱신시각","수집"):
        if not isinstance(d[k], str): return "글자 칸 자료형"
    if not isinstance(d["지역"], list) or not isinstance(d["들어온곳_상위3"], list): return "목록 칸 자료형"
    if d["상태"] not in STATES: return "상태 값"
    for k in ("방문_회","지난달_방문_회","문의_건"):
        if not num(d[k]): return "숫자 칸"
    if d["수집"] == "실패" and any(d[k] is not None for k in ("방문_회","지난달_방문_회","문의_건")): return "수집 실패인데 숫자 있음"
    if d["수집"] == "실패" and d["상태"] == "정상": return "수집 실패인데 정상"
    if d["수집"] == "실패" and (any(isinstance(r,dict) and (r.get("지역화면_방문_회") is not None or r.get("지난달_회") is not None) for r in d["지역"]) or d["들어온곳_상위3"]): return "수집 실패인데 지역·유입 숫자 있음"
    for r in d["지역"]:
        if not isinstance(r, dict) or list(r) != REG: return "지역 칸이 양식과 다름"
        if not (num(r["지역화면_방문_회"]) and num(r["지난달_회"]) and num(r["대상수"]) and fnum(r["천당_방문"])): return "지역 숫자 칸"
        if not all(txt(r[k]) for k in ("지역이름","대상단위","대상출처","대상확인일")) or not r["지역이름"]: return "지역 글자 칸 자료형"
        if r["천당_방문"] is not None and (r["지역화면_방문_회"] is None or not r["대상수"] or r["천당_방문"] != round(r["지역화면_방문_회"]*1000/r["대상수"],2)): return "천당 값이 계산과 다름"
        if r["대상수"] in (None, 0) and r["천당_방문"] is not None: return "대상 없음인데 천당 있음"
        if r["천당_방문"] is not None and (r["대상단위"] != "명" or not r["대상출처"] or not r["대상확인일"]): return "천당 근거 부족"
    if len(d["들어온곳_상위3"]) > 3: return "들어온 곳 3개 초과"
    for s in d["들어온곳_상위3"]:
        if not isinstance(s, dict) or list(s) != ["이름","회"] or not num(s["회"]) or s["회"] is None or not isinstance(s["이름"],str): return "들어온 곳 칸"
    if "달성률" in json.dumps(d, ensure_ascii=False): return "달성률 칸 있음"
    return None
if __name__ == "__main__":
    try: d = json.load(open(sys.argv[1], encoding="utf-8"), object_pairs_hook=no_dup)
    except Dup: print("수신 실패: 같은 칸이 두 번 있음"); sys.exit(1)
    except Exception: print("수신 실패: 읽을 수 없음"); sys.exit(1)
    e = check(d); print("수신 통과" if not e else "수신 실패: " + e); sys.exit(1 if e else 0)
