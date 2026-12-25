"""[HJ-013 v7 · 피트 v06 P2-4 근본 보완] 수집기(read_prev)와 화면(clinics.js validData)이
같은 자료를 같게 판정하는지 무작위 가상 사례로 대조. 차이가 1건이라도 있으면 실패(종료 1).
사용: python3 scripts/cross_check_clinics.py [사례 수=3000] [씨앗=1]  (node 필요, 가상 자료만)"""
import json, os, subprocess, sys, tempfile
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
n = sys.argv[1] if len(sys.argv) > 1 else "3000"; seed = sys.argv[2] if len(sys.argv) > 2 else "1"
X = os.path.join(ROOT, "scripts", "cross")
with tempfile.TemporaryDirectory() as d:
    cases = os.path.join(d, "cases.json")
    open(cases, "w", encoding="utf-8").write(subprocess.check_output([sys.executable, "-I", os.path.join(X, "gen_cases.py"), n, seed], text=True))
    py = json.loads(subprocess.check_output([sys.executable, os.path.join(X, "py_judge.py"), cases, ROOT], text=True, env=dict(os.environ, PYTHONDONTWRITEBYTECODE="1")))
    js = json.loads(subprocess.check_output(["node", os.path.join(X, "js_judge.cjs"), cases, ROOT], text=True))
diff = [i for i in range(len(py)) if py[i] != js[i]]
print(f"사례 {len(py)} · 수집기 통과 {sum(py)} · 화면 통과 {sum(1 for x in js if x is True)} · 차이 {len(diff)}")
sys.exit(1 if diff else 0)
