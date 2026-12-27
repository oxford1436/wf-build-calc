import json
exec(open("gen.py",encoding="utf8").read().split("ENV={")[0])
st=(1.44-.30+2.0+.30)*1.28            # own 114 + mushroom 200 + the other Cyte's Power Donation 30, x Nidus specter 1.28
print("cyte strength",st)
F=off|{"strength":str(round(st*100)),"duration":"278","range":"34","efficiency":"100","energy":"1000","aura":"","fa0":"","helminth":""}
def T(cl,xh):
    M="primary_merciless";O="primary_overcharge"
    b=team(cl,xh); names={"U user","U+OC","G guide 2+1","G guide 3+1","G merciless","G PB>Cleanse","G VA>Charged","G riven user"}
    b=[x for x in b if x["n"] in names]
    b.append(bd("U Cha>PB +OC",sw(U,"Primed Charged Shell","Primed Point Blank"),RU,O,xh,cl))
    b.append(bd("U Cha>AS",sw(U,"Primed Charged Shell","Primed Ammo Stock"),RU,M,xh,cl))
    return b
ENV2={"sq2":dict(xh=.25*st,ex={"frAdd":.3*8.58,"elem":{"blastm":1.5*st,"elecx":1.0*3.44*1.28}}),      # both Cytes buffing
      "sq2nohaste":dict(xh=.25*st,ex={"elem":{"blastm":1.5*st,"elecx":1.0*3.44*1.28}})}
for e,v in ENV2.items():
    for fa,(tag,cl) in FAC.items():
        vs=vars_(fa,False)
        for q in vs: q["extAdd"]=v["ex"]
        json.dump([{"name":e+"|"+fa,"cfg":"boar","evo":{"2":0,"3":2,"4":1},"cast":"0","vars":vs,"f":F,"ab":[],"builds":T(cl,v["xh"])}],open(f"job_{e}_{fa}.json","w"),ensure_ascii=False)
