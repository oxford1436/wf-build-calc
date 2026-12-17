const p = require("playwright"); const repo = "/home/claude/wf-build-calc";
const BUILD = ["Discipline's Merit", "Weeping Wounds", "Shocking Touch", "Primed Pressure Point", "Galvanized Steel", "Blood Rush", "Berserker Fury", "Galvanized Elementalist", "Voltaic Strike"];
const EVO = { 2: 1, 3: 2, 4: 1, 5: 1 };
(async () => {
  const b = await p.chromium.launch(); const pg = await b.newPage();
  const S = { w: "praedos", a: 0, evo: EVO, f: { rivmode: "none" }, mb: ["tenacious_bond", "reinforced_bond"], s: [] };
  const h = Buffer.from(JSON.stringify(S), "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  await pg.goto("file://" + repo + "/index.html#s=" + h); await pg.waitForFunction(() => window.WF_APP && window.WF_APP.st.weapon && (window.WF_APP.st.base || window.WF_APP.st.weapon).id === "praedos", null, { timeout: 120000 });
  await pg.waitForTimeout(1500);
  const r = await pg.evaluate(({ BUILD, EVO }) => {
    const A = window.WF_APP, E = window.WFEngine, st = A.st, MODS = window.WF_MODS;
    const ids = BUILD.map((n) => (MODS.find((m) => m.en === n) || { id: "?" + n }).id);
    const mkO = (x) => { const o = Object.assign(A.readOpts(), x || {}); o.targets = E.targetsFor(o); return o; };
    const C = { "평균": mkO(), "따로": mkO({ noPool: true }), "중첩유지": mkO({ killRamp: false }) };
    const W = (sel) => A.applyEvos(st.base, Object.assign({}, EVO, sel));
    const sc = (w, c) => A.evalBuild(ids, null, "melee_influence", C[c], undefined, null, w).score;
    const w0 = W({}); const base = Object.fromEntries(Object.keys(C).map((c) => [c, sc(w0, c)]));
    const out = {};
    for (const t of [2, 3, 5]) for (let i = 0; i < 3; i++) { const w = W({ [t]: i }); out[t + ":" + st.base.evos.find((e) => e.tier === t).perks[i].name] = Object.fromEntries(Object.keys(C).map((c) => [c, +(sc(w, c) / base[c]).toFixed(3)])); }
    return out;
  }, { BUILD, EVO });
  for (const k in r) console.log(k.padEnd(26), JSON.stringify(r[k])); await b.close();
})();
