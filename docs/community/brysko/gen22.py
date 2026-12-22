# Velocity vs Hot Shot vs Thermodynamic vs Precision with the finalist mod sets, 9 conditions
from gen21 import *
FV=VS([("A GS+MM+PG",SA),("B LT+MM+PG",SB),("P GS+LT+MM",[T,PH,GS,CF,GD,LT,PF,MM]),("H GS+LT+AN",[T,PH,GS,CF,GD,LT,PF,AN])])
CO={"base":{},"t0":dict(topaz=0),"fac":dict(w={'crowd@1+{"factions":["%s"],"hpMult":4}'%f:1 for f in ("grineer","corpus","infested")}),"s243":dict(S=243),"q01":dict(frB=0.66),"a015":dict(o=dict(B,tAcq=0.15)),"a03":dict(o=dict(B,tAcq=0.3)),"r0":dict(w={k.replace("@1","@0"):1 for k in S1}),"800":{}}
Lv=[]
for a in ("none","velocity","hotshot","thermo5","precision"):
    for c,q in CO.items():
        n="fv_%s_%s"%(a,c); q=dict(q); w=q.pop("w",S1); J(n,w,**dict(dict(topaz=4,S=268,reload=1e-6,frB=0.731,mods=F,variants=FV),**{**AR[a],**q})); Lv.append(n)
        if c=="800": d=json.load(open(n+".json")); d["f"]["level"]="800"; json.dump(d,open(n+".json","w"),ensure_ascii=False)
if __name__=="__main__": print(" ".join(Lv))
