import json,os,sys
RP=os.environ["WFREPO"]+"/docs/community/riven_pick"; sys.path.insert(0,RP)
from boar_sim_gen import FAC,vars_
# riven: user's real one / guide's (multishot + ammo efficiency + fire rate, 3+1 average roll, disposition 1.2)
RU=[["ms",1.48],["fr",1.093],["cd",1.096]]
k=1.2*0.9375; k2=1.2*1.2375
RG3=[["ms",1.197*k],["fr",0.90*k]]; AE3=0.45*k
RG2=[["ms",1.197*k2]]; AE2=min(.75,0.45*k2)
U=["Riven","Galvanized Hell","Critical Deceleration",None,"Shotgun Barrage","Primed Ravage","Shotgun Elementalist","Primed Charged Shell"]
G=["Riven","Primed Point Blank","Galvanized Hell","Primed Ravage","Primed Ammo Stock","Vigilante Armaments","Critical Deceleration","Shotgun Elementalist"]
sw=lambda L,a,b:[b if x==a else x for x in L]
MAG={"Shotgun Elementalist":.6,"Primed Ammo Stock":1.1,"Burdened Magazine":.6}
def bd(n,mods,riv,arc,xh,cl,ae=0,pel=1):
    m=[cl if x is None else x for x in mods]; mag=round(20*(1+sum(MAG.get(x,0) for x in m))/(1-ae))
    return {"n":n,"mods":m,"arcane":arc,"rivStats":riv,"meta":{"mag":mag,"fac":1.55 if cl in m else 1,"xh":xh,"final":1,"strip":0}}
def team(cl,xh):
    M="primary_merciless";O="primary_overcharge"
    return [bd("U user",U,RU,M,xh,cl),bd("U+OC",U,RU,O,xh,cl),
      bd("G guide 2+1",G,RG2,O,xh,cl,AE2),bd("G guide 3+1",G,RG3,O,xh,cl,AE3),bd("G merciless",G,RG3,M,xh,cl,AE3),
      bd("G PB>Charged",sw(G,"Primed Point Blank","Primed Charged Shell"),RG3,O,xh,cl,AE3),
      bd("G PB>Cleanse",sw(G,"Primed Point Blank",None),RG3,O,xh,cl,AE3),
      bd("G AS>Charged",sw(G,"Primed Ammo Stock","Primed Charged Shell"),RG3,O,xh,cl,AE3),
      bd("G VA>Charged",sw(G,"Vigilante Armaments","Primed Charged Shell"),RG3,O,xh,cl,AE3),
      bd("G riven user",G,RU,O,xh,cl)]
off={"sh%d"%i:"" for i in range(5)}|{"tau%d"%i:False for i in range(5)}
ENV={
 # the user's own Cyte-09 (guide page: strength 298 + Growing Power, 5 tau violet, Nourish), alone
 "solo":dict(xh=.25*3.23,f={"sh0":"v_elec"},ab=["Nourish"],ex=None),
 # guide squad: own strength 144-30, mushroom +200, client Cyte's Power Donation +30 = 344; Wisp haste pod at 789; Thermal Transfer cold+heat -> blast 1.5 x strength
 "squad":dict(xh=.25*3.44,f=off|{"strength":"344","duration":"278","range":"34","efficiency":"100","energy":"1000","aura":"","fa0":"","helminth":""},ab=[],ex={"frAdd":.3*7.89,"elem":{"blastm":1.5*3.44}}),
 # guide Cyte alone: no Wisp; own Thermal Transfer only, energy 700
 "guidesolo":dict(xh=.25*1.14,f=off|{"strength":"114","duration":"278","range":"34","efficiency":"100","energy":"700","aura":"","fa0":"","helminth":""},ab=[],ex={"elem":{"blastm":1.5*1.14}}),
}
for e,v in ENV.items():
    for fa,(tag,cl) in FAC.items():
        vs=vars_(fa,False)
        if v["ex"]:
            for q in vs: q["extAdd"]=v["ex"]
        json.dump([{"name":e+"|"+fa,"cfg":"boar","evo":{"2":0,"3":2,"4":1},"cast":"0","vars":vs,"f":v["f"],"ab":v["ab"],"builds":team(cl,v["xh"])}],open(f"job_{e}_{fa}.json","w"),ensure_ascii=False)
