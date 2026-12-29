// 동반자 후보 비교 (강철의 길, 20명 무리)
const {score,sim,beast}=require('./crowd.js');const {now,best,torid,sw}=require('./go.js');
const BASE={huras:{d:350,cc:.2,cd:3.5,sc:.05},sunika:{d:550,cc:.075,cd:3.5,sc:.075},medjay:{d:350,cc:.1,cd:3,sc:.2},raksa:{d:250,cc:.075,cd:2.5,sc:.2}};
const cedo=s=>({psc:.02*(1.8+s),pcc:.24});
const ak=(m)=>({base:300,dmg:m.dmg||0,cull:0,co:0,cc:.1*(1+(m.cc||0)),cd:3*(1+(m.cd||0)),sc:.15*(1+(m.sc||0)),imm:1+(m.imm||0),el:{punct:.5,slash:.5,...m.el},bon:m.el,as:1});
// 아카텐: 프레셔 포인트 계열 대신 컨디션 오버로드(기본 피해에 더해짐 → cull 자리)
const akA={...ak({cc:1.2,cd:.9,sc:2.4,el:{viral:1.2,heat:1.5}}),cull:.8};
const akB={...ak({dmg:1.65,cc:1.2,cd:.9,sc:1.2,el:{viral:1.2,heat:.9}}),cull:.8};   // 프라임드 프레셔 포인트 + 컨디션 오버로드
// 모아 + 버글라스 프라임 (라이플 모드): 서레이션 · 스플릿 체임버 · 60/60 3장 · 화염 90%
const moa={base:32,dmg:1.65,cull:0,cc:.14,cd:2.2,sc:.36*(1+1.8),imm:1,el:{cold:1,tox:.6,elec:.6,heat:1.5},bon:{tox:.6,elec:.6,heat:1.5},as:12*1.9,rng:18};
const S=3.18,J=2.43;
const hb={cont:1,gem:1,corr:1,fb:3};
const V={
 '휴라스 + 세도 (시험한 상태)':{...hb,str:S,wrath:.75,roar:.3*S,strip:1,og:3,w:beast(best,cedo(S),BASE.huras),dur:.9,clones:3},
 '휴라스 + 토리드 + 로어':{...hb,str:S,wrath:.75,roar:.3*S,strip:1,og:3,w:beast(best,torid(S),BASE.huras),dur:.9,clones:3},
 '휴라스 + 토리드 + 로어, 버닝':{...hb,str:S,wrath:.75,roar:.3*S,strip:1,og:3,w:beast(sw(best,'shock','burn'),torid(S),BASE.huras),dur:.9,clones:3},
 '휴라스 + 토리드 + 제이드, 버닝':{...hb,str:S,wrath:.75,jade:1,jsc:S,strip:1,og:3,w:beast(sw(best,'shock','burn'),torid(S),BASE.huras),dur:.9,clones:3},
 '스니카 + 토리드 + 로어':{...hb,str:S,wrath:.75,roar:.3*S,strip:1,og:15,w:beast(best,torid(S),BASE.sunika),dur:.9,clones:3},
 '메자이 + 토리드 + 로어':{...hb,str:S,wrath:.75,roar:.3*S,strip:1,og:3,w:beast(best,torid(S),BASE.medjay),dur:.9,clones:3},
 '모아 + 로어':{...hb,str:S,wrath:.75,roar:.3*S,w:moa},
 '모아 + 제이드 + 사격':{...hb,str:S,wrath:.75,jade:1,jsc:S,w:moa,gun:1},
 '하운드 + 로어, 물기 강화':{...hb,str:S,wrath:.75,roar:.3*S,spark:1,mani:1,w:akB},
 '하운드 + 제이드 + 사격, 상태이상 44중첩':{...hb,str:S,wrath:.75,jade:1,jsc:44,spark:1,mani:1,w:akA,gun:1},
 '하운드 + 로어':{...hb,str:S,wrath:.75,roar:.3*S,spark:1,mani:1,w:akA},
 '하운드 + 제이드':{...hb,str:S,wrath:.75,jade:1,jsc:S,spark:1,mani:1,w:akA},
 '하운드 + 제이드, 1번 안 씀':{...hb,fb:0,str:S,wrath:.75,jade:1,jsc:S,spark:1,mani:1,w:akA},
 '하운드 + 제이드 + 사격':{...hb,str:S,wrath:.75,jade:1,jsc:S,spark:1,mani:1,w:akA,gun:1},
 '하운드 + 로어 + 사격':{...hb,str:S,wrath:.75,roar:.3*S,spark:1,mani:1,w:akA,gun:1},
 '하운드 + 제이드 (커뮤니티: 위력 243, 래스 없음)':{...hb,str:J,jade:1,jsc:J,vital:1,spark:1,mani:1,w:akA,gun:1},
};
module.exports={V,hb,akA,ak,BASE,cedo,S,J};
if(require.main===module){const lv=(process.env.LV||'150,250').split(',').map(Number);
 for(const n in V){let s=n.padEnd(38);for(const l of lv){const r=score({...V[n],gap:+(process.env.GAP||1),spd:+(process.env.SPD||8)},l,{seeds:+(process.env.SD||4)});s+=` | Lv${l} 첫 ${r.first.toFixed(1)} 절반 ${r.half.toFixed(1)} 전부 ${r.all.toFixed(1)}`;}console.log(s);}}
