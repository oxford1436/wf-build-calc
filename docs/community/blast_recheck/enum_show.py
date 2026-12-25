# combine the exhaustive runs of one mod pool over several conditions: python enum_show.py a.json b.json …
import json,math,sys
R=[json.load(open(f"out/{n}_r.json",encoding="utf-8")) for n in sys.argv[1:]]; K=R[0]["enumKo"]; M={}
for i,r in enumerate(R):
    bp=[r["base"]["per"][s] for s in r["scen"]]; br=r["base"]["stat"]["rate"]
    for x in r["enum"]: M.setdefault(tuple(sorted(x["ids"])),{})[i]=([max(1e-9,p)/q for p,q in zip(x["per"],bp)],x["rate"]/br)
rows=[]
for k,v in M.items():
    if len(v)<len(R): continue
    gs=[math.exp(sum(map(math.log,v[i][0]))/len(v[i][0])) for i in range(len(R))]; g=math.exp(sum(map(math.log,gs))/len(gs)); rows.append((g,v[0][1],min(min(v[i][0]) for i in v),[[round(100*z) for z in v[i][0]] for i in range(len(R))],"·".join(K[z] for z in k)))
rows.sort(key=lambda t:-t[0])
for t in rows[:12]: print(round(100*t[0],1),"rate",round(100*t[1]),"energy/kill",round(100*t[1]/t[0]),"min",round(100*t[2]),t[3],t[4])
print("-- min over every condition >= 0.99"); 
for t in [t for t in rows if t[2]>=0.99][:8]: print(round(100*t[0],1),"rate",round(100*t[1]),"energy/kill",round(100*t[1]/t[0]),"min",round(100*t[2]),t[3],t[4])
