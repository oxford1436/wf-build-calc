from d import *
R={}
for i in range(2): R.update(lvt(load(f"d{i}")))
for lim in (0.85,0.95,1.05,1.15,1.3):
    L=[(r["mag"]/r["rate"],n,r) for n,r in R.items() if gm(r,1700)<=lim]; L.sort(key=lambda x:(-round(x[0],1),gm(x[2],1700))); print("== 1700에서",lim,"초 이하:",len(L))
    for s,n,r in L[:5]: print("  ",n[6:].ljust(24),"시전간격",round(s,2),"1700",round(gm(r,1700),2),[round(gm(r,1700,f),2) for f in FAC],"연사",round(r["rate"],1),"탄창",r["mag"])
