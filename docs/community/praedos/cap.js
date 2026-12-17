const p = require("playwright"); const repo = "/home/claude/wf-build-calc";
const IDS = ["masters_edge", "galvanized_steel", "primed_pressure_point", "primed_fever_strike", "gladiator_might", "shocking_touch", "berserker_fury", "gladiator_vice", "buzz_kill"];
(async () => {
  const b = await p.chromium.launch(); const pg = await b.newPage();
  const S = { w: "praedos", a: 0, evo: { 2: 1, 3: 2, 4: 1, 5: 1 }, f: { rivmode: "none" }, mb: ["tenacious_bond", "reinforced_bond"], s: [] };
  const h = Buffer.from(JSON.stringify(S), "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  await pg.goto("file://" + repo + "/index.html#s=" + h); await pg.waitForFunction(() => window.WF_APP && window.WF_APP.st.weapon && (window.WF_APP.st.base || window.WF_APP.st.weapon).id === "praedos", null, { timeout: 120000 });
  await pg.waitForTimeout(1500);
  const r = await pg.evaluate(({ IDS }) => {
    const A = window.WF_APP, E = window.WFEngine, st = A.st, w = st.weapon;
    const mods = IDS.map((id) => A.MOD_BY_ID[id]);
    const plan = E.capacityPlan(w, mods, null);
    const o = Object.assign(A.readOpts(), {}); o.targets = E.targetsFor(o);
    const x = A.evalBuild(IDS, null, "melee_duplicate", o, undefined, null, w);
    return { pol: w.pol, xpol: w.xpol, rank: w.rank, plan, mods: mods.map((m) => ({ id: m.id, ko: m.ko, p: m.p, d: m.d, base: m.base, rank: m.rank, max: m.max })), cc: x.cc, cd: x.cd, sc: x.sc, rate: x.rate, frRaw: x.frRaw, M: x.M, tennoShare: x.tennoShare, keys: Object.keys(x).join(",") };
  }, { IDS });
  console.log(JSON.stringify(r, null, 1)); await b.close();
})();
