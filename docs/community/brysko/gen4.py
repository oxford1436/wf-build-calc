from mk import *
C=dict(needElem="heat",exclude="Kinbound",o={"blastKillShot":False})
job("d_hs",**C); job("d_vel",fa=("아케인 벨로시티",),**C); job("d_th",fa=("아케인 써모다이나믹",),**C); job("d_hv",fa=("아케인 핫 샷","아케인 벨로시티"),**C); job("d_ht",fa=("아케인 핫 샷","아케인 써모다이나믹"),**C)
job("d_hsP",ex=3.58,**C); job("d_hs5",topaz=5,**C); job("d_hs1",topaz=1,**C); job("e_hs",a=1,**C); job("e_hv",a=1,fa=("아케인 핫 샷","아케인 벨로시티"),**C); job("d_hs_nonou",hel=None,**C)
job("d_hsK",needElem="heat",o={"blastKillShot":False})
