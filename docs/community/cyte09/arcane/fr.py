from f import *
import os
nm={AS:"애모",CS:"차지드"}; an={"M":"머시리스","O":"오버차지","N":"아케인없음"}
b=None
for n in ["rec","bat","rise1000","bat1000","wisp","wispbat"]:
    if any(not os.path.exists(f"sim_f_{n}@{f}.json") or os.path.getsize(f"sim_f_{n}@{f}.json")<9 for f in FAC): print(n,"없음"); continue
    R=lvt(load("f_"+n))
    for k,r in R.items():
        c,a=k.split("|")[:2]; t=[gm(r,L) for L in (65,315,1700)]
        if b is None or (n=="wisp" and c==AS and a=="M"): b=t
        print(n.ljust(8),nm[c].ljust(4),an[a].ljust(6),[round(x,2) for x in t],"속도(기준=100)",[round(100*y/x) for x,y in zip(t,b)],"1700팩션",[round(gm(r,1700,f),2) for f in FAC],"165",round(gm(r,165),2),"1550",round(gm(r,1550),2),"연사",round(r["rate"],1),"탄창",r["mag"])
