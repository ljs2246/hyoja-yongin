# [시험 전용 2026-12-31 · 클로드] 7회차 — 구 이름 쓰는 방식 비교: 새 받기 함수(시험판 autofix)가 실제 응답 구조를 통과하는지 — 서비스마다 1쪽만. 저장 없음, 키 기록 0.
import importlib.util, os
spec = importlib.util.spec_from_file_location("fd", os.path.join(os.path.dirname(__file__), "fetch_data.py"))
fd = importlib.util.module_from_spec(spec); spec.loader.exec_module(fd)
for name, path in [("응급", "ErmctInfoInqireService/getEgytListInfoInqire"), ("약국", "ErmctInsttInfoInqireService/getParmacyListInfoInqire")]:
    for q1 in ("용인시 처인구", "용인시처인구", "용인시"):
        fd.STOP["why"] = ""
        try:
            items, total = fd.call_page(path, {"Q0": "경기도", "Q1": q1}, 1)
            print(f"[{name}] Q1={q1} 성공 줄 {len(items)} 전체 {total}")
        except Exception as e:
            print(f"[{name}] Q1={q1} 실패 {fd.safe_reason(e)}")
