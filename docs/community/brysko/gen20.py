# Sure Footed + Fortitude body: strength 254 (Archon Intensify, no Power Drift) vs 268 (Umbral Intensify in an unpolarized slot), final Corecracker mods
from gen19 import *
Lg=[]
def g_(n,**k): J(n,k.pop("w",S1),**dict(dict(topaz=4,reload=1e-6,frB=0.731,mods=F,variants=FIN[:2],**ARC["none"]),**k)); Lg.append(n)
g_("sf_269"); g_("sf_268",S=268); g_("sf_254",S=254); g_("sf_239",S=239)
if __name__=="__main__": print(" ".join(Lg))
