# verification of the spam build (2026-12-22): every candidate mod and weapon arcane around it, other levels / aim times / factions / proc rates
from gen15 import *
F=[T,PH,GS,CF,GD,PG,PF,MM]; Lq=[]
def q(n,**k): J(n,k.pop("w",S1),**dict(dict(topaz=4,reload=1e-6,frB=0.731,mods=F,variants=OURS,**ARC["none"]),**k)); Lq.append(n)
q("v_search",search=True,fixArc=False,exclude="Kinbound|Cannonade",needElem="heat")
q("v_800"); d=json.load(open("v_800.json")); d["f"]["level"]="800"; json.dump(d,open("v_800.json","w"),ensure_ascii=False)
q("v_a015",o=dict(B,tAcq=0.15)); q("v_a03",o=dict(B,tAcq=0.3)); q("v_q01",frB=0.66)
q("v_fac",w={'crowd@1+{"factions":["grineer"],"hpMult":4}':1,'crowd@1+{"factions":["corpus"],"hpMult":4}':1,'crowd@1+{"factions":["infested"],"hpMult":4}':1})
q("v_nn",hel=None); q("v_244",S=244); q("v_norb",rb=False); q("v_hs5",**{k:v for k,v in ARC["hs5"].items()}); q("v_vel",**{k:v for k,v in ARC["vel"].items()})
q("v_slip",frB=0.831,variants=VS([("A with Slip",[T,PH,GS,CF,GD,PG,SL,MM])]))
if __name__=="__main__": print(" ".join(Lq))
