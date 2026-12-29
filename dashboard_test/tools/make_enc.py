#!/usr/bin/env python3
"""요약 JSON을 암호화해 .enc 로 만든다 (가상 자료 시험용).
사용: DASH_PASS=<비밀번호> python3 make_enc.py 입력.json 출력.enc
- 비밀번호는 환경변수로만 받는다(화면·로그에 찍지 않음).
- PBKDF2-SHA256 600,000회, 파일마다 무작위 salt(16)·IV(12), AES-256-GCM.
- 평문은 메모리에서만 다루고 임시 파일을 만들지 않는다.
"""
import base64, json, os, sys
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from cryptography.hazmat.primitives import hashes

ITER = 600_000
MIN_LEN = 16

def derive(pw: str, salt: bytes) -> bytes:
    return PBKDF2HMAC(algorithm=hashes.SHA256(), length=32, salt=salt, iterations=ITER).derive(pw.encode())

def encrypt(obj, pw: str) -> dict:
    if len(pw) < MIN_LEN:
        raise SystemExit("멈춤: 비밀번호가 16자보다 짧음")
    salt, iv = os.urandom(16), os.urandom(12)
    ct = AESGCM(derive(pw, salt)).encrypt(iv, json.dumps(obj, ensure_ascii=False).encode(), b"hyoja-dash-v1")
    b = lambda x: base64.b64encode(x).decode()
    return {"v": 1, "kdf": "PBKDF2-SHA256", "iter": ITER, "salt": b(salt), "iv": b(iv), "aad": "hyoja-dash-v1", "ct": b(ct)}

def decrypt(env: dict, pw: str):
    d = lambda x: base64.b64decode(x)
    pt = AESGCM(derive(pw, d(env["salt"]))).decrypt(d(env["iv"]), d(env["ct"]), env["aad"].encode())
    return json.loads(pt)

if __name__ == "__main__":
    pw = os.environ.get("DASH_PASS", "")
    if len(sys.argv) != 3:
        raise SystemExit("사용: DASH_PASS=… make_enc.py 입력.json 출력.enc")
    with open(sys.argv[1], encoding="utf-8") as f:
        obj = json.load(f)
    env = encrypt(obj, pw)
    tmp = sys.argv[2] + ".tmp"
    with open(tmp, "w") as f:
        json.dump(env, f)
    os.replace(tmp, sys.argv[2])
    print("완료: 암호화 파일 저장 (내용·비밀번호 출력 안 함)")
