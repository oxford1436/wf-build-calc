# alt-fire spam as the main mode (2026-12-22): every 8-mod combination of a pool, with the shot rate of spam_sim.js (q = 0.25) in place of
# "never reloads": x0.731 (8 rounds), x0.831 (Primed Slip Magazine), x0.765 (Primed Quickdraw), x0.854 (both) of the engine's infinite-ammo rate
from gen11 import *
S1={'crowd@1':1,'crowd@1+{"hpMult":4}':1,'crowd@1+{"hpMult":16}':1,'single@1+{"hpMult":4}':1}
POOL=["Primed Target Cracker","Lethal Torrent","Caustic Fortuity","Magnetic Might","Galvanized Diffusion","Primed Pistol Gambit","Primed Fulmination","Anemic Agility","Hornet Strike","Galvanized Shot","Merciless Gunfight","Pistol Pestilence","Ice Storm"]
K=dict(topaz=3,reload=1e-6,variants=[],**ARC["none"])
if __name__=="__main__":
    J("x_none",S1,frB=0.731,enum={"pool":POOL,"must":["Primed Heated Charge"]},**K)
    J("x_slip",S1,frB=0.831,enum={"pool":POOL,"must":["Primed Heated Charge","Primed Slip Magazine"]},**K)
    J("x_qd",S1,frB=0.765,enum={"pool":POOL,"must":["Primed Heated Charge","Primed Quickdraw"]},**K)
    J("x_both",S1,frB=0.854,enum={"pool":POOL,"must":["Primed Heated Charge","Primed Slip Magazine","Primed Quickdraw"]},**K)
