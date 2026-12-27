from e import *
import os
nm={v:k for k,v in B.items()}
b=None
for n in list(S_)+list(W_):
    if not os.path.exists(f"sim_e_{n}@grineer.json"): print(n,"없음"); continue
    R=lvt(load("e_"+n))
    for k,r in R.items():
        a=[gm(r,L) for L in (65,315,1700)]; 
        if b is None: b=a
        print(n.ljust(12),nm[k.split("|")[0]].ljust(6),"전멸초",[round(x,2) for x in a],"지금=100",[round(100*y/x) for x,y in zip(a,b)],"1700 팩션",[round(gm(r,1700,f),2) for f in FAC],"연사",round(r["rate"],1),"탄창",r["mag"],"초",round(r["mag"]/r["rate"],2),"1700 무리당 발수",round(a[2]*r["rate"],1))
