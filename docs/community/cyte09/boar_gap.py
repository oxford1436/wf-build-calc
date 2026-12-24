# 보어 프라임: 시전 공백(GAP)까지 바꾼 비교. 먼저 boar.sh를 돌려 /tmp/cy_*.json을 만들어 둘 것
import json,subprocess,math
FA=["grineer","corpus","infested","corrupted"]
def run(n,gap):
    s=[]
    for f in FA:
        for seed in ("11","22"):
            import os; o=list(json.loads(subprocess.run(["node","../riven_pick/boar_sim.js",f"/tmp/cy_{n}__{f}.json"],capture_output=True,text=True,env={**os.environ,"GAP":str(gap),"TRIALS":"500","SEED":seed}).stdout).values())[0]
            s+= [math.log(12/(T+1/o["rate"])) for c in o["T"].values() for T in c.values()]
    return sum(s)/len(s)
b=run("now",.19)
if __name__=="__main__":
  for n,g,t in [("now",.19,"지금"),("sh_v5",.19,"보라 5(공백 같다고 보면)"),("sh_v5",.26,"보라 5(노랑 빼서 공백 0.26)"),("sh_v3a2",.149,"노랑 2"),("str-55",.19,"트랜지언트→생존"),("str-55",.139,"트랜지언트→내추럴 탤런트"),("aura_corr",.19,"코로시브 프로젝션"),("rise_none",.19,"라이즈 뺌"),("hel_none",.19,"너리시 뺌"),("hel_roar",.19,"로어")]: print(t,round(100*math.exp(run(n,g)-b),1))
