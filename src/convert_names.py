"""Game path → English name, to read the player's loadout out of the game's own log (src/eelog.js).

EE.log lists what is equipped by the game's internal paths ("/Lotus/Upgrades/Mods/Rifle/..."); the page knows things by English name.
Paths are stored without the leading "/Lotus/": m = mods (stances and auras included), f = warframes; weapons (w) and arcanes (a) are
split by the slot they go in: p primary, s secondary, l melee, f warframe, x anything else (operator, amp)."""
import json, os, sys

A = sys.argv[1].rstrip("/") + "/"
OUT = sys.argv[2]
J = lambda f: json.load(open(A + f + ".json", encoding="utf-8"))
cut = lambda u: u[len("/Lotus/"):] if u.startswith("/Lotus/") else u

TYPES = ("Warframe Mod", "Primary Mod", "Shotgun Mod", "Secondary Mod", "Melee Mod", "Stance Mod", "Peculiar Mod")
# Update 45 mods the game data doesn't list yet, by hand once a real log showed the path next to the known build
EXTRA = {"Upgrades/Mods/Shotgun/DualStat/CorrosiveCritDamageShotgunMod": "Caustic Ruinate"}
arc_slot = {"Primary Arcane": "p", "Shotgun Arcane": "p", "Bow Arcane": "p", "Secondary Arcane": "s", "Melee Arcane": "l", "Zaw Arcane": "l", "Warframe Arcane": "f"}
arcs = {k: {} for k in "psfl"}
arcs["x"] = {}
for a in J("Arcanes"):
    if a.get("name") and a["name"] != "Arcane":
        arcs[arc_slot.get(a.get("type"), "x")][cut(a["uniqueName"])] = a["name"]
out = {
    "m": {**EXTRA, **{cut(m["uniqueName"]): m["name"] for m in J("Mods") if m.get("type") in TYPES}},
    "a": {k: dict(sorted(v.items())) for k, v in arcs.items()},
    "w": {k: {cut(w["uniqueName"]): w["name"] for w in sorted(J(f), key=lambda w: w["uniqueName"]) if w.get("type") != "Zaw Component"} for k, f in (("p", "Primary"), ("s", "Secondary"), ("l", "Melee"))},
    "f": {cut(w["uniqueName"]): w["name"] for w in J("Warframes") if w.get("productCategory") == "Suits"},
}
for k in "mf":
    out[k] = dict(sorted(out[k].items()))
P = os.path.join(OUT, "names.js")
with open(P, "w", encoding="utf-8", newline="\n") as f:
    f.write("(function(root){root.WF_NAMES=" + json.dumps(out, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/") + ";})(typeof self!=='undefined'?self:globalThis);\n")
print({k: len(v) if k in "mf" else {x: len(y) for x, y in v.items()} for k, v in out.items()}, os.path.getsize(P))
