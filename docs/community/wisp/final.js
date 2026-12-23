/* 최종 비교: 움브랄 인텐시파이 ↔ 아콘 인텐시파이(켜짐/꺼짐), 단계별 값, 포르마 뒤 용량 */
const {calc,forma,ko}=require('./strength.js');const p=x=>(x*100).toFixed(0);
const base=['blind_rage','transient_fortitude','augur_secrets','primed_continuity','stretch','amar_s_hatred','energy_conversion'];
const U=base.concat('umbral_intensify'),A=base.concat('archon_intensify');
const cur=['blind_rage','transient_fortitude','augur_secrets','umbral_intensify','adaptation','primed_flow','archon_continuity','archon_stretch'];
const row=(t,ids,o)=>{const r=calc(ids,'power_drift',o);console.log(t.padEnd(34),'무기고',p(r.arsenal),'| 밖',p(r.fight),'| 옆',p(r.near),'| 설치',p(r.peak),'| 벨리',p(r.bell),'버섯',p(r.bb),'체력',r.hp.toFixed(0),'지속',(r.dur*100).toFixed(1),'거리',p(r.rng));};
for(const [n,ids] of [['움브랄',U],['아콘 켜짐',A]])for(const [t,o] of [['버섯만',{}],['버섯만+슬링',{extra:.4}],['아르뷰셉',{arb:1}],['아르뷰셉+슬링',{arb:1,extra:.4}],['+오버웰밍',{arb:1,extra:.9}],['+봄',{arb:1,extra:1.5}],['+드레인',{arb:1,extra:2}],['+볼트',{arb:1,extra:2.3}],['처치0 버섯만',{molt:0}],['처치0 아르뷰셉',{arb:1,molt:0}]])row(n+' '+t,ids,{once:1,...o});
for(const o of [{},{extra:.4},{arb:1},{arb:1,extra:.4}])row('아콘 꺼짐 '+JSON.stringify(o),A,{once:1,aiOff:1,...o});
console.log('--- 지금 세팅에서 한 단계씩');
row('지금',cur,{bell:0});row('지금+아르뷰셉',cur,{bell:0,arb:1});row('지금+벨리코스',cur,{});row('지금+벨리+아르뷰셉',cur,{arb:1});
row('몰트 이피션시 유지(어그 뺌)',U,{once:1,molt:0});row('몰트 이피션시 유지 아르',U,{once:1,molt:0,arb:1});
console.log('--- 포르마 1개(극성 없는 칸 → 마두라이) 뒤');
const S={madurai:4,vazarin:1,naramon:3,none:0};
const cur2=cur.map(x=>x==='archon_continuity'?'primed_continuity':x==='archon_stretch'?'stretch':x);
for(const [n,i] of [['움브랄 최종',U],['아콘 최종',A],['지금 세팅',cur],['지금 세팅(프라임드 컨티뉴어티+스트레치)',cur2]])console.log(n,JSON.stringify(forma(i,'power_drift',S)));
console.log('포르마 전 움브랄 최종',JSON.stringify(forma(U,'power_drift')));
