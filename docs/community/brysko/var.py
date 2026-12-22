import json,sys,math
base=None
for n in sys.argv[1:]:
    d=json.load(open("out_%s.json"%n)); sc=d["scen"]; b=list(d["base"]["per"].values()); g=lambda p,w: math.exp(sum((w if "@0" in s else 1)*math.log(max(x,1e-9)) for s,x in zip(sc,p))/sum((w if "@0" in s else 1) for s in sc))
    if base is None: base=(g(b,1),g(b,3))
    print("== %s abs %.1f / primary-weighted %.1f"%(n,100*g(b,1)/base[0],100*g(b,3)/base[1]),d["base"]["lay"],{k:d["base"]["stat"][k] for k in("cc","cd","sc","rate","fr","ms","mag")},[round(x,2) for x in b])
    for v in d.get("variants") or []:
        if "per" not in v or any(x is None for x in v["per"].values()): print("   ",v.get("n"),v.get("err") or v.get("lay")); continue
        p=[x*y for x,y in zip(b,v["per"].values())]; print("   %-42s %5.1f / %5.1f"%(v["n"],100*g(p,1)/g(b,1),100*g(p,3)/g(b,3)),v["lay"],"CLASH" if v.get("clash") else "", "fr",v["stat"]["fr"],"rate",v["stat"]["rate"])
