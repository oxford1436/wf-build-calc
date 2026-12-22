# final candidates for spam (2026-12-22): YouTube build as it is (Hot Shot rank 3, topaz 4, strength 269 + 25 Growing Power), ours with other first arcanes, bodies
from gen14 import *
PH="Primed Heated Charge"; T="Primed Target Cracker"; LT="Lethal Torrent"; CF="Caustic Fortuity"; MM="Magnetic Might"; GD="Galvanized Diffusion"; PG="Primed Pistol Gambit"; PF="Primed Fulmination"; GS="Galvanized Shot"; SL="Primed Slip Magazine"; AN="Anemic Agility"
SA=[T,PH,GS,CF,GD,PG,PF,MM]; SB=[T,PH,LT,CF,GD,PG,PF,MM]; SC=[T,PH,LT,CF,GD,PG,PF,GS]; SD=[T,PH,LT,CF,GD,PG,PF,AN]
def VS(l): return [{"n":n,"mods":m,"arcane":"cascadia_flare"} for n,m in l]
OURS=VS([("A GS+MM",SA),("B LT+MM",SB),("C LT+GS",SC),("D LT+AN",SD)]); YTV=VS([("YT",Y),("YT slip>PF",SA)])
def go(n,fr,var,w=S1,**k): J(n,w,**dict(dict(topaz=3,reload=1e-6,frB=fr,variants=var),**k)); L.append(n)
L=[]
go("k_yt",0.831,YTV[:1],topaz=4,S=294,**HS3); go("k_yt8",0.731,YTV[1:],topaz=4,S=294,**HS3)
go("k_pers",0.731,OURS,**ARC["none"]); go("k_pers4",0.715,OURS,**ARC["none"]); go("k_vel",0.731,OURS,**ARC["vel"]); go("k_hs5",0.731,OURS,**ARC["hs5"]); go("k_hs3",0.731,OURS,**HS3)
go("k_tf",0.731,OURS,S=225,**ARC["none"]); go("k_t4",0.731,OURS,**dict(ARC["none"],topaz=4)); go("k_t5",0.731,OURS,**dict(ARC["none"],topaz=5)); go("k_s299",0.731,OURS,S=299,**ARC["none"])
go("k_merc",0.731,[dict(v,arcane="secondary_merciless") for v in OURS],**ARC["none"])
# boss / single target without kills: basic fire with the real reload
P2={"boss@0":1,'single@0+{"hpMult":4}':1}
go("k_boss",1,OURS+VS([("MAIN",G)]),w=P2,**dict(ARC["none"],reload=2)); go("k_bossyt",1,YTV[:1],w=P2,**dict(HS3,topaz=4,S=294,reload=2)); go("k_bossmain",1,VS([("MAIN",G)]),w=P2,**dict(ARC["vel"],reload=2))
if __name__=="__main__": print(" ".join(L))
