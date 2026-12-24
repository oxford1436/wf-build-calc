# 최종 후보: 아콘 컨티뉴어티 → 내츄럴 탈런트(시전 +50%), 황색 → 보라 5번째. 보어 = boar_sim(공백 = 0.19 × 1.375 ÷ 시전), 런처 = recheck(cast 0.15 / 0.3)
import json,sys,subprocess,math,copy,os
from gun import W
from boar_gap import run,b as B0
from concurrent.futures import ThreadPoolExecutor
K=1.375;E={"sh0":"v_elec"}
X={"지금":({},1.375,"now"),"내츄럴 탈런트":({},1.875,"now"),"보라 5만":(E,1.0,"sh_v5"),"내츄럴 탈런트 + 보라 5":(E,1.5,"sh_v5"),"내츄럴 탈런트 + 빨강(위력)":({"sh0":"c_str","strength":"313"},1.5,"sh_str"),"어거 시크릿츠":({"strength":"322"},1.375,"str+24"),"어거 시크릿츠 + 보라 5":({**E,"strength":"322"},1.0,"v5+str24")}
def one(a):
    k,n,c=a; j=copy.deepcopy(W[k]); f,s,_=X[n]; j["cyte"]=True; j["build"]["arcane"]="primary_merciless"; j["f"].update(f); j["variants"]=[]; j["cast"]=round(c*K/s,4)
    p=f"/tmp/cyf_{k}_{abs(hash(n))}_{c}.json"; json.dump(j,open(p,"w"))
    return k,n,c,json.loads(subprocess.run(["node","../u45/recheck.js",p],capture_output=True,text=True).stdout)["base"]["per"]
with ThreadPoolExecutor(2) as ex: D={(k,n,c):p for k,n,c,p in ex.map(one,[(k,n,c) for k in W for n in X for c in (.05,.15,.3)])}
gm=lambda a,b:round(100*math.exp(sum(math.log(a[q]/b[q]) for q in b)/len(b)),1)
out={}
for n,(f,s,v) in X.items():
    r={"보어":{g:round(100*math.exp(run(v,g*K/s)-run("now",g)),1) for g in(.13,.19,.27)}}
    for k in W: r[k]={c:gm(D[k,n,c],D[k,"지금",c]) for c in(.05,.15,.3)}
    out[n]=r; print(n,r)
json.dump(out,open("raw/final.json","w"),ensure_ascii=False,indent=0)
