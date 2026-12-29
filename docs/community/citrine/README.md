# 시트린 프라임 + 휴라스 쿠브로 (2026-12-29)

사용자 질문: 동반자가 모든 적을 빠르게 섬멸하는 세팅인데 너무 약함. 강철의 길에서 동반자가 죽지 않게 휴라스 쿠브로 은신을 씀. 지금 세팅은 화면 3장으로 확인.

## 지금 세팅에서 확인한 것
- 클로 화면(치명타 확률 86% · 14x · 상태이상 16.2% · 총 1,400)은 기본값(베기 350 · 20% · 3.5x · 5%)에 모드를 더한 값과 맞음: 0.2×4.3, 3.5×(1+2.2+0.8), 350×(1+3.0), 0.05×2.8 + 2.2%.
- 마지막 2.2%가 메카 오버드라이브 몫 → 주무기(세도 프라임, 기본 상태이상 확률 2%)가 거의 못 줌.
- 기본 피해 모드 0장.
- 4번 자리 이식은 노리쉬(위키 아이콘과 대조).

## 규칙 (위키, 2026-12-29 읽음)
- [Mecha Overdrive](https://wiki.warframe.com/w/Mecha_Overdrive): 멀티샷을 뺀 주무기의 모드 적용 상태이상 확률 × 60%를 더함. 인카논 형태 기본값도 반영.
- [Prismatic Gem](https://wiki.warframe.com/w/Prismatic_Gem): "Companions and allied NPCs do not benefit from status bonuses." 젬 반경 안의 시트린·아군 워프레임 무기만 +100%×위력. 그래서 휴라스에게는 주무기를 거쳐서만 들어감.
- [Mecha Empowered](https://wiki.warframe.com/w/Mecha_Empowered): "Operator and Companion damage is unaffected." 세트 개수에도 안 들어감(버그 항목).
- [Summoner's Wrath](https://wiki.warframe.com/w/Summoner%27s_Wrath): 진영 피해와 합연산이고 지속 피해에 한 번 더 곱함. 이뮤니티 레지스턴스와는 곱연산.
- [Roar](https://wiki.warframe.com/w/Roar): 동반자에게 적용. 이식은 30%×위력.
- [Contagious Bond](https://wiki.warframe.com/w/Contagious_Bond): 중첩 50% · 틱 피해 50%, 9m, 최대 100중첩.
- [Duplex Bond](https://wiki.warframe.com/w/Duplex_Bond): 분신은 클로 모드 전부와 서머너스 래스를 받고, 컨테이저스 · 비셔스 · 탠덤 · 신스 디컨스트럭트는 안 받음. 은신 안 함.
- [Tandem Bond](https://wiki.warframe.com/w/Tandem_Bond): 동반자 타격마다 연속기 +6, 강공격이 맞으면 30초 동안 근접 피해 +30%×연속기 배수, 머울과 곱연산. 강공격 슬램과 글레이브 회수 폭발은 안 됨.
- [Shocking Claws](https://wiki.warframe.com/w/Shocking_Claws): 기본 원소만 전기로 바뀌고 라돈 클로의 방사능은 그대로.
- [Stalk](https://wiki.warframe.com/w/Stalk): 내가 무기로 때리면 풀림, 재사용 7초.
- 노리쉬는 위키에 동반자 클로에 붙는다는 말이 없음. 붙는다고 놓아도 로어보다 19~32% 느림(위력 258).

## 커뮤니티
- [Arsenyx ninjase1 시트린](https://www.arsenyx.com/builds/EL4AELBmiw) · [휴라스](https://www.arsenyx.com/builds/W5W9QpBg87) · [클로](https://www.arsenyx.com/builds/k85GTkvQNW) · [패리스 프라임 스탯스틱](https://www.arsenyx.com/builds/h6qmcXvkZn) (한 달 전): 서머너스 래스가 메카 세트보다 강함, 로어 이식, 클로는 바이트 · 프리시젼 컨디셔닝 · 머울 · 이뮤니티 레지스턴스 · 메카 오버드라이브 · 헌터 시너지 · 라돈 클로 · 쇼킹 클로 + 어쌔신 포스처.
- [DarCave 클로](https://www.arsenyx.com/builds/x6GG9SbNCC): 위와 같고 라돈 → 쇼크 칼라. 컬 더 위크도 대안으로 적음.
- [HelpfulHildryn 클로](https://www.arsenyx.com/builds/BAjQ7z9Rhg) · [yRaven 클로](https://www.arsenyx.com/builds/RWtD5qBYat): 버닝 클로 쪽.
- [Vortex Gaming 영상 정리](https://vortexgaming.io/en/postdetail/720369) (2026-03-25): 로어 + 젬, 패리스 프라임, 셉시스 클로.

## 계산
`sim.js`(모델) · `go.js`(세팅) · `path.js`(바꾸는 순서) · `sens.js`(가정 바꾸기) · `search.js`(클로 모드 조합 전부). 적 수치는 `src/engine.js`의 `enemyStats`, 강철의 길 6종의 기하평균.

가정: 휴라스 1초에 1타(위키에 공격 속도 없음), 적 10명이 9m 안 · 전기가 옆 2명에게, 컬 더 위크는 머울과 합연산, 달리는 시간 없음, 은신 피해 보너스 없음, 젬 광선 피해 없음(걸린 종류 4개만 셈).

| 레벨 250, 지금 = 1 | 한 명 | 10명 |
|---|---|---|
| 토리드 장착 | 3.0 | 4.4 |
| + 로어 (위력 159) | 4.0 | 5.9 |
| + 클로 4장 | 7.5 | 17.4 |
| + 서머너스 래스 | 10.8 | 25.9 |
| + 블라인드 레이지 | 12.9 | 31.3 |
| + 비셔스 본드 (젬 · 1번에 맞은 적이면 9m 광역) | 14.1 | 35.5 |
| 전부, 주무기만 세도 프라임 그대로 | 8.4 | 14.2 |
| 전부, 라돈 → 센세이트 | 11.4 | 30.3 |

- 레벨 150 · 400에서도 순서 같음(최종 12.4/27.2배, 15.1/44.4배). 공격 초당 0.5~2회, 젬 상태이상 제외에서도 순위 같음.
- 클로 검색: 바이트 · 프리시젼 · 오버드라이브 고정, 나머지 12종 + 원소 변환 4종 전부. 상위는 전부 머울 + 이뮤니티 레지스턴스이고, 남은 두 칸(컬 더 위크 · 헌터 시너지 · 라돈 · 60/60)은 4% 안. 가진 모드(컬 더 위크 · 라돈)로 고름.
- 젬 상태이상을 안 세면 헌터 시너지가 컬 더 위크보다 7~11% 빠름.
- 주무기: 패리스 프라임급(기본 80%)이 있으면 더 좋음. 보유 목록에서는 토리드(23 + 엘리멘탈 밸런스 34%)가 확실히 갖고 있는 것 중 최고. 콤(75%)과 인카논을 단 패리스(70%)는 7~10% 빠르지만 지금 갖고 있는지 확인 안 됨.
- 센세이트 클로(파열) 넣을 자리별 느려지는 정도(레벨 250, 한 명/10명): 라돈 1.23/1.17, 컬 더 위크 1.25/1.23, 이뮤니티 1.15/1.28, 머울 1.34/1.31, 쇼킹 3.3/10.7. 프리시젼 자리(순수 타우, 상태이상 +10%/중첩) 1.35/1.31. 죽을 때 파열 평균 3.5~3.7중첩.
- 시트린 위력: 어댑테이션 → 트랜지언트 포티튜드(313) 1.07/1.09, 움브랄 → 프리시젼 인텐시파이(214, 4번 304) 1.02/1.03, 둘 다 1.10/1.11. 아케인 임페터스 6중첩(+36%)에서도 비율 같음.

## 두 번째 정리 (2026-12-29, 사용자 지적)
컨셉: 은신으로 살고 시트린은 거의 어빌리티만. 리소스풀 리트리버는 꼭 필요.
- 칼큘레이티드 리다이렉션: 위키 — 실드 용량만. 최대 실드 1,200을 넘겨 리인포스드 본드(내 총 연사)를 켜는 용도였으므로 같이 뺌.
- [프라임드 팩 리더](https://wiki.warframe.com/w/Primed_Pack_Leader): 내 근접 타격마다 회복. 근접을 안 쓰면 효과 없음 → 비셔스 본드.
- 탠덤 본드: 강공격이 있어야 켜지고 은신이 풀림 → 뺌.
- [Vicious Bond](https://wiki.warframe.com/w/Vicious_Bond): 10초 안에 내 어빌리티에 맞은 적이면 9m 안에 퍼짐 → 젬 광선 · 1번과 맞음.
- [Fractured Blast](https://wiki.warframe.com/w/Fractured_Blast): 체력 오브 50% · 에너지 오브 20% (위력 적용) → 위력 258%에서 129% · 51%. 25 에너지 × 1.55 = 39.
- [Arcane Impetus](https://wiki.warframe.com/w/Arcane_Impetus): 어빌리티의 상태이상 종류마다 위력 +6% · 효율 +3%, 20초. [Roar](https://wiki.warframe.com/w/Roar)는 켜진 동안 다시 못 검 → 로어를 젬 · 1번 뒤에.
- [Shocking Claws](https://wiki.warframe.com/w/Shocking_Claws): "Only converts primary elemental damage" — 방사능 · 자성은 그대로.
- [Sensate Claws](https://wiki.warframe.com/w/Sensate_Claws) · [Precision Conditioning](https://wiki.warframe.com/w/Precision_Conditioning): 프리시젼 컨디셔닝이 베기 모드로 인정되어 파열이 됨. [Tau](https://wiki.warframe.com/w/Damage/Tau_Damage): 합친 피해 = 두 피해의 합. [Rend](https://wiki.warframe.com/w/Rend): 중첩당 체력 오브 20% · 에너지 오브 5%, 10중첩, 8초.
- 아카라이브 [191823114](https://arca.live/b/warframe/191823114) · [192972785](https://arca.live/b/warframe/192972785): 합성은 되지만 때릴 때 확정으로 붙지 않고 상태이상 확률을 따름. 단일 원소 클로 비중이 커서 중첩이 잘 안 쌓인다는 체감. [192252396](https://arca.live/b/warframe/192252396): 버닝 클로를 껴도 타우 물리가 어느 정도 비중을 가짐.
- [Theorem Infection](https://wiki.warframe.com/w/Theorem_Infection)(동반자 원소 +360%)은 킷건 처치로 장판을 깔아야 해서 은신과 안 맞음. [Arcane Camisado](https://wiki.warframe.com/w/Arcane_Camisado) 적용 목록에 일반 동반자 없음.
- 서머너스 래스가 내 동반자에게 안 된다는 말: 근거 없음. 위키는 본인 99.19% · 분대원 86.25%(코액션 드리프트 포함)로 따로 적음.

## 샤드 (2026-12-29)
사용자 질문: 시트린 샤드는 뭘 껴야 하나. 화면의 체력 500 · 실드 370 · 방어력 325 · 에너지 570 · 위력 159 · 지속 155는 모드만 더한 값과 같아 청색과 적색(위력 · 지속)은 없음. 능력치에 안 보이는 종류는 확인 안 됨.
- [Archon Shard](https://wiki.warframe.com/w/Archon_Shard): 적색 위력 10%(타우 15%), 주무기 상태이상 확률 25%(37.5%, 라이플 앱티튜드와 합연산), 황색 시작 에너지 최대치의 30%(45%), 시전 속도 25%(37.5%), 보라 체력 오브 → 에너지 20%(30%, 이퀄리브리엄과 합연산). 어빌리티 피해 증가는 샤드에만 있는 별도 배율이고 어빌리티 전용.
- `shard.js`, 레벨 250, 샤드 없음 = 1 (한 명 / 10명): 타우 위력 5 1.116/1.122, 위력 4 1.088/1.098, 위력 4 + 주무기 상태이상 1 1.108/1.117, 주무기 상태이상 5 1.067/1.092, 일반 위력 5 1.077/1.079, 일반 위력 4 1.064/1.064. 보라 4(이퀄리브리엄 뺌) + 위력 1 + 트랜지언트 1.108/1.110. 레벨 150 · 400 · 1000, 초당 0.5~2타에서도 순위 같음.
- [Preparation](https://wiki.warframe.com/w/Preparation): 시작 에너지 = 기본값 + 5 × 남은 모드 용량 + 최대 에너지 × 배수. [Citrine Prime](https://wiki.warframe.com/w/Citrine/Prime) 기본값 75 → 75 + 15 = 90, 타우 황색 1개면 346. 비용(효율 45%, ×1.55): 젬 116 · 1번 39 · 로어 116 · 쉘 78 = 349, 임페터스 6중첩 뒤에는 326. 그래서 황색 없이는 젬부터 켤 수 없음.
- 시전 속도: [Arsenyx ninjase1](https://www.arsenyx.com/builds/EL4AELBmiw)는 4번 크리스탈라이즈 때문에 2개를 필수로 봄. 여기서는 4번이 로어이고 시전 중에도 은신이라 뺌. 위키에 젬 · 로어 시전 시간 수치는 없음.
- 초록 샤드 부식 최대 중첩 +2(타우 +3) — 사용자 질문. [Corrosive](https://wiki.warframe.com/w/Damage/Corrosive_Damage): 첫 중첩 26%, 이후 6%씩, 10중첩 80%, 14중첩 100%, 8초, 다른 방어력 감소와 곱연산. [Archon Continuity](https://wiki.warframe.com/w/Archon_Continuity) 목록에 프리즈매틱 젬 있음(독 1번에 부식 1중첩). [Vicious Bond](https://wiki.warframe.com/w/Vicious_Bond) 한 입 15%.
  `corr.js`(젬 부식 초당 2.5중첩 또는 1중첩, 휴라스 초당 1타): 중무장 레벨 250은 0.9초에 죽고 부식 최대 2.3중첩, 레벨 3000도 4.7중첩. 타우 적색 1 → 초록 1은 0.98배, 체력 100배 적 0.98~1.00배, 1000배 적 0.97배. 비셔스 본드를 빼고 체력 100~1000배인 적일 때만 1.04~1.14배(초당 2.5중첩 기준).
- 확인 안 됨: 샤드의 주무기 상태이상 확률이 메카 오버드라이브로 넘어가는지(위키는 "total modded Status Chance"라고만 적음).

## 세 번째 정리 (2026-12-29, 사용자 시험 결과)
사용자: 시뮬라크럼 바바우 엑시무스에게 너무 약함. 은신 · 어빌리티 전용을 고집하지 않아도 됨. 하운드 등 다른 동반자도 가능. 적은 바바우 하나가 아니라 종합으로. 강철의 길 균열 보이드 범람에서 엔트로픽 엑시무스를 휴라스가 손도 못 댐, 코퍼스 무효화 실드에 젬과 은신이 풀려 죽음.
- **약했던 까닭:** 게임 로그에 주무기가 세도 프라임 그대로였음(토리드 0회) → 클로 상태이상 확률 16%. 바바우는 기본 체력 10,000인 미니 보스급. 한 마리라 컨테이저스 본드 · 모멘터스 본드가 안 켜짐.
- **모델 오류:** `sim.js`는 [Contagious Bond](https://wiki.warframe.com/w/Contagious_Bond)를 "중첩 50% × 틱 피해 50%"로 넣었음. 위키 식은 지속 피해 종류별 평균을 전부 더한 값을 종류마다 다시 씀(동반자 진영 보너스 곱함) → 처치마다 커지는 연쇄. 그래서 위 표의 "10명" 배수(토리드 4.4배, 클로 2.9배, 합계 35배)는 너무 큼. 새 모델은 `crowd.js`(위치 · 이동 · 처치 주인 · 오버가드 포함), 비교는 `comp.js`, 한 칸 교체는 `swap2.js`, 페이지 배수는 `final2.js`.
- 새 배수(최종 = 1, 레벨 150 · 300 평균, 무리 / 바바우 엑시무스 레벨 155): 세도 1.29/2.18, 로어 없음 1.14/1.32, 블라인드 레이지 0.96/0.95, 샤드 없음 1.07/1.13, 비셔스 본드 있음 1.00/1.00, 래스 없음 1.06/1.29, 컨테이저스 없음 1.25/1.00, 분신 없음 1.23/1.94, 젬 꺼짐 1.24/1.17, 젬 · 로어 · 1번 꺼짐 1.35/1.51, 12-29 화면의 클로 1.48/1.74.
- 품종 · 종류: 스니카 1.02/1.23, 하운드 로어 + 사격 1.51/3.78, 모아 로어 1.83/6.52. 제이드 스타즈 티끌이 44중첩이면 휴라스 0.65/1.41, 하운드 0.87/2.38 — 같은 가정이면 휴라스가 앞섬. 2.7중첩이면 휴라스 1.03/1.42.
- 하운드 근거: [Synergized Prospectus](https://wiki.warframe.com/w/Synergized_Prospectus) · [Manifold Bond](https://wiki.warframe.com/w/Manifold_Bond) · [Akaten](https://wiki.warframe.com/w/Akaten) · [Jade Stars](https://wiki.warframe.com/w/Jade_Stars). 커뮤니티: [아카라이브 184161201](https://arca.live/b/warframe/184161201)(하운드 + 제이드 스타즈, 아카텐에 치명타 확률 280% 이상 리벤), [182328987](https://arca.live/b/warframe/182328987)(모아 >= 하운드 >>>>> 쿠브로 & 카밧, 쿠브로는 헤맴), [Arsenyx ninjase1 휴라스](https://www.arsenyx.com/builds/W5W9QpBg87)(로어 · 서머너스 래스 + 컨테이저스 본드, 주무기는 상태이상 스탯스틱). 하운드는 마스터리 기록에 없음(보유 안 한 것으로 봄).
- **엔트로픽 엑시무스** ([Eximus](https://wiki.warframe.com/w/Eximus), [공식 설명](https://wiki.warframe.com/w/Zariman_Ten_Zero)): 자리만 전용. 동반자는 노리지 않음. 근접이 아닌 피해 −90%, 오퍼레이터 −75%. 구체가 있는 동안 어빌리티 면역. 구체는 타우론 스트라이크나 나린의 얼음검 축복을 받은 근접으로만 깨짐. 범위 공격과 내려찍기 충격파는 구체를 못 넘음. 위키에 "상태이상 면역"이라는 말은 없음.
- 생티 마기스타(지금 리벤, 시트린, 처치 중첩 0): 강한 내려찍기 첫 타 레벨 150 기준 2,994만(그리니어 4,226만). 오버가드는 레벨 200에서 36.6만, 400에서 68.4만. [Steam 토론](https://steamcommunity.com/app/230410/discussions/0/594068393279191477/)에 내려찍기(코다 마이어)로 잡았다는 글이 있음.
- **무효화** ([Nullifier Crewman](https://wiki.warframe.com/w/Nullifier_Crewman), [Prismatic Gem](https://wiki.warframe.com/w/Prismatic_Gem)): 젬은 시트린이 들어갈 때가 아니라 젬이 닿을 때 부서짐 → 프리즈매틱 컴패니언이면 휴라스가 들어갈 때. 구체는 한 발 100~400(자성 300~1,200) ÷ 100 × 6%씩 줄어듦. 보이드 슬링 2번이면 바로 사라짐. [Stalk](https://wiki.warframe.com/w/Stalk): 오퍼레이터의 공격은 은신을 안 풂, 풀린 뒤 7초.
- [Preserving Shell](https://wiki.warframe.com/w/Preserving_Shell): 위력 225%부터 90%로 시작, 1초 뒤부터 75%까지 초당 3%, 그 아래 초당 1%씩 감소, 처치 +3% · 도움 +1%, 다시 켜면 처음 값.
- 블라인드 레이지 → 트랜지언트 포티튜드: 위력 318 → 274, 지속 155 → 127, 효율 45 → 100. 젬 75 + 쉘 50 + 로어 75 = 200(전 310).
- 휴라스가 버티는 양: 체력 560 ÷ (1 − 방어력 300의 감소 50%) + 실드 490 = 1,610. [Primed Pack Leader](https://wiki.warframe.com/w/Primed_Pack_Leader) 오버가드 2,200을 더해 3,810(쉘 90%면 각각 10배).
- 가정: 2초에 한 번 물기, 초당 6m 이동, 분신 3마리 유지. 3초 · 5m로 늦춰도 세도와의 순서는 같음(레벨 300 무리 1.20 대 1.61).

## 네 번째 정리 (2026-12-29, 은신 컨셉으로 되돌림)
사용자: 휴라스를 쓰면 은신 유지가 핵심. 시트린은 무기로 공격하지 않고, 휴라스에는 생존 모드 없이 은신으로 버팀. 커뮤니티 상위 세팅(유튜브 포함)과 비교. 그 뒤 "토리드를 들고만 있어도 왜 세지냐"고 물음.
- **되돌린 칸:** 생티 마기스타 내려찍기 · 쿠바 뉴코어 사격(은신이 풀림), 프라임드 팩 리더 → 비셔스 본드, 트랜지언트 포티튜드 → 블라인드 레이지. 새로 바꾼 칸: 어쌔신 포스처 → 프렌지드 포스처([Frenzied Posture](https://wiki.warframe.com/w/Frenzied_Posture), 용량 같음).
- **주무기 = 스탯 스틱:** [Mecha Overdrive](https://wiki.warframe.com/w/Mecha_Overdrive) "total modded Status Chance before Multishot"의 60%, [Hunter Synergy](https://wiki.warframe.com/w/Hunter_Synergy) 치명타 30%(인카논 형태로 바꿔도 클로 치명타는 안 오름). [Torid](https://wiki.warframe.com/w/Torid) 유탄 23% + [진화 IV 엘리멘탈 밸런스](https://wiki.warframe.com/w/Torid_Incarnon_Genesis) 34% = 57%, 모드 +410%([Rifle Aptitude](https://wiki.warframe.com/w/Rifle_Aptitude) 90 · 60/60 넷 240 · [Hammer Shot](https://wiki.warframe.com/w/Hammer_Shot) 80) → 291% × 0.6 = 174% + 클로 21.5% = 196%. 서바이버즈 엣지면 138%, 커모도어즈 포춘이면 92%. [Paris Prime](https://wiki.warframe.com/w/Paris_Prime) 기본 20% + 60% = 80% → 266%. [Primary Crux](https://wiki.warframe.com/w/Primary_Crux)는 약점 명중이 조건이라 소용없음.
- [Prismatic Gem](https://wiki.warframe.com/w/Prismatic_Gem): 상태이상 확률 +100% × 위력, 라이플 앱티튜드와 합연산, "Companions and allied NPCs do not benefit from status bonuses". 이 값이 클로로 넘어가는지 확인 안 됨 → 최종 숫자에서 뺌(넣으면 토리드 305%, 무리 3% · 바바우 20% 빠름).
- **은신 중 공격:** [Stalk](https://wiki.warframe.com/w/Stalk) "The Huras Kubrow can continue to attack without breaking the cloak". [Overframe 가이드](https://overframe.gg/build/691111/huras-kubrow/invisible-huras-kubrow-general-use-variant/)(약 2년 전): 프렌지드 포스처가 아니면 은신 중 공격 안 함. [kusobako](https://www.youtube.com/watch?v=A9EUPNz5ZP0): 은신하면 공격 빈도가 크게 떨어져 스토크를 뺌. 물기 간격 2 → 3 · 4 · 6 · 10초면 무리 1.10 · 1.21 · 1.41 · 1.57배.
- **엔트로픽 엑시무스** ([Eximus](https://wiki.warframe.com/w/Eximus)): 동반자가 노리지 않음, 구체가 있는 동안 어빌리티 면역, 앰프 −75%. 구체는 [Tauron Strike](https://wiki.warframe.com/w/Tauron_Strike)가 닿으면 깨짐 → 은신 컨셉에서는 지나가거나 타우론 스트라이크.
- `final3.js` (레벨 150 · 300 평균 20명 무리 전멸 / 바바우 엑시무스 레벨 155, 초): 최종 9.08/3.50, 어쌔신 9.19/3.47, 세도 10.47/6.17, 패리스 프라임 + 헌터 시너지 9.00/2.80(처음 절반 3.12 대 3.44), 제이드 스타즈 7.48/4.61, 트랜지언트 9.52/3.66, 버닝 클로 9.14/3.24, 로어 없음 10.40/4.71, 모아 + 제이드 7.19/4.70, 하운드 + 제이드 15.30/12.02, 스니카(근접 필요) 10.86/6.10.
- 제이드 스타즈 모델: [아카라이브 184161201](https://arca.live/b/warframe/184161201) "빔 공격은 총 4타 적용", [Vũ Thắng](https://www.youtube.com/watch?v=Fd5i06ILdk8) 화염 중첩 = 위력 × (1 + 젬 상태이상 보너스), 아콘 바이탈리티는 첫 중첩만 두 배. `crowd.js`의 `j4`(광선 한 줄에 별 4개) · `jcr`(별 치명타 평균 배율).
- 커뮤니티: [ninjase1 휴라스](https://www.arsenyx.com/builds/W5W9QpBg87) · [클로](https://www.arsenyx.com/builds/k85GTkvQNW) · [패리스 프라임 스탯 스틱](https://www.arsenyx.com/builds/h6qmcXvkZn)(같은 컨셉, 주무기 스탯 스틱 필수), [엔도띠 범람](https://www.youtube.com/watch?v=staVdVY6O50) · [엔도띠 쿠브로](https://www.youtube.com/watch?v=MNs52TE3h_Y)(스니카 + 패리스, 프라임드 팩 리더를 근접으로 켬, 하운드는 공격이 씹힌다고 함), [MHBlacky](https://www.youtube.com/watch?v=8Js7zyUAIxU)(모아 + 제이드 스타즈, 어벤저 + 터네이셔스 본드), [Vũ Thắng](https://www.youtube.com/watch?v=Fd5i06ILdk8)(웜 + 버글라스, 모아는 레벨 캡에서 쉽게 죽어 포기), [Big Bwana](https://www.youtube.com/watch?v=a-7PKaCeKT8)(쿠브로 + 제이드).
- 가정: 2초에 한 번 물기, 초당 6m, 분신 3마리. 모아 · 하운드 · 스니카는 영상 자막과 글에 나온 모드만 확실하고 나머지는 추정.

## 앞선 추천에서 틀린 것
11-08 페이지는 리인포스드 본드 · 터네이셔스 본드 · 메카 리차지 · 노리쉬를 넣고 클로와 주무기를 적지 않았음. 동반자가 잡는 세팅인데 동반자 피해에 안 붙는 칸이었음.
