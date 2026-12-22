# rank the enumerated builds: python3 en.py job [weight of the primary fire scenarios]
import json,sys,math
n=sys.argv[1]; wp=float(sys.argv[2]) if len(sys.argv)>2 else 1
d=json.load(open("out_%s.json"%n)); sc=d["scen"]; W=[wp if "@0" in s else 1 for s in sc]
def g(p): return math.exp(sum(w*math.log(max(x,1e-9)) for w,x in zip(W,p))/sum(W))
R=sorted(d["enum"],key=lambda r:-g(r["per"])); k=d["enumKo"]; best=g(R[0]["per"])
print(n,"wp",wp,len(R))
for r in R[:int(sys.argv[3]) if len(sys.argv)>3 else 8]: print("%.1f"%(100*g(r["per"])/best)," · ".join(k[x] for x in r["ids"]),r["rate"],[round(x,2) for x in r["per"]])
