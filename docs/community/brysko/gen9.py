from mk import *
from gen5 import WM
from gen7 import F, sw
V=[{"n":"arc cascadia_flare","swap":{},"arcane":"cascadia_flare"},{"n":"arc secondary_merciless","swap":{},"arcane":"secondary_merciless"},sw("Primed Fulmination","Anemic Agility"),sw("Primed Fulmination","Primed Slip Magazine"),sw("Primed Pistol Gambit","Hornet Strike"),sw("Primed Quickdraw","Pistol Elementalist"),sw("Primed Quickdraw","Anemic Agility"),sw("Caustic Fortuity","Magnetic Might"),sw("Caustic Fortuity","Pistol Elementalist"),sw("Lethal Torrent","Anemic Agility"),sw("Galvanized Diffusion","Anemic Agility"),sw("Primed Pistol Gambit","Pistol Elementalist"),sw("Caustic Fortuity","Sensate Shot"),sw("Primed Pistol Gambit","Galvanized Shot")]
C=dict(S=269,fa=("아케인 벨로시티",),search=False,w=WM,mods=F,variants=V,needElem="heat")
B={"blastKillShot":False}
import copy
def J(n,o=None,f=None,**k):
    job(n,o=dict(B,**(o or {})),**dict(C,**k))
    if f: d=json.load(open(n+".json")); d["f"].update(f); json.dump(d,open(n+".json","w"),ensure_ascii=False)
J("r_base"); J("r_a015",{"tAcq":0.15}); J("r_a03",{"tAcq":0.3}); J("r_alt417",atkPatch=None); J("r_arb",f={"level":"100","steel":False}); J("r_800",f={"level":"800"}); J("r_eng",{"blastKillShot":True}); J("r_notb",mb=[]); J("r_T0",topaz=0)
d=json.load(open("r_alt417.json")); d["frAlt"]=4.1667; json.dump(d,open("r_alt417.json","w"),ensure_ascii=False)
# also the full coordinate search from the final build, all secondary arcanes, for the record
job("s_final",S=269,fa=("아케인 벨로시티",),w=WM,mods=F,needElem="heat",exclude="Kinbound",o=B)
