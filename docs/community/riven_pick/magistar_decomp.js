const p = require("playwright"); const fs = require("fs"); const repo = "/home/claude/wf-build-calc";
const src = fs.readFileSync("/home/claude/wf-build-calc/docs/community/riven_pick/magistar_scan.js", "utf8");
const BUILD = JSON.parse(src.match(/const BUILD = (\[[^\]]*\]);/)[1]); BUILD[2] = "Focus Energy";
const F = eval("(" + src.match(/const F = (\{[\s\S]*?\});/)[1] + ")");
(async () => {
  const b = await p.chromium.launch(); const pg = await b.newPage();
  const S = { w: "sancti_magistar", a: 2, evo: { 2: 1, 3: 0, 4: 2 }, f: F, mb: ["nira_hatred", "nira_anguish", "tenacious_bond"], s: [] };
  const h = Buffer.from(JSON.stringify(S), "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  await pg.goto("file://" + repo + "/index.html#s=" + h); await pg.waitForFunction(() => window.WF_APP && window.WF_APP.st.weapon && (window.WF_APP.st.base || window.WF_APP.st.weapon).id === "sancti_magistar", null, { timeout: 120000 });
  await pg.waitForTimeout(1500);
  const r = await pg.evaluate(({ BUILD }) => {
    const A = window.WF_APP, E = window.WFEngine, st = A.st, MODS = window.WF_MODS;
    const ids = BUILD.map((n) => (MODS.find((m) => m.en === n) || { id: "?" + n }).id);
    const o = Object.assign(A.readOpts(), { killRamp: false }); o.targets = E.targetsFor(o);
    const U = [["cc", 2.193], ["dmg", 1.907], ["sc", -0.793]];
    const run = (slot, extra) => { const a = ids.slice(); a[slot] = "__riven"; const x = A.evalBuild(a, null, "melee_exposure", o, A.effFromStats(U.concat([extra])), null, st.weapon);
      const fs = Object.keys(x.perF); const pre = Math.exp(fs.reduce((s, f) => s + Math.log(x.perF[f].perShot), 0) / fs.length);
      return { pre, critf: x.critf, cc: x.cc, cd: x.cd, M: x.M, dmgb: x.dmgb, rate: x.rate, keys: Object.keys(x).filter((k) => /dmg|melee|Dmg/.test(k)) }; };
    return { ic: run(3, ["ic", 30.3]), cd: run(1, ["cd", 1.107]) };
  }, { BUILD });
  console.log(JSON.stringify(r, null, 1));
  console.log("pre ratio ic/cd", r.ic.pre / r.cd.pre, "critf ratio cd/ic", r.cd.critf / r.ic.critf, "total ic/cd", r.ic.pre * r.ic.critf / (r.cd.pre * r.cd.critf));
  await b.close();
})();
