/* 지속 127.5% · 거리 145% 이상을 지키는 8칸 전수 탐색 (strength.js의 calc·forma 사용) */
const {calc,forma,ko,M}=require('./strength.js');
const pool=['blind_rage','transient_fortitude','augur_secrets','umbral_intensify','archon_intensify','umbral_vitality','umbral_fiber','amar_s_hatred','energy_conversion','archon_vitality','gladiator_resolve','primed_continuity','constitution','augur_message','narrow_minded','stretch','augur_reach','overextended','nira_s_hatred'];
const p=x=>(x*100).toFixed(1);
for(const [name,o,key] of [['아르뷰셉 · 설치 순간',{arb:1,once:1},'peak'],['아르뷰셉 · 버섯 옆(1회성 없음)',{arb:1},'near'],['버섯 밖 전투 중',{arb:1},'fight'],['아르뷰셉 없음 · 설치 순간',{once:1},'peak']]){
  const out=[];
  const rec=(i,ids)=>{ if(ids.length===8){ if(ids.includes('umbral_intensify')&&ids.includes('archon_intensify'))return; const r=calc(ids,'power_drift',o); if(r.dur<1.2749||r.rng<1.4499)return; out.push([r[key],ids.slice(),r]); return;} if(pool.length-i<8-ids.length)return; ids.push(pool[i]);rec(i+1,ids);ids.pop();rec(i+1,ids);};
  rec(0,[]); out.sort((a,b)=>b[0]-a[0]); console.log('##',name,out.length);
  for(const [v,ids,r] of out.slice(0,6)){const F=forma(ids,'power_drift');console.log(p(v),'무기고',p(r.arsenal),'hp',r.hp.toFixed(0),'ar',r.ar.toFixed(0),F?`포르마 ${F.n}/${F.u} ${F.cost}`:'불가',ids.map(ko).join(' · '));}
}
const fin=['blind_rage','energy_conversion','transient_fortitude','amar_s_hatred','archon_intensify','archon_continuity','archon_stretch','augur_secrets'];
console.log('## 최종 세팅');
const show=(t,o)=>{const r=calc(fin,'power_drift',o);console.log(t,'버섯 밖',p(r.fight),'버섯 옆',p(r.near),'설치',p(r.peak),'벨리',p(r.bell),'버섯',p(r.bb),'hp',r.hp.toFixed(0),'ar',r.ar.toFixed(0));};
show('버섯만',{once:1});show('아르뷰셉',{arb:1,once:1});
show('아르뷰셉+슬링40',{arb:1,once:1,extra:.4});show('버섯만+슬링40',{once:1,extra:.4});
show('+오버웰밍50',{arb:1,once:1,extra:.9});show('+봄/벨록스60',{arb:1,once:1,extra:1.5});show('+파워 드레인50',{arb:1,once:1,extra:2.0});show('+팍스 볼트30',{arb:1,once:1,extra:2.3});
show('몰트 이피션시 유지(몰트 어그 뺌)',{arb:1,once:1,molt:0});show('벨리코스 없음(몰트어그+이피션시)',{arb:1,once:1,bell:0});
show('미션 시작(처치 0)',{arb:1,once:1,molt:0});
const u3=['blind_rage','transient_fortitude','augur_secrets','umbral_intensify','umbral_vitality','umbral_fiber','archon_continuity','archon_stretch'];
const r=calc(u3,'power_drift',{arb:1,once:1,extra:.4});console.log('움브라 3장 +슬링',p(r.peak),r.hp.toFixed(0),r.ar.toFixed(0));
const cur=['blind_rage','transient_fortitude','augur_secrets','umbral_intensify','adaptation','primed_flow','archon_continuity','archon_stretch'];
for(const [t,o] of [['지금',{bell:0}],['지금+슬링',{bell:0,once:1,extra:.4}],['지금+아르뷰셉',{bell:0,arb:1}],['+벨리코스',{arb:1}],['+벨리코스+슬링',{arb:1,once:1,extra:.4}]]){const r=calc(cur,'power_drift',o);console.log(t,p(r.fight),p(r.near),p(r.peak),r.hp.toFixed(0));}
