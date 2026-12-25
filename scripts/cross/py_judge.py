import json, sys, os, tempfile, importlib.util, warnings
warnings.filterwarnings("ignore")
s = importlib.util.spec_from_file_location("fc", sys.argv[2] + "/scripts/fetch_clinics.py"); fc = importlib.util.module_from_spec(s); sys.path.insert(0, sys.argv[2] + "/scripts"); s.loader.exec_module(fc)
cases = json.load(open(sys.argv[1], encoding="utf-8")); res = []
with tempfile.TemporaryDirectory() as d:
    p = os.path.join(d, "c.json")
    for c in cases:
        json.dump(c, open(p, "w", encoding="utf-8"), ensure_ascii=False)
        try: st = fc.read_prev(p)[1]
        except Exception as e: st = "오류"
        res.append(st == "정상")
print(json.dumps(res))
