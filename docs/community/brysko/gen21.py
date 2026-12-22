# both survival arcanes dropped (user, 2026-12-22 21:50): which second Warframe arcane next to Pistoleer gives the most alt-fire spam damage
from gen17 import *
AR={"none":dict(fa=()),"velocity":dict(fa=("아케인 벨로시티",)),"hotshot":dict(fa=("아케인 핫 샷",)),"thermo5":dict(fa=("아케인 써모다이나믹",)),"precision":dict(fa=(),extAdd={"dmgAdd":3.0}),"awaken":dict(fa=(),extAdd={"dmgAdd":1.5}),"molt":dict(fa=(),S=328),"impetus12":dict(fa=(),S=340),"avenger":dict(fa=(),extAdd={"ccAdd":0.45})}
Lx=[]
for a,k in AR.items():
    n="fa_"+a; J(n,S1,**dict(dict(topaz=4,S=268,reload=1e-6,frB=0.731,variants=[],enum={"pool":POOL,"must":["Primed Heated Charge"]}),**k)); Lx.append(n)
if __name__=="__main__": print(" ".join(Lx))
