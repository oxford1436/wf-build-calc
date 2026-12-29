// 페이지에 싣는 배수: 최종 세팅(위력 274, 비셔스 본드 없음) 기준, 레벨 150·300 평균
const {mk,best,babau}=require('./swap2.js');const {score,sim,facs}=require('./crowd.js');const {V,BASE,cedo}=require('./comp.js');const {torid,sw,now}=require('./go.js');
const SD=+(process.env.SD||10),F=(o={})=>mk({str:2.74,...o,x:{strip:0,...o.x}});
const val=B=>{let c=0,a=0;for(const l of [150,300]){const r=score(B,l,{seeds:SD});c+=Math.log(r.half*r.all)/2;a+=Math.log(r.all);}let b=0;for(let i=1;i<=8;i++)b+=Math.log(sim(B,'infested',155,i*31,{single:1,custom:babau(155),og:1,maxT:300}).all);return[Math.exp(c/2),Math.exp(b/8),Math.exp(a/2)];};
const W=(s,o={})=>({...o,str:s});
const L={a:[['세도 프라임',F({prim:cedo(2.74)})],['로어 없음(노리쉬)',F({x:{roar:0}})],['블라인드 레이지(318)',F({str:3.18})],['샤드 없음(214)',F({str:2.14})],['적색 5(289)',F({str:2.89})],['비셔스 본드',F({x:{strip:1}})],['제이드 3',F({x:{roar:0,jade:1,jsc:2.74}})],['제이드 44',F({x:{roar:0,jade:1,jsc:44}})],['래스 없음',F({x:{wrath:0}})]],
 b:[['버닝',F({list:sw(best,'shock','burn')})],['헌터 시너지',F({list:sw(best,'cull','syn')})],['컨테이저스 없음',F({x:{cont:0}})],['분신 없음',F({x:{clones:0}})],['젬 꺼짐',F({x:{gem:0}})],['젬·로어·1번 꺼짐',F({x:{gem:0,roar:0,fb:0}})],['예전 클로(12-29 화면)',F({list:now})],
  ['스니카',F({base:BASE.sunika,x:{og:15}})],['하운드 로어+사격',{...V['하운드 + 로어 + 사격'],gap:2,spd:6}],['하운드 제이드 44+사격',{...V['하운드 + 제이드 + 사격'],jsc:44,gap:2,spd:6}],['모아 로어',{...V['모아 + 로어'],gap:2,spd:6}]]};
const b0=val(F());console.log('최종',b0.map(x=>x.toFixed(2)).join(' '));
for(const [n,B] of L[process.argv[2]||'a']){const v=val(B);console.log(n.padEnd(22),'무리 ×'+(v[0]/b0[0]).toFixed(2),'바바우 ×'+(v[1]/b0[1]).toFixed(2),'| 전부',v[2].toFixed(1),'바바우',v[1].toFixed(1));}
