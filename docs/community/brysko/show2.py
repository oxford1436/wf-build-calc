# absolute scores per scenario of each job's found build: python3 show2.py job...
import json,sys,math
for n in sys.argv[1:]:
    d=json.load(open("out_%s.json"%n)); 
    if d.get("bad") or "base" not in d: print(n,d); continue
    b=list(d["base"]["per"].values())
    if not b: print(n,"no base"); continue
    for f in (d.get("found") or [])+[v for v in d.get("variants") or [] if "per" in v]:
        if any(x is None for x in f["per"].values()): print(n, f["n"], "no Heat layout", f.get("lay")); continue
        a=[x*y for x,y in zip(b,f["per"].values())]; g=math.exp(sum(map(math.log,a))/len(a))
        print("%-9s geo %.2f"%(n,g),"[crowd hp4 hp16 kept single boss G C I]",[round(x,2) for x in a],"fr %.1f rate %.2f ms %.2f cc %.2f cd %.1f sc %.2f mag %s"%(f["stat"]["fr"],f["stat"]["rate"],f["stat"]["ms"],f["stat"]["cc"],f["stat"]["cd"],f["stat"]["sc"],f["stat"]["mag"]),f["lay"].replace("impact0.73+punct0.14+slash0.14+","").replace("impact0.33+punct0.33+slash0.33+",""),"CLASH" if f.get("clash") else "")
        print("          ",f["n"] if not f["n"].startswith("found") else "", " · ".join(f["mods"]),"|",f["arcane"])
