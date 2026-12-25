import json,glob,sys
for n in sys.argv[1:]:
    ds=[json.load(open(f,encoding="utf-8")) for f in sorted(glob.glob(f"out/{n}.json")+glob.glob(f"out/{n}.[0-9]*.json"))]
    d=ds[0]; print("=====",n,d["atk"],"cand",d["nCand"]); print("scen",[s+("*%d"%d["wt"][s] if d["wt"][s] else "(ref)") for s in d["scen"]])
    rows=[("seed",x) for x in d["seeds"]]; seen=set()
    f=sorted((x for q in ds for x in q["found"]),key=lambda x:-x["r"])
    for x in f:
        k=(tuple(sorted(x["en"])),x["arcane"],json.dumps(x["riv"]))
        if k in seen: continue
        seen.add(k); rows.append(("found",x))
    for t,x in rows[:len(d["seeds"])+7]:
        print(t,x["r"],x["rel"],"|",x["arcKo"],"|",x["lay"],"|",x["stat"]); print("    per",x["per"],"riv",x["riv"] if isinstance((x["riv"] or [0])[0],str) else "owned","<-",x["n"][:60]); print("   ","· ".join(x["mods"]))
