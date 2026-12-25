// writes pf.html: the calculator page + Pageflight (o._pf = 1 + 0.5 x strength of ability 4): status chance and status damage x _pf (wiki Final Verse:
// "multiplicative to all other sources of status chance" / "of status damage"); Encumber's chance uses the raised status chance too
const fs = require("fs"), path = require("path"); let t = fs.readFileSync(path.join(process.env.WFREPO, "index.html"), "utf8");
const r = (a, b, n = 2) => { const c = t.split(a).length - 1; if (c !== n) throw new Error(c + "x " + a); t = t.split(a).join(b); };
r("procs[k] = sc * (o._tauG || 1) * ms * share[k];", "procs[k] = sc * ((o._tauG || 1) + (o._pf || 1) - 1) * ms * share[k];");
r("const sd = a.sd + (isHeavy ? ext.heavySd || 0 : 0);", "const sd = (1 + a.sd + (isHeavy ? ext.heavySd || 0 : 0)) * (o._pf || 1) - 1;");
r("q = arc.encumber * (atk.forced && atk.forced.length ? 1 : Math.min(1, sc));", "q = arc.encumber * (atk.forced && atk.forced.length ? 1 : Math.min(1, sc * (o._pf || 1)));");
fs.writeFileSync(process.argv[2], t); console.log("ok", t.length);
