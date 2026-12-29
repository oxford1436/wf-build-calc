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

## 앞선 추천에서 틀린 것
11-08 페이지는 리인포스드 본드 · 터네이셔스 본드 · 메카 리차지 · 노리쉬를 넣고 클로와 주무기를 적지 않았음. 동반자가 잡는 세팅인데 동반자 피해에 안 붙는 칸이었음.
