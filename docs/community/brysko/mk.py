# Brysko's Corecracker jobs for ../u45/recheck.js (2026-12-22, calculator v2.36)
import json, sys
W10 = {"crowd": 1, 'crowd+{"hpMult":4}': 1, 'crowd+{"hpMult":16}': 1, 'crowd+{"killRamp":false}': 1, 'single+{"hpMult":4}': 1, "boss": 1,
       'crowd+{"factions":["grineer"]}': 1, 'crowd+{"factions":["corpus"]}': 1, 'crowd+{"factions":["infested"]}': 1}
SEED = ["Galvanized Diffusion", "Lethal Torrent", "Primed Target Cracker", "Primed Pistol Gambit", "Primed Heated Charge", "Pistol Elementalist", "Caustic Fortuity", "Hornet Strike"]
def job(name, a=0, S=268, ex=None, fa=("아케인 핫 샷",), topaz=3, hel="Nourish", search=True, mods=SEED, arcane="cascadia_flare", variants=None, fixArc=False, w=W10, o=None, rb=False, **k):
    f = {"frame": "brysko", "helminth": hel or "", "strength": str(S), "duration": "155", "range": "100", "efficiency": "45", "energy": "650", "armor": "1425", "health": "1550", "shield": "0", "statincl": True}
    for i, x in enumerate(fa): f["fa%d" % i] = x
    for i in range(topaz): f["sh%d" % i] = "t_scc"; f["tau%d" % i] = True
    j = {"w": "corecracker", "a": a, "f": f, "ab": ["Blood Gambit"], "mb": ["tenacious_bond"] + (["reinforced_bond"] if rb else []), "weights": w, "build": {"n": name, "mods": mods, "arcane": arcane}, "search": search, "fixArc": fixArc}
    if ex or o: j["o"] = dict(o or {}, **({"exStr": ex} if ex else {}))
    if variants: j["variants"] = variants
    j.update(k); json.dump(j, open(name + ".json", "w"), ensure_ascii=False)
