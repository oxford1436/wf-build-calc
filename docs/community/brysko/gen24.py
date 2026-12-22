# corrected: Tenacious Bond is added after every multiplier (ext.cdFinalAdd), so two of them = +2.4 (gen23 used cdAdd by mistake)
from gen23 import *
Ly=[]
def y_(n,**k): J(n,k.pop("w",S1),**dict(dict(topaz=4,S=268,reload=1e-6,frB=0.731,mods=F,variants=FV,fa=("아케인 벨로시티",)),**k)); Ly.append(n)
T2={"cdFinalAdd":1.2}
y_("cp_base"); y_("cp_ten2",extAdd=T2)
for c,q in CO.items():
    if c=="base": continue
    q=dict(q); w=q.pop("w",S1)
    for t,x in (("1",{}),("2",T2)):
        n="cp_%s_%s"%(c,t); y_(n,w=w,extAdd=x,**q)
        if c=="800": d=json.load(open(n+".json")); d["f"]["level"]="800"; json.dump(d,open(n+".json","w"),ensure_ascii=False)
fac=CO["fac"]["w"]
y_("cp_strip",extAdd={"armorStrip":1.0},w=fac)
J("cp_enum",S1,topaz=4,S=268,reload=1e-6,frB=0.731,fa=("아케인 벨로시티",),extAdd=T2,variants=[],enum={"pool":POOL,"must":["Primed Heated Charge"]}); Ly.append("cp_enum")
y_("cp_main2",w=P2,reload=2,frB=1,mods=G,variants=VS([("MAIN",G)]),extAdd=T2)
if __name__=="__main__": print(" ".join(Ly))
