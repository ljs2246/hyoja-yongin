# [HJ-017 v02 · 피트 P2-1] 낮 12:30 보조 예약: 오늘(한국시각) 이미 두 자료를 정상 반영했으면 건너뜀.
# 쓰는 법: python3 scripts/should_run.py <예약 표현 또는 빈칸>  → 표준 출력에 run=true 또는 run=false
# - 아침 예약·손 실행은 늘 실행(run=true).
# - 상태 파일이 없거나 깨졌거나, 오늘 실패·보류였으면 실행.
import json, os, sys
from datetime import datetime, timezone, timedelta

KST = timezone(timedelta(hours=9))
BACKUP_CRON = "30 3 * * *"
STATUS = os.path.join(os.path.dirname(__file__), "..", "data", "status.json")


def decide(schedule, status, today):
    if schedule != BACKUP_CRON:
        return True, "아침 예약 또는 손 실행 — 실행"
    if not isinstance(status, dict):
        return True, "상태 파일을 읽지 못함 — 실행"
    when = str(status.get("확인한 때") or "")
    ok = all(isinstance(status.get(n), dict) and status[n].get("반영") == "예" for n in ("emergency", "pharmacy"))
    if when[:10] == today and ok and not status.get("사람확인필요"):
        return False, f"오늘({today}) {when[11:16]}에 두 자료 정상 반영됨 — 보조 예약 건너뜀"
    return True, "오늘 정상 반영 기록 없음 — 실행"


def main():
    schedule = sys.argv[1] if len(sys.argv) > 1 else ""
    try:
        with open(STATUS, encoding="utf-8") as f:
            status = json.load(f)
    except Exception:
        status = None
    run, why = decide(schedule, status, datetime.now(KST).strftime("%Y-%m-%d"))
    print(why, file=sys.stderr)
    print("run=" + ("true" if run else "false"))


if __name__ == "__main__":
    main()
