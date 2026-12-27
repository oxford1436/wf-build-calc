import json,math
FA=["grineer","corpus","infested","corrupted"]
import sys
for e in sys.argv[1:]:
    R={}
    for f in FA:
        for n,o in json.load(open(f"sim_{e}_{f}.json",encoding="utf8")).items():
            R.setdefault(n,{"rate":o["rate"],"mag":o["mag"]})[f]={ (c,l):t for c,v in o["T"].items() for l,t in v.items()}
    g=lambda r,sel=lambda f,k:1: math.exp(sum(math.log(12/(t+1/r["rate"])) for f in FA for k,t in r[f].items() if sel(f,k))/sum(1 for f in FA for k in r[f] if sel(f,k)))
    b=R["U user"]; print("==",e,"U 처치/초",round(g(b),2))
    for n,r in R.items():
        t=[x for f in FA for x in r[f].values()]
        print(n.ljust(16),"전체",round(100*g(r)/g(b)),"| 65/165/315",[round(100*g(r,lambda f,k:k[1]==l)/g(b,lambda f,k:k[1]==l)) for l in("lo","hi","top")],"| 팩션",[round(100*g(r,lambda f,k:f==x)/g(b,lambda f,k:f==x)) for x in FA],"| 시간",round(math.exp(sum(map(math.log,t))/len(t)),2),"연사",round(r["rate"],1),"탄창",r["mag"],"시전간격",round(r["mag"]/r["rate"],1))
