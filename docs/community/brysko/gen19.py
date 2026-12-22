# robustness of the finalists for the range-dump body (2026-12-22)
from gen17 import *
FIN=VS([("A old",SA),("B GS>LT",SB),("E MM>AN",[T,PH,GS,CF,GD,PG,PF,AN]),("G PG>LT",[T,PH,GS,CF,GD,LT,PF,MM]),("I PG>AN",[T,PH,GS,CF,GD,AN,PF,MM]),("H MM,PG>LT,AN",[T,PH,GS,CF,GD,LT,PF,AN])])
Lr=[]
def r_(n,**k): J(n,k.pop("w",S1),**dict(dict(topaz=4,reload=1e-6,frB=0.731,mods=F,variants=FIN,**ARC["none"]),**k)); Lr.append(n)
FA={'crowd@1+{"factions":["%s"],"hpMult":4}'%f:1 for f in ("grineer","corpus","infested")}
r_("ra_base"); r_("ra_t0",topaz=0); r_("ra_t2",topaz=2); r_("ra_800"); d=json.load(open("ra_800.json")); d["f"]["level"]="800"; json.dump(d,open("ra_800.json","w"),ensure_ascii=False)
r_("ra_fac",w=FA); r_("ra_244",S=244); r_("ra_q01",frB=0.66); r_("ra_a03",o=dict(B,tAcq=0.3)); r_("ra_a015",o=dict(B,tAcq=0.15)); r_("ra_nn",hel=None); r_("ra_0",w={k.replace("@1","@0"):1 for k in S1})
if __name__=="__main__": print(" ".join(Lr))
