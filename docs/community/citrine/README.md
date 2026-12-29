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
| 토리드 | 3.0 | 4.4 |
| + 로어 (위력 159) | 4.0 | 5.9 |
| + 클로 4장 | 7.5 | 17.4 |
| + 서머너스 래스 | 10.8 | 25.9 |
| + 블라인드 레이지 | 12.9 | 31.3 |
| + 탠덤 본드, 연속기 12배 뒤 30초 | 30.5 | 62.9 |

- 레벨 150 · 400에서도 순서 같음(최종 11.7/24.6배, 13.8/38.3배). 공격 초당 0.5~2회, 젬 상태이상 제외에서도 순위 같음.
- 클로 검색: 바이트 · 프리시젼 · 오버드라이브 고정, 나머지 12종 + 원소 변환 4종 전부. 상위는 전부 머울 + 이뮤니티 레지스턴스이고, 남은 두 칸(컬 더 위크 · 헌터 시너지 · 라돈 · 60/60)은 4% 안. 가진 모드(컬 더 위크 · 라돈)로 고름.
- 젬 상태이상을 안 세면 헌터 시너지가 컬 더 위크보다 7~11% 빠름.
- 주무기: 패리스 프라임급(기본 80%)이 있으면 더 좋음. 보유 목록에서는 토리드(23 + 엘리멘탈 밸런스 34%)가 확실히 갖고 있는 것 중 최고. 콤(75%)과 인카논을 단 패리스(70%)는 7~10% 빠르지만 지금 갖고 있는지 확인 안 됨.
- 비셔스 본드: 한 명 +9%, 무리 +1%, 보스급(체력 10배) +23%.

## 앞선 추천에서 틀린 것
11-08 페이지는 리인포스드 본드 · 터네이셔스 본드 · 메카 리차지 · 노리쉬를 넣고 클로와 주무기를 적지 않았음. 동반자가 잡는 세팅인데 동반자 피해에 안 붙는 칸이었음.
