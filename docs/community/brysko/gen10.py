from mk import *
from gen5 import WM
from gen7 import F, sw
G=[x if x!="Primed Fulmination" else "Primed Slip Magazine" for x in F]
B={"blastKillShot":False}
V=[{"n":"final","swap":{},"arcane":"cascadia_flare"},sw("Primed Slip Magazine","Primed Fulmination"),sw("Primed Slip Magazine","Anemic Agility"),sw("Caustic Fortuity","Anemic Agility"),sw("Lethal Torrent","Anemic Agility"),sw("Caustic Fortuity","Merciless Gunfight"),sw("Caustic Fortuity","Magnetic Might"),sw("Primed Quickdraw","Pistol Elementalist"),sw("Primed Pistol Gambit","Hornet Strike"),sw("Galvanized Diffusion","Anemic Agility"),
 {"n":"merciless","swap":{},"arcane":"secondary_merciless"},{"n":"encumber","swap":{},"arcane":"secondary_encumber"},{"n":"enervate","swap":{},"arcane":"secondary_enervate"},
 {"n":"intoindie Hotshot","mods":["Galvanized Diffusion","Lethal Torrent","Primed Pistol Gambit","Primed Target Cracker","Primed Heated Charge","Pistol Elementalist","Sensate Shot","Caustic Fortuity"],"arcane":"cascadia_flare"},
 {"n":"NerdStash","mods":["Primed Pistol Gambit","Primed Heated Charge","Primed Target Cracker","Pistol Pestilence","Jolt","Ice Storm","Galvanized Diffusion","Lethal Torrent"],"arcane":"secondary_encumber"}]
def J(n,**k): job(n,**dict(dict(S=269,fa=("아케인 벨로시티",),search=False,w=WM,mods=G,variants=V,o=B),**k))
J("g_vel"); J("g_hs",fa=("아케인 핫 샷",)); J("g_th",fa=("아케인 써모다이나믹",)); J("g_no",fa=()); J("g_hv",fa=("아케인 핫 샷","아케인 벨로시티")); J("g_nn",hel=None); J("g_T0",topaz=0); J("g_T4",topaz=4); J("g_flmax",extAdd={"dmgAdd":4.8},arcane=None,variants=[{"n":"no arcane + 480% damage always","swap":{},"arcane":None}])
J("g_299",S=299); J("g_800",o=B); J("g_a015",o=dict(B,tAcq=0.15)); J("g_a03",o=dict(B,tAcq=0.3))
d=json.load(open("g_800.json")); d["f"]["level"]="800"; json.dump(d,open("g_800.json","w"),ensure_ascii=False)
