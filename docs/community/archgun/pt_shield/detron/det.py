# Tenet Detron, Profit-Taker shield chunk. chunk 162,645 (lv60), Chroma Fury additive, companion bonds from the arsenal (+60% FR, +1.2 CD)
import itertools, random, functools, sys
import numpy as np
CHUNK=162645; VAL=.457
M={'호넷':dict(dmg=2.2),'어거팩트':dict(dmg=.9),'갈바디퓨':dict(ms=1.1),'배럴디퓨':dict(ms=1.2),'리썰토렌트':dict(ms=.6,fr=.6),
'P갬빗':dict(cc=1.87),'크리핑':dict(cc=2.0,fr=-.2),'P타겟':dict(cd=1.1),'할로우':dict(cd=.6,dmg=-.15),'P익스펠':dict(fac=.55),
'딥프리즈':dict(cold=.9),'P히티드':dict(heat=1.65),'P컨벌션':dict(elec=1.65),'아이소토프':dict(rad=.6,fr=.4),'마이트':dict(mag=.6,cd=.4),
'아이스스톰':dict(cold=.4,clip=.4),'아네믹':dict(fr=.9,dmg=-.15),'건슬링':dict(fr=.72),'P슬립':dict(clip=.55),'P퀵드로우':dict(rl=.88)}
INC=[{'갈바디퓨','배럴디퓨'},{'P갬빗','크리핑'}]
def stats(mods,fury,arc='ener'):
    s=dict.fromkeys(['dmg','ms','fr','cc','cd','fac','cold','heat','elec','rad','mag','clip','rl'],0.)
    for m in mods:
        for k,v in M[m].items(): s[k]+=v
    hasC,hasH,hasE=s['cold']>0,s['heat']>0,s['elec']>0
    if (hasH!=hasE): return None           # lone heat/electricity would pair with cold
    s['rad']+=s['heat']+s['elec']
    flatdmg=0
    if arc=='merc12': flatdmg=3.6
    if arc.startswith('merc'): s['rl']+=.3
    eff=1+s['dmg']+fury+flatdmg
    w={'cold':s['cold']*(1+VAL),'radiation':1+s['rad']*(1+VAL),'magnetic':VAL+s['mag']*(1+VAL)}   # per 1 base damage
    ms=10*(1+s['ms']); cct=.18*(1+s['cc']); ccv=.04*(1+s['cc']); cdt=2*(1+s['cd'])+1.2; cdv=1.5*(1+s['cd'])+1.2
    return dict(w={t:v*eff*(1+s['fac']) for t,v in w.items()},ms=ms,cct=cct,ccv=ccv,cdt=cdt,cdv=cdv,fr=3.33*(1.6+s['fr']),clip=max(1,round(6*(1+s['clip']))),rl=1.05/(1+s['rl']))
def sim(st,bug,ener,n=3000,seed=1,cold_start=False):
    r=np.random.default_rng(seed); ext=st['ms']-10; k=int(ext); f=ext-k
    U=r.random((n,10+k+1)); E=r.random(n)<f
    out=np.empty(n); s=0; big=0
    for i in range(n):
        a=st['cct']+.1*s; u=U[i]
        t=int(a)+(u[:10]<a-int(a)); d=26*(1+t*(st['cdt']-1)).sum()
        m=k+(1 if E[i] else 0)
        if m:
            if bug: b=st['ccv']+.1*s; cd=st['cdv']; bs=40
            else: b=a; cd=st['cdt']; bs=26
            t2=int(b)+(u[10:10+m]<b-int(b)); d+=bs*(1+t2*(cd-1)).sum()
        else: t2=t
        out[i]=d
        if ener:
            s+=1
            if (t>=2).any() or (t2>=2).any(): big+=1
            if big>=6: s=0; big=0
    return out
def chunks(st,dmg,t):
    need=CHUNK/st['w'][t]; c=0; k=0; L=[]
    for x in dmg:
        c+=x; k+=1
        if c>=need: L.append(k); c=0; k=0
    return np.array(L)
def score(mods,fury=2.75*2.98,bug=True,arc='ener',els=('cold','radiation'),n=3000):
    st=stats(mods,fury,arc)
    if not st or any(st['w'][e]<=0 for e in els): return None
    d=sim(st,bug,arc=='ener',n)
    R={}
    for e in ('cold','radiation','magnetic'):
        if st['w'][e]<=0: R[e]=None; continue
        L=chunks(st,d,e)
        sus=(L/st['fr']+L/st['clip']*st['rl']).mean(); burst=((L-1)/st['fr']+((L-1)//st['clip'])*st['rl']).mean()
        R[e]=(L.mean(),(L==1).mean(),burst,sus)
    return st,R
def quick(st,els,bug,avg):
    a=st['cct']+avg; b=(st['ccv'] if bug else st['cct'])+avg
    d=260*(1+a*(st['cdt']-1))+(st['ms']-10)*((40*(1+b*(st['cdv']-1))) if bug else 26*(1+a*(st['cdt']-1)))
    t=0
    for e in els:
        x=max(1,CHUNK/(st['w'][e]*d)+.35); t+=x/st['fr']+x/st['clip']*st['rl']
    return t
