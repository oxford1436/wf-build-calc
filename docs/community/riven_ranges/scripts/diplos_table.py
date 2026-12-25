"""Tenet Diplos, cold + radiation chunk of the Profit-Taker shield: riven tables with the recorded model (../../archgun/pt_shield/diplos)."""
import json, os, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(R, "../archgun/pt_shield/diplos"))
import io, contextlib
with contextlib.redirect_stdout(io.StringIO()):
    import opt; from tick import ev
D = json.load(open(os.path.join(R, "../../../data/riven_stats.json"), encoding="utf-8")); CI = D["cls"].index("pistol"); M = opt.M
KO = {"GD": "갈바나이즈드 디퓨젼", "BD": "배럴 디퓨젼", "LT": "리썰 토렌트", "CB": "크리핑 불스아이", "PG": "피스톨 갬빗", "PPG": "프라임드 피스톨 갬빗", "PTC": "프라임드 타겟 크래커", "HP": "할로우 포인트", "PEC": "프라임드 익스펠 코퍼스", "HS": "호넷 스트라이크", "AP": "어거 팩트", "AA": "아네믹 어질리티", "GS": "건슬링어", "DF": "디프 프리즈", "PHC": "프라임드 히티드 차지", "PCV": "프라임드 컨벌션", "CV": "컨벌션", "HC": "히티드 차지"}
M["PCV"] = {"el": ("electricity", 1.65)}; M["HC"] = {"el": ("heat", .9)}
K = {"cc": "cc", "cd": "cd", "ms": "ms", "dmg": "dmg", "fr": "fr", "fac_c": "fac", "heat": "heat", "cold": "cold", "elec": "electricity", "tox": "toxin"}
val = lambda k, form="3+1", side="pos", w=1.1: D["stats"][k]["base"][CI] / 100 * D["disposition"] * D["form"][form][side] * w
B = ["GD", "LT", "PTC", "PEC", "AA", "PHC", "PCV"]; T = ["cd", "ms", "cold"]
def score(mods, riv, form="3+1", neg=None, w=None):
    w = w or {}; tab = {K[k]: val(k, form, "pos", w.get(k, 1.1)) for k in riv}; opt.rv = lambda k: tab[k]
    mods = list(mods)
    if neg: M["NEG"] = {K[neg]: -val(neg, side="neg")}; mods.append("NEG")
    r = ev(mods, [K[k] for k in riv], "cold"); return 1 / r[0] if r else 0
b0 = score(B, T); rel = lambda x: round(100 * x / b0, 1); ko = lambda k: D["stats"][k]["ko"]
o = {"key": "diplos", "w": "테넷 디플로스", "cls": "pistol", "riv": T, "low": rel(score(B, T, w={k: .9 for k in T})), "mid": rel(score(B, T, w={k: 1 for k in T}))}
o["alts"] = [{"k": k, "low": rel(score(B, T, w={k: .9})), "none": rel(score(B, [x for x in T if x != k])), "alts": sorted([{"k": a, "r": rel(score(B, [x for x in T if x != k] + [a]))} for a in K if a not in T], key=lambda x: -x["r"])} for k in T]
o["two"] = sorted([{"t": [x for x in T if x != k], "r": rel(score(B, [x for x in T if x != k], "2+1"))} for k in T], key=lambda x: -x["r"])
o["neg"] = sorted([{"k": k, "r": rel(score(B, T, neg=k))} for k in ("cc", "dmg", "fr", "fac_c")] + [{"k": k, "r": 100} for k in ("sc", "dur", "x_zoom", "x_recoil", "x_speed", "x_ammo", "fac_g", "fac_i", "impact", "punct", "slash")], key=lambda x: -x["r"])
okm = lambda ms: opt.ok(ms) and not {"PHC", "HC"} <= set(ms) and not {"PCV", "CV"} <= set(ms) and not {"PTC", "HP"} <= {"-"}
sub = lambda rest, riv: sorted([{"ko": KO[m], "r": rel(score(rest + [m], riv))} for m in KO if m not in B and okm(rest + [m])], key=lambda x: -x["r"])[:5]
o["slots"] = [{"slot": KO[m], "best": sub([x for x in B if x != m], T)} for m in B]; o["noRiven"] = sub(B, [])
json.dump(o, open(os.path.join(R, "out/diplos.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("low", o["low"], "mid", o["mid"], "2+1", [("+".join(map(ko, x["t"])), x["r"]) for x in o["two"]])
for a in o["alts"]: print(ko(a["k"]), "low", a["low"], "none", a["none"], [(ko(x["k"]), x["r"]) for x in a["alts"][:5]])
print("neg", [(ko(x["k"]), x["r"]) for x in o["neg"]]); [print(s["slot"], [(x["ko"], x["r"]) for x in s["best"][:3]]) for s in o["slots"]]; print("no riven", [(x["ko"], x["r"]) for x in o["noRiven"]])
