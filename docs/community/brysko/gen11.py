# 2026-12-22 comparison with the YouTube build (raf5F5-LSiw), both builds with the owner's normal companion (Tenacious + Reinforced Bond)
from mk import *
from gen10 import G
P={"crowd@0":1,'crowd@0+{"hpMult":4}':1,'crowd@0+{"hpMult":16}':1,'single@0+{"hpMult":4}':1,"boss@0":1}
A={k.replace("@0","@1"):1 for k in P}; A.update({"crowd@1+{\"factions\":[\"%s\"]}"%f:1 for f in ("grineer","corpus","infested")}); del A['single@1+{"hpMult":4}']
A={'crowd@1':1,'crowd@1+{"hpMult":4}':1,'crowd@1+{"hpMult":16}':1,'single@1+{"hpMult":4}':1,"boss@1":1}
Y=["Galvanized Shot","Magnetic Might","Primed Heated Charge","Caustic Fortuity","Galvanized Diffusion","Primed Pistol Gambit","Primed Target Cracker","Primed Slip Magazine"]
YB=["Galvanized Shot","Ice Storm","Primed Slip Magazine","Primed Pistol Gambit","Galvanized Diffusion","Pistol Pestilence","Primed Target Cracker","Primed Heated Charge"]
V=[{"n":"MINE","mods":G,"arcane":"cascadia_flare"},{"n":"YOUTUBE","mods":Y,"arcane":"cascadia_flare"},{"n":"YT viral","mods":YB,"arcane":"cascadia_flare"},
   {"n":"MINE QD>Mag","mods":[x if x!="Primed Quickdraw" else "Magnetic Might" for x in G],"arcane":"cascadia_flare"},{"n":"MINE LT>Mag","mods":[x if x!="Lethal Torrent" else "Magnetic Might" for x in G],"arcane":"cascadia_flare"}]
B={"blastKillShot":False}
HS3=dict(fa=(),extAdd={"ccAdd":2.0})
ARC={"vel":dict(fa=("아케인 벨로시티",)),"hs3":HS3,"hs5":dict(fa=("아케인 핫 샷",)),"none":dict(fa=()),"hv":dict(fa=("아케인 핫 샷","아케인 벨로시티"))}
def J(n,w,**k): job(n,**dict(dict(S=269,topaz=4,rb=True,search=False,w=w,mods=G,variants=V,o=B),**k))
N=[]
for an,ak in ARC.items():
    for at,w in (("p",P),("a",A)):
        for inf in (0,1):
            for tz in ((3,4) if an in ("vel","hs3") else (4,)):
                n="y_%s_%s_%s_t%d"%(an,at,"inf" if inf else "rel",tz); N.append(n)
                J(n,w,topaz=tz,**dict(ak,**({"reload":1e-6} if inf else {})))
if __name__=="__main__": print(" ".join(N))
