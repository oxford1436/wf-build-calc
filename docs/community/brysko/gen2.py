from mk import *
H=dict(needElem="heat"); N=dict(exclude="Kinbound")
job("h_hs",**H,**N); job("h_hsK",**H); job("h_vel",fa=("아케인 벨로시티",),**H,**N); job("h_both",fa=("아케인 핫 샷","아케인 벨로시티"),**H,**N)
job("h_thermo",fa=("아케인 써모다이나믹",),**H,**N); job("ah_hs",a=1,**H,**N); job("ah_no",a=1,fa=(),**H,**N); job("h_no",fa=(),**H,**N)
