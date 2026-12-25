const { chromium } = require("playwright"); const path = require("path");
(async () => { const b = await chromium.launch(); const pg = await b.newPage();
  const S = { w: "ocucor", a: 0, f: { rivmode: "none" }, ab: [], abp: {}, mb: ["tenacious_bond", "reinforced_bond"], s: [] };
  const h = Buffer.from(JSON.stringify(S)).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  await pg.goto("file://" + path.resolve(process.env.WFREPO, "index.html") + "#s=" + h); await pg.waitForFunction(() => window.WF_APP && window.WF_APP.st.weapon && window.WF_APP.st.weapon.id === "ocucor");
  const r = await pg.evaluate(() => { const A = window.WF_APP, E = window.WFEngine, w = A.st.weapon, M = (n) => window.WF_MODS.find((m) => m.en === n); const o = A.readOpts(); o.targets = E.targetsFor(o); A.st.results = { o };
    const F = ["R", "Sentient Surge", "Galvanized Diffusion", "Magnetic Might", "Caustic Fortuity", "Lethal Torrent", "Galvanized Shot", "Primed Heated Charge"]; const X = M("Ruinous Extension") || null;
    const obj = F.map((n) => n === "R" ? { id: "__riven" } : M(n)); const out = { pol: w.pol, xpol: w.xpol, sig: E.capacityPlan.toString().slice(0, 700) };
    out.plan = E.capacityPlan(w, obj, X); out.x = X && [X.ko, X.drain, X.pol, X.exilus]; out.list = obj.map((m) => m.id === "__riven" ? "리벤 18" : m.ko + " " + m.drain + " " + m.pol);
    const eff = (l) => A.parseRiven(l.map(([k, v]) => ({ k, v, inc: true }))).eff, ids = (l) => l.map((n) => n === "R" ? "__riven" : M(n).id), sc = (l, rv, p, a) => { const oo = Object.assign({}, o, p || {}); if (p) { oo.targets = null; oo.targets = E.targetsFor(oo); } const x = A.evalBuild(ids(l), null, a || "secondary_enervate", oo, rv ? eff(rv) : null); return x.score; };
    const rv = [["ms", 148.1], ["viralm", 111.4], ["cd", 111.4]], base = sc(F, rv); out.base = base;
    const c = A.candidateMods(w, w.attacks[0], { aim: false, cast: false, boss: true }).filter((m) => !F.includes(m.en) && !m.exilus && !/^Kinbound/.test(m.en)); out.rep = [];
    F.forEach((n, i) => { if (n === "R") return; const l = []; for (const m of c) { const t = F.slice(); t[i] = m.en; const ms = t.filter((x) => x !== "R").map(M); if (ms.some((p, j) => ms.some((q, k) => k > j && E.clash(p, q)))) continue; l.push([m.ko, +(sc(t, rv) / base).toFixed(3)]); } out.rep.push([M(n).ko].concat(l.sort((p, q) => q[1] - p[1]).slice(0, 3))); });
    // element order must not matter: the same mods in three slot orders
    const oo = Object.assign({}, o); out.order = [F, F.slice().reverse(), [7, 3, 5, 0, 6, 2, 1, 4].map((i) => F[i])].map((l) => { const e = A.evalBuild(ids(l), null, "secondary_enervate", Object.assign({}, oo, { elemOrder: undefined }), eff(rv)); return [e.score / base, e.nLayouts, Object.keys(e.share).join("+")]; });
    out.irr = [1, 0.5].map((q) => sc(["R", "Sentient Surge", "Galvanized Diffusion", "Magnetic Might", "Caustic Fortuity", "Lethal Torrent", "Hornet Strike", "Anemic Agility"], rv, { irrLos: q }, "secondary_irradiate") / base);
    return out; });
  console.log(JSON.stringify(r, null, 0).replace(/("plan"|"x"|"list"|"base"|"rep"|"order"|"irr"|"noRiv"|"comm"|"low"|"kin"|"spl"|"sig")/g, "\n$1")); await b.close(); })();
