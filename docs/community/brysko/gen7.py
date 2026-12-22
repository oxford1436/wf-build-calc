from mk import *
from gen5 import WM
F=["Primed Target Cracker","Primed Heated Charge","Lethal Torrent","Caustic Fortuity","Primed Quickdraw","Galvanized Diffusion","Primed Fulmination","Primed Pistol Gambit"]
ARC=["cascadia_flare","secondary_merciless","secondary_encumber","secondary_enervate","secondary_shiver","cascadia_empowered","conjunction_voltage"]
C=dict(S=269,search=False,w=WM,o={"blastKillShot":False},mods=F)
V=[{"n":"arc "+a,"swap":{},"arcane":a} for a in ARC]
def sw(a,b): return {"n":a+" -> "+b,"swap":{a:b}}
V+=[sw("Primed Fulmination","Anemic Agility"),sw("Primed Fulmination","Primed Slip Magazine"),sw("Primed Fulmination","Ice Storm"),sw("Primed Fulmination","Hornet Strike"),sw("Primed Fulmination","Fulmination"),sw("Primed Quickdraw","Pistol Elementalist"),sw("Primed Quickdraw","Quickdraw"),sw("Primed Heated Charge","Heated Charge"),sw("Primed Pistol Gambit","Hornet Strike"),sw("Galvanized Diffusion","Barrel Diffusion"),sw("Caustic Fortuity","Creeping Bullseye"),sw("Caustic Fortuity","Magnetic Might"),sw("Primed Pistol Gambit","Kinbound Gunslinger")]
V+=[{"n":"NerdStash gas+mag","mods":["Primed Pistol Gambit","Primed Heated Charge","Primed Target Cracker","Pistol Pestilence","Jolt","Ice Storm","Galvanized Diffusion","Lethal Torrent"],"arcane":"secondary_encumber"},
    {"n":"games.gg Fan","mods":["Galvanized Diffusion","Lethal Torrent","Primed Target Cracker","Pistol Elementalist","Sensate Shot","Pummel","Primed Heated Charge","Pistol Pestilence"],"arcane":"secondary_enervate"},
    {"n":"intoindie Hotshot","mods":["Galvanized Diffusion","Lethal Torrent","Primed Pistol Gambit","Primed Target Cracker","Primed Heated Charge","Pistol Elementalist","Sensate Shot","Caustic Fortuity"],"arcane":"cascadia_flare"},
    {"n":"arca single heat (Hornet)","mods":["Galvanized Diffusion","Lethal Torrent","Primed Target Cracker","Primed Heated Charge","Pistol Elementalist","Hornet Strike","Ice Storm","Creeping Bullseye"],"arcane":"cascadia_flare"}]
for n,fa in (("f_vel",("아케인 벨로시티",)),("f_hs",("아케인 핫 샷",)),("f_th",("아케인 써모다이나믹",)),("f_no",()),("f_hv",("아케인 핫 샷","아케인 벨로시티")),("f_ht",("아케인 핫 샷","아케인 써모다이나믹"))):
    job(n,fa=fa,variants=V,**C)
job("f_velRB",fa=("아케인 벨로시티",),variants=V[:1],rb=True,**C); job("f_velP",fa=("아케인 벨로시티",),variants=V[:1],ex=3.59,**C); job("f_vel299",fa=("아케인 벨로시티",),variants=V[:1],**dict(C,S=299))
job("f_velT0",fa=("아케인 벨로시티",),topaz=0,variants=V[:1],**C); job("f_velT5",fa=("아케인 벨로시티",),topaz=5,variants=V[:1],**C); job("f_velNN",fa=("아케인 벨로시티",),hel=None,variants=V[:1],**C)
job("f_velNoT",fa=("아케인 벨로시티",),variants=V[:1],**dict(C,)); 
