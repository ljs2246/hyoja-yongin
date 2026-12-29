# 효자 대표 대시보드 — 시험판 (가상 자료)

- 작업번호: 20261229-1715-클로드-344e84 · 설계안 v4 · 대표 승인 2026-12-29 17:34 (가상 자료 시험판)
- **main에 합치지 않음.** 이 폴더는 hyoja-yongin.com(공개 사이트)에 올리지 않는다. 실제 운영 자리는 별도 Cloudflare 사이트 + Access(대표 승인 뒤).
- 숫자는 모두 가짜(`가상자료/summary_v1.json`). 바깥 연결·키 없음.

## 파일
| 파일 | 하는 일 |
|---|---|
| index.html | 대표 화면. 비밀번호로 `data/summary.enc`를 그때그때 풀어 봄. 브라우저에 아무것도 저장 안 함. 30분 뒤 다시 잠김. 틀리면 2·4·8…초(최대 60초) 기다림 |
| tools/make_enc.py | 요약 JSON → 암호화 파일. PBKDF2-SHA256 60만 회, 파일마다 무작위 salt·IV, AES-256-GCM. 비밀번호는 환경변수로만, 16자 미만이면 멈춤 |
| tools/test_make_enc.py | 암호화 시험 6건 |
| tools/test_dashboard_v1.cjs | 화면 시험 34건(틀린 비밀번호·기다림, 0회/자료 없음/경로 미확인, 경고 종류, 긴급, 26시간 멈춤, 저장소 0, 폭 320·글자 200%) |

## 시험 돌리기
```
python3 tools/test_make_enc.py
PW=…/playwright/index.js CHROME=…/chrome node tools/test_dashboard_v1.cjs
```
시험용 비밀번호는 시험 파일 안의 **가짜 값**(가상 자료 전용)이다. 실제 비밀번호는 대표가 정하고 어디에도 적지 않는다.

## 아직 안 한 것
- 갤럭시 실기기에서 잠금 풀기 시간(3초 넘으면 보고) — 미확인
- Cloudflare Access 로그인 만료 흐름, 사업별 배포 권한 분리 — 실제 설정 전이라 미확인
- GitHub Actions 자동 생성(로그에 숫자·키 안 찍기) — 실제 연결 단계에서
