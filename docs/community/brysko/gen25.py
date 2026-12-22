# 2026-12-22 23:51: is fire rate worth it on the alt-fire spam? Velocity on/off, +45% from Amalgam Furax Body Count (Overframe 1104254), with both Tenacious Bonds
from gen24 import *
Lz=[]
for a,fa in (("none",()),("vel",("아케인 벨로시티",))):
    for b,x in (("0",{}),("45",{"frAdd":0.45})):
        n="fr_%s_%s"%(a,b); J(n,S1,topaz=4,S=268,reload=1e-6,frB=0.731,mods=F,variants=FV,fa=fa,extAdd=dict(T2,**x)); Lz.append(n)
if __name__=="__main__": print(" ".join(Lz))
