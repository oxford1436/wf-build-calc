// 네 번째 정리: 은신 컨셉(시트린 무기 공격 없음) 최종 세팅과 칸별 비교. 주무기는 쏘지 않는 스탯 스틱.
// 젬의 상태이상 버프는 주무기 → 클로로 넘어가는 값에 넣지 않음(확인 안 됨, 보수적).
const {score,sim,beast}=require('./crowd.js');const {BASE,cedo}=require('./comp.js');const {babau}=require('./swap2.js');
const {H,jd,hound,cull,hs,sw}=require('./vs.js');
const S=3.18;
const st=(b,c,mods=4.1)=>()=>({psc:b*(1+mods),pcc:c});          // 상태이상 모드 6장 +410%, 치명타 모드 2장 ×4.5
const torid=st(.57,.675),pp=st(.80,2.03);
const F={wrath:.75,roar:.3*S,og:0,dur:1.7};                         // 프렌지드 포스처: 오버가드 배율 없음, 상태이상 지속 +80%
const V={
 '최종 (토리드, 프렌지드 포스처, 로어)':H(S,torid,F),
 '어쌔신 포스처':H(S,torid,{...F,og:3,dur:.9}),
 '주무기 세도 프라임':H(S,cedo,F),
 '패리스 프라임 인카논 + 헌터 시너지':H(S,pp,{...F,list:hs}),
 '로어 대신 제이드 스타즈':H(S,torid,{wrath:.75,og:0,dur:1.7,...jd(S)}),
 '트랜지언트 포티튜드 (위력 274)':H(2.74,torid,{...F,roar:.3*2.74}),
 '쇼킹 클로 -> 버닝 클로':H(S,torid,{...F,list:sw(cull,'shock','burn')}),
 '로어 없음 (노리쉬)':H(S,torid,{...F,roar:0}),
 '모아 + 제이드 스타즈 (은신 없음)':{cont:1,gem:1,corr:1,fb:3,strip:1,dur:.9,str:3.44,...jd(3.44),jcr:2,vital:1,mani:1,clones:3,w:{base:32,dmg:1.65,cull:0,cc:.6,cd:2.2,sc:.6,imm:1,el:{viral:1.2,heat:.9},bon:{viral:1.2,heat:.9},as:12*1.6,rng:18}},
 '하운드 + 제이드 스타즈 (은신 없음)':hound(2.85,{jcr:1.54,vital:1}),
 '스니카 (근접 공격 필요)':{cont:1,gem:1,corr:1,fb:3,strip:1,dur:.9,str:2.47,og:0,clones:3,w:beast(hs,st(.8,1.5,6.35)(),BASE.sunika)},
};
module.exports={V};
if(require.main===module){const ks=Object.keys(V),[a,b]=(process.argv[2]||'0-99').split('-').map(Number),SD=+(process.env.SD||8);
 for(const k of ks.slice(a,b+1)){const B={gap:2,spd:6,...V[k]};const f=l=>score(B,l,{seeds:SD,maxT:120});const x=f(150),y=f(300);let z=0;for(let i=1;i<=SD;i++)z+=Math.log(sim(B,'infested',155,i*31,{single:1,custom:babau(155),og:1,maxT:300}).all);
  const c=B.w;console.log(k.padEnd(30),`클로 상태 ${(c.sc*100).toFixed(1)}% 치확 ${(c.cc*100).toFixed(0)}% | 절반 ${Math.sqrt(x.half*y.half).toFixed(2)} 전멸 ${Math.sqrt(x.all*y.all).toFixed(2)} | 바바우 ${Math.exp(z/SD).toFixed(2)}`);}}
