#!/bin/bash
# [v79] 약국 목록 시험 모음 — 하나라도 실패하면 종료 코드 1 (가상 자료만)
# 사용: HJ_SITE=<사이트 폴더> HJ_URL=http://127.0.0.1:<포트> bash scripts/e2e/run_all.sh
set -u; fail=0; d=$(dirname "$0")
for t in pharmacy_first_fail_v1.cjs pharmacy_late_reply_v2.cjs pharmacy_clock_date_v1.cjs pharmacy_random_order_v1.cjs; do node "$d/$t" >/tmp/e2e_$t.log 2>&1 || { echo "실패: $t"; fail=1; }; tail -1 /tmp/e2e_$t.log; done
for s in 11 21; do SEED=$s N=30 node "$d/pharmacy_random_order_v2.cjs" >/tmp/e2e_r2_$s.log 2>&1 || { echo "실패: 무작위 v2 씨앗 $s"; fail=1; }; tail -1 /tmp/e2e_r2_$s.log; done
echo "전체: $([ $fail = 0 ] && echo 통과 || echo 실패)"; exit $fail
