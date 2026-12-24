# 시전 속도까지 넣은 비교: 지금(노랑 +37.5%)의 시전 끊김을 c초라 놓고 1 ÷ (1 + 시전 속도)로 늘리고 줄임
import json,sys,subprocess,math,copy
from gen import V,R
from gun import W
from concurrent.futures import ThreadPoolExecutor
K=1.375
X={ # 이름: (V 이름 또는 f, 시전 속도 배수)
 "now":({},K),"보라 5(노랑 뺌)":(V["sh>v5"]["f"],1.0),"노랑 2 보라 3":(V["sh>v3a2"]["f"],1.75),
 "트랜지언트→내추럴 탤런트":({"strength":"243"},K+.5),"트랜지언트→생존 모드":({"strength":"243"},K),"보라 5 + 내추럴 탤런트":({"sh0":"v_elec","strength":"243"},1.5),
 "트랜지언트→어거 시크릿츠":({"strength":"267"},K),
}
def one(a):
    k,n,c=a; j=copy.deepcopy(W[k]); f,s=X[n]; j["cyte"]=True; j["build"]["arcane"]="primary_merciless"; j["f"].update(f); j["variants"]=[]; j["cast"]=round(c*K/s,4)
    p=f"/tmp/cyc_{k}_{abs(hash(n))}_{c}.json"; json.dump(j,open(p,"w"))
    r=subprocess.run(["node","../u45/recheck.js",p],capture_output=True,text=True); return k,n,c,json.loads(r.stdout)["base"]
T=[(k,n,c) for k in W for n in X for c in (0,.15,.3)]
with ThreadPoolExecutor(2) as ex: res=list(ex.map(one,T))
D={(k,n,c):b for k,n,c,b in res}
for k in W:
    for n in X:
        print(k.ljust(7),n.ljust(18),{c:round(100*math.exp(sum(math.log(D[k,n,c]["per"][q]/D[k,"now",c]["per"][q]) for q in D[k,n,c]["per"])/len(D[k,n,c]["per"])),1) for c in(0,.15,.3)})
json.dump([[k,n,c,b["per"]] for k,n,c,b in res],open(R+"cast.json","w"),ensure_ascii=False)
