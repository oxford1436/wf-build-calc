# 2026-12-24 12:26 질문 "포르마를 바꾸면서까지 개선한다고 하면?" — 기준 = 앞의 추천(내츄럴 탈런트 + 보라 5). 위력·시전·오라·너리시 위력만 바꿈
import json,sys,subprocess,math,copy,os
import gen; from gen import V,R,H
from gun import W
from concurrent.futures import ThreadPoolExecutor
K=1.375;E={"sh0":"v_elec"}
N={ # f, 그로잉 파워까지 넣은 위력, 방어력 감소, 너리시 추가 위력, 시전 배수
 "base":(E,3.23,0,0,1.5),
 "now":({},3.23,0,0,1.375),
 "NTcorr":({"aura":"corrosive_projection"},2.98,.18,0,1.875),
 "corr+umb3":({**E,"aura":"corrosive_projection","strength":"276"},2.76,.18,0,1.5),
 "corr":({**E,"aura":"corrosive_projection"},2.98,.18,0,1.5),
 "prec":({**E,"strength":"254"},2.79,0,.9,1.5),
 "aug":({**E,"strength":"322"},3.47,0,0,1.5),
 "umb3":({**E,"strength":"276"},3.01,0,0,1.5),
 "umb3tf":({**E,"strength":"331"},3.56,0,0,1.5),
 "str243":({**E,"strength":"243"},2.68,0,0,1.5),
 "umb3_noNT":({**E,"strength":"276"},3.01,0,0,1.0),
 "umb3_noNT_yel":({"strength":"276"},3.01,0,0,1.375),
}
FA=["grineer","corpus","infested","corrupted"]
def boar():
    for k in list(V): del V[k]
    for n,(f,st,sp,nz,c) in N.items(): V["F"+n]=dict(f=f,st=st,strip=sp,**({"ex":{"elem":{"viralm":.45*nz}}} if nz else {}))
    gen.boar(); env={**os.environ}
    out=json.loads(subprocess.run(["node","../riven_pick/mc_detail.js","raw/boar_jobs.json"],capture_output=True,text=True).stdout)
    def sim(x):
        n,f=x["name"].split("|"); p=f"/tmp/cyF_{n}_{f}.json"; json.dump([x],open(p,"w")); c=N[n[1:]][4]; r=[]
        for seed in ("11","22","33"):
            o=list(json.loads(subprocess.run(["node","../riven_pick/boar_sim.js",p],capture_output=True,text=True,env={**env,"GAP":str(.19*K/c),"TRIALS":"500","SEED":seed}).stdout).values())[0]
            r+=[(l,math.log(12/(T+1/o["rate"]))) for cc in o["T"].values() for l,T in cc.items()]
        return n[1:],f,r
    with ThreadPoolExecutor(2) as ex: D={(n,f):r for n,f,r in ex.map(sim,out)}
    for n in N:
        g=lambda sel:round(100*math.exp(sum(a[1]-b[1] for f in FA for a,b in zip(D[n,f],D["base",f]) if sel(f,a[0]))/sum(1 for f in FA for a in D[n,f] if sel(f,a[0]))),1)
        print("boar",n.ljust(14),"all",g(lambda f,l:1),{f[:7]:g(lambda q,l:q==f) for f in FA},{l:g(lambda q,x:x==l) for l in("lo","hi","top")})
    os.remove("raw/boar_jobs.json")
def one(a):
    k,n=a; j=copy.deepcopy(W[k]); f,st,sp,nz,c=N[n]; j["cyte"]=True; j["build"]["arcane"]="primary_merciless"; j["f"].update(f); j["variants"]=[]; j["cast"]=round(.15*K/c,4)
    if nz: j["extAdd"]={"elem":{"viralm":.45*nz}}
    if k!="ogris":
        j["weights"]={s+json.dumps({"factions":[fa]}) if s.endswith("+") else s:1 for fa in ("grineer","corpus","infested","corrupted") for s in ("crowd+","boss+")}; j["weights"]['single+{"tier":"heavy"}']=1
    p=f"/tmp/cyF2_{k}_{n}.json"; json.dump(j,open(p,"w")); r=subprocess.run(["node","../u45/recheck.js",p],capture_output=True,text=True)
    try: return k,n,json.loads(r.stdout)["base"]["per"]
    except Exception: return k,n,{"err":r.stderr[-200:]}
def guns():
    with ThreadPoolExecutor(2) as ex: D={(k,n):p for k,n,p in ex.map(one,[(k,n) for k in W for n in N])}
    for k in W:
        print("##",k,[q.replace('"factions": ','') for q in D[k,"base"]],[round(x,2) for x in D[k,"base"].values()])
        for n in N:
            if "err" in D[k,n]: print(n,D[k,n]); continue
            d=[D[k,n][q]/D[k,"base"][q] for q in D[k,"base"]]; print(k,n.ljust(14),round(100*math.exp(sum(map(math.log,d))/len(d)),1),[round(100*x) for x in d])
if __name__=="__main__": boar(); guns()
