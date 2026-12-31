"""out/*.json → tables.json: the numbers the guide pages show (build_guide.py reads this file, so every % on a page has one source).
usage: python collect.py   (after table.js / boar_table.py / archgun_table.js / diplos_table.py)"""
import json, math, os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(R, "out")
J = lambda n: json.load(open(os.path.join(OUT, n), encoding="utf-8")) if os.path.exists(os.path.join(OUT, n)) else None
gm = lambda xs: math.exp(sum(math.log(max(x, 0.5)) for x in xs) / len(xs)) if xs else None
KEYS = "laetum toxocyst nukor nukor0 sporelacer sporelacer0 ocucor plasmor burston cedo glaxion sobek sobek0 torid torid0 codabub codabub0 codabas codabas0 zarr tonkor ogris magistar ichor ichor0 praedos praedos0 xoris xoris0 hate hate0".split()
SHARE = {"boar": (26 / 40, 6 / 40, 8 / 40), "kg": (0.1, 0.8, 0.1), "maus": (35 / 180, 70 / 180, 0), "diplos": (11.2 / 28, 9 / 28, 7.8 / 28)}
def cell(per, scen, kinds):
    """[crowd, tough] — a number, or [low, high] when the conditions of one column differ by more than 15%."""
    out = []
    for kd in kinds:
        xs = [p for p, s in zip(per, scen) if (("crowd" in s) == (kd == "crowd"))]
        if not xs: out.append(None); continue
        lo, hi = max(min(xs), 0), max(xs)
        out.append([lo, hi] if hi > 1.15 * max(lo, 1) else round(gm(xs)))
    return out
T = {}
for k in KEYS:
    r, s = J(f"{k}.riven.json"), J(f"{k}.slots.json"); d = r or s; scen = d["scen"]
    c = lambda per: cell(per, scen, ("crowd", "tough")); o = {"w": d["w"], "cls": d["cls"], "base": d["base"]["per"], "scen": scen}
    if r:
        N = {x["k"]: [x["r"]] + c(x["per"]) for x in J(f"{k}.none.json")["none"]}
        o.update(riv=r["riv"], low=r["low"], mid=r["mid"], two=[[x["t"], x["r"]] for x in r["two"]], three0=r["three0"],
                 alts={a["k"]: {"low": a["low"], "none": N[a["k"]], "alts": [[x["k"], x["r"]] + c(x["per"]) for x in a["alts"][:6]]} for a in r["alts"]},
                 neg=[[x["k"], x["r"]] + c(x["per"]) + ([x["share"]] if x.get("share") is not None else []) for x in r["neg"]])
    if s:
        o["slots"] = [[x["slot"], x["drop"], [[y["ko"], y["r"]] + c(y["per"]) for y in x["best"][:4]]] for x in s["slots"] if "best" in x]
        if "noRiven" in s: o["noRiven"] = [[y["ko"], y["r"]] + c(y["per"]) for y in s["noRiven"][:3]]
        o["arc"] = s["arcKo"]; o["arcs"] = [[y["ko"], y["r"]] + c(y["per"]) for y in s["arcs"] if y["ko"] != s["arcKo"] and y["ko"] != "없음"][:3]
    T[k] = o
b = J("boar.json"); KO = {"Hell's Chamber": "헬스 체임버", "Magnetic Strafe": "마그네틱 스트레이프", "Frail Momentum": "프레일 모멘텀", "Accelerated Blast": "액셀러레이티드 블래스트", "Primed Point Blank": "프라임드 포인트 블랭크", "Galvanized Savvy": "갈바나이즈드 새비", "Blunderbuss": "블런더버스", "Vigilante Fervor": "비질란티 퍼버", "Ravage": "래비지", "Caustic Ruinate": "코스틱 루이네이트", "Primed Ammo Stock": "프라임드 애모 스톡", "Charged Shell": "차지드 쉘", "Shell Shock": "쉘 쇼크", "Cleanse": "클렌즈 (그 판 팩션)",
    "Galvanized Hell": "갈바나이즈드 헬", "Critical Deceleration": "크리티컬 디셀러레이션", "Shotgun Barrage": "샷건 배러지", "Primed Ravage": "프라임드 래비지", "Shotgun Elementalist": "샷건 엘리멘탈리스트", "Primed Charged Shell": "프라임드 차지드 쉘", "None": "프라임드 클렌즈 (그 판 팩션)", "Riven": "리벤"}
g = lambda n: b[n]["r"]; two = lambda n: [g(n), round(g(n)), None]
sl = {}
for n in b:
    p = n.split(":")
    if p[0] == "slot" and p[2] in KO: sl.setdefault(p[1], []).append([KO[p[2]]] + two(n))
for v in sl.values(): v.sort(key=lambda x: -x[1])
T["boar"] = {"w": "보어 프라임", "cls": "shotgun", "scen": ["crowd"], "riv": ["ms", "fr", "cd"], "low": g("low"), "mid": g("mid"), "three0": g("3+0"), "two": sorted([[n[4:].split("+"), g(n)] for n in b if n.startswith("two:")], key=lambda x: -x[1]),
    "alts": {k: {"low": g("low:" + k), "none": two("none:" + k), "alts": sorted([[n.split(":")[2]] + two(n) for n in b if n.startswith(f"alt:{k}:")], key=lambda x: -x[1])[:6]} for k in ("ms", "fr", "cd")},
    "neg": sorted([[n[4:]] + two(n) for n in b if n.startswith("neg:")] + [[k, 100, 100, None] for k in ("x_ammo", "x_zoom", "x_recoil", "x_speed")], key=lambda x: -x[1]),
    "slots": [[KO[k], None, v[:4]] for k, v in sl.items() if k != "Riven"], "noRiven": sl["Riven"][:3]}
for k in ("kg", "maus", "diplos"):
    d = J(k + ".json"); t = lambda x: [x["r"], None, round(x["r"])]
    T[k] = {"w": d["w"], "cls": d["cls"], "scen": ["single"], "riv": d["riv"], "low": d["low"], "mid": d["mid"], "two": [[x["t"], x["r"]] for x in d["two"]], "alts": {a["k"]: {"low": a["low"], "none": t({"r": a["none"]}), "alts": [[x["k"]] + t(x) for x in a["alts"][:6]]} for a in d["alts"]},
        "neg": [[x["k"]] + t(x) for x in d["neg"]], "slots": [[s["slot"], s.get("drop"), [[y["ko"]] + t(y) for y in s["best"][:4] if y["r"] > 5]] for s in d["slots"]], "noRiven": [[y["ko"]] + t(y) for y in d["noRiven"][:3]]}
# Arbucep (arbucep_table.js): general use, crowd = the seven crowd scenarios, tough = one boss
P = [J(f"arbucep.tab{i}.json") for i in range(4)]; Q = [J(f"arbucep0.tab{i}.json") for i in range(4)]
if all(P) and all(Q):
    H = P[0]["head"]; t = lambda x: [x["r"]] + x["per"]; sl = lambda L: [[x["slot"], None, [[y["ko"]] + t(y) for y in x["best"]]] for x in L]
    T["arbucep"] = {"w": H["w"], "cls": "archgun", "scen": ["crowd", "single"], "riv": H["riv"], "low": H["low"], "mid": H["mid"], "two": [[x["t"], x["r"]] for x in H["two"]], "three0": H["three0"],
        "alts": {a["k"]: {"low": a["low"], "none": t(a["none"]), "alts": [[x["k"]] + t(x) for x in a["alts"]]} for a in P[1]["alts"]},
        "neg": [[x["k"]] + t(x) + ([x["share"]] if "share" in x else []) for x in P[2]["neg"]], "slots": sl(P[3]["slots"]), "noRiven": [[y["ko"]] + t(y) for y in P[3]["noRiven"]]}
    T["arbucep0"] = {"w": H["w"], "cls": "archgun", "scen": ["crowd", "single"], "slots": sl(sorted((x for q in Q for x in q["slots"]), key=lambda x: x["at"])),
        "arc": "프라이머리 컴프레션 + 세컨더리 에너베이트", "arcs": [[y["ko"]] + t(y) for y in Q[0]["arcs"]][:3]}
T["magistar"]["col"] = "내려찍기 피해"; T["kg"]["col"] = T["maus"]["col"] = "다리·본체 피해"; T["diplos"]["col"] = "실드 깎는 속도"
for x in T["magistar"]["neg"]:   # README 후속 17-4: full slam cycle including the status that feeds Melee Exposure
    if x[0] in ("sc", "dur"): x[1] = x[3] = {"sc": 97, "dur": 96}[x[0]]
T["magistar"]["neg"].sort(key=lambda x: -x[1])
for k, sh in SHARE.items():
    for x in T[k]["neg"]:
        if x[0] in ("impact", "punct", "slash"): x.append(round(sh[("impact", "punct", "slash").index(x[0])], 3))
for k in ("ichor", "praedos"):   # swinging weapons that live on the combo: the engine does not model these two, they are never harmless
    for x in T[k]["neg"]:
        if x[0] in ("x_combodur", "x_range"): x[1:4] = [0, None, None]
def gain(a, z):
    A, Z = T[a], T[z]; kind = lambda kd: [x / y for x, y, s in zip(A["base"], Z["base"], A["scen"]) if ("crowd" in s) == (kd == "crowd")]
    return [round(gm(kind("crowd")), 2), round(gm(kind("tough")), 2)]
for a, z in (("torid", "torid0"), ("sobek", "sobek0"), ("sporelacer", "sporelacer0"), ("ichor", "ichor0"), ("praedos", "praedos0"), ("xoris", "xoris0"), ("nukor", "nukor0")): T[a]["gain"] = gain(a, z); print(a, T[a]["gain"])
FIX = {"디프 프리즈": "딥 프리즈", "프라임드 컴버스천 라운즈": "프라임드 컴버스쳔 라운즈", "할로우드 불릿": "할로우드 불렛", "사봇 라운즈": "사보트 라운즈", "하이포서믹 셸": "하이포써믹 쉘", "컨태미네이션 케이싱": "컨테미네이션 케이싱"}
s = json.dumps(T, ensure_ascii=False, separators=(",", ":"))
for x, y in FIX.items(): s = s.replace(x, y)
s = s.replace('},"', '},\n"'); open(os.path.join(R, "tables.json"), "w", encoding="utf-8", newline="\n").write(s); print(len(s), "bytes", len(T))
