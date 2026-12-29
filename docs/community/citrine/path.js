const g=require('./go.js');const {T,now,best,sw,E0,E1,torid,P,build,facs}=g;const {claw,run}=require('./sim.js');
const fin=sw(best,'syn','cull');
for(const lv of [150,250,400]){console.log('## 레벨',lv);
 const A=T(now,E0,lv);const f=(n,l,e)=>{const x=T(l,e,lv);console.log(n.padEnd(40),'첫 처치 ×'+(A.first/x.first).toFixed(1),'10명 ×'+(A.all/x.all).toFixed(1),' ',x.first.toFixed(1)+'초',x.all.toFixed(1)+'초');};
 let e={...E0};f('지금',now,e);
 e={...e,...torid(1.59)};f('+ 주무기 토리드',now,e);e={...e,roar:.3*1.59};f('+ 로어 (위력 159)',now,e);
 f('+ 클로 모드 교체',fin,e);const e2={...e,wrath:.75};f('+ 서머너스 래스',fin,e2);const e3={...e2,...torid(2.58),roar:.3*2.58};f('+ 블라인드 레이지',fin,e3);f('+ 비셔스',fin,{...e3,strip:1});f('+ 탠덤 12배(비셔스 없이)',fin,{...e3,tandem:3.6});f('+ 탠덤 6배',fin,{...e3,tandem:1.8});
 // 클로를 못 구한 상태에서 래스만
 f('참고: 토리드+로어+래스+블라인드, 클로 그대로',now,e3);
}
// 단단한 적 하나 (중보병 체력 10배)
console.log('## 보스급 1명 (레벨 250)');
const F=['grineer','corrupted','corpus','infested'];const b1=(l,e)=>{const c=claw(build(l),e);const r=F.map(x=>run(c,e,x,'boss',250,{N:1,maxT:900,dt:.05}).first);return r.map(x=>x.toFixed(1)).join(' / ')+' 평균 '+Math.exp(r.reduce((a,x)=>a+Math.log(x),0)/4).toFixed(2);};
const e3={...E0,...torid(2.58),roar:.3*2.58,wrath:.75};
console.log('지금',b1(now,E0));console.log('확정(비셔스 없음)',b1(fin,e3));console.log('비셔스',b1(fin,{...e3,strip:1}));console.log('탠덤12',b1(fin,{...e3,tandem:3.6}));console.log('탠덤12+비셔스',b1(fin,{...e3,tandem:3.6,strip:1}));console.log('버닝',b1(sw(fin,'shock','burn'),e3));console.log('시너지',b1(best,e3));
