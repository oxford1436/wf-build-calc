from mk import *
from gen7 import F
W0={"crowd@0":1,'crowd@0+{"hpMult":4}':1,'crowd@0+{"hpMult":16}':1}
for n,h in (("t1",1),("t4",4),("t8",8),("t12",12)):
    job("td_"+n,S=269,fa=("아케인 벨로시티",),search=False,w=dict(W0,**{'crowd@1':1}),mods=F,o={"blastKillShot":False,"hits":{"기본 사격":h}},variants=[{"n":"same","swap":{},"arcane":"cascadia_flare"}])
