import sys,itertools; import fresh as F, det
from fresh import *
E3=('cold','radiation','magnetic'); base=2.75*2.98
Q={'lo':.9,'hi':1.1}
RV={'멀티':('ms',1.197),'코퍼스':('fac',.45),'냉기':('cold',.9),'치피':('cd',.9),'치확':('cc',1.49994),'연사':('fr',.747),'피해':('dmg',2.196),'자성접합':('mag',.9),'방사능접합':('rad',.9),'탄창':('clip',.5)}
def setr(riv,q,form=.9375):
    d={}
    for r in riv: k,v=RV[r]; d[k]=v*1.2*form*q
    det.M['리벤']=d
def ev(k,fury=base,bug=(True,False),warm=(True,False),N=2500):
    st=stats(k,fury)
    if not st or any(st['w'][e]<=0 for e in E3): return None
    R=[F.fresh(st,b,'ener',w,E3,N) for b in bug for w in warm]
    return sum(sum(v[2] for v in r.values()) for r in R)/len(R), st, R
if __name__=='__main__':
    old=('갈바디퓨','리썰토렌트','P갬빗','P타겟','P익스펠','딥프리즈','아이소토프','마이트')
    new=('리벤','배럴디퓨','리썰토렌트','P갬빗','P타겟','P익스펠','아이소토프','마이트')
    def line(n,k):
        t,st,R=ev(k,N=4000); print(n,'합',round(t,3),'초 연사',round(st['fr'],2),'멀티',round(st['ms'],1))
        for lab,r in zip(('버그·중첩','버그·처음','정상·중첩','정상·처음'),R): print('   ',lab,{e[:3]:(round(v[0],2),round(v[1]*100),round(v[2],3)) for e,v in r.items()})
    line('리벤 없음',old)
    for q in Q: setr(('멀티','코퍼스','냉기'),Q[q]); line('리벤 '+q,new); 
    g=('리벤','갈바디퓨')+new[2:]; line('갈바(무처치) hi',g)
