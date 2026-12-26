# [HJ-019 v4 2026-12-26] 예약 먼저·호출 기록 엄격 검사 시험 추가(피트 v04 지적 2건)
# 병·의원 받기 프로그램 시험 v3(HJ-013 v02 피트 재검수 P1~P5 사례 추가) · v2 (가상 자료만 사용, 2026-12-24, 작성: 클로드) — HJ-013 피트 P1~P6 재현 사례 포함
# (v1 시험은 scripts/폐기후보_v1_test_fetch_clinics.py 로 이름만 바꿔 보존)
import importlib.util, io, json, os, tempfile, unittest, urllib.error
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


_N = {"n": 0}


class ActionsEnv(unittest.TestCase):
    """[HJ-019 v4.1] 시험은 GitHub Actions 안처럼(GITHUB_ACTIONS·RUNNER_TEMP) — 임시 폴더는 시험마다 새로, 끝나면 원래대로."""
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self._env = patch.dict(os.environ, {"GITHUB_ACTIONS": "true", "RUNNER_TEMP": self._tmp.name, "CLINIC_RUN_ID": "t0"})
        self._env.start()
        fc.RES_DAY["day"] = fc.kst_today()          # page()를 바로 부르는 시험용(main은 스스로 다시 정함)

    def tearDown(self):
        self._env.stop()
        self._tmp.cleanup()


def seed_calls(t, rec=None):
    """[HJ-019 v4] 저장소에 늘 있는 호출 기록 파일(지난날 0번)을 가상 폴더에 만듦."""
    p = os.path.join(t, fc.CALLS_FILE)
    if rec is not None or not os.path.exists(p):
        with open(p, "w", encoding="utf-8") as f:
            f.write(rec if isinstance(rec, str) else json.dumps(rec or {"날짜": "2026-12-25", "수": 0, "실행": "init"}, ensure_ascii=False))
    return p


def world(n_per_gu=300, extra=None):
    base = {gu: [row(g * 10000 + i, gu) for i in range(n_per_gu)] for g, gu in enumerate(GU)}
    for gu, rows in (extra or {}).items():
        base[gu] = base[gu] + rows
    calls = []
    def call(path, params):
        calls.append(params)
        gu = params["Q1"].replace("용인시", "").strip()
        if params["Q1"] != f"용인시{gu}":
            return []
        return [dict(r) for r in base[gu]]
    call.calls = calls
    return call


class PhoneTests(unittest.TestCase):          # P1
    def test_only_single_number_separators(self):
        ok = {"0313334444": "031-333-4444", "03133334444": "031-3333-4444", "031)333-4444": "031-333-4444",
              "(031)333-4444": "031-333-4444", "031--333-4444": "031-333-4444", "031 333 4444": "031-333-4444",
              "15881234": "1588-1234", "0212345678": "02-1234-5678"}
        hold = ["031-333-4444~6", "031-333-4444, 031-333-4445", "FAX 031-333-4444", "031-333-4444(팩스)",
                "031-333-4444/5", "0507-1234-5678", "050712345678", "010-1234-5678", "01012345678",
                "０３１-３３３-４４４４", "031-333-444４", "0313-3333-4444", "((031))333-4444", "031-ABC-4444"]
        for raw, want in ok.items():
            with self.subTest(raw=raw):
                self.assertEqual(fc.normalize_tel(raw), want)
        for raw in hold:
            with self.subTest(raw=raw):
                self.assertIsNone(fc.normalize_tel(raw))

    def test_clean_holds_bad_phones(self):
        rows, log = fc.clean_rows([row(1, dutyTel1="0313334444"), row(2, dutyTel1="0507-1234-5678"), row(3, dutyTel1="팩스 031-333-4444")])
        self.assertEqual(rows[0]["dutyTel1"], "031-333-4444")
        self.assertNotIn("dutyTel1", rows[1]); self.assertNotIn("dutyTel1", rows[2])
        self.assertEqual(log["보류 칸"]["대표전화"], 2); self.assertEqual(log["고친 칸"]["대표전화 구분 기호"], 1)

    def test_baseline_with_050_is_damaged(self):   # 기준 파일도 같은 규칙
        with tempfile.TemporaryDirectory() as t:
            p = os.path.join(t, "clinics.json")
            r = {k: v for k, v in row(1).items() if k in fc.CLINIC_FIELDS}; r["dutyTel1"] = "0507-1234-5678"
            with open(p, "w", encoding="utf-8") as f:
                json.dump({"자료 받은 때": "2026-12-24 10:00", "출처": "가상", "건수": 1, "목록": [r]}, f, ensure_ascii=False)
            self.assertEqual(fc.read_prev(p)[1], "손상")
            r["dutyTel1"] = "031-333-4444"
            for d in [{"자료 받은 때": "2026-12-24 10:00", "출처": "", "건수": 1, "목록": [r]},
                      {"자료 받은 때": "2026-12-24 10:00", "출처": "가상", "건수": 1, "목록": [dict(r, 보류="x")]},
                      {"자료 받은 때": "2026-12-24 10:00", "출처": "가상", "건수": 1, "목록": [r], "더": 1}]:
                with open(p, "w", encoding="utf-8") as f:
                    json.dump(d, f, ensure_ascii=False)
                self.assertEqual(fc.read_prev(p)[1], "손상")


class V4Tests(unittest.TestCase):             # HJ-013 v03 피트 재검수 P2 + 대표 결정 12-24 17:41(0507)
    def test_when_ok(self):
        self.assertTrue(fc.when_ok("2026-12-24 15:33"))
        for v in ("2026-02-30 10:00", "2026-12-24 24:00", "2026-12-24 10:60", "２026-12-24 10:00", "2026-12-24", None, 5):
            self.assertFalse(fc.when_ok(v), v)

    def test_prev_bad_date_is_damaged(self):
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "c.json")
            L = [fc.prepare([row(1)])[0][0]]
            json.dump({"자료 받은 때": "2026-02-30 10:00", "출처": "가상", "건수": 1, "목록": L}, open(p, "w", encoding="utf-8"), ensure_ascii=False)
            self.assertEqual(fc.read_prev(p)[1], "손상")

    def test_busok_spaces(self):
        rows = [row(1, dutyName="가상 부속   의원"), row(2, dutyName="가상부속치과"), row(3)]
        fc.mark_public(rows)
        self.assertIn("보류", rows[0]); self.assertIn("보류", rows[1]); self.assertNotIn("보류", rows[2])

    def test_public_ok_same_as_screen(self):
        self.assertTrue(fc.public_ok(row(1)))
        self.assertFalse(fc.public_ok(row(1, dutyDivNam="조산원")))
        r = row(1); del r["dutyDivNam"]; self.assertFalse(fc.public_ok(r))
        self.assertFalse(fc.public_ok(row(1, dutyName="가상 부속 의원")))
        self.assertFalse(fc.public_ok(row(1, dutyName="가상의원 [번호 가림]")))
        self.assertFalse(fc.public_ok(dict(row(1), 보류="x")))

    def test_prev_long_source_damaged(self):       # v5 P2-2
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "c.json")
            L = [fc.prepare([row(1)])[0][0]]
            for src, want in (("가" * 201, "손상"), ("가" * 200, "정상")):
                json.dump({"자료 받은 때": "2026-12-24 10:00", "출처": src, "건수": 1, "목록": L}, open(p, "w", encoding="utf-8"), ensure_ascii=False)
                self.assertEqual(fc.read_prev(p)[1], want)

    def test_object_names_not_kind(self):          # v5 P2-1 (화면과 같은 결과)
        for k in ("constructor", "toString", "__proto__"):
            self.assertFalse(fc.public_ok(row(1, dutyDivNam=k)))

    def test_0507_never_phone(self):
        for v in ("0507-1332-0398", "050-1234-5678", "05071332039"):
            self.assertIsNone(fc.normalize_tel(v), v)


class V3Tests(ActionsEnv):             # HJ-013 v02 피트 재검수 사례
    def test_fullwidth_and_reversed_paren(self):
        self.assertIsNone(fc._TEL_OK.fullmatch("031-１２３-４５６７"))
        self.assertIsNone(fc.normalize_tel("031)000(0000"))
        self.assertIsNone(fc.normalize_tel("(031)(333)4444"))
        rows, log = fc.clean_rows([row(1, dutyTel1="031-１２３-４５６７")])
        self.assertNotIn("dutyTel1", rows[0])

    def test_same_code_conflict_held(self):
        rows, _ = fc.clean_rows([row(1), row(1, dutyTel1="031-999-9999"), row(2), row(2)])
        rows, same, diff = fc.merge_same_code(rows)
        self.assertEqual(len(rows), 2); self.assertEqual(same, 2); self.assertEqual(diff, 1)
        self.assertEqual(rows[0]["보류"], "같은 기관 코드에 다른 정보"); self.assertNotIn("보류", rows[1])

    def test_region_mismatch_dropped(self):
        r = row(1); r["__q"] = "기흥구"
        rows, log = fc.clean_rows([r])
        self.assertEqual(rows, []); self.assertEqual(log["뺀 줄"], {"요청한 구와 주소의 구가 다름": 1})

    def test_coord_range_and_length_in_final_check(self):
        g = {k: v for k, v in row(1).items() if k in fc.CLINIC_FIELDS}
        for bad in [dict(g, wgs84Lat="99.0"), dict(g, wgs84Lon="999.1"), dict(g, dutyName="가" * 201)]:
            with self.assertRaises(RuntimeError):
                fc.final_check([bad])

    def test_http_429_not_retried(self):
        fc.CALLS["n"] = 0
        err = urllib.error.HTTPError("https://x", 429, "Too Many", {}, io.BytesIO(b""))
        with patch.object(fd, "KEY", "가상키"), patch.object(fc.urllib.request, "urlopen", side_effect=err) as u, patch.object(fc.time, "sleep"):
            with self.assertRaises(fc.ApiError) as c:
                fc.page({"Q0": "경기도"}, 1)
        self.assertEqual(u.call_count, 1); self.assertIn("HTTP: 429", str(c.exception)); self.assertNotIn("가상키", str(c.exception))

    def test_connection_error_retried_three_times(self):
        fc.CALLS["n"] = 0
        with patch.object(fd, "KEY", "가상키"), patch.object(fc.urllib.request, "urlopen", side_effect=urllib.error.URLError("x")) as u, patch.object(fc.time, "sleep"):
            with self.assertRaises(fc.ApiError):
                fc.page({}, 1)
        self.assertEqual(u.call_count, 3)

    def test_result_code_quota_not_retried(self):
        fc.CALLS["n"] = 0
        body = b"<response><header><resultCode>22</resultCode><resultMsg>LIMITED</resultMsg></header></response>"
        class R(io.BytesIO):
            def __enter__(self): return self
            def __exit__(self, *a): return False
        with patch.object(fd, "KEY", "가상키"), patch.object(fc.urllib.request, "urlopen", side_effect=lambda *a, **k: R(body)) as u, patch.object(fc.time, "sleep"):
            with self.assertRaises(fc.ApiError) as c:
                fc.page({}, 1)
        self.assertEqual(u.call_count, 1); self.assertIn("결과코드: 22", str(c.exception))

    def test_call_cap(self):
        fc.CALLS["n"] = fc.MAX_CALLS
        with patch.object(fd, "KEY", "가상키"), self.assertRaises(fc.ApiError):
            fc.page({}, 1)
        fc.CALLS["n"] = 0


class TimeTests(unittest.TestCase):           # P2
    def test_day_ok(self):
        self.assertTrue(fc.day_ok("0900", "1800"))
        for s, c in [("2500", "0900"), ("0900", "2400"), ("1800", "0900"), ("0900", "0900"), ("0960", "1800"), ("09:00", "18:00"), (None, "1800")]:
            with self.subTest(s=s, c=c):
                self.assertFalse(fc.day_ok(s, c))

    def test_bad_day_removed_and_counted(self):
        rows, log = fc.clean_rows([row(1, dutyTime2s="2500", dutyTime2c="0900"), row(2, dutyTime3s="0900")])
        self.assertNotIn("dutyTime2s", rows[0]); self.assertIn("dutyTime1s", rows[0])
        self.assertNotIn("dutyTime3s", rows[1])
        self.assertEqual(log["보류 칸"]["진료시간(줄)"], 2)


class PublicTests(unittest.TestCase):         # P5
    def test_marks(self):
        rows, _ = fc.clean_rows([row(1), row(2, dutyDivNam="조산원"), row(3, dutyDivNam="기타(구급차)"),
                                 row(4, dutyName="가상(주)부속의원"), row(5, dutyName="같은의원", dutyAddr="경기도 용인시 처인구 같은로 1"),
                                 row(6, dutyName="같은 의원", dutyAddr="경기도 용인시 처인구 같은로 1")])
        cnt = fc.mark_public(rows)
        self.assertNotIn("보류", rows[0])
        self.assertTrue(all("보류" in r for r in rows[1:]))
        self.assertEqual(cnt["종류가 공개 대상 아님"], 2); self.assertEqual(cnt["이름·주소가 같은 다른 기관 코드"], 2)
        self.assertEqual(cnt["회사·기관 부속 의원(일반 이용 근거 미확인)"], 1)


class FinalCheckTests(unittest.TestCase):     # P3
    def good(self, i=1):
        return {k: v for k, v in row(i).items() if k in fc.CLINIC_FIELDS}

    def test_rejects(self):
        g = self.good()
        bad = [dict(g, 과목="D001"), dict(g, dutyTel1="0507-1234-5678"), dict(g, dutyTime1s="2500"),
               dict(g, dutyAddr="서울특별시 중구 1"), dict(g, hpid="X"), {k: v for k, v in g.items() if k != "dutyName"},
               dict(g, dutyName=5), dict(g, dutyName="가상 010-1234-5678"), {k: v for k, v in g.items() if k != "wgs84Lon"}]
        for r in bad:
            with self.subTest(r=r):
                with self.assertRaises(RuntimeError):
                    fc.final_check([r])
        with self.assertRaises(RuntimeError):
            fc.final_check([g, dict(g)])      # 같은 기관 코드 겹침
        fc.final_check([g, dict(self.good(2), 보류="종류가 공개 대상 아님")])


class RunTests(ActionsEnv):
    def run_main(self, call, out, mode="all", seed=True, rid=None):
        if seed:
            seed_calls(out)
        if rid is None:
            _N["n"] += 1; rid = f"t{_N['n']}"                    # 실제처럼 실행마다 새 이름(시도 번호가 바뀜)
        with patch.object(fd, "KEY", "가상키"), patch.object(fc, "call", side_effect=lambda params: call(fc.LIST_OP, params)), \
             patch.dict(os.environ, {"CLINIC_RUN_ID": rid}):
            return fc.main(out, mode)

    def test_first_run_saves_without_departments(self):
        call = world(extra={"처인구": [row(99001, dutyName="가상(주)부속의원")]})
        with tempfile.TemporaryDirectory() as t:
            self.assertEqual(self.run_main(call, t), 0)
            d = json.loads(rd(os.path.join(t, "clinics.json"))); s = json.loads(rd(os.path.join(t, "clinics_status.json")))
            self.assertEqual(d["건수"], 900); self.assertEqual(s["공개 대상"], 900); self.assertEqual(s["전체"], 901)
            self.assertFalse(any("보류" in r for r in d["목록"]))       # 공개용 파일에는 공개 대상만
            self.assertEqual(s["공개 제외 목록"], [{"기관 코드": "A0099001", "이유": "회사·기관 부속 의원(일반 이용 근거 미확인)"}])
            self.assertNotIn("과목표", d); self.assertFalse(any("과목" in r or "dutyEtc" in r for r in d["목록"]))
            self.assertEqual(len(call.calls), 3)            # P4: 과목 조회 없음 → 구마다 1번
            self.assertEqual(s["기준 파일"], "없음")

    def test_v1_file_converted_as_baseline(self):     # [v3 P3] v1 자료를 버리지 않고 변환해 급감 검사에 씀
        v1 = [dict(row(g * 10000 + i, gu), 과목=["D001"]) for g, gu in enumerate(GU) for i in range(300)]
        with tempfile.TemporaryDirectory() as t:
            with open(os.path.join(t, "clinics.json"), "w", encoding="utf-8") as f:
                json.dump({"확인한 때": "2026-12-24 13:59", "건수": len(v1), "과목표": {}, "목록": v1}, f, ensure_ascii=False)
            self.assertEqual(self.run_main(world(n_per_gu=120), t), 1)          # 900 → 360 급감은 통과 못 함
            self.assertEqual(self.run_main(world(), t), 0)
            self.assertEqual(json.loads(rd(os.path.join(t, "clinics_status.json")))["기준 파일"], "v1 변환")

    def test_first_run_too_small_held(self):
        with tempfile.TemporaryDirectory() as t:
            self.assertEqual(self.run_main(world(n_per_gu=100), t), 1)
            self.assertFalse(os.path.exists(os.path.join(t, "clinics.json")))
            self.assertIn("사람확인필요", json.loads(rd(os.path.join(t, "clinics_status.json"))))

    def test_big_drop_keeps_old_file(self):
        with tempfile.TemporaryDirectory() as t:
            self.assertEqual(self.run_main(world(), t), 0)
            before = rd(os.path.join(t, "clinics.json"))
            self.assertEqual(self.run_main(world(n_per_gu=120), t), 1)
            self.assertEqual(rd(os.path.join(t, "clinics.json")), before)

    def test_many_bad_rows_or_phones_or_times_not_saved(self):
        for extra in [{"처인구": [row(900000 + i, hpid="BAD") for i in range(80)]},
                      {"기흥구": [row(800000 + i, "기흥구", dutyTel1="없음") for i in range(200)]},
                      {"수지구": [row(700000 + i, "수지구", dutyTime1s="2500") for i in range(200)]},
                      {"수지구": [row(600000 + i, "수지구", dutyDivNam="조산원") for i in range(200)]}]:
            with self.subTest(extra=list(extra)), tempfile.TemporaryDirectory() as t:
                self.assertEqual(self.run_main(world(extra=extra), t), 1)
                self.assertFalse(os.path.exists(os.path.join(t, "clinics.json")))

    def test_list_failure_keeps_file(self):
        def boom(path, params):
            raise fc.ApiError("연결")
        with tempfile.TemporaryDirectory() as t:
            self.assertEqual(self.run_main(world(), t), 0)
            before = rd(os.path.join(t, "clinics.json"))
            self.assertEqual(self.run_main(boom, t), 1)
            self.assertEqual(rd(os.path.join(t, "clinics.json")), before)
            self.assertIn("기관 목록 받기 실패", json.loads(rd(os.path.join(t, "clinics_status.json")))["이유"])

    def test_restore_failure_exit_2(self):           # P6
        with tempfile.TemporaryDirectory() as t, patch.object(fd, "write_bundle", side_effect=RuntimeError("자료 파일 교체 중 오류가 났고 되돌리기도 실패(복구 실패: clinics.json).")):
            self.assertEqual(self.run_main(world(), t), 2)

    def test_no_key(self):
        with tempfile.TemporaryDirectory() as t, patch.object(fd, "KEY", ""):
            seed_calls(t)
            self.assertEqual(fc.main(t), 1)
            self.assertIn("인증키", rd(os.path.join(t, "clinics_status.json")))

    def test_hj019_failure_keeps_pending_and_human_check(self):
        # [HJ-019] 급감 대기 뒤 연결 실패 → 대기 기록·공개 중 자료 날짜 유지, 실제 저장 때만 해제
        def boom(path, params):
            raise fc.ApiError("연결")
        with tempfile.TemporaryDirectory() as t:
            self.assertEqual(self.run_main(world(), t), 0)
            saved_at = json.loads(rd(os.path.join(t, "clinics_status.json")))["자료 받은 때"]
            self.assertEqual(self.run_main(world(n_per_gu=200), t), 1)            # 900 → 600: 급감(대기 또는 사람 확인)
            st1 = json.loads(rd(os.path.join(t, "clinics_status.json")))
            mark = {k: st1[k] for k in ("급감대기", "사람확인필요") if k in st1}
            self.assertTrue(mark)
            self.assertEqual(self.run_main(boom, t), 1)
            st2 = json.loads(rd(os.path.join(t, "clinics_status.json")))
            for k, v in mark.items():
                self.assertEqual(st2[k], v, k)
            self.assertEqual(st2["공개 중인 자료 받은 때"], saved_at)
            with patch.object(fd, "KEY", ""):
                self.assertEqual(fc.main(t), 1)
            st3 = json.loads(rd(os.path.join(t, "clinics_status.json")))
            for k, v in mark.items():
                self.assertEqual(st3[k], v, k)
            seed_calls(t, {"날짜": "2026-12-25", "수": fc.DAILY_MAX, "실행": "x"})   # [v4] 같은 날 4번째 실행은 막히므로 다음 날로 가정
            self.assertEqual(self.run_main(world(), t), 0)                       # 정상 저장 → 기록 해제
            st4 = json.loads(rd(os.path.join(t, "clinics_status.json")))
            self.assertNotIn("급감대기", st4); self.assertNotIn("사람확인필요", st4)

    def test_hj019_workflow_main_only_and_saves_only_clinic_files(self):
        import yaml
        w = yaml.safe_load(rd(os.path.join(os.path.dirname(__file__), "..", ".github", "workflows", "update-clinics.yml")))
        on = w.get(True) or w.get("on")
        self.assertIn("schedule", on); self.assertIn("workflow_dispatch", on)
        self.assertEqual(w["jobs"]["update"]["if"], "github.ref == 'refs/heads/main'")
        self.assertEqual(w["concurrency"], {"group": "clinic-api", "cancel-in-progress": False})
        run = "\n".join(st.get("run", "") for st in w["jobs"]["update"]["steps"])
        self.assertIn("cross_check_clinics.py 3000 1", run); self.assertIn("data/clinics(_status)?", run)
        self.assertNotIn("pharmacy", run); self.assertNotIn("sleep", run)

    def today(self):
        return fc.datetime.now(fd.KST).strftime("%Y-%m-%d")

    def spy(self, called):
        def f(path, params):
            called.append(1); raise fc.ApiError("부르면 안 됨")
        return f

    def test_hj019_v4_daily_call_cap_counts_reservations(self):
        # 실행마다 40번을 먼저 예약 → 하루 3번까지만, 4번째는 한 번도 부르지 않음. 날이 바뀌면 다시 0부터
        with tempfile.TemporaryDirectory() as t:
            for i in range(3):
                self.assertEqual(self.run_main(world(), t), 0)
            rec = json.loads(rd(os.path.join(t, fc.CALLS_FILE)))
            self.assertEqual({k: rec[k] for k in ("날짜", "수")}, {"날짜": self.today(), "수": 3 * fc.MAX_CALLS})
            before = rd(os.path.join(t, "clinics.json")); called = []
            self.assertEqual(self.run_main(self.spy(called), t), 1)
            self.assertEqual(called, []); self.assertEqual(rd(os.path.join(t, "clinics.json")), before)
            self.assertIn("하루 상한", json.loads(rd(os.path.join(t, "clinics_status.json")))["이유"])
            self.assertEqual(json.loads(rd(os.path.join(t, fc.CALLS_FILE)))["수"], 3 * fc.MAX_CALLS)   # 거절은 기록을 바꾸지 않음
            seed_calls(t, {"날짜": "2026-01-01", "수": fc.DAILY_MAX, "실행": "x"})                     # 지난날 기록은 오늘 수로 치지 않음
            self.assertEqual(self.run_main(world(), t), 0)

    def test_hj019_v4_reserved_before_call_and_kept_when_save_fails(self):
        # [피트 v04 지적 1] 부르는 순간에는 이미 예약이 저장돼 있음 · 부른 뒤 저장(상태·자료)이 실패해도 예약 수는 남음
        with tempfile.TemporaryDirectory() as t:
            seen = []
            base = world()
            def watch(path, params):
                seen.append(json.loads(rd(os.path.join(t, fc.CALLS_FILE)))["수"]); return base(path, params)
            real = fd.write_json_atomic
            def boom_status(path, obj):
                if path.endswith("clinics_status.json"):
                    raise OSError("상태 저장 실패")
                return real(path, obj)
            with patch.object(fd, "write_bundle", side_effect=RuntimeError("디스크 오류")), \
                 patch.object(fd, "write_json_atomic", side_effect=boom_status):
                self.assertEqual(self.run_main(watch, t), 2)                      # 저장도 상태도 실패 → 사람 확인
            self.assertTrue(seen); self.assertTrue(all(n == fc.MAX_CALLS for n in seen))
            self.assertEqual(json.loads(rd(os.path.join(t, fc.CALLS_FILE)))["수"], fc.MAX_CALLS)
            self.assertFalse(os.path.exists(os.path.join(t, "clinics.json")))

    def test_hj019_v4_reservation_write_failure_never_calls(self):
        with tempfile.TemporaryDirectory() as t:
            called = []
            seed_calls(t)
            real = fd.write_json_atomic
            def bad(path, obj):
                if path.endswith(fc.CALLS_FILE):
                    raise OSError("쓰기 실패")
                return real(path, obj)
            with patch.object(fd, "write_json_atomic", side_effect=bad):
                self.assertEqual(self.run_main(self.spy(called), t, seed=False), 2)
            self.assertEqual(called, [])

    def test_hj019_v4_run_mode_needs_this_runs_reservation(self):
        # run은 오늘·이번 실행 이름의 예약이 있어야만 부름, run은 호출 기록을 바꾸지 않음
        with tempfile.TemporaryDirectory() as t:
            called = []
            self.assertEqual(self.run_main(self.spy(called), t, "run", rid="111-1"), 1); self.assertEqual(called, [])   # 예약 없음
            self.assertEqual(self.run_main(self.spy(called), t, "reserve", seed=False, rid="111-1"), 0); self.assertEqual(called, [])
            rec = rd(os.path.join(t, fc.CALLS_FILE))
            self.assertEqual(json.loads(rec), {"날짜": self.today(), "수": fc.MAX_CALLS, "실행": "111-1"})
            self.assertEqual(self.run_main(world(), t, "run", seed=False, rid="111-1"), 0)
            self.assertEqual(rd(os.path.join(t, fc.CALLS_FILE)), rec)                             # run은 기록을 안 바꿈
            called = []                                                                          # 다른 실행이 남의 예약으로 부르지 못함
            self.assertEqual(self.run_main(self.spy(called), t, "run", seed=False, rid="222-1"), 1); self.assertEqual(called, [])
            for bad in ("나쁜 이름; rm", ""):
                called = []
                self.assertEqual(self.run_main(self.spy(called), t, "all", seed=False, rid=bad), 1); self.assertEqual(called, [])
            self.assertEqual(fc.main(t, "아무거나"), 2)

    def test_hj019_v41_reservation_used_only_once(self):
        # [피트 v4 P1 재현] 40을 한 번 예약하고 같은 실행 이름으로 run을 4번 → 첫 번째만 부르고 나머지 0번(누적 40, 예약 40)
        with tempfile.TemporaryDirectory() as t:
            base, n = world(), []
            def counting(path, params):
                n.append(1); return base(path, params)
            self.assertEqual(self.run_main(counting, t, "reserve", rid="555-1"), 0)
            self.assertEqual(self.run_main(counting, t, "run", seed=False, rid="555-1"), 0)
            first = len(n)
            for i in range(3):
                self.assertEqual(self.run_main(counting, t, "run", seed=False, rid="555-1"), 1)
            self.assertEqual(len(n), first)
            self.assertIn("이미 썼거나", json.loads(rd(os.path.join(t, "clinics_status.json")))["이유"])
            self.assertEqual(json.loads(rd(os.path.join(t, fc.CALLS_FILE)))["수"], fc.MAX_CALLS)

    def test_hj019_v41_outside_actions_or_no_temp_never_calls(self):
        # [피트 v4 P1] 이 기계에서 직접(GitHub Actions 밖) 돌리면 부르지 않음 · 임시 폴더 없으면 '썼음' 표시를 못 남겨 부르지 않음
        with tempfile.TemporaryDirectory() as t:
            for env in ({"GITHUB_ACTIONS": ""}, {"GITHUB_ACTIONS": "false"}):
                called = []
                with patch.dict(os.environ, env):
                    self.assertEqual(self.run_main(self.spy(called), t), 2)
                self.assertEqual(called, [])
            called = []
            with patch.dict(os.environ, {"RUNNER_TEMP": os.path.join(t, "없는폴더")}):
                self.assertEqual(self.run_main(self.spy(called), t), 1)
            self.assertEqual(called, [])
        import subprocess, sys as _s                                                         # 명령으로는 reserve·run만 · -B: -I는 PYTHONDONTWRITEBYTECODE를 무시하므로 캐시 파일을 남기지 않게(Actions 연습에서 발견)
        for args in ([], ["all"], ["run", "x"], ["아무거나"]):
            r = subprocess.run([_s.executable, "-I", "-B", os.path.join(os.path.dirname(os.path.abspath(__file__)), "fetch_clinics.py"), *args],
                               capture_output=True, env={"PATH": os.environ.get("PATH", ""), "PYTHONDONTWRITEBYTECODE": "1"})
            self.assertEqual(r.returncode, 2, args)

    def test_hj019_v41_stops_after_kst_midnight(self):
        # [피트 v4 P2] 예약은 12-26인데 받는 도중 한국시각 자정이 지나면 그 뒤로는 부르지 않음 · 예약 다음 날 run도 부르지 않음
        with tempfile.TemporaryDirectory() as t:
            base, n = world(), []
            days = iter(["2026-12-26"] * 2 + ["2026-12-27"] * 50)
            def counting(path, params):
                n.append(1); return base(path, params)
            seed_calls(t, {"날짜": "2026-12-25", "수": 0, "실행": "init"})
            real_page = fc.page
            def page_spy(params, k):                                                     # page() 안의 날짜 검사를 실제로 거치게 함
                return real_page(params, k)
            with patch.object(fc, "kst_today", side_effect=lambda: next(days)):
                fc.RES_DAY["day"] = "2026-12-26"; fc.CALLS["n"] = 0
                ok = 0
                with patch("urllib.request.urlopen") as u:
                    class R(io.BytesIO):
                        def __enter__(self): return self
                        def __exit__(self, *a): return False
                    u.side_effect = lambda *a, **k: R(b"<response><header><resultCode>00</resultCode></header><body><items></items><totalCount>0</totalCount></body></response>")
                    for _ in range(4):
                        try:
                            fc.page({"Q0": "경기도", "Q1": "용인시처인구"}, 1); ok += 1
                        except fc.ApiError as e:
                            self.assertIn("예약 날짜 지남", str(e)); break
                self.assertEqual(ok, 2); self.assertEqual(u.call_count, 2)                   # 자정 뒤 호출 0번
            with patch.object(fc, "datetime") as dt:                                       # 예약은 어제 날짜 → run 거절
                import datetime as _d
                dt.now.return_value = _d.datetime(2026, 12, 27, 0, 1, tzinfo=fd.KST); dt.strptime = _d.datetime.strptime
                seed_calls(t, {"날짜": "2026-12-26", "수": fc.MAX_CALLS, "실행": "777-1"})
                called = []
                self.assertEqual(self.run_main(self.spy(called), t, "run", seed=False, rid="777-1"), 1)
                self.assertEqual(called, [])

    def test_hj019_v4_bad_call_log_blocks_today(self):
        # [피트 v04 지적 2] 없음·빈 파일·없는 날짜·모양 다름은 0번으로 치지 않고 오늘 한 번도 부르지 않음. 공개 자료·기록 그대로
        today = self.today()
        cases = [("파일 없음", None), ("빈 파일", ""), ("공백만", "  \n"), ("깨진 파일", "{ 깨짐"), ("목록 모양", "[1,2]"),
                 ("빈 묶음", "{}"),
                 ("칸 빠짐", {"날짜": today, "수": 0}), ("칸 더 있음", {"날짜": today, "수": 0, "실행": "a", "덤": 1}),
                 ("없는 날짜", {"날짜": "2026-13-45", "수": 0, "실행": "a"}), ("2월 30일", {"날짜": "2026-02-30", "수": 0, "실행": "a"}),
                 ("날짜 글자", {"날짜": "어제", "수": 3, "실행": "a"}), ("전각 숫자", {"날짜": "２０２６-12-25", "수": 0, "실행": "a"}),
                 ("빈 날짜", {"날짜": "", "수": 0, "실행": "a"}), ("미래 날짜", {"날짜": "2999-01-01", "수": 0, "실행": "a"}),
                 ("수 음수", {"날짜": today, "수": -5, "실행": "a"}), ("수 글자", {"날짜": today, "수": "3", "실행": "a"}),
                 ("수 참거짓", {"날짜": today, "수": False, "실행": "a"}), ("수 소수", {"날짜": today, "수": 1.0, "실행": "a"}),
                 ("수 상한 넘음", {"날짜": "2026-01-01", "수": fc.DAILY_MAX + 1, "실행": "a"}),
                 ("실행 이름 빔", {"날짜": today, "수": 0, "실행": ""})]
        for name, rec in cases:
            with self.subTest(name), tempfile.TemporaryDirectory() as t:
                self.assertEqual(self.run_main(world(), t), 0)
                p = os.path.join(t, fc.CALLS_FILE)
                if rec is None:
                    os.remove(p)
                else:
                    seed_calls(t, rec)
                before = rd(os.path.join(t, "clinics.json")); log_before = rd(p) if os.path.exists(p) else None
                for mode in ("all", "reserve", "run"):
                    called = []
                    self.assertEqual(self.run_main(self.spy(called), t, mode, seed=False), 1, mode)
                    self.assertEqual(called, [], mode)
                    self.assertEqual(rd(os.path.join(t, "clinics.json")), before)
                    self.assertEqual(rd(p) if os.path.exists(p) else None, log_before)            # 기록을 고쳐 쓰지 않음
                    self.assertIn("호출 기록을 믿을 수 없어", json.loads(rd(os.path.join(t, "clinics_status.json")))["이유"])

    def test_hj019_v4_workflow_reserve_push_then_run(self):
        y = rd(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".github", "workflows", "update-clinics.yml"))
        r, p, g = y.index("fetch_clinics.py reserve"), y.index("git push origin HEAD:main"), y.index("fetch_clinics.py run")
        self.assertLess(r, p); self.assertLess(p, g)                                     # 예약 → 올리기 → 부르기 순서
        self.assertIn('{ echo "예약 기록을 올리지 못함 — 부르지 않음"; exit 1; }', y)
        self.assertIn('= " M data/clinics_calls.json"', y)
        self.assertIn("git diff --quiet HEAD -- data/clinics_calls.json", y)
        self.assertIn("CLINIC_RUN_ID: ${{ github.run_id }}-${{ github.run_attempt }}", y)
        rec, bad = fc.read_calls(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", fc.CALLS_FILE), "9999-12-31")
        self.assertEqual(bad, "")                                                   # 저장소의 호출 기록은 늘 모양이 맞아야 함(운영 중 수는 바뀌므로 값은 보지 않음)

    def test_hj019_v3_workflow_reads_latest_main(self):
        # [HJ-019 v3] 다시 실행도 최신 main을 받아 최신 호출 기록을 읽음
        y = rd(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".github", "workflows", "update-clinics.yml"))
        self.assertIn("ref: main", y); self.assertIn('test "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)"', y)
        self.assertIn("github.ref == 'refs/heads/main'", y); self.assertNotIn("목록을 숨김", y)

    def test_pharmacy_files_untouched(self):
        with tempfile.TemporaryDirectory() as t:
            self.run_main(world(), t)
            self.assertEqual(sorted(os.listdir(t)), ["clinics.json", "clinics_calls.json", "clinics_status.json"])


if __name__ == "__main__":
    unittest.main()
