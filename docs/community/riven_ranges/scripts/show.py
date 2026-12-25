"""Print the computed tables in a short form: python show.py <key> [...]"""
import json,os,sys
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D=json.load(open(os.path.join(R,"../../../data/riven_stats.json"),encoding="utf-8"))["stats"]
ko=lambda k:D[k]["ko"]
for k in sys.argv[1:]:
    print("=====",k)
    p=lambda s:os.path.join(R,"out",f"{k}.{s}.json")
    if os.path.exists(p("find")):
        d=json.load(open(p("find"),encoding="utf-8")); print("share",d["share"]); 
        for t in d["top"]: print("  ",t["r"],t["per"],"+".join(map(ko,t["t"])),"|"," · ".join(t["mods"]),"|",t["lay"])
        print("   screen:"," / ".join(f'{"+".join(map(ko,x["t"]))} {x["r"]}' for x in d["screen"][:8]))
    if os.path.exists(p("riven")):
        d=json.load(open(p("riven"),encoding="utf-8")); print("riv","+".join(map(ko,d["riv"])),"now",d.get("now"),"low",d["low"],"mid",d["mid"],"3+0",d["three0"],"| 2+1:"," / ".join(f'{"+".join(map(ko,x["t"]))} {x["r"]}' for x in d["two"]),"| lay",d["base"]["lay"],d["base"]["stat"])
        for a in d["alts"]: print("  ",ko(a["k"]),"low",a["low"],"none",a["none"],"→"," / ".join(f'{ko(x["k"])} {x["r"]}{x["per"]}' for x in a["alts"][:7]))
        print("   neg"," / ".join(f'{ko(x["k"])} {x["r"]}{"*" if x["noEff"] else ""}{"("+str(x["share"])+")" if x.get("share") is not None else ""}{x["per"] if x["r"]<99.5 else ""}' for x in d["neg"]))
    if os.path.exists(p("slots")):
        d=json.load(open(p("slots"),encoding="utf-8"))
        for s in d["slots"]:
            if "best" in s: print("  ",s["slot"],"빼면",s["drop"],"→"," / ".join(f'{x["ko"]} {x["r"]}{x["per"]}' for x in s["best"][:3]))
        if "noRiven" in d: print("   리벤 없음 →"," / ".join(f'{x["ko"]} {x["r"]}{x["per"]}' for x in d["noRiven"]))
        print("   아케인"," / ".join(f'{x["ko"]} {x["r"]}{x["per"]}' for x in d["arcs"]))
