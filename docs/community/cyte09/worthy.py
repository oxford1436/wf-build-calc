# 2026-12-24 17:23 "워디 콤래더리는?" — 오라 4가지 비교 (기준 = 내츄럴 탈런트 + 보라 5 + 그로잉 파워)
import os,json,subprocess,math,copy
import gen,forma; from gen import V
from gun import W
from concurrent.futures import ThreadPoolExecutor
E={"sh0":"v_elec"}; N=forma.N; N.clear()
N.update({"gp":(E,3.23,0,0,1.5),"corr":({**E,"aura":"corrosive_projection"},2.98,.18,0,1.5),"worthy":({**E,"aura":"worthy_comradery"},2.98,0,0,1.5)})
FA=forma.FA
for k in list(V): del V[k]
for n,(f,st,sp,nz,c) in N.items(): V["W"+n]=dict(f=f,st=st,strip=sp)
gen.boar(); out=json.loads(subprocess.run(["node","../riven_pick/mc_detail.js","raw/boar_jobs.json"],capture_output=True,text=True).stdout); os.remove("raw/boar_jobs.json")
for x in out: json.dump([x],open("/tmp/cyW_"+x["name"].replace("|","_")+".json","w"))
B=.35   # 보어 기본 치명타 확률: 표시 105% ÷ (1 + 크리티컬 디셀러레이션 200%)
def sim(a):
    n,h,pas=a; r=[]
    for f in FA:
        for seed in ("11","22","33"):
            o=list(json.loads(subprocess.run(["node","../riven_pick/boar_sim.js",f"/tmp/cyW_W{n}_{f}.json"],capture_output=True,text=True,env={**os.environ,"GAP":str(.19*1.375/1.5),"TRIALS":"500","SEED":seed,"HEAD":str(h),"HCC":str(B*(pas+(.75 if n=="worthy" else 0)))}).stdout).values())[0]
            r+=[(f,math.log(12/(T+1/o["rate"]))) for c in o["T"].values() for T in c.values()]
    return a,r
C=[(0,0),(.05,0),(.05,3),(.15,0),(.15,3),(.5,3)]
with ThreadPoolExecutor(2) as ex: D=dict(ex.map(sim,[(n,h,p) for n in N for h,p in C]))
for h,p in C:
    b=D["gp",h,p]
    for n in N:
        d=D[n,h,p]; g=lambda fs:round(100*math.exp(sum(x[1]-y[1] for x,y in zip(d,b) if x[0] in fs)/sum(1 for x in d if x[0] in fs)),1)
        print("boar 약점",h,"패시브",p,n.ljust(7),g(FA),{f[:7]:g([f]) for f in FA})
forma.guns_base="gp"
with ThreadPoolExecutor(2) as ex: G={(k,n):p for k,n,p in ex.map(forma.one,[(k,n) for k in W for n in N])}
for k in W:
    for n in N:
        d=[G[k,n][q]/G[k,"gp"][q] for q in G[k,"gp"]]; print(k,n.ljust(7),round(100*math.exp(sum(map(math.log,d))/len(d)),1),[round(100*x) for x in d])
