// 휴라스 클로 세팅 비교 (강철의 길, 상대값). 적 수치는 계산기 엔진의 enemyStats 사용
const path=require('path');const root=path.resolve(__dirname,'../../..');
global.window=global;global.self=global;
const E=require(path.join(root,'src/engine.js'));const eng=global.WFEngine||E;
const facMul=(f,T)=>({grineer:{impact:1.5,corr:1.5},corpus:{punct:1.5,mag:1.5},infested:{slash:1.5,heat:1.5},corrupted:{punct:1.5,viral:1.5,rad:.5},murmur:{elec:1.5,rad:1.5,viral:.5}}[f][T]||1);
const DOTS=['slash','elec','heat','tox'];
function claw(b,env){ // b: 모드 합계
  const el={...b.el}; // 이미 변환된 최종 원소 비율(기본 피해 대비)
  const E=Object.values(el).reduce((a,x)=>a+x,0)-(b.rend?1:0);
  const cc=0.2*(1+(b.cc||0))+(b.synergy?0.3*env.pcc:0);
  const cd=3.5*(1+(b.cd||0));
  const crit=1+cc*(cd-1);
  const sc=0.05*(1+(b.sc||0))+(b.over?0.6*env.psc:0);
  const F=1+(env.wrath||0)+(env.roar||0);
  return {el,E,cc,cd,crit,sc,F,rend:!!b.rend,dmg:b.dmg||0,cull:b.cull||0,imm:1+(b.imm||0),dur:6*(1+(b.dur||0)),tot:1+E,as:1+(b.as||0)};
}
function run(c,env,fac,tier,lvl,o){
  // 중첩은 종류별로 1초 단위 만료 칸에 모아 계산 (기대값)
  const N=o.N, near=2, st=eng.enemyStats(fac,tier,lvl,true), dt=o.dt||0.2, maxT=o.maxT||600, D=Math.ceil(c.dur)+maxT+3;
  const KS=['slash','elec','heat','tox','viral','rad','mag','cold','corr','tau','rend'];
  const en=[];for(let i=0;i<N;i++){const e={hp:st.hp,sh:st.sh,ar:st.ar,strip:0,alive:true,hit:false,n:{},d:{},bn:{},bd:{}};for(const k of KS){e.n[k]=0;e.d[k]=0;e.bn[k]=new Float64Array(D);e.bd[k]=new Float64Array(D);}en.push(e);}
  let t=0,sec=0,rendSum=0;const tDead=[];const L=Math.round(c.dur);
  const add=(e,k,n,nt)=>{e.n[k]+=n;e.d[k]+=nt;const b=sec+L;e.bn[k][b]+=n;e.bd[k][b]+=nt;};
  const types=e=>{let n=0;for(const k of KS)n+=(env.gem&&e.hit&&(k==='heat'||k==='cold'||k==='elec'||k==='tox'))?1:1-Math.exp(-e.n[k]);return n;};
  const arm=e=>{let a=e.ar*Math.max(0,1-e.strip);if(a<=0)return 1;if(e.n.heat>=0.5)a*=0.5;if(e.n.corr>0)a*=1-(e.n.corr<1?0.2*e.n.corr:Math.min(0.8,0.2+0.06*(e.n.corr-1)));return 1-0.9*Math.sqrt(a/2700);};
  const vir=e=>{const n=Math.min(10,e.n.viral);return n<=0?1:n<1?1+n:2+0.25*(n-1);};
  const hit=(e,dmg,k,trueDmg)=>{ if(!e.alive)return; let x=dmg*facMul(fac,k);
    if(e.sh>0&&k!=='tox'){ if(x<=e.sh){e.sh-=x;return;} x=(x-e.sh)*(fac==='corpus'?0.05:1); e.sh=0; }
    e.hp-=x*(trueDmg?1:arm(e))*vir(e); };
  const attack=(e,rate)=>{ const n=types(e); e.hit=true;
    const base=350*(1+c.dmg+c.cull*n)*(1+(env.tandem||0)), Mx=c.crit*c.F*rate;
    if(!c.rend)hit(e,base*Mx,'slash');for(const k in c.el)hit(e,base*c.el[k]*Mx,k);
    if(env.strip)for(const g of (env.spread?en:[e]))if(g.alive)g.strip=Math.min(1,g.strip+0.15*rate);
    const p=c.sc*rate*(1+0.1*Math.min(10,e.n.tau)),W=c.rend?{...c.el}:{slash:1,...c.el};
    for(const k in W){const q=p*W[k]/c.tot;if(q<=0)continue;const dot=DOTS.includes(k);
      add(e,k,q,dot?q*(k==='slash'?0.35:0.5*(1+(c.el[k]||0)))*base*c.crit*c.F*c.F*c.imm:0);}
  };
  let left=N;
  while(t<maxT&&left){
    const al=en.filter(e=>e.alive);
    attack(al[0],dt*env.rate*c.as);
    for(let k=1;k<=(env.clones||0);k++)attack(al[k%al.length],dt*env.rate*c.as);
    for(let i=0;i<N;i++){const e=en[i];if(!e.alive)continue;
      if(e.d.slash)hit(e,e.d.slash*dt,'slash',true);
      if(e.d.elec){const q=e.d.elec*dt;hit(e,q,'elec');let m=0;for(let j=1;j<=N&&m<near;j++){const g=en[(i+j)%N];if(g.alive&&g!==e){hit(g,q,'elec');m++;}}}
      if(e.d.heat)hit(e,e.d.heat*dt,'heat');if(e.d.tox)hit(e,e.d.tox*dt,'tox');}
    for(const e of en)if(e.alive&&e.hp<=0){e.alive=false;left--;tDead.push(t+dt);rendSum+=Math.min(10,e.n.rend);
      for(const k of KS)if(e.n[k]>0)for(const g of en)if(g.alive)add(g,k,e.n[k]*0.5*(env.cs||1),e.d[k]*0.25*(env.cs||1));}
    t+=dt;const s2=Math.floor(t+1e-9);
    if(s2>sec){sec=s2;for(const e of en)if(e.alive)for(const k of KS){e.n[k]=Math.max(0,e.n[k]-e.bn[k][sec]);e.d[k]=Math.max(0,e.d[k]-e.bd[k][sec]);}}
  }
  while(tDead.length<N)tDead.push(maxT);
  return {first:tDead[0],all:tDead[N-1],rend:rendSum/N};
}
module.exports={claw,run,eng};
