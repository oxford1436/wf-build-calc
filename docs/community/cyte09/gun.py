# 런처 3개: 프레임 조건마다 u45/recheck.js 작업 파일 (무기 세팅 고정) → 점수 비교
import json,sys,subprocess,math,os
from gen import V,R
from concurrent.futures import ThreadPoolExecutor
LV=[65,100,165,315]
arb=lambda fa:{**{'crowd+'+json.dumps({"factions":[fa],"level":l,"levelSteps":[0,0,0]}):1 for l in LV},'boss+'+json.dumps({"factions":[fa],"level":165,"levelSteps":[0,0,0]}):1}
SP={"crowd":1,'crowd+{"killRamp":false}':1,'single+{"tier":"heavy"}':1,"boss":1}
W={
 "zarr":dict(w="kuva_zarr",f={"valtype":"tox","valpct":"36.9","level":"150","steel":True,"scenario":"crowd"},val={"type":"tox","pct":.369},weights=SP,build=dict(n="z",mods=["Primed Firestorm","Galvanized Chamber","Critical Delay","Vital Sense","Riven","Speed Trigger","Vile Acceleration","Amalgam Serration"],rivStats=[["cd",1.43],["ms",1.021],["cc",1.819],["dur",-.845]])),
 "tonkor":dict(w="kuva_tonkor",f={"valtype":"tox","valpct":"54.4","level":"150","steel":True,"scenario":"crowd"},val={"type":"tox","pct":.544},patch={"resupplyElem":"viral"},weights=SP,build=dict(n="t",mods=["Galvanized Chamber","Primed Firestorm","Vital Sense","Vile Acceleration","Riven","Amalgam Serration","Primed Magazine Warp","Critical Delay"],rivStats=[["cd",1.469],["ms",1.0],["ammoeff",.553]])),
 "ogris":dict(w="kuva_ogris",f={"valtype":"heat","valpct":"28.7","level":"100","steel":False,"scenario":"crowd"},val={"type":"heat","pct":.287},patch={"resupplyElem":"elec"},weights=arb("grineer"),build=dict(n="o",mods=["Malignant Force","Riven","Primed Firestorm","Galvanized Chamber","Nightwatch Napalm","High Voltage","Primed Bane Of Grineer","Vile Acceleration"],rivStats=[["fr",.741],["ms",1.096],["dmg",2.032]])),
}
def one(a):
    k,n=a; j=json.loads(json.dumps(W[k])); v=V[n]; j["cyte"]=True; j["build"]["arcane"]="primary_merciless"; j["f"].update(v.get("f",{})); j["variants"]=[]
    if "ab" in v: j["ab"]=v["ab"]
    if v.get("ex"): return k,n,None
    p=f"/tmp/cyg_{k}_{n.replace('>','_')}.json"; json.dump(j,open(p,"w"))
    r=subprocess.run(["node","../u45/recheck.js",p],capture_output=True,text=True)
    try: return k,n,json.loads(r.stdout)["base"]
    except Exception: return k,n,{"err":(r.stderr or r.stdout)[-300:]}
if __name__=="__main__":
    ks=sys.argv[1].split(",") if len(sys.argv)>1 else list(W); T=[(k,n) for k in ks for n in V]
    with ThreadPoolExecutor(2) as ex: res=list(ex.map(one,T))
    out={}
    for k,n,b in res:
        if b: out.setdefault(k,{})[n]=b
    for k in out:
        b0=out[k]["now"]; print("##",k,b0.get("lay"),b0.get("stat"),{q[:40]:round(x,3) for q,x in b0["per"].items()})
        rows=[]
        for n,b in out[k].items():
            if "err" in b: print(n,b); continue
            d=[b["per"][q]/b0["per"][q] for q in b0["per"]]; rows.append((math.exp(sum(map(math.log,d))/len(d)),n,[round(100*x) for x in d]))
        for g,n,d in sorted(rows,reverse=True): print(n.ljust(12),round(100*g,1),d)
    json.dump(out,open(R+"gun_"+"_".join(ks)+".json","w"),ensure_ascii=False)
