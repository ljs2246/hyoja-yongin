import json, os, sys, unittest
sys.path.insert(0, os.path.dirname(__file__))
import make_enc
class T(unittest.TestCase):
    P = "hyoja-test-only-2027"
    def test_roundtrip(self):
        o = {"a": 1, "한글": "값"}; e = make_enc.encrypt(o, self.P)
        self.assertEqual(make_enc.decrypt(e, self.P), o)
    def test_short_pw(self):
        with self.assertRaises(SystemExit): make_enc.encrypt({}, "short")
    def test_random_salt_iv(self):
        a = make_enc.encrypt({}, self.P); b = make_enc.encrypt({}, self.P)
        self.assertNotEqual(a["salt"], b["salt"]); self.assertNotEqual(a["iv"], b["iv"])
    def test_iter(self):
        self.assertGreaterEqual(make_enc.encrypt({}, self.P)["iter"], 600000)
    def test_wrong_pw(self):
        e = make_enc.encrypt({}, self.P)
        with self.assertRaises(Exception): make_enc.decrypt(e, "x" * 20)
    def test_no_plaintext(self):
        e = json.dumps(make_enc.encrypt({"비밀숫자": 412}, self.P), ensure_ascii=False)
        self.assertNotIn("412", e); self.assertNotIn("비밀숫자", e)
if __name__ == "__main__": unittest.main(verbosity=1)
