# re-search the 8 mods for each riven (stage 5) — raw-damage rivens vs ammo efficiency, 3+1 and 2+1
from gen import *
R=[(k,v,"3+1") for k,v in RIV.items()]+[("2_dmg_ae",["dmg","ammoeff"],"2+1"),("2_cd_ae",["cd","ammoeff"],"2+1"),("2_ms_ae",["ms","ammoeff"],"2+1"),("2_cc_ae",["cc","ammoeff"],"2+1"),("2_cd_ms",["cd","ms"],"2+1"),("2_dmg_cd",["dmg","cd"],"2+1")]
n=[]
for c in (0.15,0.3):
    for fx in (0,1):
        for cap in (0,3):
            for r,rs,form in R:
                nm="se_c%s_f%d_s%d_%s"%(c,fx,cap,r)
                json.dump({"weights":W,"patch":{"resupplyElem":"viral"},"cast":c,"fx":fx,"o":{"semiCap":cap},"riv":rs,"form":form,"vals":["tox"],"fixArc":1,"seeds":[{"n":b,"ids":ids} for b,ids in list(B.items())[:3]]},open("%s.args.json"%nm,"w")); n.append(nm)
print(" ".join(n))
