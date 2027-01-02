# Detron again with magnetic x1.5 on the shield, riven search
import itertools,det,fresh as F
from fresh import *
from riven import RV,setr
_s=det.stats
def stats15(mods,fury,arc='ener'):
    st=_s(mods,fury,arc)
    if st: st['w']['magnetic']*=1.5
    return st
E3=('cold','radiation','magnetic'); base=2.75*2.98
import det as D
D.CHUNK=F.CHUNK=162993
def evalb(k,N=1500,fury=base):
    st=stats15(k,fury)
    if not st or any(st['w'][e]<=0 for e in E3): return None
    R=[F.fresh(st,b,'ener',w,E3,N) for b in (True,False) for w in (True,False)]
    return sum(sum(v[2] for v in r.values()) for r in R)/4,R
def q(k,fury=base):
    st=stats15(k,fury)
    if not st or any(st['w'][e]<=0 for e in E3): return 9
    return sum(D.quick(st,E3,b,a) for b in (True,False) for a in (0.1,1.5))/4
POOL=[m for m in D.M if m not in('P히티드','P컨벌션')]
def best(riv,qv):
    setr(riv,qv); L=[]
    fixed=('리벤',)
    for c in itertools.combinations([m for m in POOL if m!='리벤'],7):
        if {'갈바디퓨','배럴디퓨'}<=set(c) or {'P갬빗','크리핑'}<=set(c): continue
        L.append((q(fixed+c),fixed+c))
    L.sort(); return min((evalb(k,900)[0],k) for _,k in L[:6])
if __name__=='__main__':
    old=('갈바디퓨','리썰토렌트','P갬빗','P타겟','P익스펠','딥프리즈','아이소토프','마이트')
    new=('리벤','배럴디퓨','리썰토렌트','P갬빗','P타겟','P익스펠','아이소토프','마이트')
    def line(n,k):
        t,R=evalb(k,4000); print(n,'세 속성 합',round(t,3),'초'); 
        for lab,r in zip(('버그·중첩','버그·처음','정상·중첩','정상·처음'),R): print('   ',lab,{e[:3]:(round(float(v[0]),2),round(float(v[2]),3)) for e,v in r.items()})
    line('리벤 없음',old)
    for a in ('lo','hi'): setr(('멀티','코퍼스','냉기'),{'lo':.9,'hi':1.1}[a]); line('리벤 '+a,new)
    rs=[]
    for riv in itertools.combinations(['멀티','코퍼스','냉기','치피','치확','연사','피해','자성접합','방사능접합'],3):
        t,k=best(riv,1.0); rs.append((t,riv,k))
    rs.sort()
    for t,r,k in rs[:12]: print(round(t,3),' + '.join(r),'|',' '.join(k[1:]))
    for t,r,k in rs:
        if set(r)=={'멀티','코퍼스','냉기'}: print('이 리벤',round(t,3),k)
