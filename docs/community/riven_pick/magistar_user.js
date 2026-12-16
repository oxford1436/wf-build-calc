// Sancti Magistar heavy slam — the user's own riven rolls (2026-12-17 screenshots) in every slot, four conditions of magistar_neg.js.
// hit = one slam's average damage, dps = hit × slams per second; both vs the user's build without a riven (Corrupt Charge in).
const p = require("playwright"); const fs = require("fs"); const repo = process.env.WFREPO || "/home/claude/wf-build-calc";
const src = fs.readFileSync(__dirname + "/magistar_scan.js", "utf8");
const BUILD = JSON.parse(src.match(/const BUILD = (\[[^\]]*\]);/)[1]);
const F = eval("(" + src.match(/const F = (\{[\s\S]*?\});/)[1] + ")");
const VARS = [{ v: "kept" , o: { killRamp: false } }, { v: "kept,noSlamCombo", o: { killRamp: false, slamNoCombo: true } }, { v: "from0" }, { v: "from0,noSlamCombo", o: { slamNoCombo: true } }];
const RIVS = {
  "Crita-visidra (cc fr dmg -sc)": [["cc", 2.193], ["fr", 0.622], ["dmg", 1.937], ["sc", -0.821]],
  "Acri-critaata (cc dmg cd -sc)": [["cc", 2.193], ["dmg", 1.907], ["cd", 1.107], ["sc", -0.793]],
  "plan max dmg cc ic": "plan:dmg,cc,ic",
  "plan max dmg cc cd": "plan:dmg,cc,cd",
};
(async () => {
  const b = await p.chromium.launch(); const pg = await b.newPage();
  const S = { w: "sancti_magistar", a: 2, evo: { 2: 1, 3: 0, 4: 2 }, f: F, mb: ["nira_hatred", "nira_anguish", "tenacious_bond"], s: [] };
  const h = Buffer.from(JSON.stringify(S), "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  await pg.goto("file://" + repo + "/index.html#s=" + h); await pg.waitForFunction(() => window.WF_APP && window.WF_APP.st.weapon && (window.WF_APP.st.base || window.WF_APP.st.weapon).id === "sancti_magistar", null, { timeout: 120000 });
  await pg.waitForTimeout(1500);
  const r = await pg.evaluate(({ BUILD, VARS, RIVS }) => {
    const A = window.WF_APP, E = window.WFEngine, st = A.st, MODS = window.WF_MODS;
    const ids = BUILD.map((n) => (MODS.find((m) => m.en === n) || { id: "?" + n }).id);
    const out = {};
    for (const V of VARS) {
      const o = Object.assign(A.readOpts(), V.o || {}); o.targets = E.targetsFor(o);
      const ev = (a, riv) => A.evalBuild(a, null, "melee_exposure", o, riv ? A.effFromStats(riv) : undefined, null, st.weapon);
      const met = (x) => { const fs = Object.keys(x.perF); const g = x.critf * Math.exp(fs.reduce((s, f) => s + Math.log(x.perF[f].perShot), 0) / fs.length); return { hit: g, rate: x.rate, M: x.M, cc: x.cc, cd: x.cd }; };
      const base = met(ev(ids)); const rows = [];
      for (const name in RIVS) {
        let riv = RIVS[name];
        if (typeof riv === "string") riv = riv.slice(5).split(",").map((k) => [k, A.rivPlanVal("melee", k, "3+1")]);
        for (let s = 0; s < ids.length; s++) { const a = ids.slice(); a[s] = "__riven"; const m = met(ev(a, riv));
          rows.push({ riv: name, slot: s, hit: +(m.hit / base.hit).toFixed(3), dps: +(m.hit * m.rate / (base.hit * base.rate)).toFixed(3), M: m.M, cc: +m.cc.toFixed(2), cd: +m.cd.toFixed(2), rate: +m.rate.toFixed(3) }); }
      }
      out[V.v] = { base: { M: base.M, cc: +base.cc.toFixed(2), cd: +base.cd.toFixed(2), rate: +base.rate.toFixed(3), hit: Math.round(base.hit) }, rows };
    }
    return out;
  }, { BUILD, VARS, RIVS });
  fs.writeFileSync(process.argv[2] || "user_out.json", JSON.stringify(r, null, 1));
  for (const v in r) { console.log("==", v, JSON.stringify(r[v].base));
    for (const name in RIVS) { const rs = r[v].rows.filter((x) => x.riv === name).sort((a, b) => b.hit - a.hit).slice(0, 3); for (const x of rs) console.log("  ", JSON.stringify(x)); } }
  await b.close();
})();
