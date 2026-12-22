# rank enumerated spam builds: speed = geo mean over the 4 scenarios (YouTube build = 100), save = kills per energy (crowd scenarios, YouTube = 100)
import json,math,sys
def g(p): return math.exp(sum(math.log(max(x,1e-9)) for x in p)/len(p))
rows=[]
for n in ["x_none","x_slip","x_qd","x_both"]:
    d=json.load(open("out_%s.json"%n)); k=d["enumKo"]
    for r in d["enum"]: rows.append((r["per"],r["rate"],[k[x] for x in r["ids"]],n))
yt=set("갈바나이즈드 샷,마그네틱 마이트,프라임드 히티드 차지,코스틱 포튜이티,갈바나이즈드 디퓨젼,프라임드 피스톨 갬빗,프라임드 타겟 크래커,프라임드 슬립 매거진".split(","))
Y=[r for r in rows if set(r[2])==yt][0]; print("YT",Y)
def sp(r): return 100*g(r[0])/g(Y[0])
def sv(r): return 100*(g(r[0][:3])/r[1])/(g(Y[0][:3])/Y[1])
if __name__=="__main__":
    print(len(rows)); 
    for key,nm in ((sp,"speed"),(lambda r:sp(r)*sv(r)/100,"speed*save"),(lambda r:sp(r)*(sv(r)/100)**.5,"speed*sqrt save")):
        print("==",nm)
        for r in sorted(rows,key=key,reverse=True)[:9]: print("%.0f save %.0f rate %.1f"%(sp(r),sv(r),r[1]),[round(x,1) for x in r[0]],r[3]," · ".join(r[2]))
