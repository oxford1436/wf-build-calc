/* 위습 프라임 최대 위력 — 모드 8칸 탐색 + 포르마. 근거와 결론은 README.md */
const fs=require('fs'),vm=require('vm'),path=require('path');const R=path.join(__dirname,'../../..');
const ctx={};ctx.window=ctx;ctx.self=ctx;vm.createContext(ctx);vm.runInContext(fs.readFileSync(R+'/data/frame_mods.js','utf8'),ctx);
const M=Object.fromEntries(ctx.WF_FRAME_MODS.map(m=>[m.id,m]));
const ko=id=>M[id].ko;
const SHARD=0.75, HP=370;
// 사용자 극성: 마두라이 3 · 바자린 1 · 나라몬 3 · 없음 1, 엑실러스 없음, 오라 일치(+14)
const SLOTS={madurai:3,vazarin:1,naramon:3,none:1}, CAP=74;
const half=d=>Math.ceil(d/2), mis=d=>Math.round(d*1.25);
// 최소 포르마: 모드마다 {일치, 없음, 불일치, 포르마}로 놓는 모든 배치 중 용량에 드는 가장 적은 포르마
function forma(ids,ex,S=SLOTS){
  let best=null;
  for(let exF=0;exF<2;exF++){
    const base=exF?half(M[ex].drain):M[ex].drain;
    const rec=(i,left,cost,n,u)=>{
      if(cost>CAP) return; if(best&&(n+u*1.001)>best.k) return;
      if(i===ids.length){const k=n+u*1.001; if(!best||k<best.k||(k===best.k&&cost<best.cost)) best={k,n,u,cost}; return;}
      const m=M[ids[i]];
      for(const p of Object.keys(left)){ if(!left[p]) continue; const L={...left,[p]:left[p]-1};
        if(p===m.pol) rec(i+1,L,cost+half(m.drain),n,u);
        else { rec(i+1,L,cost+(p==='none'?m.drain:mis(m.drain)),n,u); rec(i+1,L,cost+half(m.drain),n+(m.pol==='umbra'?0:1),u+(m.pol==='umbra'?1:0)); } }
    };
    rec(0,S,base,exF,0);
  }
  return best;
}
function calc(ids,ex,o){
  const ms=ids.map(i=>M[i]); const um=ms.filter(m=>m.umbral).length, k=um>=3?1.75:um===2?1.25:1;
  let str=1+SHARD,hp=0,dur=1,rng=1,eff=1,ar=0;
  // 세트 배율: 인텐시파이 +25/75%, 바이탈리티·파이버 +30/80% (Mods.json modSetValues)
  const k2=um>=3?1.8:um===2?1.3:1;
  for(const m of ms.concat(M[ex])){const s=m.stats,f=m.umbral?k:1,g=m.umbral?k2:1; str+=(s.str||0)*f; hp+=(s.hp||0)*g; ar+=(s.ar||0)*g; dur+=s.dur||0; rng+=s.rng||0; eff+=s.eff||0;}
  const arsenal=str; const ai=ids.includes('archon_intensify')&&o.aiOff!==1?0.3:0, ec=ids.includes('energy_conversion')?0.5:0;
  // 전투 중: 몰트 어그먼티드 60 + 그로잉 파워 25 + (아콘 인텐시파이 회복 30) + 벨리코스(체력 1당 0.024%, 최대 72)
  const molt=o.molt===0?0:0.6, gp=0.25;
  let bell=0,bb=0,mote=0;
  for(let it=0;it<200;it++){ // 레저부아를 다시 깔 때마다 체력 → 벨리코스 → 위력이 오르는 것을 끝까지
    const H=HP*(1+hp)+300*mote; bell=o.bell===0?0:Math.min(0.72,0.00024*H);
    const base=arsenal+molt+gp+ai+bell; bb=Math.min(1,0.2*base)*(o.arb?2:1); if(o.bb===0)bb=0;
    mote=base+bb+(o.once?ec+(o.extra||0):0);
  }
  const base=arsenal+molt+gp+ai+bell;
  return {arsenal,dur,rng,eff,ar:210*(1+ar),bell,bb,fight:base,near:base+bb,peak:base+bb+ec+(o.extra||0),hp:HP*(1+hp)+300*mote};
}
module.exports={calc,forma,ko,M};
if(require.main===module){
  const p=x=>(x*100).toFixed(1);
  const core=['blind_rage','transient_fortitude','augur_secrets','archon_continuity','archon_stretch'];
  const fam=['umbral_intensify','archon_intensify'];
  const pool=['umbral_vitality','umbral_fiber','amar_s_hatred','energy_conversion','adaptation','primed_flow','archon_vitality','gladiator_resolve','vitality'];
  const rows=[];
  for(const f of fam)for(let i=0;i<pool.length;i++)for(let j=i+1;j<pool.length;j++){
    if(/vitality/.test(pool[i])&&/vitality/.test(pool[j]))continue;
    const ids=core.concat(f,pool[i],pool[j]); const F=forma(ids,'power_drift');
    const a=calc(ids,'power_drift',{arb:0,once:1}),b=calc(ids,'power_drift',{arb:1,once:1}),c=calc(ids,'power_drift',{arb:1,once:1,extra:0.4});
    rows.push({n:[f,pool[i],pool[j]].map(ko).join(' + '),F,a,b,c});
  }
  rows.sort((x,y)=>y.b.peak-x.b.peak);
  console.log('조합 | 무기고 | 전투 중(버섯 밖) | 버섯 옆 | 설치 순간 | (아르뷰셉) 버섯 옆 | 설치 순간 | 체력 | 벨리코스 | 포르마 일반/움브라 용량');
  for(const r of rows) console.log([r.n,p(r.a.arsenal),p(r.a.fight),p(r.a.near),p(r.a.peak),p(r.b.near),p(r.b.peak),r.b.hp.toFixed(0),p(r.a.bell)+'/'+p(r.b.bell),r.F?`${r.F.n}/${r.F.u} ${r.F.cost}`:'불가'].join(' | '));
  console.log('--- 지금 세팅(몰트 어그먼티드 + 몰트 이피션시)');
  const cur=core.concat('umbral_intensify','adaptation','primed_flow');
  for(const o of [{bell:0,bb:0},{bell:0},{bell:0,arb:1},{},{arb:1}]){const x=calc(cur,'power_drift',{...o,once:1});console.log(JSON.stringify(o),p(x.arsenal),p(x.fight),p(x.near),p(x.peak),'bell',p(x.bell),'bb',p(x.bb),'hp',x.hp.toFixed(0),'dur',p(x.dur),p(x.rng));}
}
