// 은신 휴라스(시트린은 어빌리티만)와 커뮤니티 상위 세팅 비교. 제이드 티끌 = 위력 × (1 + 젬 위력) 중첩, 광선 1줄에 4개
const {score,sim,beast,facs}=require('./crowd.js');const {BASE,cedo,ak}=require('./comp.js');const {best:hs,torid,sw}=require('./go.js');const {babau}=require('./swap2.js');
const cull=sw(hs,'syn','cull');const paris=s=>({psc:.8*(1+6.35+s),pcc:.5*3});
const H=(s,prim,o={})=>({cont:1,gem:1,corr:1,fb:3,str:s,strip:1,og:3,dur:.9,clones:3,...o,w:beast(o.list||cull,prim(s),BASE.huras)});
const jd=s=>({jade:1,j4:1,jsc:s*(1+s)});
const hw={...ak({cc:4.1,sc:1.8,el:{viral:1.2,heat:1.5}}),cull:.8};
const hound=(s,o={})=>({cont:1,gem:1,corr:1,fb:3,str:s,spark:1,mani:1,...jd(s),w:hw,...o});
const V={
 '1 휴라스 지금(세도, 로어 318)':H(3.18,cedo,{wrath:.75,roar:.3*3.18}),
 '2 휴라스 + 토리드, 로어 318':H(3.18,torid,{wrath:.75,roar:.3*3.18}),
 '2b 위력 274':H(2.74,torid,{wrath:.75,roar:.3*2.74}),
 '3 커뮤니티 휴라스(패리스+리벤), 로어':H(3.18,paris,{wrath:.75,roar:.3*3.18,list:hs,clones:0}),
 '3b 위와 같고 분신 3':H(3.18,paris,{wrath:.75,roar:.3*3.18,list:hs}),
 '4 커뮤니티 하운드 제이드 243':hound(2.43,{jcr:1.54,vital:1}),
 '4b 하운드 + 임페터스(285)':hound(2.85,{jcr:1.54,vital:1}),
 '4c 하운드, 리벤 없음':hound(2.43,{w:{...ak({sc:.9,cc:0,el:{viral:1.2,heat:1.5}}),cull:.8,imm:1.9}}),
 '5 휴라스 + 토리드, 제이드 318, 쇼킹':H(3.18,torid,{wrath:.75,...jd(3.18)}),
 '5b 휴라스 + 토리드, 제이드 318, 버닝':H(3.18,torid,{wrath:.75,...jd(3.18),list:sw(cull,'shock','burn')}),
 '5c 위력 274, 버닝':H(2.74,torid,{wrath:.75,...jd(2.74),list:sw(cull,'shock','burn')}),
 '5d 세도, 제이드 318, 버닝':H(3.18,cedo,{wrath:.75,...jd(3.18),list:sw(cull,'shock','burn')}),
};
const KEY={'휴라스 지금(세도)':V['1 휴라스 지금(세도, 로어 318)'],'휴라스 은신, 로어':V['2 휴라스 + 토리드, 로어 318'],'휴라스 은신, 제이드':V['5 휴라스 + 토리드, 제이드 318, 쇼킹'],'커뮤니티 휴라스':V['3 커뮤니티 휴라스(패리스+리벤), 로어'],'커뮤니티 하운드':V['4b 하운드 + 임페터스(285)'],'커뮤니티 하운드, 불꽃도 젬 광선':{...V['4b 하운드 + 임페터스(285)'],sgem:1}};
if(require.main===module&&process.argv[2]==='sens'){const SD=+(process.env.SD||4);
 for(const n in KEY){let s=n.padEnd(22);const hd=/하운드/.test(n);for(const [l,a] of [[150,0],[300,0],[300,1],[1000,0],[3000,0]]){const [gap,spd]=a?(hd?[1,9]:[3,5]):[2,6];const r=score({...KEY[n],gap,spd},l,{seeds:SD,maxT:120});s+=` | ${l}${a?'(하운드 유리)':''} ${r.half.toFixed(1)}/${r.all.toFixed(1)}`;}console.log(s);}
 process.exit();}
module.exports={KEY,V,H,jd,hound,paris,hs,cull,cedo,torid,sw};
if(require.main===module){const SD=+(process.env.SD||6),lv=(process.env.LV||'150,300').split(',').map(Number),A=(process.env.AI||'2,6').split(',').map(Number);
 for(const n in V){const B={...V[n],gap:A[0],spd:A[1]};let s=n.padEnd(34),g=0;for(const l of lv){const r=score(B,l,{seeds:SD});s+=` | ${l}: 절반 ${r.half.toFixed(1)} 전부 ${r.all.toFixed(1)}`;}
  let e=0,c=0,b=0;for(const f of facs)for(let i=1;i<=3;i++){e+=Math.log(sim(B,f,lv[lv.length-1],i*31,{single:1,og:1,maxT:300}).all);c++;}for(let i=1;i<=5;i++)b+=Math.log(sim(B,'infested',155,i*31,{single:1,custom:babau(155),og:1,maxT:300}).all);
  console.log(s+` | 엑시 ${Math.exp(e/c).toFixed(1)} 바바우 ${Math.exp(b/5).toFixed(1)}`);}}
