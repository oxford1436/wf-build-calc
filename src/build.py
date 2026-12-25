import os
import sys
d=os.path.dirname(os.path.abspath(__file__))
DATA=sys.argv[1] if len(sys.argv)>1 else d
OUTF=sys.argv[2] if len(sys.argv)>2 else os.path.join(d,"index.html")
rd=lambda f: open(os.path.join(d,f),encoding="utf-8").read()
rdd=lambda f: open(os.path.join(DATA,f),encoding="utf-8").read()
src = rd("changelog.js")+"\n"+rd("engine.js")+"\n"+(rdd("mods_ko.js") if os.path.exists(os.path.join(DATA,"mods_ko.js")) else "")+"\n"+rd("mods.js")+"\n"+rd("buffs.js")+"\n"+(rdd("frames.js") if os.path.exists(os.path.join(DATA,"frames.js")) else "")+"\n"+(rdd("helminth.js") if os.path.exists(os.path.join(DATA,"helminth.js")) else "")+"\n"+rd("weapons_builtin.js")+"\n"
if os.path.exists(os.path.join(DATA,"weapons_full.js")): src += rdd("weapons_full.js")+"\n"
assert "</script" not in src
import datetime
import json, glob
# warframe guides: one JSON per frame in data/guides (researched community builds, ability roles, breakpoints)
# the page only lists which guides exist; each guide loads from data/guides/<id>.json when opened
gids, gmeta = [], {}
for f in sorted(glob.glob(os.path.join(DATA, "guides", "*.json"))):
    g = json.load(open(f, encoding="utf-8")); assert g["id"] == os.path.basename(f)[:-5], f; gids.append(g["id"])
    # what the frame list needs before a guide is opened: top stat, English name (search), one-line summary (tooltip)
    gmeta[g["id"]] = {"s": (g.get("stat_priority") or [{}])[0].get("stat"), "en": g.get("name_en"), "t": g.get("summary", "")}
# community builds (docs/community/builds/*.json, kept by the research runs): candidates for the search (engine optimize cfg.seeds)
comm = {}
for f in sorted(glob.glob(os.path.join(d, "..", "docs", "community", "builds", "*.json"))):
    s = json.load(open(f, encoding="utf-8"))
    key = s.get("weapon") or ("kit:" + "/".join((s.get("kit") or [])[1:]))
    comm[key] = {k: s[k] for k in ("weapon", "kit", "attack") if k in s}
    # only builds whose full mod list was read from the source (kind "read") go into the page: they compete with the search
    comm[key]["builds"] = [{k: b[k] for k in ("name", "kind", "mods", "arcane") if k in b} for b in s.get("builds", []) if b.get("kind") == "read"]
    if not comm[key]["builds"]:
        del comm[key]
guide_js = "window.WF_COMMUNITY = " + json.dumps(comm, ensure_ascii=False).replace("</", "<\\/") + ";\n"
guide_js += "window.WF_GUIDE_IDS = " + json.dumps(gids) + ";\nwindow.WF_GUIDE_META = " + json.dumps(gmeta, ensure_ascii=False) + ";\n" + rd("guide_list.js") + "\n" + (rdd("frame_mods.js") if os.path.exists(os.path.join(DATA, "frame_mods.js")) else "") + "\n" + rd("framecalc.js") + "\n" + rd("guide.js") + "\n"
html = rd("shell.html").replace("__BUILD_DATE__", datetime.date.today().isoformat()).replace("/*__SRC__*/", src).replace("/*__SRC_EXEC__*/", src).replace("/*__APP__*/", guide_js + (rdd("names.js") if os.path.exists(os.path.join(DATA, "names.js")) else "") + rd("eelog.js") + "\n" + rd("ocr.js") + "\n" + rd("app.js"))
open(OUTF,"w",encoding="utf-8").write(html)
print("ok", len(html))
