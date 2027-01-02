# 엘레멘탈 바이스로 베일런스 원소를 바꿀 수 있으므로 자성 · 냉기 · 방사능 베일런스를 같이 탐색
import sys; from fresh import *
T0=time.time(); fury=2.75*2.98; names=list(M); E3=('cold','radiation','magnetic')
def st_v(k,v):
    st=stats(k,fury)
    if not st: return None
    s={x:sum(M[m].get(x,0) for m in k) for x in('cold','heat','elec','rad','mag','dmg','fac')}
    eff=(1+s['dmg']+fury)*(1+s['fac'])
    w={'cold':s['cold']*(1+VAL),'radiation':1+(s['rad']+s['heat']+s['elec'])*(1+VAL),'magnetic':s['mag']*(1+VAL)}
    w[v]+=VAL; st['w']={t:x*eff for t,x in w.items()}
    return st
def q2(st,els,bug,avg):
    a=st['cct']+avg; b=(st['ccv'] if bug else st['cct'])+avg
    d=260*(1+a*(st['cdt']-1))+(st['ms']-10)*((40*(1+b*(st['cdv']-1))) if bug else 26*(1+a*(st['cdt']-1)))
    return sum(max(0,CHUNK/(st['w'][e]*d)-.5)/st['fr']+max(0,CHUNK/(st['w'][e]*d)-st['clip'])*.1 for e in els)
for els in (('cold','radiation'),E3):
    SC=[(b,w) for b in(True,False) for w in(True,False)]; C=set(); L=[]
    for v in E3:
        for k in itertools.combinations(names,8):
            S=set(k)
            if any(i<=S for i in INC): continue
            st=st_v(k,v)
            if st and all(st['w'][e]>0 for e in els): L.append((v,k,st))
    for b,w in SC:
        C|={(x[0],x[1]) for x in sorted(L,key=lambda x:q2(x[2],els,b,.55 if w else .08))[:22]}
    C.add(('magnetic',('리썰토렌트','갈바디퓨','P갬빗','P타겟','P익스펠','딥프리즈','아이소토프','마이트')))
    R=[]
    for v,k in C:
        r=[sum(z[2] for z in fresh(st_v(k,v),b,'ener',w,els,900).values()) for b,w in SC]; R.append((sum(r)/4,v,k,r))
    R.sort(); print('\n##',els,len(L),'개 중')
    for a,v,k,r in R[:7]+[x for x in R if x[1]=='magnetic' and set(x[2])=={'리썰토렌트','갈바디퓨','P갬빗','P타겟','P익스펠','딥프리즈','아이소토프','마이트'}]: print(round(a,3),'베일런스',v,' '.join(k),[round(float(x),2) for x in r])
print(round(time.time()-T0,1),'s')
