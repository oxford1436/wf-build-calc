/* 설치 순서대로 따라갈 때 단계별 위력·모트·체력 (2026-12-24 19:56 질문)
   무기고 427(벨리코스 제외) · 그로잉 파워 25 켜짐 · 벨리코스 = round(최대 체력 ÷ 250 × 6)%, 최대 72 (위키 Arcane Bellicose)
   모트 값은 설치한 순간의 위력으로 고정, 더 강한 모트가 적용됨 (위키 Reservoirs) */
const ARS=427,GP=25,HP=370,SLING=40,EC=50;
const H=v=>HP+3*v, bell=h=>Math.min(72,Math.round(h/250*6));
function run(arb,gp=GP){
  const out=[];let vit=0,haste=0,molt=0,bb=0,ex=0;
  const S=()=>ARS+gp+molt+bell(H(vit))+bb+ex;
  const log=t=>out.push({t,S:+S().toFixed(1),bell:bell(H(vit)),bb:+bb.toFixed(1),vit:+vit.toFixed(1),hp:Math.round(H(vit)),heal:+(vit*.3).toFixed(0),haste:+haste.toFixed(1),fr:+(haste*.3).toFixed(0),ms:+(haste*.2).toFixed(0)});
  const shroom=()=>{bb=0;const b=Math.min(100,.2*S());bb=b;log('버섯');if(arb){bb=2*b;log('아르뷰셉');}};
  const install=()=>{ex=SLING+EC;log('오브');vit=Math.max(vit,S());ex=SLING;log('바이탈리티 설치');ex=SLING+EC;log('오브2');haste=Math.max(haste,S());ex=SLING;log('헤이스트 설치');};
  log('시작');
  vit=S();log('1 바이탈리티');haste=S();log('1 헤이스트');
  shroom();ex=SLING;log('3 슬링');install();
  ex=0;log('슬링 끝(버섯 옆)');bb=0;log('버섯 밖');
  molt=60;log('5 250처치(버섯 밖)');shroom();ex=SLING;log('5-3 슬링');install();
  ex=0;log('5 끝 버섯 옆');bb=0;log('5 끝 버섯 밖');
  return out;
}
module.exports={run};
if(require.main===module)for(const a of [1,0]){console.log(a?'== 아르뷰셉':'== 버섯만');for(const r of run(a))console.log(Object.values(r).join(' | '));}
