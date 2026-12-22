import json,sys,math
ref=None
for n in sys.argv[1:]:
    d=json.load(open("out_%s.json"%n)); b=list(d["base"]["per"].values())
    for v in d["variants"]:
        a=[x*y for x,y in zip(b,v["per"].values())]; g=lambda p: math.exp(sum(map(math.log,p))/len(p)); r=v["stat"]["rate"]
        sp=g(a); sv=g(a[:3] if len(a)>3 else a)/r
        if ref is None: ref=(sp,sv)
        print("%-10s %-10s speed %.2f = %3.0f | kills/shot %3.0f | %.1f sh/s cc %.2f cd %.1f"%(n,v["n"],sp,100*sp/ref[0],100*sv/ref[1],r,v["stat"]["cc"],v["stat"]["cd"]),[round(x,1) for x in a],"CLASH" if v["clash"] else "")
