// Scratch: score builds (stage-5 objective, same 10 scenarios) with the Resupply extra hit scaled by a factor f (share of shots
// that carry the element buff), to size the cast-gap effect.  node gap.js '<json args>'  args: {cast, builds:[{n,ids,riv,form,val}], fs:[..]}
const p = require("playwright"); const repo = "/home/claude/wf-build-calc";
const { CYTE, init } = require(repo + "/docs/community/riven_pick/run.js");
const args = JSON.parse(process.argv[2]);
(async () => {
  const b = await p.chromium.launch(); const pg = await b.newPage(); const errs = []; pg.on("pageerror", (e) => errs.push(e.message));
  await pg.addInitScript(init, { resupplyElem: args.elem || "viral" });
  const f = Object.assign({ rivmode: "none" }, CYTE);
  const S = { w: "kuva_tonkor", a: 0, f, ab: ["Resupply", "Nourish"], abp: { Resupply: String(args.cast) }, mb: ["tenacious_bond", "reinforced_bond"], s: [] };
  const h = Buffer.from(JSON.stringify(S), "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  await pg.goto("file://" + repo + "/index.html#s=" + h);
  await pg.waitForFunction(() => window.WF_APP && window.WF_APP.st.weapon && window.WF_APP.st.weapon.id === "kuva_tonkor");
  const r = await pg.evaluate((args) => {
    const A = window.WF_APP, E = window.WFEngine;
    const wt = args.weights || {crowd:1};
    const scen = Object.keys(wt);
    const mkO = (extra) => { const o = Object.assign(A.readOpts(), { targets: null }, extra || {}); o.targets = E.targetsFor(o); return o; };
    const O = {}; for (const s of scen) { const i = s.indexOf("+"); const sc = i < 0 ? s : s.slice(0, i), extra = i < 0 ? null : JSON.parse(s.slice(i + 1));
      O[s] = mkO(Object.assign({ scenario: sc === "single" ? "single" : sc === "boss" ? "boss" : "crowd", tier: sc === "crowd" ? "light" : "heavy", kills: sc !== "boss" }, extra || {}));
      if (extra && extra.hpMult) for (const k of ["lo", "hi", "top"]) for (const fa of Object.keys(O[s].targets[k] || {})) for (const t of Object.values(O[s].targets[k][fa])) { if (t && t.hp) { t.hp *= extra.hpMult; t.sh *= extra.hpMult; } } }
    const ext0 = O[scen[0]].ext;
    const effOf = (bd) => bd.riv ? A.effFromStats(bd.riv.map((k) => [k, A.rivPlanVal("rifle", k, bd.form || "3+1")])) : undefined;
    const out = { ext: { xhit: ext0.xhit, xhitElem: ext0.xhitElem, reloadCast: ext0.reloadCast }, rows: [] };
    for (const bd of args.builds) for (const fx of args.fs) {
      let best = -Infinity, per = null, st = null, n = 1;
      const tab = {};
      for (let li = 0; li < n; li++) for (const s of scen) { const o = Object.assign({}, O[s], { layoutIdx: li, ext: Object.assign({}, O[s].ext, { xhit: O[s].ext.xhit * fx }) });
        const x = A.evalBuild(bd.ids, { type: bd.val || "tox", pct: 0.6 }, bd.arcane || "primary_merciless", o, effOf(bd)); n = Math.max(n, x.nLayouts || 1); (tab[li] = tab[li] || {})[s] = x; }
      for (const li in tab) { const g = scen.reduce((t, s) => t + Math.log(Math.max(1e-12, tab[li][s].score)), 0) / scen.length; if (g > best) { best = g; per = Object.fromEntries(scen.map((s) => [s.slice(0, 22), +tab[li][s].score.toFixed(3)])); st = { rate: +tab[li][scen[0]].rate.toFixed(3) }; } }
      out.rows.push({ n: bd.n, f: fx, geo: +Math.exp(best).toFixed(4), st, per });
    }
    return out;
  }, args);
  console.log(JSON.stringify(Object.assign(r, { errs }))); await b.close();
})();
