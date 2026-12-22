from mk import *
WM={"crowd@0":1,'crowd@0+{"hpMult":4}':1,'crowd@0+{"hpMult":16}':1,'single@0+{"hpMult":4}':1,"boss@0":1,
    "crowd@1":1,'crowd@1+{"hpMult":4}':1,'crowd@1+{"hpMult":16}':1,'crowd@1+{"factions":["grineer"]}':1,'crowd@1+{"factions":["corpus"]}':1,'crowd@1+{"factions":["infested"]}':1}
C=dict(w=WM,needElem="heat",exclude="Kinbound",o={"blastKillShot":False})
V=[{"n":"B hotshot (intoindie)","mods":["Galvanized Diffusion","Lethal Torrent","Primed Pistol Gambit","Primed Target Cracker","Primed Heated Charge","Pistol Elementalist","Sensate Shot","Caustic Fortuity"],"arcane":"cascadia_flare","seed":False},
   {"n":"B2 hotshot + Hornet","mods":["Galvanized Diffusion","Lethal Torrent","Hornet Strike","Primed Target Cracker","Primed Heated Charge","Pistol Elementalist","Caustic Fortuity","Primed Fulmination"],"arcane":"cascadia_flare"},
   {"n":"GG 2nd (games.gg heat)","mods":["Galvanized Diffusion","Lethal Torrent","Primed Target Cracker","Pistol Elementalist","Sensate Shot","Pummel","Primed Heated Charge","Magnetic Might"],"arcane":"secondary_enervate"}]
job("m_hs",variants=V,**C); job("m_vel",fa=("아케인 벨로시티",),variants=V,**C); job("m_th",fa=("아케인 써모다이나믹",),variants=V,**C); job("m_hv",fa=("아케인 핫 샷","아케인 벨로시티"),**C); job("m_ht",fa=("아케인 핫 샷","아케인 써모다이나믹"),**C)
job("m_hsP",ex=3.58,**C); job("m_hs5",topaz=5,**C); job("m_hs1",topaz=1,**C); job("m_hsNN",hel=None,**C)
