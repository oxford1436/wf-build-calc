import sys; from fresh import *
T0=time.time(); fury=2.75*2.98; names=list(M)
SC=[(b,w,els) for b in (True,False) for w in (True,False) for els in (('cold','radiation'),('cold','radiation','magnetic'))]
C=set()
allk=[]
for k in itertools.combinations(names,8):
    S=set(k)
    if any(i<=S for i in INC) or not ({'딥프리즈','아이스스톰'}&S): continue
    st=stats(k,fury)
    if st: allk.append((k,st))
def q2(st,els,bug,avg):
    a=st['cct']+avg; b=(st['ccv'] if bug else st['cct'])+avg
    d=260*(1+a*(st['cdt']-1))+(st['ms']-10)*((40*(1+b*(st['cdv']-1))) if bug else 26*(1+a*(st['cdt']-1)))
    return sum(max(0,CHUNK/(st['w'][e]*d)-.5)/st['fr']+max(0,CHUNK/(st['w'][e]*d)-st['clip'])*.1 for e in els)
for b,w,els in SC:
    l=sorted(allk,key=lambda x:q2(x[1],els,b,.55 if w else .08))[:14]
    C|={x[0] for x in l}
cur=('호넷','어거팩트','갈바디퓨','리썰토렌트','P갬빗','P타겟','P익스펠','딥프리즈'); C.add(cur)
D=dict(allk); print(len(C),'후보',round(time.time()-T0,1),'s')
res={}
for k in C:
    res[k]=[sum(v[2] for v in fresh(D[k],b,'ener',w,els,600).values()) for b,w,els in SC]
best=[min(res[k][i] for k in C) for i in range(len(SC))]
def rel(k): return [ (best[i]+.1)/(res[k][i]+.1) for i in range(len(SC))]
o=sorted(C,key=lambda k:-sum(rel(k)))
print('조건:',[('버그' if b else '정상')+('중첩' if w else '처음')+str(len(e)) for b,w,e in SC])
for k in o[:14]+[cur]:
    print(round(sum(rel(k))/len(SC)*100,1),' '.join(k),'|',' '.join(f"{x:.2f}" for x in res[k]))
print(round(time.time()-T0,1),'s')
