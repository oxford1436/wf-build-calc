// 녹색 샤드(부식 최대 중첩 +3) 비교: 젬 광선의 독 → 아콘 컨티뉴어티 부식을 넣은 단순 모델. 사용: node corr.js
// 물린 적에게 젬이 초당 r중첩(8초 유지), 비셔스 본드 한 입 15%(기본 방어력 기준 합연산), 화염 50%와 부식은 곱연산
const {T,E0,build}=require('./go.js');const {claw,eng}=require('./sim.js');
const F=['bite','prec','over','shock','maul','imm','cull','radon'];const c0=build(F);
const env=s=>({...E0,psc:0.57*(1+4.1+s),pcc:.15*4.5,roar:.3*s,wrath:.75});
function ttk(str,cap,lv,mult,r,bite=1,vic=1,arMul=1){ // 방어력 있는 적 한 명: 직격 + 베기(방어 무시) · 전기 · 방사능
  const c=claw(c0,env(str)),st=eng.enemyStats('grineer','heavy',lv,true);let hp=st.hp*mult,t=0;const dt=.005,ar=st.ar*arMul,L=c.dur;
  const q=[];let dS=0,dE=0,strip=0,maxN=0;
  while(t<600){const n=Math.min(cap,r*Math.min(t,8));maxN=Math.max(maxN,n);const corr=n<=0?0:Math.min(1,n<1?.26*n:.2+.06*n);
    const heat=r>0&&t>1?.5:1,a=ar*Math.max(0,1-strip)*(1-corr)*heat,dm=1-.9*Math.sqrt(a/2700);
    const base=350*(1+c.dmg+c.cull*4)*c.crit*c.F,w=dt*bite;
    let d=base*c.tot*w*dm;const p=c.sc*w/c.tot;const s=p*.35*base*c.F*c.imm,e=p*c.el.elec*.5*(1+c.el.elec)*base*c.F*c.imm;
    q.push([t+L,s,e]);dS+=s;dE+=e;while(q.length&&q[0][0]<=t){dS-=q[0][1];dE-=q[0][2];q.shift();}
    d+=dS*dt+dE*dt*dm;hp-=d;if(vic)strip+=.15*w;t+=dt;if(hp<=0)break;}
  return {t,maxN};}
module.exports={ttk};
if(require.main===module)for(const r of [2.5,1])for(const [n,lv,m] of [['중무장 250',250,1],['중무장 1000',1000,1],['중무장 3000',3000,1],['체력 20배 250',250,20],['체력 100배 250',250,100],['체력 1000배 250',250,1000]]){
 const A=ttk(3.18,10,lv,m,r),B=ttk(3.03,13,lv,m,r),C=ttk(2.88,16,lv,m,r),D=ttk(3.18,10,lv,m,r,1,0),E=ttk(3.03,13,lv,m,r,1,0);
 console.log('부식 초당',r,n.padEnd(14),'적색4 '+A.t.toFixed(2)+'초(최대 '+A.maxN.toFixed(1)+'중첩)','적색3+녹색1 '+(A.t/B.t).toFixed(3)+'배','적색2+녹색2 '+(A.t/C.t).toFixed(3)+'배','| 비셔스 본드 없으면 '+D.t.toFixed(2)+'초, 녹색1 '+(D.t/E.t).toFixed(3)+'배');}
