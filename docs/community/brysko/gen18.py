# friend's advice (2026-12-22 21:33): dump range, efficiency + strength, no Persistence -> Arcane Deflection. Energy per round is cut, so re-rank the
# Corecracker mods by speed; strength 229 (the friend's "cap") / 254 / 269 / 283 compared
from gen17 import *
Lf=[]
def f_(n,**k): J(n,k.pop("w",S1),**dict(dict(topaz=4,reload=1e-6,frB=0.731,mods=F,variants=OURS+VS([("E GS+AN",[T,PH,GS,CF,GD,PG,PF,AN]),("F LT+QD",[T,PH,LT,CF,GD,PG,PF,"Primed Quickdraw"])]),**ARC["none"]),**k)); Lf.append(n)
f_("fr_269"); f_("fr_229",S=229); f_("fr_254",S=254); f_("fr_283",S=283); f_("fr_800"); d=json.load(open("fr_800.json")); d["f"]["level"]="800"; json.dump(d,open("fr_800.json","w"),ensure_ascii=False)
f_("fr_q01",frB=0.66); f_("fr_fac",w={'crowd@1+{"factions":["grineer"],"hpMult":4}':1,'crowd@1+{"factions":["corpus"],"hpMult":4}':1,'crowd@1+{"factions":["infested"],"hpMult":4}':1})
f_("fr_srch",search=True,fixArc=False,exclude="Kinbound|Cannonade",needElem="heat",mods=SD)
J("fr_enum",S1,topaz=4,reload=1e-6,frB=0.731,variants=[],enum={"pool":POOL,"must":["Primed Heated Charge"]},**ARC["none"])
if __name__=="__main__": print(" ".join(Lf+["fr_enum"]))
