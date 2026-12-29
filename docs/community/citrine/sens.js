const g=require('./go.js');const {T,now,best,sw,E0,E1,torid,P,build}=g;const {claw,run}=require('./sim.js');
const lv=250;const fin=sw(best,'syn','cull');
console.log('확정 후보 = 헌터 시너지 자리에 컬 더 위크');
for(const [n,e] of [['기본',{}],['젬 상태이상 안 셈',{gem:0}],['공격 초당 2회',{rate:2}],['공격 초당 0.5회',{rate:.5}]]){
 const e1={...E1,...e},e0={...E0,...e};const A=T(now,e0,lv),F=T(fin,e1,lv);console.log('##',n);P('지금',A,F);P('확정',F);P('커뮤니티(시너지+라돈)',T(best,e1,lv),F);P('시너지+컬(라돈 뺌)',T(sw(best,'radon','cull'),e1,lv),F);
 P('버닝',T(sw(fin,'shock','burn'),e1,lv),F);P('셉시스',T(sw(fin,'shock','seps'),e1,lv),F);
 for(const k of ['bite','prec','maul','imm','over','cull','radon'])P(k+'→쇼크 칼라',T(sw(fin,k,'collar'),e1,lv),F);
 P('분신 3',T(fin,{...e1,clones:3},lv),F);P('탠덤 12',T(fin,{...e1,tandem:3.6},lv),F);P('탠덤 6',T(fin,{...e1,tandem:1.8},lv),F);P('비셔스 없음',T(fin,{...e1,strip:0},lv),F);
 P('세도',T(fin,{...e1,psc:.02*(1.8+2.58),pcc:.24},lv),F);P('로어 없음',T(fin,{...e1,roar:0},lv),F);P('래스 없음',T(fin,{...e1,wrath:0},lv),F);P('둘 다 없음',T(fin,{...e1,wrath:0,roar:0},lv),F);P('위력 159',T(fin,{...e1,...torid(1.59),roar:.3*1.59},lv),F);P('서바이버즈',T(fin,{...e1,psc:.38*(5.1+2.58)},lv),F);
}
// 모멘터스 본드: 무작위 원소 +120%
const F=T(fin,E1,lv);const facs=g.facs;let gs=[];
for(const el of ['heat','tox','elec','cold','viral','rad','mag']){const b=build(fin);b.el={...b.el};b.el[el]=(b.el[el]||0)+1.2;const c=claw(b,E1);const r=facs.map(([f,t])=>run(c,E1,f,t,lv,{N:10,maxT:900,dt:.05}));const gm=k=>Math.exp(r.reduce((a,x)=>a+Math.log(x[k]),0)/r.length);gs.push([el,(F.first/gm('first')).toFixed(2),(F.all/gm('all')).toFixed(2)]);}
console.log('모멘터스(빠름 배수)',gs.map(x=>x.join(' ')).join(' | '));
// 노리쉬가 동반자에 적용된다고 가정
for(const s of [1.59,2.58]){const b=build(fin);b.el={...b.el,viral:.45*s};const e={...E1,roar:0,...torid(s)};const c=claw(b,e);const r=facs.map(([f,t])=>run(c,e,f,t,lv,{N:10,maxT:900,dt:.05}));const gm=k=>Math.exp(r.reduce((a,x)=>a+Math.log(x[k]),0)/r.length);console.log('노리쉬 가정 위력',s,'느림',(gm('first')/F.first).toFixed(2),(gm('all')/F.all).toFixed(2));}
// 한 타
const c=claw(build(fin),E1),c0=claw(build(now),E0);const n1=4+1.0;
const per=(c,n,F)=>{const base=350*(1+c.dmg+c.cull*n);return {직격:Math.round(base*c.tot*c.crit*c.F),중첩:c.sc.toFixed(2),전기틱:Math.round(.5*(1+(c.el.elec||0))*base*c.crit*c.F**2*c.imm),화염틱:Math.round(.5*(1+(c.el.heat||0))*base*c.crit*c.F**2*c.imm),CC:c.cc.toFixed(2),화면합:Math.round(350*(1+c.dmg)*c.tot)};};
console.log('지금',per(c0,4),'확정',per(c,4));
