// 동반자 비교: 20명 무리(경장갑 12 · 중장갑 6 · 오버가드 엑시무스 2)를 다 잡는 시간. 난수 시뮬레이션.
// 컨테이저스 본드는 위키 계산식(지속 피해 종류별 평균의 합 × 동반자 진영 보너스)으로 다시 넣음 — sim.js는 이 연쇄가 빠져 있었음
const {claw,eng}=require('./sim.js');const {build}=require('./go.js');
const facMul=(f,T)=>({grineer:{impact:1.5,corr:1.5},corpus:{punct:1.5,mag:1.5},infested:{slash:1.5,heat:1.5},corrupted:{punct:1.5,viral:1.5,rad:.5},murmur:{elec:1.5,rad:1.5,viral:.5}}[f]||{})[T]||1;
// 오버가드 (src/engine.js overguardAt 과 같은 식)
const ogAt=l=>{const d=Math.max(0,l-1),a=1+.0015*d**4,b=1+260*d**.9;if(d<45)return 12*a;if(d>50)return 12*b;const t=(d-45)/5,s=3*t*t-2*t**3;return 12*(a*(1-s)+b*s);};
const DM={slash:.35,heat:.5,elec:.5,tox:.5,gas:.5},DT=Object.keys(DM);
const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
function sim(B,fac,lvl,seed,o={}){
 const R=rng(seed),dt=.1,maxT=o.maxT||180,Fc=1+(B.wrath||0)+(B.roar||0),Fp=1+(B.roar||0),str=B.str;
 const n=x=>Math.floor(x)+(R()<x-Math.floor(x)?1:0);
 const cl=[[-10,6],[9,8],[2,-11]],en=[];
 const comp=o.single?[['heavy',0]]:[...Array(12).fill(['light',0]),...Array(6).fill(['heavy',0]),...Array(2).fill(['heavy',1])];
 comp.forEach(([tier,ex],i)=>{const s=o.custom||eng.enemyStats(fac,tier,lvl,true),c=cl[i%3],a=R()*6.283,r=5*Math.sqrt(R());
  en.push({x:c[0]+r*Math.cos(a),y:c[1]+r*Math.sin(a),hp:s.hp,sh:s.sh,ar:s.ar,og:(ex||o.og)?ogAt(lvl)*(s.ogm||1):0,strip:0,a:1,st:[],own:null,sc:{}});});
 const L=6*(1+(B.dur||0)),Lg=6*(1+str);let t=0,left=en.length,first=0;const dead=[];
 const D=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 // 상태이상 묶음: {k,n,m(기본 피해),w(0 동반자,1 시트린),e(끝나는 시각),b(종류별 배율)}
 const put=(e,k,c,m,w,len,el)=>{if(c<=0||!e.a)return;if(k==='heat'){if(!e.st.some(s=>s.k==='heat'))e.own=w;else for(const s of e.st)if(s.k==='heat')s.e=Math.max(s.e,t+len);w=e.own;}e.st.push({k,n:c,m,w,e:t+len,b:el||1});};
 const cnt=(e,k)=>{let q=0;for(const s of e.st)if(s.k===k)q+=s.n;return q;};
 const types=e=>new Set(e.st.map(s=>s.k)).size;
 const arm=e=>{let a=e.ar*Math.max(0,1-e.strip);if(a<=0)return 1;if(e.h)a*=.5;const c=Math.min(10,cnt(e,'corr'));if(c)a*=1-(.2+.06*(c-1));return 1-.9*Math.sqrt(a/2700);};
 const vir=e=>{const v=Math.min(10,cnt(e,'viral'));return v?2+.25*(v-1):1;};
 const hurt=(e,x,k,w,tr)=>{if(!e.a||x<=0)return;x*=facMul(fac,k);
  if(e.og>0){x*=(w!==1?1+(B.og||0):1);if(x<=e.og){e.og-=x;return;}x=(x-e.og)/(w!==1?1+(B.og||0):1);e.og=0;}
  if(e.sh>0&&k!=='tox'){if(x<=e.sh){e.sh-=x;return;}x=(x-e.sh)*(o.gate?.05:1);e.sh=0;}
  e.hp-=x*(tr?1:arm(e))*vir(e);if(e.hp<=0)die(e,w);};
 const q=[];const die=(e,w)=>{if(!e.a)return;e.a=0;left--;dead.push(t);if(!first)first=t;q.push([e,w]);if(B.spark&&types(e)>=3)cd-=3;};
 const spread=()=>{while(q.length){const [e,w]=q.shift();if(w!==0||!B.cont)continue;let S=0;const N={};
   for(const k of new Set(e.st.map(s=>s.k))){let c=0,m=0;for(const s of e.st)if(s.k===k){c+=s.n;m+=s.n*s.m;}N[k]=Math.min(100,Math.floor(c/2));if(DM[k])S+=m/c;}
   for(const g of en)if(g.a&&D(g,e)<=9)for(const k in N)if(N[k]>0)put(g,k,N[k],DM[k]?S:0,0,6,1);}};
 // 젬 광선: 화염·냉기·전기·독 1,000씩
 const gem=e=>{if(!e.a||!B.gem)return;const m=1000*str*Fp;for(const k of ['heat','cold','elec','tox']){hurt(e,m,k,1);put(e,k,1,m,1,Lg);if(B.j4)mote(e);}if(B.corr)put(e,'corr',1,0,1,Lg);};
 let motes=7;const mote=e=>{if(!B.jade||motes<1)return;motes--;const m=500*str*(B.jcr||1);for(const g of en)if(g.a&&D(g,e)<=4){hurt(g,m,'heat',1);put(g,'heat',n(B.jsc)+(B.vital?1:0),m,1,Lg);}};
 const W=B.w,pos={x:0,y:0};let cd=0,sp=null,next=0,tgt=null,fb=0,beam=0,gun=0,xb=0;
 const bite=(e,mul,w=0)=>{const ty=types(e),base=W.base*(1+W.dmg+W.cull*ty)*(1+(W.co||0)*ty)*mul,cr=1+(W.cc)*(W.cd-1)*1;
  let tot=0;for(const k in W.el)tot+=W.el[k];
  for(let i=n(W.sc);i-->0;){let r=R()*tot,K;for(const k in W.el){r-=W.el[k];if(r<=0){K=k;break;}}K=K||'slash';
   put(e,K,1,DM[K]?base*cr*Fc:0,w,L,(W.imm||1)*(DM[K]&&K!=='slash'?1+(W.bon[K]||0):1));}
  for(const k in W.el)hurt(e,base*W.el[k]*cr*Fc,k,w);
  if(B.strip)for(const g of en)if(g.a&&(g===e||D(g,e)<=9&&g.gm))g.strip=Math.min(1,g.strip+.15);};
 while(t<maxT&&left>(o.leave||0)){t+=dt;motes=Math.min(7,motes+dt/.2);beam-=dt;xb-=dt;cd-=dt;
  if(!tgt||!tgt.a){tgt=null;let b=1e9;for(const e of en)if(e.a){const d=D(e,pos);if(d<b){b=d;tgt=e;}}}
  if(!tgt)break;
  const d=D(tgt,pos),rg=W.rng||2;if(d>rg){const s=Math.min(d-rg*.75,(B.spd||8)*dt);pos.x+=(tgt.x-pos.x)/d*s;pos.y+=(tgt.y-pos.y)/d*s;next=Math.max(next,t);}
  else if(t>=next){next=t+(W.rng?dt:(B.gap||1));const e=tgt;for(let i=W.rng?n(W.as*dt):1;i-->0;)bite(e,1);if(beam<=0){beam=.4;gem(e);e.gm=1;if(!B.j4)mote(e);}
   if(B.clones){const al=en.filter(x=>x.a);for(let i=0;i<B.clones&&al.length;i++)bite(al[(i+1)%al.length],1,2);}}
  if(B.spark){if(!sp&&cd<=0){sp={x:pos.x,y:pos.y,h:0,e:null,tk:0};cd=10;}
   if(sp){sp.tk-=dt;if(!sp.e||!sp.e.a||sp.at){const al=en.filter(x=>x.a&&x!==sp.e);let b=1e9,g=null;for(const e of al){const z=D(e,sp);if(z<b&&z<=30){b=z;g=e;}}g=g||(sp.e&&sp.e.a?sp.e:null);if(!g){sp=null;}else{sp.e=g;sp.at=0;sp.w=.4;sp.h++;}}
    if(sp){const z=D(sp.e,sp),s=Math.min(z,12*dt);if(z>.1){sp.x+=(sp.e.x-sp.x)/z*s;sp.y+=(sp.e.y-sp.y)/z*s;}if(z<1){sp.w-=dt;if(sp.w<=0)sp.at=1;}
     const tag=(r)=>{for(const e of en)if(e.a&&D(e,sp)<=r){hurt(e,300*Fc,'elec',0);if(B.mani)for(const k in W.el)put(e,k,1,1,0,6);if(B.sgem&&beam<=0){beam=.4;gem(e);e.gm=1;}}};
     if(sp.tk<=0){sp.tk=.5;tag(3);}if(sp.h>=8){tag(10);sp=null;}}}}
  // 시트린 1번: 3초마다 가까운 적 최대 7명 (오브와 젬 광선)
  if(B.fb){fb-=dt;if(fb<=0){fb=B.fb;const al=en.filter(x=>x.a).sort((a,b)=>Math.hypot(a.x,a.y)-Math.hypot(b.x,b.y)).slice(0,7);for(const e of al){hurt(e,500*str*Fp,'slash',1);gem(e);e.gm=1;if(!B.j4)mote(e);}}}
  // 시트린 사격: 0.4초마다 젬 광선 1줄 + 티끌 1개 (총 자체 피해는 넣지 않음)
  if(B.gun){gun-=dt;if(gun<=0){gun=.4;const al=en.filter(x=>x.a);if(al.length){const e=al[Math.floor(R()*al.length)];gem(e);e.gm=1;if(!B.j4)mote(e);}}}
  for(const e of en){if(!e.a)continue;e.st=e.st.filter(s=>s.e>t);const h=e.st.some(s=>s.k==='heat');e.h=h;if(!h)e.own=null;
   const ds=[];for(const s of e.st)if(DM[s.k]){const F=(s.k==='heat'?e.own:s.w)!==1?Fc:Fp;ds.push([s.n*s.m*DM[s.k]*F*s.b*dt,s.k,s.k==='heat'?e.own:s.w]);}
   ds.sort(()=>R()-.5);for(const [x,k,w] of ds)if(e.a){hurt(e,x,k,w,k==='slash');if(k==='elec')for(const g of en)if(g.a&&g!==e&&D(g,e)<=3)hurt(g,x,k,w);}}
  spread();}
 const T=i=>dead[i]!=null?dead[i]:maxT;return{first:T(0),half:T(Math.ceil(en.length/2)-1),all:T(en.length-1)};}
const facs=['grineer','corpus','infested','corrupted'];
function score(B,lvl,o={}){const g={first:0,half:0,all:0};let c=0;for(const f of facs)for(let s=1;s<=(o.seeds||6);s++){const r=sim(B,f,lvl,s*101+7,o);for(const k in g)g[k]+=Math.log(r[k]);c++;}for(const k in g)g[k]=Math.exp(g[k]/c);return g;}
// 휴라스 클로 → 이 모델의 무기 꼴
const beast=(list,env,base)=>{const b=build(list),c=claw(b,env);const el={slash:1,...c.el};return{base:base.d,dmg:c.dmg,cull:c.cull,cc:base.cc*(1+(b.cc||0))+(b.synergy?.3*env.pcc:0),cd:base.cd*(1+(b.cd||0)),sc:base.sc*(1+(b.sc||0))+(b.over?.6*env.psc:0),imm:c.imm,el,bon:c.el,as:1,dur:b.dur||0};};
module.exports={sim,score,beast,facs};
