// 샤드 배치별 비교 (최종 세팅, 샤드 없음 = 1). 사용: node shard.js 레벨 초당타수
const {T,E0}=require('./go.js');
const F=['bite','prec','over','shock','maul','imm','cull','radon'],lv=+(process.argv[2]||250),rate=+(process.argv[3]||1);
const env=(str,ps)=>({...E0,psc:0.57*(1+4.1+str+ps),pcc:.15*4.5,roar:.3*str,wrath:.75,strip:1,spread:1,rate});
const b=T(F,env(2.58,0),lv);const P=(n,s,p)=>{const x=T(F,env(s,p),lv);console.log(n.padEnd(34),'한 명 ×'+(b.first/x.first).toFixed(3),'10명 ×'+(b.all/x.all).toFixed(3));};
for(const n of [5,4,3,2,1])P('타우 위력 '+n,2.58+.15*n,0);for(const n of [5,4])P('일반 위력 '+n,2.58+.1*n,0);
P('타우 상태이상 5',2.58,1.875);P('일반 상태이상 5',2.58,1.25);P('타우 위력 4 + 상태이상 1',3.18,.375);
P('타우 보라 4 + 위력 1, 이퀄 → 트랜지언트',3.28,0);P('타우 위력 5, 블라인드 레이지 → 트랜지언트',2.89,0);
