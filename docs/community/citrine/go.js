const {claw,run,eng}=require('./sim.js');
const STR=2.58, STR0=1.59;
const cedo0={psc:0.02*1.8+0.02*STR0,pcc:0.24};            // 화면: 메카 오버드라이브가 더한 값 2.2% → 세도 3.6%
const torid=s=>({psc:0.57*(1+4.1+s),pcc:0.15*4.5});
const M={
 bite:{cc:3.3,cd:2.2},prec:{dmg:3.85},maul:{dmg:3.3},imm:{imm:.5},over:{over:1,dur:.9},syn:{synergy:1},radon:{rad:.6,cd:.8},
 shock:{conv:'elec',elec:3.3,sc:3.3},burn:{conv:'heat',heat:3.3,sc:3.3},seps:{conv:'tox',tox:3.3,sc:3.3},
 collar:{elec:.6,sc:.6},flame:{heat:.6,sc:.6},frost:{cold:.6,sc:.6},venom:{tox:.6,sc:.6},magc:{mag:.6,dur:.4},cull:{cull:.6},chill:{conv:'cold',cold:3.3,sc:3.3},tau:{tau:.9},caus:{corr:.6,as:.1}};
function build(list){const b={dmg:0,cc:0,cd:0,sc:0,imm:0,dur:0,cull:0,as:0,el:{}};let conv=null;const p={heat:0,cold:0,elec:0,tox:0};
 for(const k of list){const m=M[k];for(const s in m){if(s==='conv')conv=m[s];else if(s in p)p[s]+=m[s];else if(s==='rad'||s==='mag'||s==='tau'||s==='corr')b.el[s]=(b.el[s]||0)+m[s];else if(s==='over'||s==='synergy')b[s]=1;else b[s]+=m[s];}}
 if(conv){b.el[conv]=p.heat+p.cold+p.elec+p.tox;}else{ if(p.cold&&p.tox){b.el.viral=p.cold+p.tox;p.cold=p.tox=0;} for(const k in p)if(p[k])b.el[k]=p[k];}
 if(b.el.tau&&list.includes('prec')){b.el.rend=b.el.tau+1;delete b.el.tau;b.rend=1;}
 return b;}
const now=['bite','magc','radon','frost','venom','flame','cull','over'];
const best=['bite','prec','maul','imm','over','syn','radon','shock'];
const sw=(l,a,b)=>l.map(x=>x===a?b:x);
const E0={...cedo0,rate:1,gem:1,clones:0},E1={...torid(STR),wrath:.75,roar:.3*STR,rate:1,gem:1,clones:0,strip:1};
const facs=[['grineer','heavy'],['corrupted','heavy'],['corpus','heavy'],['infested','heavy'],['grineer','light'],['corpus','light']];
const o={N:10,maxT:+(process.env.MT||900),dt:+(process.env.DT||0.05)};
const T=(list,env,lvl=150)=>{const c=claw(build(list),env);const r=facs.map(([f,t])=>run(c,env,f,t,lvl,o));const g=k=>Math.exp(r.reduce((a,x)=>a+Math.log(Math.max(.1,x[k])),0)/r.length);return{c,first:g('first'),all:g('all'),rend:r.reduce((a,x)=>a+x.rend,0)/r.length,r};};
const P=(n,x,b)=>console.log(n.padEnd(34),'CC',(x.c.cc*100).toFixed(0)+'%','CD',x.c.cd.toFixed(1),'SC',(x.c.sc*100).toFixed(0)+'%','첫 처치',x.first.toFixed(1),'10명',x.all.toFixed(1),b?('느림 ×'+(x.first/b.first).toFixed(2)+' / ×'+(x.all/b.all).toFixed(2)):'');
if(require.main===module){
for(const lvl of [+(process.env.LV||150)]){
 const A=T(now,E0,lvl),B=T(best,E1,lvl);P('지금',A);P('추천',B);
 console.log(facs.map((f,i)=>f.join('/')+' '+A.r[i].first.toFixed(1)+'→'+B.r[i].first.toFixed(1)+' | 10명 '+A.r[i].all.toFixed(1)+'→'+B.r[i].all.toFixed(1)).join('\n'));
 console.log('--- 추천에서 한 칸/하나씩 되돌리기');
 P('클로만 지금 것',T(now,E1,lvl),B);P('주무기만 세도',T(best,{...E1,...cedo0,psc:.02*(1.8+STR)},lvl),B);
 P('로어 없음',T(best,{...E1,roar:0},lvl),B);P('서머너스 래스 없음',T(best,{...E1,wrath:0},lvl),B);P('둘 다 없음',T(best,{...E1,wrath:0,roar:0},lvl),B);P('비셔스 본드 없음',T(best,{...E1,strip:0},lvl),B);
 P('위력 159',T(best,{...E1,...torid(STR0),roar:.3*STR0},lvl),B);P('위력 214',T(best,{...E1,...torid(2.14),roar:.3*2.14},lvl),B);
 P('분신 3',T(best,{...E1,clones:3},lvl),B);P('탠덤 12배',T(best,{...E1,tandem:3.6},lvl),B);
 console.log('--- 클로 한 칸 교체');
 P('쇼킹→버닝',T(sw(best,'shock','burn'),E1,lvl),B);P('쇼킹→셉시스',T(sw(best,'shock','seps'),E1,lvl),B);
 for(const s of ['radon','syn','imm','maul','prec','bite','over'])for(const n of ['collar','cull','flame'].concat(s==='radon'?['magc']:[]))P(s+'→'+n,T(sw(best,s,n),E1,lvl),B);
 console.log('--- 지금에서 하나만 바꾸기');
 P('지금 + 토리드',T(now,{...E0,...torid(STR0)},lvl),A);P('지금 + 래스+로어',T(now,{...E0,wrath:.75,roar:.3*STR0},lvl),A);P('지금, 클로만 추천',T(best,E0,lvl),A);
 console.log('--- 주무기');
 for(const [n,b,c,s] of [['패리스',.7,.3*4.5,4.1],['콤',.75,.11*3,3.3],['코다 스포로트릭스',.55,.05*4.5,4.1],['쿠바 오그리스',.47,.09*4.5,4.1],['토리드 서바이버즈',.38,.30*4.5,4.1],['드레드',.44,.5*4.5,4.1]])P(n,T(best,{...E1,psc:b*(1+s+STR),pcc:c},lvl),B);
}}
module.exports={T,build,now,best,sw,E0,E1,torid,facs,P};
