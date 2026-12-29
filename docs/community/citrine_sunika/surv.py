# survival, energy and capacity of the draft Citrine Prime build
def f(L): return 2*(1+0.0075*(L-1)**1.55)
def ehp(H,A,shell,ad): return H*(1+A/300)/(1-shell)/(1-ad)
print("enemy damage multiplier (Grineer/Corpus):",{L:round(f(L),1) for L in(150,250,400,1000,2500)})
V={"basic (500hp,325ar)":(500,325),"+3 tau armor shards":(500,1000),"+Blessing":(1700,325),"Blessing+3 armor":(1700,1000),"Blessing+3 armor (normal)":(1700,775),"Blessing+3 health":(2375,325),"Blessing+3 armor+Umbral Vit":(2220,1000),"Blessing+3ar+Vitality":(2100,1000),"Blessing+3ar+Steel Fiber":(1700,1325)}
print("hits survived: Entropic fan 220 base (shell 90%) / rifle 20 base without shell")
for n,(H,A) in V.items():
    print(f"{n:30s} EHP shell {ehp(H,A,.9,0):9.0f} shell+adapt90 {ehp(H,A,.9,.9):10.0f}", " ".join(f"L{L}: {ehp(H,A,.9,0)/(220*f(L)):.1f}/{ehp(H,A,0,0)/(20*f(L)):.1f}" for L in(250,400,1000)))
print("companion"); 
for n,h,a in(("Enhanced Vit+Link Fiber",830*3.5,300+1.25*1000),("Enhanced Vit+Link Fiber(normal shards)",830*3.5,300+1.25*775),("Enhanced Vit+Metal Fiber",830*3.5,300*3.5),("Link Vit(Blessing)+Link Fiber",830+1.25*1700,1550),("none",830,300)):
    print(n,h,a,round((h)*(1+a/300)),"with shell",round(h*(1+a/300)*10))
# energy
def cost(eff): return {k:v*(2-eff) for k,v in dict(FB=25,shell=50,gem=75,roar=75).items()}
for nm,eff,du in(("Blind Rage",.45,1.55),("no Blind Rage",1,1.55),("Blind Rage+Impetus",.66,1.55)):
    c=cost(eff);fix=60*(c['shell']/(25*du)+c['gem']/(45*du)+c['roar']/(30*du));print(nm,{k:round(v,1) for k,v in c.items()},"rebuild",round(c['shell']+c['gem']+c['roar'],1),"fixed/min",round(fix),"FB casts/min for 600 total",round((600-fix)/c['FB'],1))
S=2.43
ho=.5*S;eo=.2*S
for n,ph,pe in(("orbs only",0,25),("Equilibrium",27.5,25),("tau violet 30%",7.5,25),("Equilibrium+Flow",27.5,25)):
    inc=ho*ph+eo*pe;print(f"{n:18s} energy per Fractured-Blast kill {inc:.1f}; kills/min for 600: {600/inc:.0f}")
print("energy pool none/Primed Flow:",200,200+1.85*150)
# capacity: (drain, matched?)
import math
def cap(ms): return sum(math.ceil(d/2) if m==1 else d if m==0 else math.floor(d*1.25+.5) for d,m in ms)
print("Citrine",cap([(9,1),(16,1),(16,0),(16,1),(16,1),(12,1),(14,1),(14,1),(9,1)]),"of",60+14)
print("Sunika body",cap([(5,1),(5,1),(9,1),(9,1),(9,1),(14,1),(12,1),(14,1),(7,1),(7,1)]),"of 60; 4 forma:",cap([(5,1),(5,0),(9,1),(9,1),(9,0),(14,1),(12,1),(14,1),(7,1),(7,0)]))
print("claws",cap([(14,1),(14,1),(16,1),(9,1),(11,1),(14,1),(7,1),(9,1)]),"of",60+10)
