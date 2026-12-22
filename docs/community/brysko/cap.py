# one set of slot polarities for two Corecracker builds: fewest Forma so that both fit in 60 (8 slots + exilus; innate naramon + universal)
import itertools,sys
C={"T":(14,"m"),"PH":(16,"n"),"GS":(12,"v"),"CF":(7,"m"),"GD":(14,"m"),"PG":(12,"m"),"PF":(16,"m"),"MM":(7,"m"),"LT":(11,"m"),"QD":(12,"n"),"SL":(14,"n"),"SH":(12,"n")}
SPAM=["T","PH","GS","CF","GD","PG","PF","MM"]; MAIN=["T","PH","LT","CF","QD","GD","SL","PG"]; YT=["GS","MM","PH","CF","GD","PG","T","SL"]
def cost(m,p):
    d,q=C[m]
    if p=="o" or p==q: return -(-d//2)
    if p=="-": return d
    return int(d*1.25+0.5)
from functools import lru_cache
def best(mods,slots):
    @lru_cache(None)
    def f(i,mask):
        if i==len(mods): return 0
        return min(cost(mods[i],slots[j])+f(i+1,mask|1<<j) for j in range(8) if not mask>>j&1)
    return f(0,0)
def search(builds,ex=True):
    res=[]
    for nm in range(9):
        for nn in range(9-nm):
            for nv in range(9-nm-nn):
                for no in (0,1):
                    rest=8-nm-nn-nv-no
                    if rest<0: continue
                    s=("m",)*nm+("n",)*nn+("v",)*nv+("o",)*no+("-",)*rest
                    # innate: 1 naramon, 1 universal, 6 blank
                    keep=min(nn,1)+no; forma=8-rest-keep+ (0 if True else 0)
                    # an innate polarity that is not kept has to be overwritten: only possible if used by another polarity or cleared (counts)
                    spare=(1-min(nn,1))+(1-no); blanks=6
                    forma=max(forma, (nm+nv+max(0,nn-1)))
                    if rest>6: continue
                    for exf in (0,1):
                        e=6 if exf else 12
                        c=[best(b,s)+e for b in builds]
                        if max(c)<=60: res.append((forma+exf,c,s,exf))
    res.sort(key=lambda r:(r[0],sum(r[1]))); return res[:3]
for n,b in (("spam",[SPAM]),("main",[MAIN]),("yt",[YT]),("spam+main",[SPAM,MAIN])):
    for r in search(b): print(n,"forma",r[0],"cost",r[1],"".join(r[2]),"exilus forma" if r[3] else "")
print("-- both builds on one weapon; exilus only in the spam build / in neither limit")
def both(a,b,ea=True,eb=False):
    res=[]
    for nm in range(9):
        for nn in range(9-nm):
            for nv in range(9-nm-nn):
                for no in (0,1):
                    rest=8-nm-nn-nv-no
                    if rest<0 or rest>6: continue
                    s=("m",)*nm+("n",)*nn+("v",)*nv+("o",)*no+("-",)*rest; forma=max(8-rest-min(nn,1)-no,nm+nv+max(0,nn-1))
                    for exf in (0,1):
                        e=6 if exf else 12; ca=best(a,s)+(e if ea else 0); cb=best(b,s)+(e if eb else 0)
                        res.append((max(ca,cb)>60,forma+exf,ca,cb,"".join(s),exf))
    res.sort(); return res[:3]+sorted(res,key=lambda r:(max(r[2],r[3]),r[1]))[:1]
for nm_,a in (("A+main",SPAM),("B+main",["T","PH","LT","CF","GD","PG","PF","MM"]),("C+main",["T","PH","LT","CF","GD","PG","PF","GS"])):
    for eb in (False,True): print(nm_,"main exilus",eb,both(a,MAIN,True,eb))
