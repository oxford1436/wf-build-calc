// Update 45 sanity checks on the built index.html — node docs/community/u45/check.js
const p = require("playwright");
const repo = process.env.WFREPO || "/home/claude/wf-build-calc";
(async () => {
  const b = await p.chromium.launch(); const pg = await b.newPage();
  await pg.goto("file://" + repo + "/index.html"); await pg.waitForFunction(() => window.WFEngine && window.WF_APP && window.WF_WEAPONS);
  const out = await pg.evaluate(() => {
    const A = window.WF_APP, E = window.WFEngine, W = (id) => window.WF_WEAPONS.find((x) => x.id === id);
    const res = {};
    const M = (id) => A.MOD_BY_ID[id];
    res.mods = ["caustic_fortuity", "caustic_induction", "sensate_shot", "kinbound_hornet_strike", "kinbound_gunslinger", "pummel", "bore", "primed_heavy_trauma", "collision_force"].map((id) => [id, M(id) && JSON.stringify(M(id).eff), M(id) && M(id).drain, M(id) && M(id).pol, M(id) && M(id).group]);
    res.rivImpact = A.rivPlanVal("pistol", "impact", "3+1");
    const run = (wid, ids, atkI, patch) => {
      const w0 = W(wid); A.st.base = w0; A.st.weapon = w0; A.st.atk = atkI || 0;
      const o = Object.assign(A.readOpts(), { targets: null, aim: false, hs: 0, frenzy: false }, patch || {}); o.targets = E.targetsFor(o); A.st.results = { o };
      const r = A.evalBuild(ids, null, null, o, null, null, w0);
      return { score: +r.score.toFixed(4), share: Object.fromEntries(Object.entries(r.share || {}).map(([k, v]) => [k, +v.toFixed(3)])), tauG: r.tauG, procs: Object.fromEntries(Object.entries(r.procs || {}).map(([k, v]) => [k, +v.toFixed(3)])) };
    };
    // Lex Prime: impact/puncture/slash base
    res.lex = W("lex_prime") ? W("lex_prime").attacks[0].dmg : null;
    res.tauOnly = run("lex_prime", ["sensate_shot"]);
    res.tauBind = run("lex_prime", ["sensate_shot", "pummel"]);
    res.pummelOnly = run("lex_prime", ["pummel"]);
    res.kin1 = run("lex_prime", ["kinbound_hornet_strike"]);
    res.kin2 = run("lex_prime", ["kinbound_hornet_strike", "kinbound_gunslinger"]);
    res.hs_gs = run("lex_prime", ["hornet_strike", "gunslinger"]);
    return res;
  });
  console.log(JSON.stringify(out, null, 1));
  await b.close();
})();
