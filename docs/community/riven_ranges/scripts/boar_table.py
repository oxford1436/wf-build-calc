"""Boar Prime (Cyte-09, wall spray): riven / substitute tables with the unified simulation (riven_pick/boar_sim.js — the only model used for this weapon).
usage: python boar_table.py gen <dir>  → job_<faction>.json ; then node mc_detail.js / boar_sim.js per faction ; python boar_table.py rank <dir> → out/boar.json"""
import json, math, os, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(R, "../riven_pick"))
from boar_sim_gen import FAC, vars_
D = json.load(open(os.path.join(R, "../../../data/riven_stats.json"), encoding="utf-8")); ST = D["stats"]; CI = D["cls"].index("shotgun")
val = lambda k, form="3+1", side="pos", w=1.1: ST[k]["base"][CI] / 100 * D["disposition"] * D["form"][form][side] * w
T = ["ms", "fr", "cd"]; ALT = ["cc", "dmg", "sd", "elec", "heat", "tox", "cold", "corrm", "magm", "sc", "dur", "ammoeff", "mag"]
NEG = ["dmg", "ms", "cc", "sc", "dur", "fr", "reload", "mag", "fac_g", "fac_c", "fac_i", "impact", "punct", "slash"]
FK = {"grineer": "fac_g", "corpus": "fac_c", "infested": "fac_i"}
BASE = ["Riven", "Galvanized Hell", "Critical Deceleration", None, "Shotgun Barrage", "Primed Ravage", "Shotgun Elementalist", "Primed Charged Shell"]   # None = the faction's Primed Cleanse
MAGM = {"Shotgun Elementalist": 0.6, "Primed Ammo Stock": 1.1, "Burdened Magazine": 0.6, "Clip Delegation": 0.0}
SWAP = {"Galvanized Hell": ["Hell's Chamber", "Magnetic Strafe", "Frail Momentum", "Accelerated Blast", "Primed Point Blank", "Galvanized Savvy"],
        "Critical Deceleration": ["Blunderbuss", "Primed Point Blank", "Galvanized Savvy", "Frail Momentum", "Magnetic Strafe", "Accelerated Blast"],
        "Shotgun Barrage": ["Frail Momentum", "Accelerated Blast", "Vigilante Fervor", "Magnetic Strafe", "Primed Point Blank"],
        "Primed Ravage": ["Ravage", "Galvanized Savvy", "Primed Point Blank", "Frail Momentum", "Magnetic Strafe", "Caustic Ruinate"],
        "Shotgun Elementalist": ["Primed Ammo Stock", "Galvanized Savvy", "Primed Point Blank", "Magnetic Strafe", "Frail Momentum"],
        "Primed Charged Shell": ["Primed Ammo Stock", "Charged Shell", "Shell Shock", "Voltaic Lance", "Galvanized Savvy", "Primed Point Blank", "Caustic Ruinate"],
        None: ["Cleanse", "Primed Point Blank", "Galvanized Savvy", "Frail Momentum", "Magnetic Strafe"],
        "Riven": ["Frail Momentum", "Primed Point Blank", "Galvanized Savvy", "Magnetic Strafe", "Accelerated Blast"]}
def builds(f):
    cl = FAC[f][1]; out = []
    def add(tag, riv, mods=None):
        mods = [cl if m is None else m for m in (mods or BASE)]; r = dict(riv) if riv else {}
        mag = 20 * (1 + sum(MAGM.get(m, 0) for m in mods) + r.get("mag", 0)); mag = max(1, round(mag))
        if r.get("ammoeff"): mag = round(mag / (1 - r["ammoeff"]))
        fac = 1 + (0.55 if cl in mods else 0.3 if "Cleanse" in tag else 0) + r.get(FK.get(f, "-"), 0)
        b = {"n": tag, "mods": mods, "arcane": "primary_merciless", "meta": {"mag": mag, "fac": fac}}
        if riv: b["rivStats"] = [list(x) for x in riv if x[0] not in ("ammoeff",)]
        out.append(b)
    P = lambda ks, form="3+1", w=1.1: [(k, val(k, form, "pos", w)) for k in ks]
    add("base", P(T)); add("now", [("ms", 1.48), ("fr", 1.093), ("cd", 1.096)])
    for w, n in ((0.9, "low"), (1.0, "mid")): add(n, P(T, w=w))
    add("3+0", P(T, "3+0"))
    for i, k in enumerate(T):
        rest = [x for x in T if x != k]
        add(f"none:{k}", P(rest)); add(f"low:{k}", P(rest) + P([k], w=0.9)); add("two:" + "+".join(rest), P(rest, "2+1"))
        for a in ALT: add(f"alt:{k}:{a}", P(rest + [a]))
    for k in NEG:
        if k not in T: add(f"neg:{k}", P(T) + [(k, -val(k, side="neg"))])
    for s, l in SWAP.items():
        for m in l:
            if s is None and m == "Cleanse": m = cl.replace("Primed ", "")
            if m in BASE: continue
            add(f"slot:{s}:{m}", None if s == "Riven" else P(T), [m if x == s else x for x in BASE])
    return out
if __name__ == "__main__":
    d = sys.argv[2]
    if sys.argv[1] == "gen":
        for f in FAC: json.dump([{"name": f, "cfg": "boar", "evo": {"2": 0, "3": 2, "4": 1}, "cast": "0", "vars": vars_(f, False), "builds": builds(f)}], open(f"{d}/job_{f}.json", "w"), ensure_ascii=False)
        print(len(builds("grineer")))
    else:
        S = {f: json.load(open(f"{d}/sim_{f}.json", encoding="utf-8")) for f in FAC}; rows = {}
        for f in FAC:
            for n, o in S[f].items(): rows.setdefault(n.replace(FAC[f][1].replace("Primed ", ""), "Cleanse"), {})[f] = math.exp(sum(math.log(12 / (t + 1 / o["rate"])) for c in o["T"].values() for t in c.values()) / 9)
        b = rows["base"]; out = {n: {"r": round(100 * math.exp(sum(math.log(r[f] / b[f]) for f in FAC) / 4), 1), "f": [round(100 * r[f] / b[f]) for f in FAC]} for n, r in rows.items() if len(r) == 4}
        json.dump(out, open(os.path.join(R, "out/boar.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        for n, r in sorted(out.items(), key=lambda x: (x[0].split(":")[:2], -x[1]["r"])): print(n, r["r"], r["f"])
