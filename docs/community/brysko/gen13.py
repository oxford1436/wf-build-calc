# one-slot changes of the YouTube build (Hot Shot rank 3 + Pistoleer up, alt-fire) and a spam version of ours (2026-12-22)
from gen11 import *
def s(m,*sw):
    m=list(m)
    for a,b in sw: m[m.index(a)]=b
    return m
VV=[{"n":"YOUTUBE","mods":Y},{"n":"YT Slip>PFulm","mods":s(Y,("Primed Slip Magazine","Primed Fulmination"))},{"n":"YT GShot>Lethal","mods":s(Y,("Galvanized Shot","Lethal Torrent"))},{"n":"YT GShot>PFulm","mods":s(Y,("Galvanized Shot","Primed Fulmination"))},
 {"n":"YT GShot>Anemic","mods":s(Y,("Galvanized Shot","Anemic Agility"))},{"n":"SPAM (ours QD>Mag Slip>PFulm)","mods":s(G,("Primed Quickdraw","Magnetic Might"),("Primed Slip Magazine","Primed Fulmination"))},{"n":"ours QD>PFulm","mods":s(G,("Primed Quickdraw","Primed Fulmination"))}]
for v in VV: v["arcane"]="cascadia_flare"
J("w_hs3_a",A,topaz=4,reload=1e-6,variants=VV,**HS3); J("w_hs3_p",P,topaz=4,reload=1e-6,variants=VV,**HS3)
J("w_ps_a",A,topaz=3,reload=1e-6,variants=VV,**ARC["none"]); J("w_ps254_a",A,topaz=3,S=254,reload=1e-6,variants=VV,**ARC["none"]); J("w_ps_p",P,topaz=3,reload=1e-6,variants=VV,**ARC["none"]); J("w_ps_arel",A,topaz=3,variants=VV,**ARC["none"])
J("w_nn_a",A,topaz=4,reload=1e-6,hel=None,variants=VV[:1],**HS3)
