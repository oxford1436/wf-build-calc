from h import *
nm={AS:"애모",CS:"차지드",PB:"포블(32발)",PA:"포블+애모"}
for j,Ls in (("h1",(65,315,1700)),("h2",(400,500,650,750,850,1000)),("h3",(5050,5300)),("h4",(65,315,1700))):
    try: R=lvt(load(j))
    except Exception as e: print(j,"없음",e); continue
    for k,r in R.items():
        c,a=k.split("|")[:2]; print(j,nm[c].ljust(8),a,[round(gm(r,L),2) for L in Ls],Ls,"연사",round(r["rate"],1),"탄창",r["mag"])
