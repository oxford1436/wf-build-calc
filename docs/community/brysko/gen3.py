from mk import *
H=dict(needElem="heat"); N=dict(exclude="Kinbound"); B=dict(o={"blastKillShot":False})
job("h_thermo",fa=("아케인 써모다이나믹",),**H,**N)
job("h_vt",fa=("아케인 벨로시티","아케인 써모다이나믹"),**H,**N)
job("h_ht",fa=("아케인 핫 샷","아케인 써모다이나믹"),**H,**N)
job("c_vel",fa=("아케인 벨로시티",),topaz=0,**N,**B)      # no Heat requirement, no Topaz
job("c_no",fa=(),topaz=0,**N,**B)
job("ac_no",a=1,fa=(),topaz=0,**N,**B)
