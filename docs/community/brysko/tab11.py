# geo score of every variant per job (rows) — python3 tab11.py jobs...
import json,sys,math
for n in sys.argv[1:]:
    d=json.load(open("out_%s.json"%n)); b=list(d["base"]["per"].values()); r=[]
    for v in d["variants"]:
        a=[x*y for x,y in zip(b,v["per"].values())]; r.append("%s %.2f (%s sh/s %.1f)"%(v["n"],math.exp(sum(map(math.log,a))/len(a)),"/".join("%.1f"%x for x in a),v["stat"]["rate"]))
    print(n,"|"," | ".join(r[:2]+["%s"%x.split(" (")[0] for x in r[2:]]))
