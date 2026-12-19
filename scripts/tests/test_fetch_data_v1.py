# 가상 자료로 fetch_data.py의 가림·확인 처리를 시험합니다. 인터넷·인증키를 쓰지 않습니다.
import importlib.util, json, os, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("fd", os.path.join(HERE, "..", "fetch_data.py"))
fd = importlib.util.module_from_spec(spec); spec.loader.exec_module(fd)
res = []
def ok(name, cond): res.append((name, bool(cond))); print(("통과" if cond else "실패"), name)

def row(i, etc="", tel="031-000-0000"):
    return {"dutyName": f"가상약국{i}", "dutyAddr": f"경기도 용인시 가상로 {i}", "dutyTel1": tel, "dutyEtc": etc, "hpid": f"T{i}"}

# 1) 가림
r = fd.scrub_rows([row(1, "문의 010-1234-5678 또는 01012345678"), row(2, "대표 1588-0000"), row(3, "영업 09:00-18:00"), row(4, tel="010-9999-0000")])
ok("기타 안내의 휴대폰 번호 두 모양 가림", r[0]["dutyEtc"] == "문의 [번호 가림] 또는 [번호 가림]")
ok("기타 안내의 대표번호(1588) 가림", "[번호 가림]" in r[1]["dutyEtc"])
ok("영업시간 숫자는 가리지 않음", r[2]["dutyEtc"] == "영업 09:00-18:00")
ok("전화번호 칸(약국 등록 번호)은 그대로 둠", r[3]["dutyTel1"] == "010-9999-0000")
# 2) 확인
good = [row(i) for i in range(100)]
ok("정상 100건 통과", len(fd.check_rows(good, 100)) == 100)
def raises(f):
    try: f(); return False
    except RuntimeError: return True
ok("0건이면 저장 안 함", raises(lambda: fd.check_rows([], 100)))
ok("100→60건(40% 감소)이면 저장 안 함", raises(lambda: fd.check_rows(good[:60], 100)))
ok("100→75건이면 저장", len(fd.check_rows(good[:75], 100)) == 75)
bad = good[:94] + [{"dutyName": "", "dutyAddr": "x"}] * 6
ok("이름·주소 빠진 줄 6%면 저장 안 함", raises(lambda: fd.check_rows(bad, 100)))
some = good[:97] + [{"dutyName": "x", "dutyAddr": ""}] * 3
ok("빠진 줄 3%면 그 줄만 빼고 저장", len(fd.check_rows(some, 100)) == 97)
# 3) 전체 흐름: 가짜 공공데이터, 임시 폴더
tmp = tempfile.mkdtemp(); fd.OUT = tmp; fd.KEY = "가상키"
json.dump({"건수": 100, "목록": []}, open(os.path.join(tmp, "pharmacy.json"), "w"))
json.dump({"건수": 5, "목록": []}, open(os.path.join(tmp, "emergency.json"), "w"))
def fake_call(path, params):
    n = 2 if "Egyt" in path else (10 if "처인" in params["Q1"] else 5)  # 약국 합계 20건 = 직전 100건의 20%
    return [row(i, "연락 010-1111-2222") for i in range(n)]
fd.call = fake_call
try: fd.main()
except SystemExit as e: code = e.code
st = json.load(open(os.path.join(tmp, "status.json")))
ph = json.load(open(os.path.join(tmp, "pharmacy.json")))
ok("약국이 크게 줄면 실패로 기록", st["pharmacy"]["상태"] == "실패" and code == 1)
ok("실패 때 기존 약국 자료 유지", ph["건수"] == 100)
em = json.load(open(os.path.join(tmp, "emergency.json")))
ok("응급기관 6건(직전 5건)은 저장, 휴대폰 가림", em["건수"] == 6 and "010" not in json.dumps(em, ensure_ascii=False))
print(f"합계 {sum(c for _, c in res)}/{len(res)}")
sys.exit(0 if all(c for _, c in res) else 1)
