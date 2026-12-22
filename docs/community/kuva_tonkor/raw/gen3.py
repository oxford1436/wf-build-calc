# 2026-12-23 01:00 — the user's Kuva Tonkor (Toxin 54.4%, 7 mods + empty slot) and riven Parci-acridra (CD 146.9, ammo eff 55.3, fire rate 69.4, crit chance -127.6)
import json
from gen import W
U=["galvanized_chamber","primed_firestorm","vital_sense","vile_acceleration","amalgam_serration","primed_magazine_warp","critical_delay"]
CD,AE=["cd",1.469],["ammoeff",0.553]
def ev(n,ids,riv=None): 
    d={"n":n,"ids":ids,"val":"tox","arcane":"primary_merciless"}
    if riv: d["riv"]=riv
    return d
E=[ev("target ms",U+["__riven"],[CD,"ms",AE]),ev("now",U+["__riven"],[CD,AE,["fr",0.694],["cc",-1.276]]),ev("empty",U)]
for m in ("hammer_shot","vigilante_armaments","speed_trigger","serration","heavy_caliber","split_chamber","shred","hunter_munitions","caustic_induction","malignant_force","high_voltage","argon_scope","bladed_rounds"): E.append(ev("fill "+m,U+[m]))
for k in ("cc","dmg","fr","sc","tox","cold","elec","heat","impact","punct","slash","dur","reload","mag","fac_g","fac_c","fac_i"): E.append(ev("pos "+k,U+["__riven"],[CD,k,AE]))
NEG={"dmg":-1.485,"cc":-1.35,"fr":-.54,"sc":-.81,"impact":-1.62,"punct":-1.62,"slash":-1.62,"dur":-.9,"reload":-.45,"mag":-.45,"fac_g":-.405,"fac_c":-.405,"fac_i":-.405}
for k,v in NEG.items(): E.append(ev("neg "+k,U+["__riven"],[CD,"ms",AE,[k,v]]))
for k,v in NEG.items():
    if k!="cc": E.append(ev("ccneg "+k,U+["__riven"],[CD,"cc",AE,[k,v]]))
E.append(ev("ccneg ms",U+["__riven"],[CD,"cc",AE,["ms",-.81]]))
for c in (0.15,0.3):
    for cap in (0,3):
        for pct in (0.544,0.5984,0.6):
            if pct!=0.544 and cap: continue
            json.dump({"weights":W,"patch":{"resupplyElem":"viral"},"cast":c,"pct":pct,"o":{"semiCap":cap},"evals":E if pct==0.544 else E[:1]},open("u_c%s_s%d_p%s.args.json"%(c,cap,pct),"w"))
