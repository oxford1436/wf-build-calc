from mk import *
from gen5 import WM
P=["Lethal Torrent","Caustic Fortuity","Primed Quickdraw","Galvanized Diffusion","Anemic Agility","Primed Slip Magazine","Primed Fulmination","Primed Pistol Gambit","Hornet Strike","Pistol Elementalist","Magnetic Might","Merciless Gunfight","Gunslinger","Galvanized Shot"]
def e(n,fa,ex=None,rb=False,topaz=3,must=("Primed Target Cracker","Primed Heated Charge"),pool=P):
    job(n,fa=fa,S=269,ex=ex,rb=rb,topaz=topaz,search=False,w=WM,needElem="heat",o={"blastKillShot":False},enum={"pool":pool,"must":list(must)})
if __name__=="__main__":
    e("e_vel",("아케인 벨로시티",)); e("e_hs",("아케인 핫 샷",))
