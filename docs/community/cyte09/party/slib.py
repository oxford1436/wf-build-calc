from plib import *
def sjob(name,fr,codes,fa,levels,pel=1):
    """levels: list of base levels; the calculator evaluates L, L+100, L+250"""
    tag,cl=FAC[fa]; vs=[]
    for L in levels:
        for q in vars_(fa,False):
            q=json.loads(json.dumps(q)); q["v"]=f"{L}/"+q["v"]; q["level"]=L; q["pel"]*=pel
            if fr["ex"]: q["extAdd"]=fr["ex"]
            vs.append(q)
    bs=[build(c,a,fr,cl) if not isinstance(c,tuple) else build(c[0],a,fr,cl,c[1],c[2]) for c,a in codes]
    json.dump([{"name":name+"|"+fa,"cfg":"boar","evo":{"2":0,"3":2,"4":1},"cast":"0","vars":vs,"builds":bs,"f":fr["f"],"ab":fr["ab"]}],open(f"job_{name}@{fa}.json","w"),ensure_ascii=False)
def solo(**k):
    k=dict(mush=0,pod=0)|k; fr=frame(**k); fr["ex"]={x:y for x,y in fr["ex"].items() if not(x=="frAdd" and y==0)}; return fr
LV={"lo":0,"hi":100,"top":250}
def lvt(R):   # name -> {(fa,cond,level): T}
    out={}
    for n,r in R.items(): out[n]=dict(r,T={(f,c.split("/",1)[1],int(c.split("/",1)[0])+LV[l]):t for (f,c,l),t in r["T"].items()})
    return out
gm=lambda r,L,f=None: math.exp(sum(math.log(t) for k,t in r["T"].items() if k[2]==L and (f is None or k[0]==f))/sum(1 for k in r["T"] if k[2]==L and (f is None or k[0]==f)))
