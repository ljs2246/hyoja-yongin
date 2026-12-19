import importlib.util
import unittest
from unittest.mock import patch
from urllib.error import URLError

spec = importlib.util.spec_from_file_location("fetch_data", __file__.replace("test_fetch_data.py", "fetch_data.py"))
data = importlib.util.module_from_spec(spec)
spec.loader.exec_module(data)


class FetchTests(unittest.TestCase):
    def test_collects_all_pages(self):
        first = [{"id": str(i)} for i in range(200)]
        last = [{"id": "200"}]
        with patch.object(data, "call_page", side_effect=[(first, 201), (last, 201)]) as api:
            self.assertEqual(len(data.call("path", {})), 201)
            self.assertEqual(api.call_args_list[1].args[2], 2)

    def test_incomplete_and_changing_results_fail(self):
        for pages in [
            [([{"id": "1"}], 2), ([], 2)],
            [([{"id": "1"}], 2), ([{"id": "2"}], 3)],
            [([{"id": "1"}], 2), ([{"id": "1"}], 2)],
        ]:
            with self.subTest(pages=pages), patch.object(data, "call_page", side_effect=pages):
                with self.assertRaises(RuntimeError):
                    data.call("path", {})

    def test_no_total_count_uses_short_page(self):
        first = [{"id": str(i)} for i in range(200)]
        with patch.object(data, "call_page", side_effect=[(first, None), ([], None)]):
            self.assertEqual(len(data.call("path", {})), 200)

    def test_errors_never_include_request_or_key(self):
        secret = "test+secret/key="
        encoded = "test%2Bsecret%2Fkey%3D"
        with patch.object(data, "KEY", secret), patch.object(data.urllib.request, "urlopen", side_effect=URLError("https://example/?serviceKey=" + encoded)), patch.object(data.time, "sleep"):
            with self.assertRaises(RuntimeError) as caught:
                data.call_page("path", {}, 1)
        self.assertNotIn(secret, str(caught.exception))
        self.assertNotIn(encoded, str(caught.exception))
        self.assertNotIn("https", str(caught.exception))


class MaskTests(unittest.TestCase):
    # 가짜 번호만 사용 (HJ-009 v02)
    MOBILE = ["010-1234-5678", "010 1234 5678", "010.1234.5678", "01012345678", "(010) 1234-5678",
              "010)1234-5678", "+82 10-1234-5678", "+82-10-1234-5678", "+821012345678", "82 10 1234 5678",
              "0082-10-1234-5678", "+82 (0)10 1234 5678", "010\u00a01234\u00a05678", "010\u20021234\u30005678",
              "\uff10\uff11\uff10\uff0d\uff11\uff12\uff13\uff14\uff0d\uff15\uff16\uff17\uff18", "011-123-4567", "019 9876 5432",
              "전화 010-1234-5678로 문의",
              # 클로드검수 v01 Q1에서 나온 표기 (2026-12-19)
              "010 - 1234 - 5678", "010/1234/5678", "010) 1234-5678", "010\u20131234\u20135678", "010\u20141234\u20145678",
              "010\u20111234\u20115678", "010\u22121234\u22125678", "010\u00b71234\u00b75678", "010~1234~5678", "010_1234_5678",
              "010,1234,5678", "010:1234:5678", "tel.010-1234-5678", "전화.010-1234-5678", "전화.010.1234.5678", "문의. 010-1234-5678"]
    KEEP = ["031-321-1234", "031)321-1234", "1588-1234", "02-123-4567", "070-1234-5678", "0505-123-4567",
            "2026-12-18 21:00", "0900", "경기도 용인시 처인구 금령로 1", "C1234567",
            "37.0101234567", "127.01012345678", "031-010-1234"]

    def test_masks_mobile_forms(self):
        for v in self.MOBILE:
            with self.subTest(v=v):
                out = data.mask_mobile([{"dutyEtc": v}])[0]["dutyEtc"]
                self.assertIn("[번호 가림]", out)
                self.assertEqual(data.leftover_mobile([{"dutyEtc": out}]), 0)

    def test_keeps_official_numbers_and_coords(self):
        for v in self.KEEP:
            with self.subTest(v=v):
                self.assertNotIn("[번호 가림]", data.mask_mobile([{"dutyTel1": v}])[0]["dutyTel1"])
        r = data.mask_mobile([{"wgs84Lat": "37.0101234567", "wgs84Lon": "127.0101234567", "hpid": "C0101234567"}])[0]
        self.assertEqual(r, {"wgs84Lat": "37.0101234567", "wgs84Lon": "127.0101234567", "hpid": "C0101234567"})

    def test_pharmacy_fields_minimized(self):
        row = {"dutyName": "가", "dutyAddr": "나", "dutyEtc": "x", "dutyInf": "y", "dutyMapimg": "z", "dutyTel1": "t", "dutyTime1s": "0900", "hpid": "C1"}
        self.assertEqual(set(data.keep_fields([row], data.PHARMACY_FIELDS)[0]), {"dutyName", "dutyAddr", "dutyTime1s", "hpid"})

    def test_leftover_blocks_save(self):
        self.assertEqual(data.leftover_mobile([{"dutyEtc": "연락 010 - 1234 - 5678"}]), 1)



class DropTests(unittest.TestCase):
    """HJ-010 통합: 건수 급감·빈 칸 확인 (가상 자료)"""
    def rows(self, n):
        return [{"dutyName": f"가상약국{i}", "dutyAddr": f"용인시 가상로 {i}", "hpid": f"T{i}"} for i in range(n)]

    def test_blank_rows(self):
        self.assertEqual(len(data.drop_blank_rows(self.rows(97) + [{"dutyName": "", "dutyAddr": "x"}] * 3)), 97)
        with self.assertRaises(RuntimeError):
            data.drop_blank_rows(self.rows(94) + [{"dutyName": "x", "dutyAddr": ""}] * 6)

    def test_drop_rules(self):
        self.assertIsNone(data.check_drop("pharmacy", 75, 100, {}))      # 25% 감소는 저장
        self.assertIsNone(data.check_drop("pharmacy", 120, 100, {}))     # 늘어난 것은 저장
        self.assertIsNone(data.check_drop("pharmacy", 10, 0, {}))        # 이전 자료 없음
        h1 = data.check_drop("pharmacy", 60, 100, {})                    # 40% 감소 1번째 → 보류
        self.assertEqual(h1[1], {"건수": 60, "횟수": 1})
        h2 = data.check_drop("pharmacy", 61, 100, {"pharmacy": h1[1]})  # 비슷한 건수 2번째 → 보류
        self.assertEqual(h2[1]["횟수"], 2)
        self.assertIsNone(data.check_drop("pharmacy", 60, 100, {"pharmacy": h2[1]}))  # 3번째 → 정상 감소로 저장
        h3 = data.check_drop("pharmacy", 30, 100, {"pharmacy": h2[1]})  # 건수가 또 다르면 다시 1번째
        self.assertEqual(h3[1]["횟수"], 1)

    def test_main_keeps_previous_data(self):
        import json, os, tempfile
        tmp = tempfile.mkdtemp()
        json.dump({"확인한 때": "2026-12-01 19:03", "건수": 100, "목록": self.rows(100)}, open(os.path.join(tmp, "pharmacy.json"), "w", encoding="utf-8"), ensure_ascii=False)
        json.dump({"건수": 2, "목록": self.rows(2)}, open(os.path.join(tmp, "emergency.json"), "w", encoding="utf-8"), ensure_ascii=False)
        def fake(path, label):
            return self.rows(3) if "Egyt" in path else [dict(r, dutyEtc="연락 010-0000-0000", dutyTel1="010-0000-0000") for r in self.rows(20)]
        for run in (1, 2, 3):
            with patch.object(data, "OUT", tmp), patch.object(data, "KEY", "가상키"), patch.object(data, "fetch", fake):
                with self.assertRaises(SystemExit) as e:
                    data.main()
            ph = json.load(open(os.path.join(tmp, "pharmacy.json"), encoding="utf-8"))
            st = json.load(open(os.path.join(tmp, "status.json"), encoding="utf-8"))
            if run < 3:
                self.assertEqual(e.exception.code, 1)
                self.assertEqual(ph["건수"], 100)                      # 이전 정상 자료 그대로
                self.assertEqual(st["급감대기"]["pharmacy"]["횟수"], run)
            else:
                self.assertEqual(e.exception.code, 0)
                self.assertEqual(ph["건수"], 20)                       # 3번 연달아 → 정상 감소로 저장
                self.assertNotIn("급감대기", st)
                self.assertNotIn("dutyTel1", ph["목록"][0])           # 약국 전화번호 저장 안 함
                self.assertNotIn("010", json.dumps(ph, ensure_ascii=False))
        em = json.load(open(os.path.join(tmp, "emergency.json"), encoding="utf-8"))
        self.assertEqual(em["건수"], 3)


if __name__ == "__main__":
    unittest.main()
