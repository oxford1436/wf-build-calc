// Sancti Magistar heavy slam, build as of 2026-12-17 evening (Focus Radon → Focus Energy): is an Initial Combo riven still ahead of the
// user's Crit Damage riven? Same rolls for the shared stats; four conditions; dps = one slam's damage × slams per second vs the user's riven build.
const p = require("playwright"); const fs = require("fs"); const repo = process.env.WFREPO || "/home/claude/wf-build-calc";
const src = fs.readFileSync(__dirname + "/magistar_scan.js", "utf8");
const BUILD = JSON.parse(src.match(/const BUILD = (\[[^\]]*\]);/)[1]); BUILD[2] = process.env.FOCUS || "Focus Energy";
const F = eval("(" + src.match(/const F = (\{[\s\S]*?\});/)[1] + ")");
const VARS = [{ v: "kept", o: { killRamp: false } }, { v: "kept,noSlamCombo", o: { killRamp: false, slamNoCombo: true } }, { v: "from0" }, { v: "from0,noSlamCombo", o: { slamNoCombo: true } }];
const U = [["cc", 2.193], ["dmg", 1.907]], NEG = ["sc", -0.793];
const RIVS = [
  ["user: cc dmg cd (PPP slot)", U.concat([["cd", 1.107], NEG]), 1],
  ["user: cc dmg cd (Corrupt Charge slot)", U.concat([["cd", 1.107], NEG]), 3],
  ["same rolls, ic 24.8 (Corrupt Charge slot)", U.concat([["ic", 24.8], NEG]), 3],
  ["same rolls, ic 30.3 (Corrupt Charge slot)", U.concat([["ic", 30.3], NEG]), 3],
  ["plan max dmg cc ic (Corrupt Charge)", "plan:dmg,cc,ic", 3],
  ["plan max dmg cc cd (PPP)", "plan:dmg,cc,cd", 1],
];
(async () => {
  const b = await p.chromium.launch(); const pg = await b.newPage();
  const S = { w: "sancti_magistar", a: 2, evo: { 2: 1, 3: 0, 4: 2 }, f: F, mb: ["nira_hatred", "nira_anguish", "tenacious_bond"], s: [] };
  const h = Buffer.from(JSON.stringify(S), "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  await pg.goto("file://" + repo + "/index.html#s=" + h); await pg.waitForFunction(() => window.WF_APP && window.WF_APP.st.weapon && (window.WF_APP.st.base || window.WF_APP.st.weapon).id === "sancti_magistar", null, { timeout: 120000 });
  await pg.waitForTimeout(1500);
  const r = await pg.evaluate(({ BUILD, VARS, RIVS }) => {
    const A = window.WF_APP, E = window.WFEngine, st = A.st, MODS = window.WF_MODS;
    const ids = BUILD.map((n) => (MODS.find((m) => m.en === n) || { id: "?" + n }).id);
    const out = { ids, rows: {} };
    for (const V of VARS) {
      const o = Object.assign(A.readOpts(), V.o || {}); o.targets = E.targetsFor(o);
      const met = (a, riv) => { const x = A.evalBuild(a, null, "melee_exposure", o, A.effFromStats(riv), null, st.weapon); const fs = Object.keys(x.perF); return { d: x.critf * Math.exp(fs.reduce((s, f) => s + Math.log(x.perF[f].perShot), 0) / fs.length) * x.rate, M: x.M, cc: x.cc, cd: x.cd }; };
      let ref = null;
      for (const [name, rv, slot] of RIVS) {
        const riv = typeof rv === "string" ? rv.slice(5).split(",").map((k) => [k, A.rivPlanVal("melee", k, "3+1")]) : rv;
        const a = ids.slice(); a[slot] = "__riven"; const m = met(a, riv); if (!ref) ref = m.d;
        (out.rows[name] = out.rows[name] || []).push({ v: V.v, r: +(m.d / ref).toFixed(3), M: m.M, cc: +m.cc.toFixed(2), cd: +m.cd.toFixed(2) });
      }
    }
    return out;
  }, { BUILD, VARS, RIVS });
  console.log(r.ids.join(", ")); for (const k in r.rows) console.log(k.padEnd(44), r.rows[k].map((x) => x.r + "(M" + x.M + ")").join(" / "));
  fs.writeFileSync(process.argv[2] || "now_out.json", JSON.stringify(r, null, 1)); await b.close();
})();
