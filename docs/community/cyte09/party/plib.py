import json,os,sys,math
RP=os.environ["WFREPO"]+"/docs/community/riven_pick"; sys.path.insert(0,RP)
from boar_sim_gen import FAC,vars_
RU=[["ms",1.48],["fr",1.093],["cd",1.096]]
N={"PB":"Primed Point Blank","GH":"Galvanized Hell","CD":"Critical Deceleration","CL":None,"Ba":"Shotgun Barrage","Ra":"Primed Ravage","El":"Shotgun Elementalist","CS":"Primed Charged Shell","AS":"Primed Ammo Stock","VA":"Vigilante Armaments","Fr":"Frail Momentum","MS":"Magnetic Strafe","Sv":"Galvanized Savvy","BM":"Burdened Magazine","Ri":"Riven"}
MAG={"El":.6,"AS":1.1,"BM":.6}
off={"sh%d"%i:"" for i in range(5)}|{"tau%d"%i:False for i in range(5)}
V5={"sh%d"%i:"v_elec" for i in range(5)}|{"tau%d"%i:True for i in range(5)}
def build(code,arc,fr,cl,riv=RU,ae=0):
    ks=code.split("+"); m=[cl if N[k] is None else N[k] for k in ks]
    mag=round(20*(1+sum(MAG.get(k,0) for k in ks))/(1-ae))
    return {"n":code+"|"+arc,"mods":m,"arcane":{"M":"primary_merciless","O":"primary_overcharge","B":"primary_blight","N":""}[arc],"rivStats":riv,"meta":{"mag":mag,"fac":(1.55 if "CL" in ks else 1)+fr.get("ro",0),"xh":.25*fr["st"],"final":fr.get("fin",1),"strip":fr.get("strip",0)}}
# Wisp ally: Haste pod at 800%, Brightbonnet hit by Arbucep (+200% strength)
def frame(own=2.98,gp=.25,mush=2.0,pod=8.0,hel="Nourish",rise=True,energy=655,sh=V5,ex=None,strip=0,fin=None,pd=0):
    st=own+gp+mush+pd; e={"frAdd":.3*pod}; el={}
    fr={"st":st,"strip":strip}; ab=[]
    f=sh|{"strength":str(round(st*100)),"duration":"171","range":"34","efficiency":"45","energy":str(energy),"aura":"corrosive_projection" if strip else "","helminth":""}
    if not rise: f["fa0"]=""
    if hel=="Nourish": f["helminth"]="Nourish"; ab=["Nourish"]
    if hel=="Roar": f["helminth"]="Roar"; ab=["Roar"]; fr["ro"]=.3*st
    if hel=="Eclipse": f["helminth"]="Eclipse"; ab=["Eclipse"]; fr["fin"]=1+.3*st
    if hel=="Shock": el["elecx"]=1.0*st
    if hel=="Thermal": el["blastm"]=1.5*st
    for k,v in (ex or {}).items(): el[k]=el.get(k,0)+v
    if el: e["elem"]=el
    fr.update(f=f,ab=ab,ex=e); return fr
def job(name,fr,codes,fa,pel=1):
    tag,cl=FAC[fa]; vs=vars_(fa,False)
    for q in vs: q["extAdd"]=fr["ex"]; q["pel"]*=pel
    bs=[build(c,a,fr,cl) if not isinstance(c,tuple) else build(c[0],a,fr,cl,c[1],c[2]) for c,a in codes]
    json.dump([{"name":name+"|"+fa,"cfg":"boar","evo":{"2":0,"3":2,"4":1},"cast":"0","vars":vs,"builds":bs,"f":fr["f"],"ab":fr["ab"]}],open(f"job_{name}@{fa}.json","w"),ensure_ascii=False)
def load(name):
    R={}
    for f in FAC:
        for n,o in json.load(open(f"sim_{name}@{f}.json",encoding="utf8")).items():
            r=R.setdefault(n,{"rate":o["rate"],"mag":o["mag"],"T":{}})
            for c,v in o["T"].items():
                for l,t in v.items(): r["T"][(f,c,l)]=t
    return R
def g(r,sel=lambda k:1):
    x=[math.log(12/(t+1/r["rate"])) for k,t in r["T"].items() if sel(k)]; return math.exp(sum(x)/len(x))
