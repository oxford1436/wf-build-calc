// 지금 세팅에서 하나씩 바꾼 순서대로의 처치 속도 (2026-12-29 두 번째 정리: 어빌리티만 쓰는 컨셉, 탠덤 본드 뺌, 비셔스 본드)
const {T,now,E0,torid}=require('./go.js');
const F=['bite','prec','over','shock','maul','imm','cull','radon'];
const cedo=s=>({psc:.02*(1.8+s)});
for(const lv of [150,250,400]){const a=T(now,E0,lv);const P=(n,x)=>console.log(n.padEnd(26),'한 명 ×'+(a.first/x.first).toFixed(1),'10명 ×'+(a.all/x.all).toFixed(1),' ',x.first.toFixed(1)+'초',x.all.toFixed(1)+'초');
console.log('## 레벨',lv);P('지금',a);let e={...E0,...torid(1.59)};P('+ 토리드 장착',T(now,e,lv));e={...e,roar:.3*1.59};P('+ 로어',T(now,e,lv));P('+ 클로 4장',T(F,e,lv));e={...e,wrath:.75};P('+ 서머너스 래스',T(F,e,lv));e={...e,...torid(2.58),roar:.3*2.58};P('+ 블라인드 레이지',T(F,e,lv));e={...e,strip:1,spread:1};P('+ 비셔스 본드',T(F,e,lv));P('전부, 주무기만 세도 그대로',T(F,{...e,...cedo(2.58)},lv));P('전부, 라돈→센세이트',T(F.map(x=>x==='radon'?'tau':x),e,lv));}
