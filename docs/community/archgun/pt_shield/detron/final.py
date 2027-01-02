import sys; import fresh as F, det
from fresh import *
E3=('cold','radiation','magnetic'); base=2.75*2.98
new=('갈바디퓨','리썰토렌트','P갬빗','P타겟','P익스펠','딥프리즈','아이소토프','마이트')
cur=('호넷','어거팩트','갈바디퓨','리썰토렌트','P갬빗','P타겟','P익스펠','딥프리즈')
def show(n,k,fury=base,arc='ener',N=4000,els=E3):
    st=stats(k,fury,arc); o=[]
    for bug in (True,False):
        for warm in ((True,False) if arc=='ener' else (False,)):
            R=F.fresh(st,bug,arc,warm,els,N); o.append(('버그' if bug else '정상')+('중첩 ' if warm else '처음 ')+' '.join(f"{e[:3]} {v[0]:.2f}발/{v[1]*100:.0f}%/{v[2]:.2f}s" for e,v in R.items())+f" 합 {sum(v[2] for v in R.values()):.2f}")
    print(n,'| 연사',round(st['fr'],2),'멀티',round(st['ms'],1),'치확',round(st['cct'],3)); [print('    ',x) for x in o]
show('지금(머시리스, 처치 0)',cur,arc='merc0'); show('지금 모드 + 에너베이트',cur); show('새 모드 + 머시리스0',new,arc='merc0'); show('새 세팅',new)
print('\n== 칸별: 그 모드를 호넷 스트라이크로 바꾸면 (버그·정상 × 중첩·처음 평균)')
def avg(k,fury=base,els=E3,N=2500):
    st=stats(k,fury)
    if not st: return None
    return sum(sum(v[2] for v in F.fresh(st,b,'ener',w,els,N).values()) for b in(True,False) for w in(True,False))/4
a=avg(new); print('새 세팅',round(a,3),'배럴디퓨',round(avg(('배럴디퓨',)+new[1:]),3),'지금모드',round(avg(cur),3))
for m in new:
    k=tuple(x for x in new if x!=m)+('호넷',); v=avg(k); print('  ',m,'->호넷',round(v/a*100-100,0) if v else None,'%')
print('== 조건을 바꿔도 1위인지 (합 초)')
alts={'새':new,'지금모드':cur,'갬빗→호넷':tuple(x for x in new if x!='P갬빗')+('호넷',),'타겟→호넷':tuple(x for x in new if x!='P타겟')+('호넷',),'아이소→호넷':tuple(x for x in new if x!='아이소토프')+('호넷',),'딥→히티드컨벌션식':('리썰토렌트','갈바디퓨','P타겟','P익스펠','딥프리즈','P히티드','P컨벌션','마이트')}
for n,f in (('위력308+스왑165',2.75*3.08+1.65),('벡스 절반',base/2),('벡스 없음',0)):
    print(n,{q:round(avg(k,f,N=1500),2) for q,k in alts.items()})
for n,c in (('실드 0.7배',.7),('실드 1.5배',1.5)):
    F.CHUNK=CHUNK*c; print(n,{q:round(avg(k,N=1500),2) for q,k in alts.items()}); 
F.CHUNK=CHUNK
det.VAL=.60; print('베일런스 60%',round(avg(new),3)); det.VAL=.457
