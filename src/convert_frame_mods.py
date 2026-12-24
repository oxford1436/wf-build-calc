#!/usr/bin/env python3
"""Warframe mods for the frame build calculator: data/frame_mods.js = WF_FRAME_MODS (every warframe mod at max rank with
parsed ability/survival stats, Korean name and text, capacity drain, polarity, exilus/aura/augment flags) and WF_FRAME_POL
(each frame's slot polarities). Usage: convert_frame_mods.py <raw dir> <out dir>."""
import json, os, re, sys
A = sys.argv[1].rstrip("/") + "/"; OUT = sys.argv[2]
mods = json.load(open(A + "Mods.json", encoding="utf-8"))
ko = json.load(open(A + "ko.json", encoding="utf-8"))
wf = json.load(open(A + "Warframes.json", encoding="utf-8"))
# v2.38: Exilus mods that WFCD flags only as isUtility (Sure Footed ...) — wiki Exilus Adapter, "Exilus Mods" box (read 2026-12-22)
EXILUS_WIKI = {"Sure Footed", "Preparation", "Kavat's Grace", "Synth Reflex", "Vigilante Pursuit", "Peculiar Bloom", "Aero Vantage", "Proton Pulse",
               "Fused Reservoir"}  # wiki Fused Reservoir "Augment Mod/Exilus Mod" (read 2026-12-24)
STAT = [(r"Ability Strength", "str"), (r"Ability Duration", "dur"), (r"Ability Range", "rng"), (r"Ability Efficiency", "eff"),
        (r"Energy Max", "energy"), (r"Health$", "hp"), (r"Shield Capacity$", "sh"), (r"Armor$", "ar"), (r"Casting Speed", "cast")]
out, seen = [], {}
for m in mods:
    if m.get("type") != "Warframe Mod" or not m.get("levelStats"): continue
    name = m["name"]
    if name.startswith(("Flawed ", "Peculiar ")): continue
    lines = m["levelStats"][-1].get("stats") or []
    stats = {}
    for l in lines:
        mm = re.match(r"^([+-]?\d+(?:\.\d+)?)%\s+(.+?)\s*$", l.split("\n")[0])
        if not mm: continue
        for rx, k in STAT:
            if re.search(rx, mm.group(2)) and not re.search(r"Recharge|Resistance|Orb", mm.group(2)):
                stats[k] = stats.get(k, 0) + float(mm.group(1)) / 100
    k_ = ko.get(m["uniqueName"], {})
    kl = (k_.get("levelStats") or [{}])[-1].get("stats") or []
    compat = m.get("compatName") or "WARFRAME"
    e = {"id": re.sub(r"[^a-z0-9]+", "_", name.lower()).strip("_"), "en": name, "ko": k_.get("name") or name, "compat": compat,
         "ex": bool(m.get("isExilus")) or name in EXILUS_WIKI, "drain": (m.get("baseDrain") or 0) + (m.get("fusionLimit") or 0) * (1 if (m.get("baseDrain") or 0) >= 0 else -1),
         "pol": m.get("polarity"), "fam": re.sub(r"^(Primed|Umbral|Archon|Galvanized) ", "", name), "umbral": name.startswith("Umbral "),
         "stats": stats, "text": [re.sub(r"<[^>]+>", "", x).replace("\\n", " ") for x in (kl or lines)]}
    if compat == "AURA": e["drain"] = -abs(m.get("baseDrain") or 0) - (m.get("fusionLimit") or 0)
    # keep one entry per name: the highest rank variant (e.g. Aviator exilus 3 ranks vs 10 ranks) — v2.28: but never an "/Expert/"
    # (Primed) game entry that kept the plain name: Intensify / Stretch / Rush / Aviator ... have an unreleased 10-rank Expert copy
    # (+55% strength, +82.5% range) that WFCD lists under the same name with the released mod's drops; the wiki tables stop at
    # +30% Intensify / +45% Stretch (rank 5). Released Primed mods are named "Primed ..." and are kept.
    # v2.37: the same for the 5-rank "/Intermediate/" copies (Sure Footed +90%, Rage 60%, Handspring +240% ...): wiki Sure Footed
    # stops at rank 3 "+60% Chance to Resist Knockdown", and Sure Footed + Fortitude (+40%) is the known 100% pair.
    e["_xp"] = ("/Expert/" in m.get("uniqueName", "") or "/Intermediate/" in m.get("uniqueName", "")) and not name.startswith("Primed ")
    if name in seen:
        prev = out[seen[name]]
        if prev.get("_xp") != e["_xp"]:
            if prev.get("_xp"): e["ex"] = e["ex"] or prev["ex"]; out[seen[name]] = e
            else: prev["ex"] = prev["ex"] or e["ex"]
        elif abs(e["drain"]) > abs(prev["drain"]): e["ex"] = e["ex"] or prev["ex"]; out[seen[name]] = e
        else: prev["ex"] = prev["ex"] or e["ex"]
        continue
    seen[name] = len(out); out.append(e)
for e in out: e.pop("_xp", None)
pol = {}
for f in wf:
    if f.get("productCategory") != "Suits": continue
    # v2.36: WFCD writes the Universal slot as "aura" (Brysko: wiki infobox "Universal, Vazarin")
    pol[f["name"]] = {"slots": ["omni" if x in ("aura", "universal", "any") else x for x in f.get("polarities") or []], "aura": f.get("aura"), "power": f.get("power"), "health": f.get("health"), "shield": f.get("shield"), "armor": f.get("armor")}
arcs = []
for a in json.load(open(A + "Arcanes.json", encoding="utf-8")):
    if "Warframe" not in (a.get("type") or ""): continue
    k_ = ko.get(a["uniqueName"], {})
    kl = (k_.get("levelStats") or [{}])[-1].get("stats") or []
    en_l = (a.get("levelStats") or [{}])[-1].get("stats") or []
    arcs.append({"en": a["name"], "ko": k_.get("name") or a["name"], "text": [re.sub(r"<[^>]+>", "", x).replace("\\n", " ").replace("\n", " ") for x in (kl or en_l)]})
with open(os.path.join(OUT, "frame_mods.js"), "w", encoding="utf-8") as fh:
    fh.write("(function(root){root.WF_FRAME_MODS=" + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";root.WF_FRAME_POL="
             + json.dumps(pol, ensure_ascii=False, separators=(",", ":")) + ";root.WF_FRAME_ARCS=" + json.dumps(arcs, ensure_ascii=False, separators=(",", ":")) + ";})(typeof self!=='undefined'?self:globalThis);\n")
print("frame mods", len(out), "with stats", sum(1 for e in out if e["stats"]))
