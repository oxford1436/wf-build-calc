// node opt.js '<json list of {n,arc,riv,o?,ban?[]}>' : best 7 mods around a fixed riven and arcane (E.optimize, page options)
const { chromium } = require("playwright"); const path = require("path");
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  const S = { w: "ocucor", a: 0, f: { rivmode: "none" }, ab: [], abp: {}, mb: ["tenacious_bond", "reinforced_bond"], s: [] };
  const h = Buffer.from(JSON.stringify(S)).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  await p.goto("file://" + path.resolve(process.env.WFREPO, "index.html") + "#s=" + h); await p.waitForFunction(() => window.WF_APP && window.WF_APP.st.weapon && window.WF_APP.st.weapon.id === "ocucor");
  for (const j of JSON.parse(process.argv[2])) {
    const r = await p.evaluate((j) => { const t0 = performance.now(), A = window.WF_APP, E = window.WFEngine; const o = Object.assign(A.readOpts(), j.o || {}); o.targets = null; o.targets = E.targetsFor(o); A.st.results = { o };
      const w = A.st.weapon, atk = w.attacks[0]; const eff = j.riv ? A.parseRiven(j.riv.map(([k, v]) => ({ k, v, inc: true }))).eff : null;
      const c = A.candidateMods(w, atk, { aim: false, cast: false, boss: true }).filter((m) => !(j.ban || []).includes(m.en));
      const l = E.optimize(w, atk, c, Object.assign({}, o, { val: null }, j.fast ? { _td: { f: 1, mag: 1e4 } } : {}), { slots: 8, beam: j.beam || 40, locked: (eff ? [{ id: "__riven", eff }] : []).concat(j.fast ? [window.WF_MODS.find((x) => x.en === "Sentient Surge")] : []), valOptions: [null], arcOptions: [j.arc] });
      return { l: l.slice(0, j.top || 2).map((r) => { const ids = r.mods.map((m) => m.id), x = A.evalBuild(ids, null, j.arc, o, eff); return [x.score, ids.filter((i) => i !== "__riven").map((i) => A.MOD_BY_ID[i].ko).join(", ")]; }), s: (performance.now() - t0) / 1000 }; }, j);
    for (const [s, m] of r.l) console.log(j.n + " | " + s.toFixed(3) + " | " + m); console.error(j.n, r.s.toFixed(0) + "s");
  }
  await b.close();
})();
