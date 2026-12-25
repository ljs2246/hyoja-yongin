# [HJ-017 v02 · 피트 P2-1] 낮 12:30 보조 예약: 오늘(한국시각) 이미 두 자료를 정상 반영했으면 건너뜀.
# 쓰는 법: python3 scripts/should_run.py <예약 표현 또는 빈칸>  → 표준 출력에 run=true 또는 run=false
# - 아침 예약·손 실행은 늘 실행(run=true).
# - 상태 파일이 없거나 깨졌거나, 오늘 실패·보류였으면 실행.
import json, os, sys
from datetime import datetime, timezone, timedelta

KST = timezone(timedelta(hours=9))
BACKUP_CRON = "30 3 * * *"
STATUS = os.path.join(os.path.dirname(__file__), "..", "data", "status.json")


def decide(schedule, status, today, prior=0):
    if schedule != BACKUP_CRON:
        return True, "아침 예약 또는 손 실행 — 실행"
    if not isinstance(status, dict):
        return True, "상태 파일을 읽지 못함 — 실행"
    when = str(status.get("확인한 때") or "")
    if when[:10] != today:
        # [HJ-017 v04 · 피트 v03 P1-2] 오늘 앞선 실행이 있었는데 상태 기록이 오늘 것이 아니면 실패 원인을 모름 → 다시 돌리지 않음
        if prior > 0:
            return False, f"오늘 앞선 실행 {prior}번이 있으나 오늘 상태 기록이 없음(원인 모름) — 보조 예약 건너뜀, 사람 확인"
        return True, "오늘 실행 기록 없음 — 실행"
    # [HJ-017 v03 · 피트 v02 P2-1] 오늘 사람 확인이 필요한 오류가 났으면 보조 예약도 다시 돌리지 않음(사람이 원인 확인)
    if status.get("사람확인필요") or status.get("실패 종류") == "확인 필요":
        return False, f"오늘({today}) 사람 확인이 필요한 상태 — 보조 예약 건너뜀"
    ok = all(isinstance(status.get(n), dict) and status[n].get("반영") == "예" for n in ("emergency", "pharmacy"))
    if ok:
        return False, f"오늘({today}) {when[11:16]}에 두 자료 정상 반영됨 — 보조 예약 건너뜀"
    if status.get("실패 종류") == "일시적":
        return True, "오늘 잠깐 끊김으로 실패 — 보조 예약 실행"
    return False, "오늘 실패 종류를 알 수 없음 — 보조 예약 건너뜀(사람 확인)"


def prior_runs(runs, run_id, attempt):
    """[HJ-017 v04 · 피트 v03 P1-2] 오늘(한국시각) 만들어진 이 워크플로의 다른 실행 전부(재실행 횟수 포함) + 내 앞선 시도.
    만든 시각으로 거르지 않음 — 지난 실행을 다시 돌려도(재실행) 오늘 앞선 실행이 모두 세어짐. 나중 실행도 세어 보수적으로 셈."""
    rid = int(run_id)
    n = max(0, int(attempt) - 1)
    for r in runs:
        if int(r.get("id", 0)) == rid:
            continue
        n += max(1, int(r.get("run_attempt") or 1))
    return n


def main():
    if len(sys.argv) > 1 and sys.argv[1] == "--prior-runs":      # 쓰는 법: --prior-runs runs.json <run_id> <attempt>
        with open(sys.argv[2], encoding="utf-8") as f:
            runs = json.load(f).get("workflow_runs") or []
        print("prior=" + str(prior_runs(runs, sys.argv[3], sys.argv[4])))
        return
    schedule = sys.argv[1] if len(sys.argv) > 1 else ""
    prior = int(sys.argv[2]) if len(sys.argv) > 2 and sys.argv[2].isdigit() else 0
    try:
        with open(STATUS, encoding="utf-8") as f:
            status = json.load(f)
    except Exception:
        status = None
    run, why = decide(schedule, status, datetime.now(KST).strftime("%Y-%m-%d"), prior)
    print(why, file=sys.stderr)
    print("run=" + ("true" if run else "false"))


if __name__ == "__main__":
    main()
