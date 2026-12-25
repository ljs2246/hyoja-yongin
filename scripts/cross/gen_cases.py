# 수집기(read_prev)와 화면(validData) 판정 비교용 가상 사례 생성기 — 가상 자료만
import json, random, sys
random.seed(int(sys.argv[2]) if len(sys.argv) > 2 else 1)
N = int(sys.argv[1])
WS = [chr(c) for c in (0x9,0xa,0xb,0xc,0xd,0x1c,0x1d,0x1e,0x1f,0x20,0x85,0xa0,0x1680,0x2000,0x2005,0x200a,0x2028,0x2029,0x202f,0x205f,0x3000,0xfeff,0x200b,0x180e)]
POOL = WS + list("０１２３９-.()（）/~_,:+") + ["부속", "의원", "치과", "[번호 가림]", "010", "1234", "5678", "😀", "𝟘", "𠀀", "가", "A", "\x00", "\x7f", "٣", "०"]
base = {"hpid": "A0000001", "dutyName": "가상의원", "dutyAddr": "경기도 용인시 처인구 가상로 1", "dutyDivNam": "의원",
        "dutyTel1": "031-333-4444", "wgs84Lat": "37.2345", "wgs84Lon": "127.2012", "dutyTime1s": "0900", "dutyTime1c": "1800"}
def mut(s):
    s = list(s); n = random.randint(1, 3)
    for _ in range(n):
        op = random.random(); tok = random.choice(POOL)
        i = random.randint(0, len(s))
        if op < 0.6: s[i:i] = list(tok)
        elif op < 0.8 and s: s[random.randrange(len(s))] = tok
        elif s: del s[random.randrange(len(s))]
    return "".join(s)
out = []
for k in range(N):
    r = dict(base); top = {"자료 받은 때": "2026-12-24 10:00", "출처": "가상 출처"}
    f = random.choice(list(r) + ["자료 받은 때", "출처", "길이", "길이2"])
    if f == "길이": r["dutyName"] = random.choice(["가", "😀", "𠀀"]) * random.choice([199, 200, 201]) if random.random()<.7 else "가"*100+"😀"*100
    elif f == "길이2": top["출처"] = random.choice(["가","😀"]) * random.choice([199,200,201])
    elif f in top: top[f] = mut(top[f])
    else: r[f] = mut(r[f])
    if random.random() < 0.15:  # 두 줄(같은 이름+주소 다른 코드)
        r2 = dict(r); r2["hpid"] = "A0000002"; r2["dutyName"] = mut(r["dutyName"]) if random.random()<.5 else r["dutyName"]
        L = [r, r2]
    else: L = [r]
    out.append(dict(top, 건수=len(L), 목록=L))
print(json.dumps(out, ensure_ascii=False))
