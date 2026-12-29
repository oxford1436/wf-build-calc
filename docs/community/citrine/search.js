// 클로에 끼울 수 있는 피해 모드 전부에서 8칸 찾기 (바이트 · 프리시젼 컨디셔닝 · 메카 오버드라이브 고정: 빼면 각각 2.2배 · 1.2배 · 2.7배 느림)
const {T,E0,torid}=require('./go.js');
const conv=[null,'shock','burn','seps','chill'],rest=['maul','imm','syn','radon','cull','collar','flame','frost','venom','magc','tau','caus'];
const e={...E0,...torid(2.58),roar:.3*2.58,wrath:.75,gem:+(process.argv[2]||1),strip:1,spread:1};const part=+(process.argv[3]||0);
const comb=(a,k,s=0)=>k===0?[[]]:a.slice(s).flatMap((x,i)=>comb(a,k-1,s+i+1).map(y=>[x,...y]));
const out=[];conv.forEach((c,i)=>{if(i%2!==part)return;for(const r of comb(rest,c?4:5)){const l=['bite','prec','over',...(c?[c]:[]),...r];const x=T(l,e,250);out.push([Math.sqrt(x.first*x.all),x.first,x.all,l.slice(3).join(' ')]);}});
out.sort((a,b)=>a[0]-b[0]);const show=(n,a)=>{console.log('##',n);a.slice(0,8).forEach(x=>console.log(x[0].toFixed(3),'첫',x[1].toFixed(2),'10명',x[2].toFixed(2),x[3]));};
show('둘의 기하평균',out);show('10명',[...out].sort((a,b)=>a[2]-b[2]));show('첫 처치',[...out].sort((a,b)=>a[1]-b[1]));
