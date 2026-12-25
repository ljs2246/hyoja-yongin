import importlib.util
import unittest, tempfile, os, json
from unittest.mock import patch
from urllib.error import URLError

spec = importlib.util.spec_from_file_location("fetch_data", __file__.replace("test_fetch_data.py", "fetch_data.py"))
data = importlib.util.module_from_spec(spec)
spec.loader.exec_module(data)



def _rd(p):   # [v09 · 제미나이 v08 권고] 파일을 열면 늘 닫기(ResourceWarning 없앰)
    with open(p, encoding="utf-8") as f:
        return f.read()


def _jl(p):
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def _jd(obj, p):
    with open(p, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False)


def _wr(p, text):
    with open(p, "w", encoding="utf-8") as f:
        f.write(text)


os.environ.setdefault("PRIOR_RUNS_TODAY", "0")   # [HJ-017 v04] 워크플로가 늘 넘기는 값. 없을 때 멈추는지는 따로 시험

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
            "031-010-1234"]   # [v07 · 피트 v06 P2] 좌표 모양 값은 좌표 칸에서만 지킴(아래 좌표 칸 검사). 글자 칸의 '숫자.010…'은 이제 번호로 봄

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
    """HJ-009 v04 준비본: 건수 급감·빈 칸·기준 없음·구 통째 0건 (가상 자료)"""
    GU = ["처인구", "기흥구", "수지구"]
    def rows(self, n, gus=None):
        gus = gus or self.GU
        return [{"dutyName": f"가상약국{i}", "dutyAddr": f"경기도 용인시 {gus[i % len(gus)]} 가상로 {i}", "hpid": f"C{i:07d}"} for i in range(n)]   # [v06] 기관 코드는 실제 모양(영문 1자+숫자 7자리)

    def test_blank_rows(self):
        kept, removed = data.drop_blank_rows(self.rows(97) + [{"dutyName": "", "dutyAddr": "x"}] * 3)
        self.assertEqual((len(kept), removed), (97, 3))
        with self.assertRaises(RuntimeError):
            data.drop_blank_rows(self.rows(94) + [{"dutyName": "x", "dutyAddr": ""}] * 6)

    def test_no_baseline(self):
        self.assertIsNone(data.check_drop("pharmacy", self.rows(250), [], 0, {}))
        r = data.check_drop("pharmacy", self.rows(50), [], 0, {})
        self.assertIsNone(r[1])                                         # 기준 없고 적으면 사람 확인
        self.assertIsNone(data.check_drop("emergency", self.rows(3), [], 0, {}))

    def test_whole_gu_missing_never_auto(self):
        old = self.rows(300)
        new = self.rows(290, ["처인구", "기흥구"])                         # 수지구 통째 0건
        for _ in range(5):
            r = data.check_drop("pharmacy", new, old, 300, {"pharmacy": {"건수": 290, "횟수": 9}})
            self.assertIsNotNone(r); self.assertIsNone(r[1])
            self.assertIn("수지구", r[0])

    def test_drop_rules(self):
        old = self.rows(100)
        self.assertIsNone(data.check_drop("pharmacy", self.rows(75), old, 100, {}))    # 25% 감소는 저장
        self.assertIsNone(data.check_drop("pharmacy", self.rows(120), old, 100, {}))   # 늘면 저장
        h1 = data.check_drop("pharmacy", self.rows(60), old, 100, {}, today="2026-12-20")   # 40% 감소 1번째 보류
        self.assertEqual({k: h1[1][k] for k in ("건수", "횟수", "날짜")}, {"건수": 60, "횟수": 1, "날짜": "2026-12-20"})
        self.assertIsNone(data.check_drop("pharmacy", self.rows(61), old, 100, {"pharmacy": h1[1]}, today="2026-12-21"))  # 다음 날 2번째 저장
        h2 = data.check_drop("pharmacy", self.rows(45), old, 100, {"pharmacy": {"건수": 45, "횟수": 9}})
        self.assertIsNone(h2[1])                                         # 절반 넘게 줄면 반복돼도 자동 저장 안 함

    # [v04 정식판 · 클로드검수 v03 Q2] 구별 감소·같은 날 반복
    def mix(self, a, b, c):
        return (self.rows(a, ["처인구"]) + [dict(r, hpid="K" + r["hpid"][1:]) for r in self.rows(b, ["기흥구"])]
                + [dict(r, hpid="S" + r["hpid"][1:]) for r in self.rows(c, ["수지구"])])

    def test_gu_half_drop_never_auto(self):
        old = self.mix(108, 189, 145)                                    # 운영 자료와 같은 구 비율(442건)
        new = self.mix(40, 189, 145)                                     # 전체 15%만 줄었지만 처인구 63% 감소
        for k in range(3):
            r = data.check_drop("pharmacy", new, old, 442, {"pharmacy": {"건수": 374, "횟수": 5, "날짜": "2026-12-1%d" % k}})
            self.assertIsNotNone(r); self.assertIsNone(r[1]); self.assertIn("처인구", r[0])

    def test_gu_soft_drop_needs_confirm(self):
        old = self.mix(108, 189, 145)
        new = self.mix(70, 189, 145)                                     # 전체 9% 감소, 처인구 35% 감소
        h = data.check_drop("pharmacy", new, old, 442, {}, today="2026-12-20")
        self.assertIsNotNone(h); self.assertEqual(h[1]["횟수"], 1); self.assertIn("처인구", h[0])
        self.assertIsNone(data.check_drop("pharmacy", new, old, 442, {"pharmacy": h[1]}, today="2026-12-21"))

    def test_same_day_repeat_not_counted(self):
        old = self.rows(100)
        p = {"pharmacy": {"건수": 60, "횟수": 1, "날짜": "2026-12-20"}}
        for _ in range(3):                                               # 같은 날 3번 돌려도
            r = data.check_drop("pharmacy", self.rows(60), old, 100, p, today="2026-12-20")
            self.assertIsNotNone(r); self.assertEqual(r[1]["횟수"], 1); p = {"pharmacy": r[1]}
        self.assertIsNone(data.check_drop("pharmacy", self.rows(60), old, 100, p, today="2026-12-21"))

    def test_emergency_zero_gu_ignored(self):                            # 수지구 응급기관은 원래 0곳 → 비교 안 함
        old = self.rows(3, ["처인구", "기흥구"])
        self.assertIsNone(data.check_drop("emergency", self.rows(3, ["처인구", "기흥구"]), old, 3, {}))

    # ===== [v05 2026-12-21 · 피트 v04 P1~P3 · 클로드검수 v04 Q2] =====
    def tri(self, a, b, c):
        return self.mix(a, b, c)

    def test_v05_other_gu_does_not_confirm(self):           # 피트 P1 재현: 1일째 처인 감소, 2일째 기흥 감소 → 저장 안 됨
        old = self.tri(100, 100, 100)
        h = data.check_drop("pharmacy", self.tri(60, 100, 100), old, 300, {}, today="2026-12-20")
        self.assertEqual(h[1]["횟수"], 1)
        r = data.check_drop("pharmacy", self.tri(100, 60, 100), old, 300, {"pharmacy": h[1]}, today="2026-12-21")
        self.assertIsNotNone(r); self.assertEqual(r[1]["횟수"], 1)

    def test_v05_same_drop_next_day_confirms(self):
        old = self.tri(100, 100, 100)
        h = data.check_drop("pharmacy", self.tri(60, 100, 100), old, 300, {}, today="2026-12-20")
        self.assertIsNone(data.check_drop("pharmacy", self.tri(61, 100, 100), old, 300, {"pharmacy": h[1]}, today="2026-12-21"))

    def test_v05_gap_or_reverse_date_resets(self):
        old = self.tri(100, 100, 100)
        h = data.check_drop("pharmacy", self.tri(60, 100, 100), old, 300, {}, today="2026-12-20")
        for day in ("2026-12-22", "2026-12-27", "2026-12-19"):  # 하루 건너뜀·6일 뒤·거꾸로
            r = data.check_drop("pharmacy", self.tri(60, 100, 100), old, 300, {"pharmacy": h[1]}, today=day)
            self.assertIsNotNone(r, day); self.assertEqual(r[1]["횟수"], 1, day)

    def test_v05_baseline_changed_resets(self):              # 기준 자료가 바뀌면 이전 대기는 이어지지 않음
        old = self.tri(100, 100, 100)
        h = data.check_drop("pharmacy", self.tri(60, 100, 100), old, 300, {}, today="2026-12-20")
        old2 = self.tri(100, 100, 110)
        r = data.check_drop("pharmacy", self.tri(60, 100, 110), old2, 310, {"pharmacy": h[1]}, today="2026-12-21")
        self.assertIsNotNone(r); self.assertEqual(r[1]["횟수"], 1)

    def test_v05_first_baseline_needs_all_gu(self):          # 피트 P2: 첫 기준 200곳이 한 구에만 몰리면 사람 확인
        r = data.check_drop("pharmacy", self.rows(200, ["처인구"]), [], 0, {})
        self.assertIsNotNone(r); self.assertIsNone(r[1]); self.assertIn("기흥구", r[0])
        self.assertIsNone(data.check_drop("pharmacy", self.tri(80, 80, 80), [], 0, {}))

    def test_v05_dedupe(self):                               # 피트 P2: 같은 기관 반복으로 부풀린 자료
        rows = self.rows(100)
        doubled = rows + [dict(r) for r in rows[:50]]
        out, dup = data.dedupe(doubled)
        self.assertEqual((len(out), dup), (100, 50))

    def test_v05_safe_fields_checked(self):                  # 피트 P3: 식별값 칸에 휴대폰 번호·묶음·범위 밖 좌표
        base_row = dict(self.rows(1)[0])
        for k, v in (("hpid", "01012345678"), ("hpid", "C1234 010-1234-5678"), ("rnum", "010 1234 5678"),
                     ("wgs84Lat", "010.1234"), ("wgs84Lon", "200"), ("dutyName", {"x": 1}), ("hpid", ["C1"])):
            r = dict(base_row); r[k] = v
            with self.assertRaises(RuntimeError, msg=f"{k}={v}"):
                data.check_values([r])
        data.check_values([base_row])                          # 정상 줄은 통과

    def test_v05_atomic_write_keeps_old(self):               # 피트 P3: 쓰다 실패해도 기존 파일 그대로
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "pharmacy.json")
            data.write_json_atomic(path, {"건수": 1, "목록": [{"a": 1}]})
            before = _rd(path)
            with self.assertRaises(TypeError):
                data.write_json_atomic(path, {"건수": 2, "목록": [object()]})
            self.assertEqual(_rd(path), before)

    def test_v05_broken_prev_is_flagged(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "pharmacy.json")
            self.assertEqual(data._read_prev(path)[1], "없음")
            _wr(path, "{깨짐")
            self.assertEqual(data._read_prev(path)[1], "손상")
            _wr(path, '{"건수": "많음", "목록": []}')
            self.assertEqual(data._read_prev(path)[1], "손상")

    # ===== [v06 2026-12-21 · 피트 v05 F1~F4] =====
    def test_v06_same_counts_other_institutions_reset(self):   # 피트 F1 재현: 같은 숫자지만 다른 기관 목록
        old = self.tri(100, 100, 100)
        h = data.check_drop("pharmacy", self.tri(60, 100, 100), old, 300, {}, today="2026-12-20")
        shifted = [dict(r, hpid="C%07d" % (int(r["hpid"][1:]) + 40)) for r in self.rows(60, ["처인구"])] + old[100:]
        r = data.check_drop("pharmacy", shifted, old, 300, {"pharmacy": h[1]}, today="2026-12-21")
        self.assertIsNotNone(r); self.assertEqual(r[1]["횟수"], 1)

    def test_v06_baseline_content_changed_same_total_reset(self):   # 피트 F1 재현: 기준 101/99/100(총 300) → 이어지지 않음
        old = self.tri(100, 100, 100)
        h = data.check_drop("pharmacy", self.tri(60, 100, 100), old, 300, {}, today="2026-12-20")
        old2 = self.tri(101, 99, 100)
        r = data.check_drop("pharmacy", self.tri(60, 99, 100), old2, 300, {"pharmacy": h[1]}, today="2026-12-21")
        self.assertIsNotNone(r); self.assertEqual(r[1]["횟수"], 1)

    def test_v06_prev_strict(self):                           # 피트 F2 재현: 건수 300/빈 목록, True/빈 목록, -1/빈 목록 → 손상
        import json
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "pharmacy.json")
            for bad in ({"건수": 300, "목록": []}, {"건수": True, "목록": []}, {"건수": -1, "목록": []},
                        {"건수": 2, "목록": self.rows(3)}, {"건수": 1, "목록": [dict(self.rows(1)[0], dutyAddr="서울시 강남구 x")]},
                        {"건수": 2, "목록": self.rows(1) * 2}, {"건수": 1, "목록": [dict(self.rows(1)[0], wgs84Lat="99.1")]},
                        {"건수": 1, "목록": [dict(self.rows(1)[0], dutyName=" ")]}):
                _jd(bad, path)
                self.assertEqual(data._read_prev(path, data.PHARMACY_FIELDS)[1], "손상", str(bad)[:60])
            _jd({"건수": 3, "목록": self.rows(3)}, path)
            self.assertEqual(data._read_prev(path, data.PHARMACY_FIELDS)[1], "정상")
            _jd({"건수": 1, "목록": [dict(self.rows(1)[0], dutyTel1="옛 칸 아무 값", dutyEtc="옛 칸")]}, path)
            self.assertEqual(data._read_prev(path, data.PHARMACY_FIELDS)[1], "정상")    # 예전 파일의 비교에 안 쓰는 칸은 무시(실제 운영 파일 대응)

    def test_v06_gu_exactly_one(self):                         # 피트 F2 재현: 한 줄에 세 구 이름 → 한 구로만 셈
        rows = [{"dutyName": f"가상{i}", "dutyAddr": "경기도 용인시 처인구 기흥구로 수지구빌딩 %d" % i, "hpid": "C%07d" % i} for i in range(200)]
        self.assertEqual(data.gu_counts(rows), {"처인구": 200, "기흥구": 0, "수지구": 0})
        r = data.check_drop("pharmacy", rows, [], 0, {})
        self.assertIsNotNone(r); self.assertIsNone(r[1])
        self.assertIsNone(data.gu_of("용인시 처인구 x")); self.assertIsNone(data.gu_of("경기도 용인시처인구x"))
        self.assertEqual(data.gu_of("경기도 용인시 수지구 풍덕천로 1"), "수지구")

    def test_v06_field_formats(self):                          # 피트 F3 재현: 숫자형 국제 휴대폰 모양·전화·운영 시각 칸
        base = dict(self.rows(1)[0])
        for k, v in (("dutyTime1s", 821012345678), ("dutyTime1s", "01012345678"), ("dutyTime1s", "2560"), ("dutyTime1s", "930"),
                     ("dutyTel1", "010-1234-5678"), ("dutyTel1", 3133701140), ("dutyTel1", "+82-10-1234-5678"),
                     ("hpid", "A01012345678"), ("hpid", "A2100019X"), ("rnum", 1), ("dutyName", "가" * 201), ("dutyAddr", "x\x00y")):
            r = dict(base); r[k] = v
            with self.assertRaises(RuntimeError, msg=f"{k}={v!r}"):
                data.check_values([r])
        ok = dict(base, dutyTime1s="0900", dutyTime1c="2500", dutyTel1="031-337-0114", dutyTel3="1899-1004", wgs84Lat=37.24, wgs84Lon="127.17")
        data.check_values([ok]); self.assertEqual(ok["wgs84Lat"], "37.24")   # 좌표 숫자형은 글자로 바꿔 검사

    def test_v06_code_conflict(self):                          # 같은 이름·주소에 다른 기관 코드
        rows = self.rows(10) + [dict(self.rows(1)[0], hpid="C9999999")]
        self.assertEqual(data.code_conflicts(rows), 1)
        import json
        tmp = tempfile.mkdtemp()
        def fake(path, label):                                 # 100곳 중 10곳이 코드만 다른 같은 기관(10%) → 사람 확인
            return self.rows(3) if "Egyt" in path else self.rows(300) + [dict(r, hpid="D%07d" % i) for i, r in enumerate(self.rows(30))]
        with patch.object(data, "OUT", tmp), patch.object(data, "KEY", "가상키"), patch.object(data, "fetch", fake):
            with self.assertRaises(SystemExit):
                data.main()
        st = _jl(os.path.join(tmp, "status.json"))
        self.assertIn("pharmacy", st.get("사람확인필요", []))

    def test_v06_all_or_nothing(self):                         # 피트 F4: 한 자료만 성공하면 아무것도 반영하지 않고 상태에 '반영 아니오'
        import json
        tmp = tempfile.mkdtemp()
        _jd({"건수": 300, "목록": self.rows(300)}, os.path.join(tmp, "pharmacy.json"))
        _jd({"건수": 3, "목록": self.rows(3)}, os.path.join(tmp, "emergency.json"))
        before = _rd(os.path.join(tmp, "emergency.json"))
        def fake(path, label):
            return self.rows(4) if "Egyt" in path else self.rows(120)          # 응급은 정상(4곳), 약국은 60% 감소(사람 확인)
        with patch.object(data, "OUT", tmp), patch.object(data, "KEY", "가상키"), patch.object(data, "fetch", fake):
            with self.assertRaises(SystemExit) as e:
                data.main()
        st = _jl(os.path.join(tmp, "status.json"))
        self.assertEqual(e.exception.code, 1)
        self.assertEqual(_rd(os.path.join(tmp, "emergency.json")), before)
        self.assertEqual(st["emergency"]["반영"], "아니오"); self.assertEqual(st["pharmacy"]["반영"], "아니오")
        def fake_out(path, label):
            return self.rows(3) if "Egyt" in path else self.rows(299) + [{"dutyName": "가상", "dutyAddr": "서울시 강남구 1", "hpid": "C8888888"}]
        with patch.object(data, "OUT", tmp), patch.object(data, "KEY", "가상키"), patch.object(data, "fetch", fake_out):
            with self.assertRaises(SystemExit):
                data.main()
        st = _jl(os.path.join(tmp, "status.json"))
        self.assertIn("pharmacy", st.get("사람확인필요", []))

    # ===== [v07 2026-12-21 · 피트 v06 P1~P3] =====
    def _env(self, prev_ph=300):
        import json
        tmp = tempfile.mkdtemp()
        _jd({"확인한 때": "2026-12-01 19:03", "건수": prev_ph, "목록": self.rows(prev_ph)}, os.path.join(tmp, "pharmacy.json"))
        _jd({"건수": 3, "목록": self.rows(3)}, os.path.join(tmp, "emergency.json"))
        snap = {n: _rd(os.path.join(tmp, n)) for n in ("pharmacy.json", "emergency.json")}
        return tmp, snap

    def _run(self, tmp, fake, **extra):
        with patch.object(data, "OUT", tmp), patch.object(data, "KEY", "가상키"), patch.object(data, "fetch", fake):
            ctx = [patch.object(data.os, "replace", extra["replace"])] if "replace" in extra else []
            for c in ctx: c.start()
            try:
                with self.assertRaises(SystemExit) as e:
                    data.main()
            finally:
                for c in ctx: c.stop()
        import json
        return e.exception.code, _jl(os.path.join(tmp, "status.json"))

    def test_v07_missing_hpid_fails(self):                     # 피트 P1: 기관 코드 없는 한 줄 → 저장 안 함, 두 파일 그대로
        for bad in ({"hpid": None}, {"hpid": ""}, {"hpid": "  "}, "drop"):
            tmp, snap = self._env()
            def fake(path, label, bad=bad):
                if "Egyt" in path:
                    return self.rows(3)
                rows = [dict(r) for r in self.rows(300)]
                if bad == "drop":
                    del rows[5]["hpid"]
                else:
                    rows[5].update(bad)
                return rows
            code, st = self._run(tmp, fake)
            self.assertEqual(code, 1); self.assertEqual(st["pharmacy"]["상태"], "실패")
            self.assertTrue("기관 코드" in st["pharmacy"]["이유"] or "'hpid'" in st["pharmacy"]["이유"], st["pharmacy"]["이유"])
            for n in snap:
                self.assertEqual(_rd(os.path.join(tmp, n)), snap[n])

    def test_v07_mobile_after_dot_detected(self):              # 피트 P2: '가상 1.010-0000-0000'도 번호로 봄(좌표 칸은 따로 검사)
        rows = [{"dutyName": "가상 1.010-0000-0000", "dutyAddr": "경기도 용인시 처인구 1", "hpid": "C0000001", "wgs84Lat": "37.0101234567", "wgs84Lon": "127.0101234567"}]
        self.assertEqual(data.leftover_mobile(rows), 1)
        data.mask_mobile(rows)
        self.assertEqual(rows[0]["dutyName"], "가상 1.[번호 가림]")
        self.assertEqual((rows[0]["wgs84Lat"], rows[0]["wgs84Lon"]), ("37.0101234567", "127.0101234567"))
        self.assertEqual(data.leftover_mobile(rows), 0)

    def _flaky_replace(self, fail_at, fail_restore=False):
        real = os.replace; n = [0]
        def rep(a, b):
            n[0] += 1
            if n[0] == fail_at or (fail_restore and a.endswith(".restore.tmp")):
                raise OSError("가상 교체 실패")
            return real(a, b)
        return rep

    def test_v07_bundle_second_replace_fails_restores(self):   # 피트 P3: 두 번째 파일 교체 실패 → 첫 파일도 원래대로
        tmp, snap = self._env()
        fake = lambda path, label: self.rows(3) if "Egyt" in path else self.rows(290)
        code, st = self._run(tmp, fake, replace=self._flaky_replace(2))
        self.assertEqual(code, 1); self.assertEqual(st["상태"], "실패"); self.assertIn("원래대로", st["이유"])
        for n in snap:
            self.assertEqual(_rd(os.path.join(tmp, n)), snap[n])
        self.assertFalse([f for f in os.listdir(tmp) if f.endswith(".tmp")])

    def test_v07_status_write_fails_restores_data(self):      # 상태 파일 교체 실패(세 번째) → 자료 두 파일 원래대로
        tmp, snap = self._env()
        fake = lambda path, label: self.rows(3) if "Egyt" in path else self.rows(290)
        code, st = self._run(tmp, fake, replace=self._flaky_replace(3))
        self.assertEqual(code, 1)
        for n in snap:
            self.assertEqual(_rd(os.path.join(tmp, n)), snap[n])

    def test_v07_restore_failure_reported(self):               # 되돌리기도 실패 → '복구 실패'·사람 확인으로 남김
        tmp, snap = self._env()
        fake = lambda path, label: self.rows(3) if "Egyt" in path else self.rows(290)
        with self.assertRaises(RuntimeError) as e:
            with patch.object(data.os, "replace", self._flaky_replace(2, fail_restore=True)):
                data.write_bundle([(os.path.join(tmp, "emergency.json"), {"a": 1}), (os.path.join(tmp, "pharmacy.json"), {"b": 2})])
        self.assertIn("복구 실패", str(e.exception))

    def test_v07_bundle_success_all_written(self):
        tmp, snap = self._env()
        fake = lambda path, label: self.rows(3) if "Egyt" in path else self.rows(290)
        code, st = self._run(tmp, fake)
        import json
        self.assertEqual(code, 0); self.assertEqual(st["pharmacy"]["반영"], "예")
        self.assertEqual(_jl(os.path.join(tmp, "pharmacy.json"))["건수"], 290)

    def test_main_flow(self):
        import json, os, tempfile
        tmp = tempfile.mkdtemp()
        _jd({"확인한 때": "2026-12-01 19:03", "건수": 300, "목록": self.rows(300)}, os.path.join(tmp, "pharmacy.json"))
        _jd({"건수": 3, "목록": self.rows(3)}, os.path.join(tmp, "emergency.json"))
        def fake(path, label):
            if "Egyt" in path:
                return self.rows(3) + [{"dutyName": "", "dutyAddr": "용인시 처인구"}] * 0
            return [dict(r, dutyEtc="연락 010-0000-0000", dutyTel1="010-0000-0000") for r in self.rows(180)] + [{"dutyName": "", "dutyAddr": "경기도 용인시 처인구 x"}] * 5
        for run in (1, 2):
            with patch.object(data, "OUT", tmp), patch.object(data, "KEY", "가상키"), patch.object(data, "fetch", fake), \
                 patch.object(data, "_today", lambda: "2026-12-2%d" % run):          # [v04] 연달아 확인은 날짜가 다른 실행만 셈
                with self.assertRaises(SystemExit) as e:
                    data.main()
            ph = _jl(os.path.join(tmp, "pharmacy.json"))
            st = _jl(os.path.join(tmp, "status.json"))
            if run == 1:
                self.assertEqual(e.exception.code, 1)
                self.assertEqual(ph["건수"], 300)                          # 이전 정상 자료 유지
                self.assertEqual(st["급감대기"]["pharmacy"]["횟수"], 1)
            else:
                self.assertEqual(e.exception.code, 0)
                self.assertEqual(ph["건수"], 180)                          # 2번째에 정상 감소로 저장
                self.assertEqual(st["pharmacy"]["빼낸 줄"]["건수"], 5)      # 뺀 줄 수·이유 기록
                self.assertNotIn("dutyTel1", ph["목록"][0])
                self.assertNotIn("010-0000-0000", json.dumps(ph, ensure_ascii=False))   # [v06] 기관 코드(C0000100 등)의 숫자와 헷갈리지 않게 번호 자체로 검사
                self.assertFalse(data.leftover_mobile(ph["목록"]))
        # 구 통째 0건은 사람 확인 표시
        def fake2(path, label):
            return self.rows(3) if "Egyt" in path else self.rows(170, ["처인구", "기흥구"])
        with patch.object(data, "OUT", tmp), patch.object(data, "KEY", "가상키"), patch.object(data, "fetch", fake2):
            with self.assertRaises(SystemExit):
                data.main()
        st = _jl(os.path.join(tmp, "status.json"))
        self.assertIn("pharmacy", st.get("사람확인필요", []))
        self.assertEqual(_jl(os.path.join(tmp, "pharmacy.json"))["건수"], 180)




class CoordV08Tests(unittest.TestCase):
    """[v08 2026-12-22 · 취합 v04 ④1] 좌표 모양을 화면(okField)·저장 장치와 같게: float()만 통과하는 모양 거부"""
    def test_bad_coord_shapes_rejected(self):
        for v in ["37e0", " 37.1 ", "37.5e0", "3_7.5", "37", "37.", ".5", "37.1234567890123456", "+37.5", "037.5"]:
            with self.assertRaises(RuntimeError, msg=v):
                data.check_values([{"wgs84Lat": v}])
        for v in ["127e0", " 127.1", "127", "1_27.5"]:
            with self.assertRaises(RuntimeError, msg=v):
                data.check_values([{"wgs84Lon": v}])

    def test_good_coord_and_numeric_pass(self):
        r = data.check_values([{"wgs84Lat": "37.234567890123456", "wgs84Lon": "127.1"}])
        self.assertEqual(r[0]["wgs84Lat"], "37.234567890123456")
        r = data.check_values([{"wgs84Lat": 37.5, "wgs84Lon": 127.25}])
        self.assertEqual((r[0]["wgs84Lat"], r[0]["wgs84Lon"]), ("37.5", "127.25"))

    def test_main_does_not_save_bad_coord(self):
        rows = [{"dutyName": "가상약국%d" % i, "dutyAddr": "경기도 용인시 처인구 가상로 %d" % i, "hpid": "C%07d" % i,
                 "wgs84Lat": "37e0" if i == 0 else "37.2", "wgs84Lon": "127.2"} for i in range(3)]
        with self.assertRaises(RuntimeError):
            data.check_values(rows)

class RetryHJ017(unittest.TestCase):
    GU = ["처인구", "기흥구", "수지구"]
    """[HJ-017 v02 · 피트 P1-1·P2-1·P2-2·P2-3] 잠깐 끊김만 다시 시도 · 상한 · 종료 번호 · 대기 기록 유지 · 보조 예약 생략 · 워크플로 분기"""
    OK = b"<response><header><resultCode>00</resultCode></header><body><items><item><dutyName>A</dutyName></item></items><totalCount>1</totalCount></body></response>"

    def setUp(self):
        data.CALLS.update(run=0, day_base=0)

    @staticmethod
    def resp(body):
        class R:
            def __enter__(s): return s
            def __exit__(s, *a): return False
            def read(s): return body
        return R()

    def _page(self, side):
        with patch.object(data.urllib.request, "urlopen", side_effect=side) as u, patch.object(data.time, "sleep") as sl:
            try:
                return data.call_page("path", {}, 1), u.call_count, [c.args[0] for c in sl.call_args_list], None
            except Exception as e:
                return None, u.call_count, [c.args[0] for c in sl.call_args_list], e

    # --- 쪽 하나 ---
    def test_each_number_of_failures_then_success(self):
        from http.client import RemoteDisconnected
        for n in range(1, 5):
            data.CALLS.update(run=0)
            got, calls, sleeps, err = self._page([RemoteDisconnected("x")] * n + [self.resp(self.OK)])
            self.assertIsNone(err, n); self.assertEqual(got[1], 1); self.assertEqual(calls, n + 1)
            self.assertEqual(sleeps, list(data.RETRY_WAITS[:n]))

    def test_gives_up_after_five_as_transient(self):
        from http.client import RemoteDisconnected
        got, calls, sleeps, err = self._page(RemoteDisconnected("x"))
        self.assertIsInstance(err, data.TransientError); self.assertEqual(calls, 5); self.assertEqual(sleeps, [3, 10, 30, 60])
        self.assertIn("RemoteDisconnected", str(err))

    def test_timeout_and_5xx_are_retried(self):
        import urllib.error, socket
        for e in (socket.timeout("t"), TimeoutError("t"), URLError("down"), urllib.error.HTTPError("u", 503, "x", {}, None)):
            data.CALLS.update(run=0)
            got, calls, _, err = self._page([e, self.resp(self.OK)])
            self.assertIsNone(err, repr(e)); self.assertEqual(calls, 2)

    def test_permanent_errors_stop_at_once(self):
        import urllib.error
        bad = b"<response><header><resultCode>22</resultCode><resultMsg>LIMITED_NUMBER_OF_SERVICE_REQUESTS_EXCEEDS</resultMsg></header></response>"
        cases = [[self.resp(bad)], [urllib.error.HTTPError("u", 429, "x", {}, None)], [urllib.error.HTTPError("u", 401, "x", {}, None)],
                 [urllib.error.HTTPError("u", 403, "x", {}, None)], [self.resp(b"<html>oops")]]
        for side in cases:
            data.CALLS.update(run=0)
            got, calls, sleeps, err = self._page(side * 5)
            self.assertIsNotNone(err); self.assertNotIsInstance(err, data.TransientError)
            self.assertEqual(calls, 1); self.assertEqual(sleeps, [])
            self.assertNotIn("serviceKey", str(err))

    def test_failure_in_middle_page_recovers(self):
        from http.client import RemoteDisconnected
        def body(n, total):
            its = "".join(f"<item><dutyName>A{i}</dutyName></item>" for i in range(n))
            return f"<response><header><resultCode>00</resultCode></header><body><items>{its}</items><totalCount>{total}</totalCount></body></response>".encode()
        side = [self.resp(body(200, 201)), RemoteDisconnected("x"), RemoteDisconnected("x"), self.resp(body(1, 201))]
        with patch.object(data.urllib.request, "urlopen", side_effect=side), patch.object(data.time, "sleep"):
            rows = data.call("path", {})
        self.assertEqual(len(rows), 201)

    def test_run_call_limit(self):
        from http.client import RemoteDisconnected
        with patch.object(data, "MAX_CALLS_PER_RUN", 3):
            got, calls, _, err = self._page(RemoteDisconnected("x"))
        self.assertIsInstance(err, data.CallLimitError); self.assertEqual(calls, 3)

    # --- 전체 실행 ---
    def rows(self, n, gus=("처인구", "기흥구", "수지구")):
        return DropTests.rows(self, n, list(gus))

    def _env(self, status=None):
        tmp = tempfile.mkdtemp()
        _jd({"확인한 때": "2026-12-01 19:03", "건수": 300, "목록": self.rows(300)}, os.path.join(tmp, "pharmacy.json"))
        _jd({"건수": 3, "목록": self.rows(3)}, os.path.join(tmp, "emergency.json"))
        if status is not None:
            _jd(status, os.path.join(tmp, "status.json"))
        return tmp, {n: _rd(os.path.join(tmp, n)) for n in ("pharmacy.json", "emergency.json")}

    def _main(self, tmp, fake):
        with patch.object(data, "OUT", tmp), patch.object(data, "KEY", "가상키"), patch.object(data, "fetch", fake):
            with self.assertRaises(SystemExit) as e:
                data.main()
        return e.exception.code, _jl(os.path.join(tmp, "status.json"))

    def test_transient_only_exit_75_keeps_files_and_pending(self):
        pend = {"pharmacy": {"건수": 200, "횟수": 1, "날짜": "2026-12-24"}}
        tmp, snap = self._env({"확인한 때": "2026-12-24 06:30", "급감대기": pend})
        def fake(path, label):
            if "Egyt" in path:
                return self.rows(3)
            raise data.TransientError("공공데이터 요청 실패 (RemoteDisconnected)")
        code, st = self._main(tmp, fake)
        self.assertEqual(code, data.TRANSIENT_EXIT)
        self.assertEqual(st["급감대기"], pend)                                  # 후속 연결 장애로 대기 기록이 사라지지 않음
        for n in snap:
            self.assertEqual(_rd(os.path.join(tmp, n)), snap[n])
        self.assertIn("요청 수", st)

    def test_permanent_failure_exit_1(self):
        tmp, _ = self._env()
        def fake(path, label):
            raise RuntimeError("API 결과 코드 22 — 다시 시도하지 않음")
        code, _ = self._main(tmp, fake)
        self.assertEqual(code, 1)

    def test_previous_human_check_blocks_retry_and_is_kept(self):
        tmp, _ = self._env({"확인한 때": "2026-12-25 06:30", "사람확인필요": ["pharmacy"]})
        def fake(path, label):
            raise data.TransientError("x")
        code, st = self._main(tmp, fake)
        self.assertEqual(code, 1)                                              # 사람 확인이 남아 있으면 자동 재실행 안 함
        self.assertIn("pharmacy", st["사람확인필요"]); self.assertIn("pharmacy", st["이어온 사람 확인"])

    def test_restore_failure_is_human_check_not_retry(self):
        # 피트 재현: 두 번째 파일 교체 실패 + 첫 파일 되돌리기 실패 → 종료 1(75 아님)·사람 확인, 대기 기록 유지
        pend = {"emergency": {"건수": 2, "횟수": 1, "날짜": "2026-12-24"}}
        tmp, _ = self._env({"급감대기": pend})
        fake = lambda path, label: self.rows(3) if "Egyt" in path else self.rows(290)
        real = os.replace
        n = {"i": 0}
        def flaky(a, b):
            n["i"] += 1
            if n["i"] in (2, 3):                                               # 두 번째 파일 교체 실패 + 첫 파일 되돌리기 실패
                raise OSError("가상 교체 실패")
            return real(a, b)
        with patch.object(data.os, "replace", flaky):
            with patch.object(data, "OUT", tmp), patch.object(data, "KEY", "가상키"), patch.object(data, "fetch", fake):
                with self.assertRaises(SystemExit) as e:
                    data.main()
        self.assertEqual(e.exception.code, 1)                                  # 75가 아니므로 워크플로는 다시 실행하지 않음
        st = _jl(os.path.join(tmp, "status.json"))
        self.assertIn("복구 실패", st["이유"]); self.assertTrue(st["사람확인필요"])
        self.assertEqual(st["급감대기"], pend)
        # 같은 작업 공간에서 바로 다시 돌리면(예: 다음 실행) 사람 확인이 남아 있어 종료 1 — 성공으로 바뀌며 표시가 사라지지 않음
        fake2 = lambda path, label: (_ for _ in ()).throw(data.TransientError("x"))
        code2, st2 = self._main(tmp, fake2)
        self.assertEqual(code2, 1); self.assertTrue(st2["사람확인필요"])

    def test_pending_kept_when_other_data_fails(self):
        # 응급은 통과(대기 해제 조건)했지만 약국이 잠깐 끊겨 아무것도 저장 못 함 → 응급 대기 기록도 그대로
        pend = {"emergency": {"건수": 2, "횟수": 1, "날짜": "2026-12-24"}}
        tmp, _ = self._env({"급감대기": pend})
        def fake(path, label):
            if "Egyt" in path:
                return self.rows(3)
            raise data.TransientError("x")
        code, st = self._main(tmp, fake)
        self.assertEqual(code, data.TRANSIENT_EXIT); self.assertEqual(st["급감대기"], pend)

    # ===== [v03 · 피트 v02 P1-1·P1-2·P2-1] =====
    def test_v03_human_check_kept_when_other_fails(self):
        # 피트 재현: 응급에 사람 확인 기록 → 응급은 통과, 약국은 잠깐 끊김 → 아무것도 저장 못 함 → 기록 유지·다시 시도 안 함
        tmp, snap = self._env({"확인한 때": "2026-12-25 06:30", "사람확인필요": ["emergency"]})
        def fake(path, label):
            if "Egyt" in path:
                return self.rows(3)
            raise data.TransientError("x")
        code, st = self._main(tmp, fake)
        self.assertEqual(code, 1); self.assertIn("emergency", st["사람확인필요"]); self.assertEqual(st["실패 종류"], "확인 필요")
        for n in snap:
            self.assertEqual(_rd(os.path.join(tmp, n)), snap[n])

    def test_v03_human_check_released_only_by_real_save(self):
        tmp, _ = self._env({"확인한 때": "2026-12-24 06:30", "사람확인필요": ["pharmacy"]})
        fake = lambda path, label: self.rows(3) if "Egyt" in path else self.rows(290)
        code, st = self._main(tmp, fake)
        self.assertEqual(code, 0); self.assertNotIn("사람확인필요", st); self.assertNotIn("실패 종류", st)
        self.assertEqual(_jl(os.path.join(tmp, "pharmacy.json"))["건수"], 290)

    def test_v03_full_save_returns_0_even_with_stray_old_record(self):
        # 이전 기록에 자료 이름이 아닌 항목이 있어도, 두 자료 저장에 성공하면 종료 0(저장한 자료를 되돌리는 일 없음)
        tmp, _ = self._env({"사람확인필요": ["인증키", "pharmacy"]})
        fake = lambda path, label: self.rows(3) if "Egyt" in path else self.rows(290)
        code, st = self._main(tmp, fake)
        self.assertEqual(code, 0); self.assertNotIn("사람확인필요", st)

    def test_v04_no_budget_info_no_request(self):
        # [피트 v03 원칙 2] 앞선 실행 수를 모르면 요청하지 않음
        tmp, snap = self._env()
        env = dict(os.environ); env.pop("PRIOR_RUNS_TODAY", None)
        for bad in (None, "", "abc", "-1"):
            e2 = dict(env)
            if bad is not None:
                e2["PRIOR_RUNS_TODAY"] = bad
            with patch.dict(os.environ, e2, clear=True), patch.object(data, "OUT", tmp), patch.object(data, "KEY", "가상키"), \
                 patch.object(data.urllib.request, "urlopen", side_effect=AssertionError("요청하면 안 됨")) as u:
                with self.assertRaises(SystemExit) as e:
                    data.main()
            st = _jl(os.path.join(tmp, "status.json"))
            self.assertEqual(e.exception.code, 1, bad); self.assertEqual(u.call_count, 0)
            self.assertEqual(st["실패 종류"], "확인 필요"); self.assertIn("앞선 실행 수", st["이유"])
        for n in snap:
            self.assertEqual(_rd(os.path.join(tmp, n)), snap[n])

    def test_v04_pete_p1_1_key_error_then_recovery_consistent(self):
        # 피트 v03 재현: 인증키 오류 기록 뒤 복구 → 약국 300→290 정상 수집 → 종료 0, 게시 파일과 상태 기록이 같음
        tmp, _ = self._env()
        with patch.object(data, "OUT", tmp), patch.object(data, "KEY", ""):
            with self.assertRaises(SystemExit):
                data.main()
        fake = lambda path, label: self.rows(3) if "Egyt" in path else self.rows(290)
        code, st = self._main(tmp, fake)
        self.assertEqual(code, 0)
        self.assertEqual(_jl(os.path.join(tmp, "pharmacy.json"))["건수"], 290)
        self.assertEqual((st["pharmacy"]["반영"], st["pharmacy"]["건수"]), ("예", 290))
        self.assertNotIn("실패 종류", st); self.assertNotIn("사람확인필요", st)

    def test_v03_missing_key_keeps_count_and_pending(self):
        from datetime import datetime
        today = datetime.now(data.KST).strftime("%Y-%m-%d")
        pend = {"pharmacy": {"건수": 200, "횟수": 1, "날짜": "2026-12-24"}}
        tmp, _ = self._env({"요청 수": {"날짜": today, "횟수": data.MAX_CALLS_PER_DAY}, "급감대기": pend})
        with patch.object(data, "OUT", tmp), patch.object(data, "KEY", ""):
            with self.assertRaises(SystemExit) as e:
                data.main()
        st = _jl(os.path.join(tmp, "status.json"))
        self.assertEqual(e.exception.code, 1)
        self.assertEqual(st["요청 수"]["횟수"], data.MAX_CALLS_PER_DAY); self.assertEqual(st["급감대기"], pend)
        self.assertEqual(st["실패 종류"], "확인 필요"); self.assertNotIn("사람확인필요", st)
        with patch.object(data, "OUT", tmp), patch.object(data, "KEY", "가상키"), \
             patch.object(data.urllib.request, "urlopen", side_effect=AssertionError("요청하면 안 됨")) as u:
            with self.assertRaises(SystemExit) as e2:
                data.main()
        self.assertEqual(e2.exception.code, 1); self.assertEqual(u.call_count, 0)     # 다음 실행도 요청 0번

    def test_v03_run_history_floor_when_status_lost(self):
        # 상태 파일이 저장되지 못해(또는 GitHub 저장 실패) 오늘 셈이 없어도, 실행 이력 3번이면 하루 상한에 닿아 요청 0번
        tmp, snap = self._env()
        with patch.object(data, "OUT", tmp), patch.object(data, "KEY", "가상키"), patch.dict(os.environ, {"PRIOR_RUNS_TODAY": "3"}), \
             patch.object(data.urllib.request, "urlopen", side_effect=AssertionError("요청하면 안 됨")) as u:
            with self.assertRaises(SystemExit) as e:
                data.main()
        self.assertEqual(e.exception.code, 1); self.assertEqual(u.call_count, 0)
        self.assertGreaterEqual(_jl(os.path.join(tmp, "status.json"))["요청 수"]["횟수"], data.MAX_CALLS_PER_DAY)
        # 이력 2번이면 아직 여유(80번) → 요청함
        data.CALLS.update(run=0, day_base=0)
        with patch.dict(os.environ, {"PRIOR_RUNS_TODAY": "2"}):
            self.assertEqual(data._prior_runs_floor(), 2 * 2 * data.MAX_CALLS_PER_RUN)
            self.assertLess(data._prior_runs_floor(), data.MAX_CALLS_PER_DAY)

    def test_v03_status_write_failure_does_not_lower_count(self):
        # 마무리 저장이 실패하면 종료(예외)하고 이전 상태 파일이 그대로 남음 → 셈이 줄지 않음
        from datetime import datetime
        today = datetime.now(data.KST).strftime("%Y-%m-%d")
        tmp, _ = self._env({"요청 수": {"날짜": today, "횟수": 100}})
        def fake(path, label):
            raise data.TransientError("x")
        with patch.object(data, "OUT", tmp), patch.object(data, "KEY", "가상키"), patch.object(data, "fetch", fake), \
             patch.object(data, "write_json_atomic", side_effect=OSError("가상 저장 실패")):
            with self.assertRaises(OSError):
                data.main()
        self.assertEqual(_jl(os.path.join(tmp, "status.json"))["요청 수"]["횟수"], 100)

    def test_v03_ssl_errors_not_retried(self):
        import ssl
        for e in (URLError(ssl.SSLCertVerificationError(1, "certificate verify failed")), ssl.SSLError(1, "x")):
            data.CALLS.update(run=0)
            got, calls, sleeps, err = self._page([e] * 5)
            self.assertIsNotNone(err); self.assertNotIsInstance(err, data.TransientError)
            self.assertEqual(calls, 1); self.assertEqual(sleeps, [])

    def test_v03_failure_kind_recorded(self):
        tmp, _ = self._env()
        code, st = self._main(tmp, lambda p, l: (_ for _ in ()).throw(data.TransientError("x")))
        self.assertEqual((code, st["실패 종류"]), (data.TRANSIENT_EXIT, "일시적"))
        code, st = self._main(tmp, lambda p, l: (_ for _ in ()).throw(RuntimeError("API 결과 코드 22")))
        self.assertEqual((code, st["실패 종류"]), (1, "확인 필요"))

    def test_daily_limit_stops_before_any_request(self):
        from datetime import datetime
        today = datetime.now(data.KST).strftime("%Y-%m-%d")
        tmp, snap = self._env({"요청 수": {"날짜": today, "횟수": data.MAX_CALLS_PER_DAY}})
        with patch.object(data, "OUT", tmp), patch.object(data, "KEY", "가상키"), \
             patch.object(data.urllib.request, "urlopen", side_effect=AssertionError("요청하면 안 됨")) as u:
            with self.assertRaises(SystemExit) as e:
                data.main()
        self.assertEqual(e.exception.code, 1); self.assertEqual(u.call_count, 0)
        st = _jl(os.path.join(tmp, "status.json"))
        self.assertIn("하루 요청 상한", st["pharmacy"]["이유"])
        for n in snap:
            self.assertEqual(_rd(os.path.join(tmp, n)), snap[n])

    def test_daily_count_resets_on_new_day(self):
        tmp, _ = self._env({"요청 수": {"날짜": "2000-01-01", "횟수": 9999}})
        fake = lambda path, label: self.rows(3) if "Egyt" in path else self.rows(290)
        code, st = self._main(tmp, fake)
        self.assertEqual(code, 0); self.assertEqual(st["요청 수"]["횟수"], 0)


class ShouldRunHJ017(unittest.TestCase):
    """[HJ-017 v02 · 피트 P2-1] 낮 보조 예약은 오늘 정상 반영이 없을 때만"""
    def setUp(self):
        sp = importlib.util.spec_from_file_location("should_run", __file__.replace("test_fetch_data.py", "should_run.py"))
        self.m = importlib.util.module_from_spec(sp); sp.loader.exec_module(self.m)

    def st(self, when, ph="예", em="예", 실패종류=None, **kw):
        return dict({"확인한 때": when, "pharmacy": {"반영": ph}, "emergency": {"반영": em}}, **kw)

    def test_cases(self):
        d, B = self.m.decide, self.m.BACKUP_CRON
        self.assertTrue(d("30 21 * * *", self.st("2026-12-25 06:30"), "2026-12-25")[0])     # 아침 예약은 늘 실행
        self.assertTrue(d("", self.st("2026-12-25 06:30"), "2026-12-25")[0])                # 손 실행은 늘 실행
        self.assertFalse(d(B, self.st("2026-12-25 06:31"), "2026-12-25")[0])                # 오늘 정상 → 건너뜀
        self.assertTrue(d(B, self.st("2026-12-24 06:31"), "2026-12-25")[0])                 # 어제 기록 → 실행(날짜 경계)
        self.assertTrue(d(B, self.st("2026-12-25 06:31", ph="아니오", 실패종류=None) | {"실패 종류": "일시적"}, "2026-12-25")[0])   # 오늘 잠깐 끊김 → 실행
        self.assertFalse(d(B, self.st("2026-12-25 06:31", ph="아니오") | {"실패 종류": "확인 필요"}, "2026-12-25")[0])   # [v03] 오늘 확인 필요 → 건너뜀
        self.assertFalse(d(B, self.st("2026-12-25 06:31", ph="아니오", 사람확인필요=["pharmacy"]) | {"실패 종류": "일시적"}, "2026-12-25")[0])
        self.assertFalse(d(B, self.st("2026-12-25 06:31", ph="아니오"), "2026-12-25")[0])   # 오늘 실패인데 종류 모름 → 건너뜀(사람 확인)
        self.assertTrue(d(B, self.st("2026-12-24 06:31", ph="아니오") | {"실패 종류": "확인 필요"}, "2026-12-25")[0])   # 어제 기록뿐 → 실행
        self.assertTrue(d(B, None, "2026-12-25")[0])                                        # 상태 파일 없음·깨짐 → 실행
        # [v04 · 피트 v03 P1-2] 오늘 앞선 실행이 있었는데 오늘 상태 기록이 없음(저장 실패 등) → 원인 모름, 건너뜀
        self.assertFalse(d(B, self.st("2026-12-24 06:31"), "2026-12-25", prior=1)[0])
        self.assertTrue(d(B, self.st("2026-12-24 06:31"), "2026-12-25", prior=0)[0])
        self.assertTrue(d("", self.st("2026-12-24 06:31"), "2026-12-25", prior=3)[0])       # 손 실행은 늘 실행(요청 상한은 받기 프로그램이 지킴)

    def test_prior_runs(self):
        pr = self.m.prior_runs
        runs = [{"id": 1, "created_at": "2026-12-24T21:30:05Z", "run_attempt": 1},
                {"id": 2, "created_at": "2026-12-25T03:30:04Z", "run_attempt": 2},
                {"id": 3, "created_at": "2026-12-25T04:00:00Z", "run_attempt": 1},
                {"id": 9, "created_at": "2026-12-25T05:00:00Z", "run_attempt": 1}]
        self.assertEqual(pr(runs, 3, 1), 4)          # [v04] 다른 실행 전부(1번 1 + 2번 2 + 9번 1) — 만든 시각으로 거르지 않음
        self.assertEqual(pr(runs, 3, 2), 5)          # 내 재실행이면 내 앞선 시도 1회 더
        self.assertEqual(pr([], 5, 1), 0)
        self.assertEqual(pr(runs, 1, 2), 5)          # 피트 v03 재현: 오늘 첫 실행을 나중에 다시 돌려도 앞선 실행이 모두 세어짐(2+1+1 + 내 1)


class WorkflowRetryHJ017(unittest.TestCase):
    """[HJ-017 v02] 워크플로 '자료 가져오기' 단계를 그대로 꺼내 가짜 프로그램으로 돌려 봄(실제 호출 없음)"""
    def _script(self):
        import yaml
        wf = yaml.safe_load(_rd(__file__.replace("scripts/test_fetch_data.py", ".github/workflows/update-data.yml")))
        step = [s for s in wf["jobs"]["update"]["steps"] if s.get("id") == "fetch"][0]
        return step["run"]

    def _sim(self, codes):
        import subprocess
        d = tempfile.mkdtemp()
        _wr(os.path.join(d, "codes"), "\n".join(map(str, codes)) + "\n")
        fake = os.path.join(d, "fake.sh")
        _wr(fake, 'n=$(cat "%s/count" 2>/dev/null || echo 0); n=$((n+1)); echo $n > "%s/count"; c=$(sed -n "${n}p" "%s/codes"); exit ${c:-0}\n' % (d, d, d))
        sc = (self._script().replace("python3 scripts/fetch_data.py", "bash " + fake)
              .replace("sleep 600", "echo SLEEP").replace("git checkout -- data/pharmacy.json data/emergency.json", "echo RESTORE"))
        r = subprocess.run(["bash", "--noprofile", "--norc", "-eo", "pipefail", "-c", sc], capture_output=True, text=True)
        return r.returncode, int(_rd(os.path.join(d, "count"))), r.stdout

    def test_v03_run_history_step_wired(self):
        import yaml
        wf = yaml.safe_load(_rd(__file__.replace("scripts/test_fetch_data.py", ".github/workflows/update-data.yml")))
        self.assertEqual(wf["permissions"].get("actions"), "read")
        steps = {s.get("id"): s for s in wf["jobs"]["update"]["steps"] if s.get("id")}
        self.assertIn("--prior-runs", steps["runs"]["run"]); self.assertNotIn("if", steps["runs"])   # [v04] 늘 먼저 셈
        order = [s.get("id") for s in wf["jobs"]["update"]["steps"] if s.get("id")]
        self.assertLess(order.index("runs"), order.index("gate")); self.assertLess(order.index("gate"), order.index("fetch"))
        self.assertIn("steps.runs.outputs.prior", steps["gate"]["run"])
        self.assertIn("steps.runs.outputs.prior", steps["fetch"]["env"]["PRIOR_RUNS_TODAY"])
        self.assertFalse(wf["concurrency"]["cancel-in-progress"])

    def test_branches(self):
        self.assertEqual(self._sim([0])[:2], (0, 1))
        rc, n, out = self._sim([75, 0]); self.assertEqual((rc, n), (0, 2)); self.assertIn("RESTORE", out); self.assertIn("SLEEP", out)
        self.assertEqual(self._sim([75, 75])[:2], (75, 2))                       # 두 번째도 실패 → 실패로 끝남(세 번째 없음)
        rc, n, out = self._sim([1]); self.assertEqual((rc, n), (1, 1)); self.assertNotIn("SLEEP", out)   # 사람 확인·복구 실패 등 → 다시 안 함
        self.assertEqual(self._sim([2])[:2], (2, 1))


if __name__ == "__main__":
    unittest.main()
