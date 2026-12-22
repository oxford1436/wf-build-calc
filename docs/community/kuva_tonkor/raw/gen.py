# 2026-12-22 23:28 "깡딜만 쎄면 된다 — 리서플라이 속성 딜로스는 무시해도 되나, 탄약 효율이 필요한가"
import json,itertools,sys
W={"crowd":1,"crowd+{\"hpMult\":4}":1,"crowd+{\"hpMult\":16}":1,"crowd+{\"killRamp\":false}":1,"single":1,"boss":1,"crowd+{\"factions\":[\"grineer\"]}":1,"crowd+{\"factions\":[\"corpus\"]}":1,"crowd+{\"factions\":[\"infested\"]}":1,"crowd+{\"level\":100,\"steel\":false}":1}
F=["galvanized_chamber","primed_firestorm","vital_sense","vile_acceleration","__riven","serration","primed_magazine_warp","critical_delay"]
def sw(l,**r): return [r.get(x,x) for x in l]
B={"final":F,"PS":sw(F,critical_delay="point_strike"),"noPMW_VA":sw(F,primed_magazine_warp="vigilante_armaments"),"noPMW_VA_PS":sw(F,primed_magazine_warp="vigilante_armaments",critical_delay="point_strike"),"noPMW_HC":sw(F,primed_magazine_warp="heavy_caliber")}
RIV={"cd_ms_ae":["cd","ms","ammoeff"],"cc_ms_ae":["cc","ms","ammoeff"],"cd_cc_ms":["cd","cc","ms"],"dmg_cd_ms":["dmg","cd","ms"],"dmg_cc_ms":["dmg","cc","ms"],"dmg_cd_cc":["dmg","cd","cc"]}
def job(name,**k):
    ev=[{"n":r+"|"+b,"ids":ids,"val":"tox","arcane":"primary_merciless","riv":rs,"form":"3+1"} for r,rs in RIV.items() for b,ids in B.items()]
    json.dump(dict({"weights":W,"patch":{"resupplyElem":"viral"},"evals":ev},**k),open("raw/%s.args.json"%name,"w"))
if __name__=="__main__":
    n=[]
    for c in (0,0.15,0.3):
        for fx in (0,1):
            for cap in (0,3):
                nm="ev_c%s_f%d_s%d"%(c,fx,cap); job(nm,cast=c,fx=fx,o={"semiCap":cap}); n.append(nm)
    print(" ".join(n))
