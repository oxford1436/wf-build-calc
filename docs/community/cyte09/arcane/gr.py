from g import *
R={}
for i in range(2): R.update(lvt(load(f"g{i}")))
S0=lambda r:[gm(r,L) for L in (65,315,1700)]
L=[(n[6:],S0(r),r) for n,r in R.items()]
for lab,key in (("1700",lambda x:x[1][2]),("315",lambda x:x[1][1]),("65",lambda x:x[1][0])):
    print("==",lab)
    for n,t,r in sorted(L,key=key)[:6]: print("  ",n.ljust(26),[round(x,2) for x in t],"연사",round(r["rate"],1),"탄창",r["mag"],"초",round(r["mag"]/r["rate"],2))
print("== 탄창 3초 이상")
for n,t,r in sorted([x for x in L if x[2]["mag"]/x[2]["rate"]>=3],key=lambda x:x[1][2])[:6]: print("  ",n.ljust(26),[round(x,2) for x in t],"연사",round(r["rate"],1),"탄창",r["mag"],"초",round(r["mag"]/r["rate"],2))
