#!/usr/bin/env python3
"""[04 효자] 03 통합 대시보드용 요약 파일 만들기 — 공통 양식 v1 (요청 20261229-1641-클로드-2ad768)

사용: python3 -I make_summary.py 입력.json 출력.json
- 입력은 모아 둔 숫자(가상 자료 또는, 대표 승인 뒤 실제 자료). 이 프로그램은 바깥에 접속하지 않는다.
- 출력은 비공개 위치에만 둔다(공개 저장소·사이트 폴더에 올리지 않음).
- 개인정보로 보이는 값이 하나라도 있으면 파일을 만들지 않고 멈춘다(종료 코드 2) + 이유를 기록 파일에 적는다.
"""
import json, os, re, shutil, sys, datetime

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

TOP_KEYS = {"사업","기간","갱신시각","상태","수집","방문_회","지난달_방문_회","문의_건","지역","들어온곳_상위3"}
REGION_KEYS = {"지역이름","지역화면_방문_회","지난달_회","대상수","대상단위","대상출처","대상확인일"}
SOURCE_KEYS = {"이름","회"}
MAX_N = 100_000_000

def check_shape(src):
    """[피트 P1] 양식 밖 칸·자료형을 먼저 막음. 기록에는 입력 원문(칸 이름·값)을 남기지 않음."""
    if not isinstance(src, dict) or set(src) - TOP_KEYS:
        raise Stop("양식 밖 칸 있음(맨 위)")
    for k in ("지역", "들어온곳_상위3"):
        if k in src and not isinstance(src[k], list):
            raise Stop(k + ": 목록이 아님")
    for i, r in enumerate(src.get("지역") or []):
        if not isinstance(r, dict) or set(r) - REGION_KEYS:
            raise Stop("지역: 양식 밖 칸 있음")
    for i, r in enumerate(src.get("들어온곳_상위3") or []):
        if not isinstance(r, dict) or set(r) - SOURCE_KEYS:
            raise Stop("들어온곳_상위3: 양식 밖 칸 있음")
    # [피트 재검수 P1] 칸마다 자료형: 글자 칸은 글자/빈칸, 숫자 칸은 낱값만(목록·묶음 금지)
    def scalar_ok(v, text):
        return v is None or (isinstance(v, str) if text else not isinstance(v, (dict, list)))
    TEXT = {"사업","기간","갱신시각","상태","수집","지역이름","대상단위","대상출처","대상확인일","이름"}
    rows = [src] + list(src.get("지역") or []) + list(src.get("들어온곳_상위3") or [])
    for row in rows:
        for k, v in row.items():
            if k in ("지역", "들어온곳_상위3") and row is src:
                continue
            if not scalar_ok(v, k in TEXT):
                raise Stop("자료형이 양식과 다름")

def real_date(s, fmt):
    try:
        datetime.datetime.strptime(s, fmt); return True
    except (TypeError, ValueError):
        return False

def num_or_none(v):
    """정수 0 이상만 숫자로 인정. 빈칸·음수·문자·소수는 None."""
    if isinstance(v, bool) or v is None:
        return None
    if isinstance(v, int) and 0 <= v <= MAX_N:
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
                raise Stop(f"{name} 모양의 값이 있음")   # [피트 재검수 P1] 기록은 고정 문구만(입력 칸 이름·위치 원문 없음)

def check_choice(v, allowed, where):
    if v not in allowed:
        raise Stop(f"{where}: 허용 목록 밖의 값(사람 이름·검색어 원문 등 방지)")
    return v

def build(src):
    check_shape(src)
    scan_values(src)
    if src.get("사업") != "효자":
        raise Stop("사업: '효자'만 허용")
    기간 = src.get("기간", "")
    if not (isinstance(기간, str) and re.fullmatch(r"\d{4}-\d{2}", 기간) and real_date(기간, "%Y-%m")):
        raise Stop("기간: YYYY-MM 형식 아님")
    갱신 = src.get("갱신시각", "")
    if not (isinstance(갱신, str) and re.fullmatch(r"\d{4}-\d{2}-\d{2} \d{2}:\d{2}", 갱신) and real_date(갱신, "%Y-%m-%d %H:%M")):
        raise Stop("갱신시각: YYYY-MM-DD HH:MM 형식 아님")
    상태 = check_choice(src.get("상태"), STATES, "상태")
    수집 = src.get("수집")
    failed = 수집 == "실패"
    m = re.fullmatch(r"부분\((\d+)개 중 (\d+)개\)", 수집) if isinstance(수집, str) else None
    if not (수집 in ("성공", "실패") or (m and 0 < int(m.group(2)) < int(m.group(1)))):
        raise Stop("수집: 성공/부분(○개 중 ○개, 0<받은 수<전체)/실패만")
    # [피트 P1] 수집이 성공이 아니면 '정상'으로 두지 않음
    if failed and 상태 != "문제":
        상태 = "갱신 지연"
    elif m and 상태 == "정상":
        상태 = "주의"

    def n(key):
        return None if failed else num_or_none(src.get(key))

    지역, seen = [], set()
    for i, r in enumerate(src.get("지역") or []):
        이름 = check_choice(r.get("지역이름"), REGIONS, f"지역[{i}].지역이름")
        if 이름 in seen:
            raise Stop(f"지역[{i}]: 같은 지역이 두 번 있음")
        seen.add(이름)
        방문 = None if failed else num_or_none(r.get("지역화면_방문_회"))
        대상 = num_or_none(r.get("대상수"))
        단위 = r.get("대상단위")
        if 단위 is not None:
            check_choice(단위, UNITS, f"지역[{i}].대상단위")
        출처 = r.get("대상출처")
        if 출처 is not None:
            check_choice(출처, TARGET_SOURCES, f"지역[{i}].대상출처")
        확인일 = r.get("대상확인일")
        if 확인일 is not None and not (isinstance(확인일, str) and re.fullmatch(r"\d{4}-\d{2}-\d{2}", 확인일) and real_date(확인일, "%Y-%m-%d")):
            raise Stop(f"지역[{i}].대상확인일: 실제 날짜(YYYY-MM-DD) 아님")
        # [피트 P1] 대상수·단위·공식 출처·확인일이 모두 있어야 대상 자료로 인정(순위 포함)
        # [피트 재검수 P1] 같은 기준만 비교: 단위는 '명'(65세 이상 인구)만, 확인일은 갱신시각보다 미래면 인정 안 함
        미래 = bool(확인일) and 확인일 > 갱신[:10]
        if not 대상 or 단위 != "명" or 출처 is None or 확인일 is None or 미래:
            대상, 천당 = None, None
        else:
            천당 = None if 방문 is None else round(방문 * 1000 / 대상, 2)
        지역.append({"지역이름": 이름, "지역화면_방문_회": 방문,
                   "지난달_회": None if failed else num_or_none(r.get("지난달_회")),
                   "대상수": 대상, "대상단위": 단위 if 대상 else None,
                   "대상출처": 출처 if 대상 else None, "대상확인일": 확인일 if 대상 else None,
                   "천당_방문": 천당})

    상위, seen = [], set()
    for i, s in enumerate(src.get("들어온곳_상위3") or []):
        이름 = check_choice(s.get("이름"), SOURCES, f"들어온곳_상위3[{i}].이름")
        if 이름 in seen:
            raise Stop(f"들어온곳_상위3[{i}]: 같은 이름이 두 번 있음")
        seen.add(이름)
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
    try:
        src = json.load(open(argv[1], encoding="utf-8"))
    except (OSError, ValueError):
        src = None
    try:
        if src is None:
            raise Stop("입력 파일을 읽을 수 없음")
        out = build(src)
    except Stop as e:
        log = argv[2] + ".멈춤기록.txt"
        with open(log, "a", encoding="utf-8") as f:
            f.write(datetime.datetime.now().strftime("%Y-%m-%d %H:%M") + " 멈춤: " + str(e) + "\n")
        print("멈춤:", e); return 2
    # [피트 P2] 안전한 교체: 임시 파일에 다 쓴 뒤 한 번에 바꿈, 이전 정상 파일은 .이전.json으로 보존
    tmp = argv[2] + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1); f.flush(); os.fsync(f.fileno())
    if os.path.exists(argv[2]):
        shutil.copy2(argv[2], argv[2] + ".이전.json")   # [피트 재검수 P2] 현재 파일은 그대로 두고 복사본만 만듦
    os.replace(tmp, argv[2])                            # 한 번에 교체(중간에 실패해도 현재 파일 유지)
    print("만듦:", argv[2]); return 0

if __name__ == "__main__":
    sys.exit(main(sys.argv))
