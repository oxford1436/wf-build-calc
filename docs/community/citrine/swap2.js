// 새 모델(crowd.js)에서 휴라스 세팅을 한 칸씩 바꿔 본 값. 무리(절반·전부)와 오버가드 중장갑 한 명을 함께 봄
const {score,sim,beast,facs}=require('./crowd.js');const {V,BASE,cedo,S}=require('./comp.js');const {best:old,torid,sw}=require('./go.js');
const best=sw(old,'syn','cull');  // 페이지에 올린 클로 (헌터 시너지 대신 컬 더 위크)
const SD=+(process.env.SD||8),LV=+(process.env.LV||200),A={gap:2,spd:6};
const babau=l=>({hp:10000*(1+36*Math.sqrt(5)/5*Math.pow(l-1,.72))*2.5,sh:500*(1+2*Math.pow(l-1,.76))*2.5,ar:0});
const mk=(o={})=>{const s=o.str||S,P=o.prim||torid(s);return{cont:1,gem:1,corr:1,fb:3,str:s,wrath:.75,roar:.3*s,strip:1,og:3,dur:.9,clones:3,...A,...o.x,w:beast(o.list||best,P,o.base||BASE.huras)};};
const val=(B)=>{const c=score(B,LV,{seeds:SD});let g=0,n=0;for(const f of facs)for(let i=1;i<=3;i++){g+=Math.log(sim(B,f,LV,i*31,{single:1,og:1,maxT:300}).all);n++;}let b=0;for(let i=1;i<=3;i++)b+=Math.log(sim(B,'infested',155,i*31,{single:1,custom:babau(155),og:1,maxT:300}).all);return{h:c.half,a:c.all,s:Math.exp(g/n),b:Math.exp(b/3)};};
const B0=val(mk());const P=(n,o)=>{const v=val(mk(o));console.log(n.padEnd(30),`무리 절반 ${v.h.toFixed(2)} 전부 ${v.a.toFixed(2)} (×${Math.sqrt(v.h/B0.h*v.a/B0.a).toFixed(2)}) | 엑시무스 한 명 ${v.s.toFixed(2)} (×${(v.s/B0.s).toFixed(2)}) | 바바우 ${v.b.toFixed(2)}`);};
module.exports={mk,val,P,B0,best,babau};
if(require.main===module){const w=process.argv[2]||'claw';P('기준',{});
 if(w==='claw'){P('쇼킹→버닝',{list:sw(best,'shock','burn')});P('쇼킹→셉시스',{list:sw(best,'shock','seps')});
  for(const s of ['radon','cull','imm','maul','prec','bite','over'])for(const n of ['syn','collar','frost'])P(s+'→'+n,{list:sw(best,s,n)});}
 if(w==='frame'){for(const [n,s] of [['위력 219 (블라인드 레이지 없음)',2.19],['위력 273 (트랜지언트 포티튜드)',2.73],['위력 258 (샤드 없이)',2.58],['위력 373 (둘 다)',3.73]])P(n,{str:s});
  P('로어 → 제이드 3중첩',{x:{roar:0,jade:1,jsc:S}});P('로어 → 제이드 44중첩',{x:{roar:0,jade:1,jsc:44}});P('로어 없음',{x:{roar:0}});P('서머너스 래스 없음',{x:{wrath:0}});P('비셔스 본드 없음',{x:{strip:0}});P('컨테이저스 본드 없음',{x:{cont:0}});P('분신 없음',{x:{clones:0}});P('젬 꺼짐',{x:{gem:0}});P('젬·로어 꺼짐',{x:{gem:0,roar:0}});P('1번 안 씀',{x:{fb:0}});P('어쌔신 포스처 없음',{x:{og:0}});P('세도',{prim:cedo(S)});}
 if(w==='breed')for(const [n,d,cc,cd,sc,og,no] of [['락사',250,.075,2.5,.2],['사하사',300,.1,3,.05],['스니카',550,.075,3.5,.075,15],['체사',275,.15,1.5,.15],['헬민스 차저',250,.075,2.5,.25,3,1],['팬저 불파파일라',90,.25,2,.125]])P(n,{base:{d,cc,cd,sc},list:no?sw(best,'over','collar'):best,x:{og:og||3}});
}
if(require.main===module&&process.argv[2]==='final'){ // 최종 세팅: 위력 274, 클로는 페이지 것
 const F={str:2.74};const show=(n,o)=>P(n,o);show('최종 (위력 274)',F);show('최종, 비셔스 → 팩 리더',{...F,x:{strip:0}});show('시험한 상태(세도)',{prim:cedo(S)});
 show('최종, 젬 꺼짐',{...F,x:{strip:0,gem:0}});show('최종, 젬·로어·1번 꺼짐',{...F,x:{strip:0,gem:0,roar:0,fb:0}});show('최종, 제이드 3',{...F,x:{strip:0,roar:0,jade:1,jsc:2.74}});show('최종, 제이드 44',{...F,x:{strip:0,roar:0,jade:1,jsc:44}});show('최종, 래스 없음',{...F,x:{strip:0,wrath:0}});
 show('느린 휴라스 3초·5m',{...F,x:{strip:0,gap:3,spd:5}});show('느린 휴라스, 세도',{prim:cedo(S),x:{gap:3,spd:5}});}
