# companion check (2026-12-22 23:10): Tenacious Bond on both companions (wiki: Khora and Brysko get double), Cat's Eye, tighter crowd (Cordon), bonds off
from gen22 import *
V1=FV[:1]; Lw=[]
def w_(n,**k): J(n,k.pop("w",S1),**dict(dict(topaz=4,S=268,reload=1e-6,frB=0.731,mods=F,variants=FV,fa=("아케인 벨로시티",)),**k)); Lw.append(n)
D=6/(3.14159265*7.9*7.9)
w_("co_base"); w_("co_ten2",extAdd={"cdAdd":1.2}); w_("co_cat",extAdd={"ccFlat":0.6}); w_("co_norb",rb=False)
w_("co_d2",o=dict(B,density=2*D)); w_("co_d4",o=dict(B,density=4*D))
w_("co_ten2_t0",extAdd={"cdAdd":1.2},topaz=0); w_("co_ten2_fac",extAdd={"cdAdd":1.2},w=CO["fac"]["w"]) if "w" in CO["fac"] else None
w_("co_ten0"); d=json.load(open("co_ten0.json")); d["mb"]=["reinforced_bond"]; json.dump(d,open("co_ten0.json","w"),ensure_ascii=False)
J("co_enum",S1,topaz=4,S=268,reload=1e-6,frB=0.731,fa=("아케인 벨로시티",),extAdd={"cdAdd":1.2},variants=[],enum={"pool":POOL,"must":["Primed Heated Charge"]}); Lw.append("co_enum")
P2={"boss@0":1,'single@0+{"hpMult":4}':1,'crowd@0+{"hpMult":4}':1}
from gen10 import G
for t,x in (("",{}),("2",{"cdAdd":1.2})): w_("co_main"+t,w=P2,reload=2,frB=1,mods=G,variants=VS([("MAIN",G)]),extAdd=x)
if __name__=="__main__": print(" ".join(Lw))
