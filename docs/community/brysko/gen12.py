# searches with the normal companion's bonds on (2026-12-22)
from gen11 import *
from gen5 import WM
K=dict(search=True,fixArc=True,exclude="Kinbound",needElem="heat")
J("z_vel_both",WM,topaz=3,**dict(ARC["vel"],**K))
J("z_vel_p",P,topaz=3,**dict(ARC["vel"],**K))
J("z_pist_a",A,topaz=3,reload=1e-6,**dict(ARC["none"],**K))
J("z_pist_both",WM,topaz=3,reload=1e-6,**dict(ARC["none"],**K))
J("z_hs3_a",A,topaz=4,reload=1e-6,**dict(ARC["hs3"],**K))
