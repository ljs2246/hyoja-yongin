# 병·의원 받기 프로그램 시험 (가상 자료만 사용, 2026-12-24, 작성: 클로드)
import importlib.util, json, os, tempfile, unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("fetch_clinics", __file__.replace("test_fetch_clinics.py", "fetch_clinics.py"))
fc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fc)
fd = fc.fd
GU = ["처인구", "기흥구", "수지구"]


def rd(p):
    with open(p, encoding="utf-8") as f:
        return f.read()


def row(i, gu="처인구", **kw):
    r = {"hpid": f"A{i:07d}", "dutyName": f"가상의원{i}", "dutyAddr": f"경기도 용인시 {gu} 가상로 {i}",
         "dutyDivNam": "의원", "dutyTel1": "031-000-0000", "wgs84Lat": "37.2", "wgs84Lon": "127.2",
         "dutyTime1s": "0900", "dutyTime1c": "1800", "dutyEtc": "자유 서술", "dutyInf": "소개", "postCdn1": "170"}
    r.update(kw)
    return r


def world(n_per_gu=300, extra=None, depts=None):
    """가상 공공데이터: 구별 줄과 과목 코드별 줄을 돌려주는 call 대역."""
    base = {gu: [row(g * 10000 + i, gu) for i in range(n_per_gu)] for g, gu in enumerate(GU)}
    if extra:
        for gu, rows in extra.items():
            base[gu] = base[gu] + rows
    depts = depts or {}
    def call(path, params):
        gu = params["Q1"].replace("용인시", "").strip()
        if params["Q1"] != f"용인시{gu}":
            return []                       # 실제처럼 붙여 쓴 형식에서만 결과
        if "QD" in params:
            ids = set(depts.get(params["QD"], []))
            return [r for r in base[gu] if r["hpid"] in ids]
        return [dict(r) for r in base[gu]]
    return call


NAMES = {"D001": "내과", "D002": "소아청소년과", "D012": "안과"}


def info_for(depts):
    codes_of = {}
    for c, ids in depts.items():
        for h in ids:
            codes_of.setdefault(h, []).append(NAMES[c])
    return lambda op, params, rows: ([{"dgidIdName": ",".join(codes_of.get(params["HPID"], []))}], 1)


class CleanTests(unittest.TestCase):
    def test_free_text_and_extra_fields_dropped(self):
        rows, log = fc.clean_rows([row(1)])
        self.assertNotIn("dutyEtc", rows[0]); self.assertNotIn("dutyInf", rows[0]); self.assertNotIn("postCdn1", rows[0])
        self.assertEqual(log["뺀 줄"], {})

    def test_bad_phone_held_not_row(self):
        rows, log = fc.clean_rows([row(1, dutyTel1="010-1234-5678"), row(2, dutyTel1="없음")])  # 휴대폰·글자는 고치지 않고 숨김
        self.assertEqual(len(rows), 2)
        self.assertTrue(all("dutyTel1" not in r for r in rows))
        self.assertEqual(log["보류 칸"]["대표전화"], 2)

    def test_phone_shapes_fixed(self):
        cases = {"0313334444": "031-333-4444", "03133334444": "031-3333-4444", "031)333-4444": "031-333-4444",
                 "031--333-4444": "031-333-4444", "031-333-4444~6": "031-333-4444", "0507-1234-5678": "0507-1234-5678",
                 "15881234": "1588-1234", "0212345678": "02-1234-5678", "0313-3333-4444": None, "0101234567": None, "01012345678": None}
        for raw, want in cases.items():
            with self.subTest(raw=raw):
                self.assertEqual(fc.normalize_tel(raw), want)
        rows, log = fc.clean_rows([row(1, dutyTel1="0313334444"), row(2, dutyTel1="010-1234-5678")])
        self.assertEqual(rows[0]["dutyTel1"], "031-333-4444"); self.assertNotIn("dutyTel1", rows[1])
        self.assertEqual(log["고친 칸"]["대표전화 모양"], 1); self.assertEqual(log["보류 칸"]["대표전화"], 1)

    def test_bad_time_drops_only_that_day(self):
        rows, log = fc.clean_rows([row(1, dutyTime2s="2600", dutyTime2c="1800")])
        self.assertNotIn("dutyTime2s", rows[0]); self.assertIn("dutyTime1s", rows[0])
        self.assertEqual(log["보류 칸"]["진료시간(하루)"], 1)

    def test_bad_coord_removed(self):
        rows, log = fc.clean_rows([row(1, wgs84Lat="99.0")])
        self.assertNotIn("wgs84Lat", rows[0]); self.assertNotIn("wgs84Lon", rows[0])

    def test_rows_dropped(self):
        rows, log = fc.clean_rows([row(1, hpid="X"), row(2, dutyName=""), row(3, dutyAddr="서울특별시 중구 가상로"), row(4, dutyName=5)])
        self.assertEqual(rows, [])
        self.assertEqual(sum(log["뺀 줄"].values()), 4)

    def test_mobile_in_name_masked(self):
        rows, _ = fc.clean_rows([row(1, dutyName="가상의원 010-1234-5678")])
        rows = fd.mask_mobile(rows)
        self.assertIn("[번호 가림]", rows[0]["dutyName"]); self.assertEqual(fd.leftover_mobile(rows), 0)


class DeptTests(unittest.TestCase):
    def test_mapping_by_intersection(self):
        depts = {"D001": ["A1", "A2", "A3"], "D002": ["A2", "A4"], "D012": ["A5"]}
        names = {"A1": ["내과"], "A2": ["내과", "소아청소년과"], "A3": ["내과", "안과"], "A4": ["소아청소년과"], "A5": ["안과", "내과"]}
        table, unsure = fc.map_departments(depts, lambda h: names[h])
        self.assertEqual(table, {"D001": "내과", "D002": "소아청소년과", "D012": "안과"})
        self.assertEqual(unsure, [])

    def test_ambiguous_code_left_out(self):
        depts = {"D001": ["A1"], "D002": ["A1"]}
        table, unsure = fc.map_departments(depts, lambda h: ["내과", "소아청소년과"])
        self.assertEqual(table, {}); self.assertEqual(unsure, ["D001", "D002"])

    def test_empty_codes_ignored(self):
        table, unsure = fc.map_departments({"D001": ["A1"], "D019": []}, lambda h: ["내과"])
        self.assertEqual(table, {"D001": "내과"}); self.assertEqual(unsure, [])


class RunTests(unittest.TestCase):
    def run_main(self, call, depts, out):
        with patch.object(fd, "KEY", "가상키"), patch.object(fd, "call", side_effect=call), \
             patch.object(fd, "call_page", side_effect=info_for(depts)), patch.object(fd.time, "sleep"):
            return fc.main(out)

    def test_first_run_saves(self):
        depts = {"D001": ["A0000001", "A0010001"], "D002": ["A0000002"], "D012": ["A0020003"]}
        with tempfile.TemporaryDirectory() as t:
            self.assertEqual(self.run_main(world(depts=depts), depts, t), 0)
            d = json.loads(rd(os.path.join(t, "clinics.json")))
            s = json.loads(rd(os.path.join(t, "clinics_status.json")))
            self.assertEqual(d["건수"], 900); self.assertEqual(s["반영"], "예")
            self.assertEqual(d["과목표"], NAMES)
            one = next(r for r in d["목록"] if r["hpid"] == "A0000001")
            self.assertEqual(one["과목"], ["D001"])
            self.assertFalse(any("dutyEtc" in r for r in d["목록"]))

    def test_first_run_too_small_held(self):
        with tempfile.TemporaryDirectory() as t:
            self.assertEqual(self.run_main(world(n_per_gu=100), {}, t), 1)
            self.assertFalse(os.path.exists(os.path.join(t, "clinics.json")))
            s = json.loads(rd(os.path.join(t, "clinics_status.json")))
            self.assertEqual(s["반영"], "아니오"); self.assertIn("사람확인필요", s)

    def test_big_drop_keeps_old_file(self):
        with tempfile.TemporaryDirectory() as t:
            self.assertEqual(self.run_main(world(), {}, t), 0)
            before = rd(os.path.join(t, "clinics.json"))
            self.assertEqual(self.run_main(world(n_per_gu=120), {}, t), 1)
            self.assertEqual(rd(os.path.join(t, "clinics.json")), before)

    def test_many_bad_rows_not_saved(self):
        bad = {"처인구": [row(900000 + i, "처인구", hpid="BAD") for i in range(80)]}
        with tempfile.TemporaryDirectory() as t:
            self.assertEqual(self.run_main(world(extra=bad), {}, t), 1)
            self.assertFalse(os.path.exists(os.path.join(t, "clinics.json")))

    def test_many_bad_phones_not_saved(self):
        bad = {"기흥구": [row(800000 + i, "기흥구", dutyTel1="없음") for i in range(200)]}
        with tempfile.TemporaryDirectory() as t:
            self.assertEqual(self.run_main(world(extra=bad), {}, t), 1)

    def test_one_dept_failure_keeps_list(self):
        depts = {"D001": ["A0000001"]}
        base = world(depts=depts)
        def call(path, params):
            if params.get("QD") == "D005":
                raise RuntimeError("공공데이터 요청 실패 (URLError)")
            return base(path, params)
        with tempfile.TemporaryDirectory() as t:
            self.assertEqual(self.run_main(call, depts, t), 0)
            s = json.loads(rd(os.path.join(t, "clinics_status.json")))
            self.assertEqual(s["과목"]["조회 실패 코드"], ["D005"]); self.assertEqual(s["건수"], 900)

    def test_no_key(self):
        with tempfile.TemporaryDirectory() as t, patch.object(fd, "KEY", ""):
            self.assertEqual(fc.main(t), 1)
            self.assertIn("인증키", rd(os.path.join(t, "clinics_status.json")))

    def test_pharmacy_files_untouched(self):
        with tempfile.TemporaryDirectory() as t:
            self.run_main(world(), {}, t)
            self.assertEqual(sorted(os.listdir(t)), ["clinics.json", "clinics_status.json"])


if __name__ == "__main__":
    unittest.main()
