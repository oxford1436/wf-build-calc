# 작업 흐름 전문

## 작업 흐름
- 빌드: `bash scripts/build.sh` → `index.html`
- **회귀 검사: `node scripts/regress.js`** — 엔진·데이터·모드 수치를 바꾼 뒤 커밋 전에 반드시 돌립니다. 실패하면 커밋하지 않습니다. 버그를 고칠 때마다 그 버그를 잡는 검사를 여기에 하나 추가하고, 고치기 전 빌드에서 실제로 실패하는지 확인합니다.
- 고칠 때마다 `src/changelog.js` 맨 앞에 항목을 추가합니다 (버전 표시·패치 내역 탭).
- 변경이 있으면 매 턴 커밋·푸시하고, `index.html` 복사본을 계산기 아티팩트(claude.ai/artifact/CPb1FW92cNsVU5z3e9RPzu)에 `url`을 지정해 게시합니다 (url 없이 게시하면 새 아티팩트가 생김).
- 로컬 서버: `python3 -m http.server 8765 --bind 127.0.0.1` 를 띄우고 PID 파일로 끕니다. **`pkill -f` 금지** (셸까지 죽음, exit 144).
- 브라우저는 읽기 전용 (로그인 금지).

## 커뮤니티 세팅 조사 (자동 실행)
- 절차는 `docs/community/README.md`. 무료 야간 점검(GitHub Actions `community-check.yml`)이 `docs/community/builds/*.json`을 매일 다시 계산해 `docs/community/report.md`를 갱신하고, 무료 주간 점검(`sweep.yml`, 월요일, 20개 분할)이 603개 무기 전체를 돌려 `docs/sweep/report.md`에 이상 표시를 남깁니다.
- **지금은 꺼져 있음(마지막 실행 2026-11-13, 2026-12-24 확인).** Claude 예약 작업 '워프레임 계산기 커뮤니티 세팅 조사'(하루 4회 04:17·10:17·16:17·22:17 KST, 자동 승인, 2026-11-03 시작)가 그 결과와 `queue.md`(24개 메커니즘 묶음)를 보고 한 번에 묶음 하나씩 조사·검증·수정합니다. 대기열을 다 끝내면 하루 1회로 줄입니다.
- 사용자에게 물을 것은 `docs/community/QUESTIONS.md`에 쌓이고, 대화에서 답을 받으면 아래 결정 사항으로 옮깁니다.
