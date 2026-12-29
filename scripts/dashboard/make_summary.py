#!/usr/bin/env python3
"""[04 효자] 03 통합 대시보드용 요약 파일 만들기 — 공통 양식 v1 (요청 20261229-1641-클로드-2ad768)

사용: python3 -I make_summary.py 입력.json 출력.json
- 입력은 모아 둔 숫자(가상 자료 또는, 대표 승인 뒤 실제 자료). 이 프로그램은 바깥에 접속하지 않는다.
- 출력은 비공개 위치에만 둔다(공개 저장소·사이트 폴더에 올리지 않음).
- 개인정보로 보이는 값이 하나라도 있으면 파일을 만들지 않고 멈춘다(종료 코드 2) + 이유를 기록 파일에 적는다.
"""
import json, re, sys, datetime

STATES = ("정상", "주의", "문제", "자료 없음", "갱신 지연")
REGIONS = ("용인시", "수원시", "성남시", "안양시")            # 효자 지역 화면 목록(region-catalog.js와 같게)
SOURCES = ("검색", "네이버", "구글", "다음", "인스타", "스레드", "유튜브", "카카오", "밴드", "블로그", "카페",
           "안내지", "배너", "복지관", "가족", "다른 사이트", "직접", "경로 미확인")
UNITS = ("명", "가구")
TARGET_SOURCES = ("행정안전부 주민등록인구통계",)

# 값 안의 개인정보 모양(칸 이름이 아니라 값 검사)
PII = [
    ("전화번호", re.compile(r"(?<!\d)(0\d{1,2}|1[0-9]{3})[\s.\-)]*\d{3,4}[\s.\-]*\d{4}(?!\d)")),
    ("이메일", re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+")),
    ("주민등록번호", re.compile(r"(?<!\d)\d{6}\s*-?\s*[1-8]\d{6}(?!\d)")),
    ("주소", re.compile(r"(\S+(로|길)\s*\d+(-\d+)?)|(\d+\s*번지)|(\S+동\s*\d+-\d+)|(\d+동\s*\d+호)")),
]

class Stop(Exception):
    pass

def num_or_none(v):
    """정수 0 이상만 숫자로 인정. 빈칸·음수·문자·소수는 None."""
    if isinstance(v, bool) or v is None:
        return None
    if isinstance(v, int) and v >= 0:
        return v
    return None

def scan_values(obj, where="입력"):
    """모든 문자열 값을 개인정보 모양으로 검사."""
    if isinstance(obj, dict):
        for k, v in obj.items():
            scan_values(v, where + "." + str(k))
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            scan_values(v, where + "[" + str(i) + "]")
    elif isinstance(obj, str):
        for name, rx in PII:
            if rx.search(obj):
                raise Stop(f"{where}: {name} 모양의 값이 있음")

def check_choice(v, allowed, where):
    if v not in allowed:
        raise Stop(f"{where}: 허용 목록 밖의 값(사람 이름·검색어 원문 등 방지)")
    return v

def build(src):
    scan_values(src)
    if src.get("사업") != "효자":
        raise Stop("사업: '효자'만 허용")
    기간 = src.get("기간", "")
    if not re.fullmatch(r"\d{4}-\d{2}", 기간 or ""):
        raise Stop("기간: YYYY-MM 형식 아님")
    갱신 = src.get("갱신시각", "")
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2} \d{2}:\d{2}", 갱신 or ""):
        raise Stop("갱신시각: YYYY-MM-DD HH:MM 형식 아님")
    상태 = check_choice(src.get("상태"), STATES, "상태")
    수집 = src.get("수집")
    failed = 수집 == "실패"
    if not (수집 in ("성공", "실패") or re.fullmatch(r"부분\(\d+개 중 \d+개\)", 수집 or "")):
        raise Stop("수집: 성공/부분(○개 중 ○개)/실패만")

    def n(key):
        return None if failed else num_or_none(src.get(key))

    지역 = []
    for i, r in enumerate(src.get("지역") or []):
        이름 = check_choice(r.get("지역이름"), REGIONS, f"지역[{i}].지역이름")
        방문 = None if failed else num_or_none(r.get("지역화면_방문_회"))
        대상 = num_or_none(r.get("대상수"))
        단위 = r.get("대상단위")
        if 단위 is not None:
            check_choice(단위, UNITS, f"지역[{i}].대상단위")
        출처 = r.get("대상출처")
        if 출처 is not None:
            check_choice(출처, TARGET_SOURCES, f"지역[{i}].대상출처")
        확인일 = r.get("대상확인일")
        if 확인일 is not None and not re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(확인일)):
            raise Stop(f"지역[{i}].대상확인일: YYYY-MM-DD 아님")
        if not 대상:            # 없음·0·음수·문자 → 대상 자료 없음
            대상, 천당 = None, None
        else:
            천당 = None if 방문 is None else round(방문 * 1000 / 대상, 2)
        지역.append({"지역이름": 이름, "지역화면_방문_회": 방문,
                   "지난달_회": None if failed else num_or_none(r.get("지난달_회")),
                   "대상수": 대상, "대상단위": 단위 if 대상 else None,
                   "대상출처": 출처 if 대상 else None, "대상확인일": 확인일 if 대상 else None,
                   "천당_방문": 천당})

    상위 = []
    for i, s in enumerate(src.get("들어온곳_상위3") or []):
        이름 = check_choice(s.get("이름"), SOURCES, f"들어온곳_상위3[{i}].이름")
        상위.append({"이름": 이름, "회": None if failed else num_or_none(s.get("회"))})
    상위 = [x for x in 상위 if x["회"] is not None]
    상위.sort(key=lambda x: -x["회"])

    out = {"사업": "효자", "기간": 기간, "갱신시각": 갱신, "상태": 상태, "수집": 수집,
           "방문_회": n("방문_회"), "지난달_방문_회": n("지난달_방문_회"), "문의_건": n("문의_건"),
           "지역": 지역, "들어온곳_상위3": 상위[:3]}
    scan_values(out, "출력")
    return out

def rank(summary):
    """화면용 순위: 천당_방문이 있는 지역만(대상 자료 없음은 순위에서 뺌)."""
    rows = [r for r in summary["지역"] if r["천당_방문"] is not None]
    return [r["지역이름"] for r in sorted(rows, key=lambda r: -r["천당_방문"])]

def main(argv):
    if len(argv) != 3:
        print("사용: make_summary.py 입력.json 출력.json"); return 1
    src = json.load(open(argv[1], encoding="utf-8"))
    try:
        out = build(src)
    except Stop as e:
        log = argv[2] + ".멈춤기록.txt"
        with open(log, "a", encoding="utf-8") as f:
            f.write(datetime.datetime.now().strftime("%Y-%m-%d %H:%M") + " 멈춤: " + str(e) + "\n")
        print("멈춤:", e); return 2
    with open(argv[2], "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    print("만듦:", argv[2]); return 0

if __name__ == "__main__":
    sys.exit(main(sys.argv))
