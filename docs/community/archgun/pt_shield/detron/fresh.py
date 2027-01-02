# fresh magazine per shield chunk (a shield phase = 5 chunks, the Detron gets about 1 of them): vectorised over trials
import sys; from det import *
import time
def fresh(st,bug,arc,warm,els,N=1500,seed=3,val=None):
    r=np.random.default_rng(seed); ext=st['ms']-10; k=int(ext); f=ext-k; ener=arc=='ener'
    s=np.zeros(N); big=np.zeros(N)
    def shot():
        nonlocal s,big
        a=(st['cct']+.1*s)[:,None]; u=r.random((N,10)); t=np.floor(a)+(u<a-np.floor(a)); d=26*(1+t*(st['cdt']-1)).sum(1); B=(t>=2).any(1)
        m=k+1
        u=r.random((N,m)); on=np.ones((N,m),bool); on[:,k]=r.random(N)<f
        b=((st['ccv'] if bug else st['cct'])+.1*s)[:,None]; cd=st['cdv'] if bug else st['cdt']; bs=40 if bug else 26
        t=np.floor(b)+(u<b-np.floor(b)); d=d+(bs*(1+t*(cd-1))*on).sum(1); B|=((t>=2)&on).any(1)
        if ener:
            s=s+1; big=big+B; z=big>=6; s[z]=0; big[z]=0
        return d
    if warm:
        for i in range(25+0): shot()
        # de-phase the trials
        for i in range(12):
            keep=r.random(N)<.5; s0,b0=s.copy(),big.copy(); shot(); s=np.where(keep,s0,s); big=np.where(keep,b0,big)
    s1,b1=s.copy(),big.copy(); R={}
    for e in els:
        s,big=s1.copy(),b1.copy(); need=CHUNK/st['w'][e] if st['w'][e]>0 else 1e18
        c=np.zeros(N); L=np.full(N,40.)
        for i in range(1,30):
            c+=shot(); L=np.where((c>=need)&(L==40),i,L)
            if (L<40).all(): break
        R[e]=(L.mean(),(L==1).mean(),((L-1)/st['fr']+((L-1)//st['clip'])*st['rl']).mean())
    return R
