// Sancti Magistar heavy slam — the recommended riven (Melee Damage + Critical Chance + Initial Combo in Corrupt Charge's slot)
// with every negative a melee riven can roll (3 positives + 1 negative, top of the range), in the four conditions of magistar_scan.js.
// ratio = average one-slam damage × slams per second, vs the same riven with no negative.
const p = require("playwright"); const fs = require("fs"); const repo = process.env.WFREPO || "/home/claude/wf-build-calc";
const src = fs.readFileSync(__dirname + "/magistar_scan.js", "utf8");
const BUILD = JSON.parse(src.match(/const BUILD = (\[[^\]]*\]);/)[1]);
const F = eval("(" + src.match(/const F = (\{[\s\S]*?\});/)[1] + ")");
const VARS = [{ v: "stacks kept", o: { killRamp: false } }, { v: "stacks kept, slam hits add no combo", o: { killRamp: false, slamNoCombo: true } }, { v: "stacks from 0" }, { v: "stacks from 0, slam hits add no combo", o: { slamNoCombo: true } }];
const NEG = ["cd", "fr", "sc", "dur", "heat", "cold", "elec", "tox", "impact", "punct", "slash", "fac_g", "fac_c", "fac_i", "x_hae", "x_combochance"];
(async () => {
  const b = await p.chromium.launch(); const pg = await b.newPage();
  const S = { w: "sancti_magistar", a: 2, evo: { 2: 1, 3: 0, 4: 2 }, f: F, mb: ["nira_hatred", "nira_anguish", "tenacious_bond"], s: [] };
  const h = Buffer.from(JSON.stringify(S), "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  await pg.goto("file://" + repo + "/index.html#s=" + h); await pg.waitForFunction(() => window.WF_APP && window.WF_APP.st.weapon && (window.WF_APP.st.base || window.WF_APP.st.weapon).id === "sancti_magistar", null, { timeout: 120000 });
  await pg.waitForTimeout(1500);
  const r = await pg.evaluate(({ BUILD, VARS, NEG }) => {
    const A = window.WF_APP, E = window.WFEngine, st = A.st, MODS = window.WF_MODS;
    const ids = BUILD.map((n) => (MODS.find((m) => m.en === n) || { id: "?" + n }).id); const slot = 3;   // Corrupt Charge
    const pos = ["dmg", "cc", "ic"].map((k) => [k, A.rivPlanVal("melee", k, "3+1")]);
    const negVal = (k) => k === "x_combochance" ? -1.0485 * 1.2 * A.RIV_PLAN_W * 0.75 : -A.rivPlanVal("melee", k, "3+1") * 0.75 / 0.9375;
    const out = {};
    for (const V of VARS) {
      const o = Object.assign(A.readOpts(), V.o || {}); o.targets = E.targetsFor(o);
      const a = ids.slice(); a[slot] = "__riven";
      const ev = (riv) => A.evalBuild(a, null, "melee_exposure", o, A.effFromStats(riv), null, st.weapon);
      const met = (x) => { const fs = Object.keys(x.perF); const g = x.critf * Math.exp(fs.reduce((s, f) => s + Math.log(x.perF[f].perShot), 0) / fs.length); return { dps: g * x.rate, M: x.M, cc: x.cc, cd: x.cd, rate: x.rate, s: x.score }; };
      const base = met(ev(pos)); const rows = {};
      for (const k of NEG) { const v = negVal(k); const m = met(ev(pos.concat([[k, v]]))); rows[k] = { v: +v.toFixed(3), r: +(m.dps / base.dps).toFixed(3), M: m.M, cc: +m.cc.toFixed(2), cd: +m.cd.toFixed(2), rate: +m.rate.toFixed(3), s: +m.s.toFixed(3) }; }
      out[V.v] = { base: { M: base.M, cc: +base.cc.toFixed(2), cd: +base.cd.toFixed(2), rate: +base.rate.toFixed(3), s: +base.s.toFixed(3) }, rows };
    }
    return out;
  }, { BUILD, VARS, NEG });
  fs.writeFileSync(process.argv[2] || "neg_out.json", JSON.stringify(r, null, 1));
  const ks = Object.keys(r[VARS[0].v].rows);
  for (const k of ks) console.log(k.padEnd(14), JSON.stringify(r[VARS[0].v].rows[k].v), VARS.map((V) => r[V.v].rows[k].r).join(" / "), "M", VARS.map((V) => r[V.v].rows[k].M).join("/"));
  console.log("base", JSON.stringify(VARS.map((V) => r[V.v].base)));
  await b.close();
})();
