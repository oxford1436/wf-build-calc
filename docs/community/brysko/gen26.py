# 2026-12-23 00:09 "코어크래커에 리썰 토렌트는 안써?" — Lethal Torrent in each slot of the final spam build, 9 conditions, both Tenacious Bonds + Velocity
from gen24 import *
names=["T","PH","GS","CF","GD","PG","PF","MM"]
LT_=LT
base=dict(zip(names,[T,PH,GS,CF,GD,PG,PF,MM]))
V26=VS([("now",[base[n] for n in names])]+[("LT for "+k,[LT_ if n==k else base[n] for n in names]) for k in names if k!="PH"])
Lq=[]
for c,q in CO.items():
    q=dict(q); w=q.pop("w",S1); n="lt_"+c
    J(n,w,**dict(dict(topaz=4,S=268,reload=1e-6,frB=0.731,mods=F,variants=V26,fa=("아케인 벨로시티",),extAdd=T2),**q)); Lq.append(n)
    if c=="800": d=json.load(open(n+".json")); d["f"]["level"]="800"; json.dump(d,open(n+".json","w"),ensure_ascii=False)
J("lt_novel",S1,topaz=4,S=268,reload=1e-6,frB=0.731,mods=F,variants=V26,extAdd=T2); Lq.append("lt_novel")
if __name__=="__main__": print(" ".join(Lq))
