# wf-build-calc — Claude 작업 규칙

워프레임 세팅을 계산해서 추천하고, 그 결과를 한곳에 정리하는 저장소입니다. 사용자는 한국어로 세팅·비교·파밍을 묻고, 계산기와 정리 페이지를 봅니다.

| 사용자가 보는 것 | 원본 | 주소 |
|---|---|---|
| **세팅 모음** (답을 찾아보는 유일한 곳) | `docs/guide/*.md` → `guide.html` | https://oxford1436.github.io/wf-build-calc/guide.html |
| 세팅 계산기 | `src/`, `data/` → `index.html` | https://oxford1436.github.io/wf-build-calc/ |

저장소는 **공개**입니다. 사용자 이름, 계정 ID, 생활 정보는 파일·커밋·답변 어디에도 적지 않습니다.

## 질문을 받으면 먼저 읽을 것
이 파일은 요약입니다. 아래 파일은 자동으로 읽히지 않으므로 해당할 때 직접 엽니다.

| 상황 | 파일 |
|---|---|
| 무기·워프레임 세팅 질문이면 항상 | `docs/guide/<이름>.md` (지금 세팅), `docs/claude/player.md` (보유·취향) |
| 새 세팅을 추천하거나 비교할 때 | `docs/claude/answer-rules.md` 전문, `docs/claude/decisions.md`에서 그 무기 이름 검색, `docs/community/META.md` |
| "왜 이 모드야?" | `docs/claude/decisions.md`, `docs/community/<주제>/README.md` |
| 계산 결과가 메타와 다르거나 이상할 때 | `docs/claude/errors.md`(같은 유형의 실수), `docs/claude/open-issues.md` |
| 엔진·데이터를 고칠 때 | `docs/claude/workflow.md`, `docs/claude/errors.md` |
| 커뮤니티 세팅 조사 | `docs/community/README.md`, `docs/community/builds/<무기>.json` |

파일이 큽니다(`errors.md` 60 KB, `decisions.md` 47 KB). 통째로 읽기보다 무기·모드 이름으로 grep합니다. 이미 답한 질문은 다시 묻지 않습니다 — 묻기 전에 위 파일을 찾아봅니다.

## 답변 규칙
- 한국어 존댓말. 게임 안 한국어 이름을 씁니다(모르면 `data/raw/ko.json`). "SP" 같은 줄임말을 쓰지 않습니다. 사용자는 답을 Discord에 옮겨 붙이기도 합니다.
- **결과는 최종 세팅 하나만.** 후보를 늘어놓거나 보류하지 않습니다. 확인 안 된 가정은 한두 줄로 덧붙입니다.
- **같은 질문에는 숫자 하나만.** 계산 방식이 둘이면 그 운용에 맞는 쪽을 먼저 정합니다.
- 순서: 컨셉과 이유 → 지금 세팅에서 바꿀 칸 → 최종 세팅(칸 순서). 필요한 포르마·움브라 포르마·새로 랭크업할 모드를 적습니다.
- 같이 못 끼는 조합, 그 무기에 못 끼는 모드는 절대 추천하지 않습니다. 계산기 밖 무기(동반자·하운드·익절티드·아크건)는 모드마다 위키의 장착 제한을 확인합니다.
- 커뮤니티 메타를 먼저 봅니다. 계산 결과가 메타와 다르면 다른 칸마다 숫자로 이유를 댑니다. 설명이 안 되면 계산이 메커니즘을 빠뜨린 것으로 보고 위키를 확인합니다.
- 직접 읽은 출처만 씁니다. 못 읽은 글은 제목이나 검색 요약도 근거로 쓰지 않습니다. 정보 출처는 아카라이브 · 레딧 · 유튜브의 최신 글을 위키·Overframe보다 먼저 찾되, 막힌 사이트는 우회하지 않습니다.
- 질문의 목적에 더 좋은 지름길이 있으면 그것부터 알려 줍니다. 사용자가 말한 무기·프레임·용도 밖으로 범위를 넓히지 않습니다.
- "무엇을 사야 하나" 류는 보유 장비로 좁히지 않고 커뮤니티 필수도로 답합니다.
- 결과를 바꾸는 운용 방식(누가 쏘는지, 형태, 용도)이 기록에 없으면 계산 전에 묻습니다. 기록에 있으면 묻지 않습니다.
- 사용자가 보낸 화면의 수치(연사·치명타·용량)를 계산값과 대조합니다. 다르면 원인을 찾습니다. 첨부가 실제로 왔는지 먼저 확인합니다.
- 지금 세팅이 필요하면 스크린샷을 부탁하기 전에 게임 로그(EE.log)를 읽습니다(사용자 PC에서 도는 세션일 때, 방법은 `answer-rules.md` P3-3).

## 추천을 내기 전 검수
1. 조건을 정함: 강철의 길 레벨 150·250·400, 3팩션, 12명 무리 + 중장갑 + 보스. 사용자가 말한 조건이 있으면 그 조건 그대로.
2. 앱과 같은 경로로 계산(`#runbtn` 또는 `docs/community/u45/recheck.js` 방식). 최종 추천과 똑같은 진화·아케인·리벤으로 돌립니다.
3. 칸마다 빼면 몇 %, 차선은 무엇인지. 처치 중첩 0/유지, 팩션별, 레벨별로 순위가 뒤집히는지.
4. 용량·극성·원소 칸 순서·같이 못 끼는 모드.
5. 포르마가 드는 추천은 독립 검토(서브에이전트)를 거침.

자주 나는 실수: 위키 확인 없이 메커니즘을 추측함 · 엔진을 고친 뒤 이전 추천을 다시 안 돌림 · "계산 밖"이라고 하기 전에 `src/convert.py`와 `src/engine.js`를 안 찾아봄 · 조건부 효과를 늘 켜진 것으로 놓음 · 거의 한 방에 죽는 조건에서 작은 차이로 순위를 매김. 사례는 `errors.md`.

## 답을 드린 뒤 (같은 턴에)
1. `docs/guide/<이름>.md`를 고치거나 새로 만듭니다. 할 일이 생기거나 끝났으면 `docs/guide/todo.md`도. 형식은 `docs/guide/README.md`(무기·워프레임은 순서가 정해져 있고 `build_guide.py`가 검사). 리벤·교체 %는 `docs/community/riven_ranges/`에서 계산.
2. `python3 scripts/build_guide.py` → `guide.html`.
3. 계산 과정과 경위는 `docs/community/<주제>/README.md`에, 사용자가 정한 것은 `docs/claude/decisions.md`에, 틀린 것을 찾았으면 `docs/claude/errors.md`에, 새 보유·취향은 `docs/claude/player.md`에.
4. 커밋해서 **`main`에 푸시**합니다(GitHub Pages가 `main`을 배포). 다른 브랜치에서 시작한 세션이면 `main`에 합쳐서 올립니다.

이 저장소 밖에 정리본을 따로 만들지 않습니다. 예전 정리본('워프레임 세팅 노트' 문서, '업데이트 45 무기 교체표' 시트)은 2026-12-24부터 고치지 않습니다.

## 계산기 작업
- **`bash scripts/fetch_data.sh data/raw` → `bash scripts/build.sh` → `node scripts/regress.js`** (`export NODE_PATH=$(npm root -g)`, playwright 필요). `build.sh`를 돌리는 턴에는 먼저 새 데이터를 받습니다.
- 커밋 전: `git checkout -- data/raw`, `git diff --stat -- data/*.js`에 바꾸려던 것만 있는지, 회귀 검사의 PASS 개수와 FAIL 0을 확인합니다. 실패하면 커밋하지 않습니다.
- 버그를 고칠 때마다 `scripts/regress.js`에 검사를 하나 추가하고, 고치기 전 빌드에서 실제로 실패하는지 봅니다. `src/changelog.js` 맨 앞에 항목을 추가합니다.
- 위키(`wiki.warframe.com`)와 WFCD(`raw.githubusercontent.com`) 접속이 필요합니다. 막혀 있으면 사용자에게 환경의 Network access를 Full로 바꿔 달라고 합니다.
- 로컬 서버는 PID로 끕니다. `pkill -f` 금지. 브라우저는 읽기 전용(로그인 금지).
- claude.ai 채팅에서 작업할 때만: `index.html`이 바뀌면 계산기 아티팩트(claude.ai/artifact/CPb1FW92cNsVU5z3e9RPzu)도 같은 주소로 갱신합니다.

## 자동으로 도는 것
GitHub Actions: `update.yml`(최신 게임 데이터로 다시 빌드), `community-check.yml`(매일 커뮤니티 세팅 재계산 → `docs/community/report.md`), `sweep.yml`(월요일 전체 무기 점검 → `docs/sweep/report.md`). Claude 예약 작업은 지금 꺼져 있습니다.
