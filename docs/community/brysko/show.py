import json,sys
for n in [a for a in sys.argv[1:] if a[0]!="-"]:
    try: d=json.load(open("out_%s.json"%n))
    except Exception as e: print(n,"ERR",e); continue
    if d.get("bad"): print(n,"BAD",d["bad"]); continue
    b=d["base"]; g=1
    import math
    geo=math.exp(sum(math.log(max(1e-12,x)) for x in b["per"].values())/len(b["per"]))
    print("==",n,d["atk"],"base geo %.3f"%geo,b["lay"],b["stat"].get("cc"),b["stat"].get("cd"),"sc",b["stat"].get("sc"),"rate",b["stat"].get("rate"),"fr",b["stat"].get("fr"),"ms",b["stat"].get("ms"),"mag",b["stat"].get("mag"))
    print("   ",[round(x,2) for x in b["per"].values()], d.get("errs"))
    for f in (d.get("found") or []): print("  F %.3f abs %.3f"%(f["geo"],f["geo"]*geo)," · ".join(f["mods"]),"|",f["arcane"],f["lay"],"cc",f["stat"]["cc"],"cd",f["stat"]["cd"],"ms",f["stat"]["ms"],"rate",f["stat"]["rate"],"mag",f["stat"]["mag"],list(f["per"].values()))
    for v in (d.get("variants") or []):
        if v.get("err"): print("  V",v); continue
        print("  V %-34s %.3f abs %.3f"%(v["n"],v["geo"],v["geo"]*geo),v["arcane"],"CLASH" if v.get("clash") else "",list(v["per"].values()),"cc",v["stat"]["cc"],"sc",v["stat"]["sc"],"rate",v["stat"]["rate"],v["lay"])
    if "-s" in sys.argv: pass
