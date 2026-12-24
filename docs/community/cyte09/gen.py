# 2026-12-24 사용자 사이트-09 세팅 검토: 프레임 조건만 바꾸고 무기 세팅은 그대로 (보어 프라임 = boar_sim, 런처 = u45/recheck.js)
import json,os,sys
H=os.path.dirname(os.path.abspath(__file__));R=H+"/raw/"
# 이름: f 덮어쓰기 / ab 어빌리티 / st 그로잉 파워까지 넣은 위력 / ro 로어 / fin 이클립스 / strip 방어력 감소 / ex 추가 버프
V={
 "now":dict(),
 "rise>molt":dict(f={"fa0":"몰트 어그먼티드"},st=3.83),
 "rise>none":dict(f={"fa0":""}),
 "aura>corr":dict(f={"aura":"corrosive_projection"},st=2.98,strip=.18),
 "aura>none":dict(f={"aura":""},st=2.98),
 "str+15":dict(f={"strength":"313"},st=3.38),
 "str+24":dict(f={"strength":"322"},st=3.47),
 "str+39":dict(f={"strength":"337"},st=3.62),
 "str-44":dict(f={"strength":"254"},st=2.79),
 "str-55":dict(f={"strength":"243"},st=2.68),
 "str-99":dict(f={"strength":"199"},st=2.24),
 "sh>v5":dict(f={"sh0":"v_elec"}),
 "sh>str":dict(f={"sh0":"c_str","strength":"313"},st=3.38),
 "sh>v3a2":dict(f={"sh1":"a_cast"}),
 "hel>none":dict(f={"helminth":""},ab=[]),
 "hel>roar":dict(f={"helminth":"Roar"},ab=["Roar"],ro=.3*3.23),
 "hel>ecl":dict(f={"helminth":"Eclipse"},ab=["Eclipse"],fin=1+.3*3.23),
 "hel>shock":dict(f={"helminth":""},ab=[],ex={"elem":{"elecx":3.23}}),
 "hel>xata":dict(f={"helminth":"Xata's Whisper"},ab=["Xata's Whisper"]),
 "v5+str24":dict(f={"sh0":"v_elec","strength":"322"},st=3.47),
 "v5+str39":dict(f={"sh0":"v_elec","strength":"337"},st=3.62),
 "v5+corr":dict(f={"sh0":"v_elec","aura":"corrosive_projection"},st=2.98,strip=.18),
 "v5+none":dict(f={"sh0":"v_elec","aura":""},st=2.98),
 "v5+str-55":dict(f={"sh0":"v_elec","strength":"243"},st=2.68),
}
CD="CD+CL+Ba+Ra+El+CS"
def boar():
    sys.path.insert(0,H+"/../riven_pick"); from boar_sim_gen import vars_,FAC,RIV,CORE,CAND
    jobs=[]
    for n,v in V.items():
        for fa,(tag,cl) in FAC.items():
            m={"mag":32,"fac":1.55+v.get("ro",0),"xh":.25*v.get("st",3.23),"final":v.get("fin",1),"strip":v.get("strip",0)}
            b={"n":tag+" "+CD,"mods":CORE+[cl if k=="CL" else CAND[k] for k in CD.split("+")],"arcane":"primary_merciless","rivStats":RIV,"meta":m}
            vs=vars_(fa,False)
            if v.get("ex"): 
                for q in vs: q["extAdd"]=v["ex"]
            j={"name":n+"|"+fa,"cfg":"boar","evo":{"2":0,"3":2,"4":1},"cast":"0","vars":vs,"builds":[b],"f":v.get("f",{})}
            if "ab" in v: j["ab"]=v["ab"]
            jobs.append(j)
    json.dump(jobs,open(R+"boar_jobs.json","w"),ensure_ascii=False)
if __name__=="__main__": boar()
