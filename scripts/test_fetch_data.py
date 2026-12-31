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



class CallPageReasonTests(unittest.TestCase):
    """[2026-12-31] 실패 이유에 HTTP 번호·결과 코드를 남기고, 인증·한도 거절은 다시 부르지 않음."""
    def setUp(self):
        data.STOP["why"] = ""

    def tearDown(self):
        data.STOP["why"] = ""

    def test_500_with_code_22_no_retry(self):   # [피트 P1-1 재현] 일일 한도 초과
        body = b"<OpenAPI_ServiceResponse><cmmMsgHeader><returnReasonCode>22</returnReasonCode></cmmMsgHeader></OpenAPI_ServiceResponse>"
        with patch.object(data, "KEY", "secret"), patch.object(data.urllib.request, "urlopen", side_effect=self._http(500, body)) as op, patch.object(data.time, "sleep"):
            with self.assertRaises(RuntimeError):
                data.call_page("path", {}, 1)
        self.assertEqual(op.call_count, 1)

    def test_code_formats_both_stop(self):   # [피트 재검수1 P1-1] 두 형식 모두 한도 초과(22)면 1번만
        for body in (b"<OpenAPI_ServiceResponse><cmmMsgHeader><returnReasonCode>22</returnReasonCode></cmmMsgHeader></OpenAPI_ServiceResponse>",
                     b"<response><header><resultCode>22</resultCode><resultMsg>LIMITED</resultMsg></header></response>"):
            for http in (500, 503, 429):
                data.STOP["why"] = ""
                with self.subTest(http=http, body=body[:20]), patch.object(data, "KEY", "secret"), patch.object(data.urllib.request, "urlopen", side_effect=self._http(http, body)) as op, patch.object(data.time, "sleep"):
                    with self.assertRaises(RuntimeError) as c:
                        data.call_page("path", {}, 1)
                    self.assertEqual(op.call_count, 1)
                    self.assertIn("코드 22", str(c.exception))

    def test_codes_21_29_and_ssl_stop(self):   # [피트 재검수1 P1-1] 코드 21·29, 인증서 확인 실패도 1번만
        import io, ssl
        from urllib.error import URLError
        class R(io.BytesIO):
            def __enter__(self): return self
            def __exit__(self, *a): return False
        cases = [lambda: R(b"<response><header><resultCode>21</resultCode></header></response>"),
                 lambda: R(b"<response><header><resultCode>29</resultCode></header></response>")]
        for mk in cases:
            data.STOP["why"] = ""
            with patch.object(data, "KEY", "secret"), patch.object(data.urllib.request, "urlopen", side_effect=lambda *a, **k: mk()) as op, patch.object(data.time, "sleep"):
                with self.assertRaises(RuntimeError):
                    data.call_page("path", {}, 1)
                self.assertEqual(op.call_count, 1)
        data.STOP["why"] = ""
        err = URLError(ssl.SSLCertVerificationError(1, "certificate verify failed https://apis.data.go.kr/?serviceKey=secret"))
        with patch.object(data, "KEY", "secret"), patch.object(data.urllib.request, "urlopen", side_effect=err) as op, patch.object(data.time, "sleep"):
            with self.assertRaises(RuntimeError) as c:
                data.call_page("path", {}, 1)
        self.assertEqual(op.call_count, 1)
        self.assertEqual(str(c.exception), "공공데이터 요청 실패 (인증서 확인 실패)")

    def test_only_transient_retries(self):   # 일시 장애(연결 실패·시간 초과·코드 없는 503)만 3번
        from urllib.error import URLError
        import socket
        from http.client import RemoteDisconnected, IncompleteRead
        for err in (URLError(TimeoutError()), URLError(ConnectionResetError()), URLError(socket.gaierror(socket.EAI_AGAIN, "x")),
                    TimeoutError(), ConnectionResetError(), RemoteDisconnected("x"), IncompleteRead(b""), self._http(503)):
            data.STOP["why"] = ""
            with self.subTest(err=type(err).__name__), patch.object(data, "KEY", "secret"), patch.object(data.urllib.request, "urlopen", side_effect=err) as op, patch.object(data.time, "sleep"):
                with self.assertRaises(RuntimeError):
                    data.call_page("path", {}, 1)
                self.assertEqual(op.call_count, 3)

    def test_nontransient_connection_errors_stop(self):   # [피트 재검수2 P1-1] 일시 장애가 아닌 연결 오류는 1번만
        import socket
        for err in (URLError("unknown url type"), URLError(ConnectionRefusedError()), URLError(socket.gaierror(socket.EAI_NONAME, "x")), OSError("x"), ValueError("x")):
            data.STOP["why"] = ""
            with self.subTest(err=repr(err)[:40]), patch.object(data, "KEY", "secret"), patch.object(data.urllib.request, "urlopen", side_effect=err) as op, patch.object(data.time, "sleep"):
                with self.assertRaises(RuntimeError):
                    data.call_page("path", {}, 1)
                self.assertEqual(op.call_count, 1)

    def test_missing_result_code_not_empty_data(self):   # [피트 재검수2 P1-1] 결과 코드 없는 응답을 빈 자료로 보지 않음
        import io
        class R(io.BytesIO):
            def __enter__(self): return self
            def __exit__(self, *a): return False
        for body in (b"<response><body><items></items></body></response>", b"<html><body>maintenance</body></html>", b"not xml"):
            data.STOP["why"] = ""
            with self.subTest(body=body[:15]), patch.object(data, "KEY", "secret"), patch.object(data.urllib.request, "urlopen", side_effect=lambda *a, **k: R(body)) as op, patch.object(data.time, "sleep"):
                with self.assertRaises(RuntimeError) as c:
                    data.call_page("path", {}, 1)
                self.assertEqual(str(c.exception), "공공데이터 요청 실패 (응답 모양 이상)")
                self.assertEqual(op.call_count, 1)

    def test_bad_structure_or_code_not_empty_data(self):   # [피트 재검수3] 코드 모양·응답 구조가 틀리면 빈 자료로 보지 않음
        import io
        class R(io.BytesIO):
            def __enter__(self): return self
            def __exit__(self, *a): return False
        bad = [b"<response><header><resultCode>0 0</resultCode></header><body><items/><totalCount>0</totalCount></body></response>",
               b"<response><header><resultCode>A00</resultCode></header><body><items/><totalCount>0</totalCount></body></response>",
               b"<response><header><resultCode>00</resultCode></header></response>",
               b"<response><header><resultCode>00</resultCode></header><body><totalCount>0</totalCount></body></response>",
               b"<response><header><resultCode>00</resultCode></header><body><items/></body></response>",
               b"<response><header><resultCode>00</resultCode></header><body><items/><totalCount>abc</totalCount></body></response>",
               b"<other><header><resultCode>00</resultCode></header><body><items/><totalCount>0</totalCount></body></other>",
               b"<response><body><resultCode>00</resultCode><items/><totalCount>0</totalCount></body></response>"]
        for body in bad:
            data.STOP["why"] = ""
            with self.subTest(body=body[:60]), patch.object(data, "KEY", "secret"), patch.object(data.urllib.request, "urlopen", side_effect=lambda *a, **k: R(body)) as op, patch.object(data.time, "sleep"):
                with self.assertRaises(RuntimeError) as c:
                    data.call_page("path", {}, 1)
                self.assertEqual(str(c.exception), "공공데이터 요청 실패 (응답 모양 이상)")
                self.assertEqual(op.call_count, 1)
        ok = b"<response><header><resultCode>00</resultCode><resultMsg>NORMAL SERVICE.</resultMsg></header><body><items></items><numOfRows>200</numOfRows><pageNo>1</pageNo><totalCount>0</totalCount></body></response>"
        data.STOP["why"] = ""
        with patch.object(data, "KEY", "secret"), patch.object(data.urllib.request, "urlopen", side_effect=lambda *a, **k: R(ok)):
            self.assertEqual(data.call_page("path", {}, 1), ([], 0))

    def test_safe_reason_allowlist(self):    # [피트 재검수2 P1-2] 이 프로그램이 만든 문구(CheckError)만 그대로, 그 밖은 정해 둔 문구
        with patch.object(data, "KEY", "abc123"):
            self.assertEqual(data.safe_reason(data.CheckError("공공데이터 요청 실패 (HTTP 403 · 코드 30)")), "공공데이터 요청 실패 (HTTP 403 · 코드 30)")
            self.assertEqual(data.safe_reason(data.CheckError("'hpid' 칸이 너무 길어 저장하지 않습니다.")), "'hpid' 칸이 너무 길어 저장하지 않습니다.")
            for bad in (RuntimeError("가나다 123"), KeyError("hpid"), OSError("Errno 2 /tmp/x"), ValueError("invalid"),
                        data.CheckError("x abc123"), data.CheckError("https://h/?a=1"), data.CheckError("serviceKey=zz")):
                self.assertEqual(data.safe_reason(bad), "처리 중 오류", repr(bad))

    def test_400_no_retry(self):
        with patch.object(data, "KEY", "secret"), patch.object(data.urllib.request, "urlopen", side_effect=self._http(400)) as op, patch.object(data.time, "sleep"):
            with self.assertRaises(RuntimeError):
                data.call_page("path", {}, 1)
        self.assertEqual(op.call_count, 1)

    def test_auth_stop_blocks_later_services(self):   # [피트 P1-1 재현] 응급에서 키 오류 → 약국도 부르지 않음(전체 1번만)
        body = b"<OpenAPI_ServiceResponse><cmmMsgHeader><returnReasonCode>30</returnReasonCode></cmmMsgHeader></OpenAPI_ServiceResponse>"
        tmp = tempfile.mkdtemp()
        with patch.object(data, "OUT", tmp), patch.object(data, "KEY", "가상키abc+/="), patch.object(data.urllib.request, "urlopen", side_effect=lambda *a, **k: (_ for _ in ()).throw(self._http(403, body))) as op, patch.object(data.time, "sleep"):
            with self.assertRaises(SystemExit):
                data.main()
        self.assertEqual(op.call_count, 1)
        st = _rd(os.path.join(tmp, "status.json"))
        self.assertIn("HTTP 403 · 코드 30", st)
        self.assertIn("더 부르지 않음", st)
        for bad in ("가상키", "http", "serviceKey"):
            self.assertNotIn(bad, st)

    def test_unexpected_error_text_not_recorded(self):   # [피트 P1-2 재현] 예상 못 한 오류 글에 주소·키가 섞여도 기록하지 않음
        key = "가상키abc+/="
        leak = RuntimeError("boom https://apis.data.go.kr/x?serviceKey=" + data.urllib.parse.quote(key, safe=""))
        with patch.object(data, "KEY", key), patch.object(data.urllib.request, "urlopen", side_effect=leak), patch.object(data.time, "sleep"):
            with self.assertRaises(RuntimeError) as c:
                data.call_page("path", {}, 1)
        self.assertEqual(str(c.exception), "공공데이터 요청 실패 (알 수 없는 오류)")
        tmp = tempfile.mkdtemp()
        def fake(path, label):
            raise RuntimeError("x https://apis.data.go.kr/?serviceKey=" + key)
        with patch.object(data, "OUT", tmp), patch.object(data, "KEY", key), patch.object(data, "fetch", fake):
            with self.assertRaises(SystemExit):
                data.main()
        st = _rd(os.path.join(tmp, "status.json"))
        self.assertNotIn(key, st); self.assertNotIn("http", st)
        self.assertIn("처리 중 오류", st)
    def _http(self, code, body=b""):
        import io
        from urllib.error import HTTPError
        return HTTPError("https://example/?serviceKey=secret", code, "x", {}, io.BytesIO(body))

    def test_403_unregistered_key_no_retry_with_code(self):
        body = b"<OpenAPI_ServiceResponse><cmmMsgHeader><returnReasonCode>30</returnReasonCode></cmmMsgHeader></OpenAPI_ServiceResponse>"
        with patch.object(data, "KEY", "secret"), patch.object(data.urllib.request, "urlopen", side_effect=self._http(403, body)) as op, patch.object(data.time, "sleep") as sl:
            with self.assertRaises(RuntimeError) as c:
                data.call_page("path", {}, 1)
        self.assertEqual(str(c.exception), "공공데이터 요청 실패 (HTTP 403 · 코드 30)")
        self.assertEqual(op.call_count, 1)
        sl.assert_not_called()
        self.assertNotIn("secret", str(c.exception))

    def test_500_with_code_30_no_retry(self):   # [제미나이 12-31 보완]
        body = b"<OpenAPI_ServiceResponse><cmmMsgHeader><returnReasonCode>30</returnReasonCode></cmmMsgHeader></OpenAPI_ServiceResponse>"
        with patch.object(data, "KEY", "secret"), patch.object(data.urllib.request, "urlopen", side_effect=self._http(500, body)) as op, patch.object(data.time, "sleep"):
            with self.assertRaises(RuntimeError) as c:
                data.call_page("path", {}, 1)
        self.assertEqual(str(c.exception), "공공데이터 요청 실패 (HTTP 500 · 코드 30)")
        self.assertEqual(op.call_count, 1)

    def test_500_without_code_retries(self):
        with patch.object(data, "KEY", "secret"), patch.object(data.urllib.request, "urlopen", side_effect=[self._http(500), self._http(500), self._http(500)]) as op, patch.object(data.time, "sleep"):
            with self.assertRaises(RuntimeError) as c:
                data.call_page("path", {}, 1)
        self.assertEqual(str(c.exception), "공공데이터 요청 실패 (HTTP 500)")
        self.assertEqual(op.call_count, 3)

    def test_transient_disconnect_retries_three_times_with_waits(self):
        from http.client import RemoteDisconnected
        with patch.object(data, "KEY", "secret"), patch.object(data.urllib.request, "urlopen", side_effect=RemoteDisconnected("x")) as op, patch.object(data.time, "sleep") as sl:
            with self.assertRaises(RuntimeError) as c:
                data.call_page("path", {}, 1)
        self.assertEqual(str(c.exception), "공공데이터 요청 실패 (연결 끊김)")
        self.assertEqual(op.call_count, 3)
        self.assertEqual([a.args[0] for a in sl.call_args_list], [5, 15])

    def test_result_code_30_in_body_no_retry(self):
        import io
        class R(io.BytesIO):
            def __enter__(self): return self
            def __exit__(self, *a): return False
        body = b"<response><header><resultCode>30</resultCode></header></response>"
        with patch.object(data, "KEY", "secret"), patch.object(data.urllib.request, "urlopen", side_effect=lambda *a, **k: R(body)) as op, patch.object(data.time, "sleep"):
            with self.assertRaises(RuntimeError) as c:
                data.call_page("path", {}, 1)
        self.assertEqual(str(c.exception), "공공데이터 요청 실패 (결과 코드 30)")
        self.assertEqual(op.call_count, 1)

    def test_success_after_one_disconnect(self):
        import io
        from http.client import RemoteDisconnected
        class R(io.BytesIO):
            def __enter__(self): return self
            def __exit__(self, *a): return False
        ok = b"<response><header><resultCode>00</resultCode></header><body><items><item><dutyName>A</dutyName></item></items><totalCount>1</totalCount></body></response>"
        with patch.object(data, "KEY", "secret"), patch.object(data.urllib.request, "urlopen", side_effect=[RemoteDisconnected("x"), R(ok)]), patch.object(data.time, "sleep"):
            items, total = data.call_page("path", {}, 1)
        self.assertEqual((items, total), ([{"dutyName": "A"}], 1))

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

    def test_save_failure_reason_safe(self):   # [피트 재검수1 P1-2] 묶음 저장 실패 기록도 허용 문구만
        tmp, snap = self._env()
        fake = lambda path, label: self.rows(3) if "Egyt" in path else self.rows(300)
        with patch.object(data, "write_bundle", side_effect=OSError("disk /home/x https://h/?serviceKey=가상키")):
            code, st = self._run(tmp, fake)
        self.assertEqual(code, 1)
        self.assertEqual(st["이유"], "처리 중 오류")
        raw = json.dumps(st, ensure_ascii=False)
        for bad in ("가상키", "://", "/home"):
            self.assertNotIn(bad, raw)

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

if __name__ == "__main__":
    unittest.main()
