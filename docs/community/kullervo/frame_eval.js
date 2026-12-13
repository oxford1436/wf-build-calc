// Kullervo Prime frame build (2026-12-13, calculator v2.28): which helminth / arcanes / archon shards / aura / strength mods make
// the melee weapon strongest. For every weapon: the app's own run (share hash -> auto run) under the base frame config gives a
// start build; then, per frame variant, a coordinate search over the weapon's 8 slots + melee arcane (from that start) with the
// objective = weighted geometric mean of the scenarios (default crowd / single heavy / boss). Variants only change the frame side.
// node frame_eval.js jobs.json > out.json      (jobs: { weapons: [{w, a, evo}], base: {...frame fields}, variants: [{n, f, ab, patch}] })
const p = require("playwright"); const repo = process.env.WFREPO || "/home/claude/wf-build-calc";
const job = JSON.parse(require("fs").readFileSync(process.argv[2], "utf8"));
const mk = (S) => Buffer.from(JSON.stringify(S), "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
// page patch: Precision Intensify (+90% strength to the helminth ability only) → the subsumed ability reads strength + roarExtra
const init = (P) => {
  let v; Object.defineProperty(window, "WF_BUFFS", { configurable: true, get() { return v; }, set(x) { v = x;
    try { if (P && P.helmExtra) for (const k in x.abilities) { const b = x.abilities[k]; if (!b.helminth || !b.fx) continue; const f0 = b.fx;
      b.fx = (s, h, w, prm) => f0(h ? Object.assign({}, s, { str: s.str + P.helmExtra }) : s, h, w, prm); } } catch (e) { console.error(e.message); } } });
};
(async () => {
  const b = await p.chromium.launch(); const out = { weapons: [] };
  const W8 = job.weights || { crowd: 1, "single+{\"tier\":\"heavy\"}": 1, boss: 1 };
  for (const wj of job.weapons) {
    const t0 = Date.now();
    const fBase = Object.assign({ rivmode: "none", scenario: "crowd" }, job.base.f);
    const S0 = { w: wj.w, a: wj.a, f: fBase, ab: job.base.ab || ["Wrathful Advance"], mb: job.mb || ["tenacious_bond"], s: [] };
    if (wj.evo) S0.evo = wj.evo;
    let pg = await b.newPage(); const errs = []; pg.on("pageerror", (e) => errs.push(e.message));
    await pg.goto("file://" + repo + "/index.html#s=" + mk(S0));
    let start = wj.start || null;
    if (!start) {
      try { await pg.waitForFunction(() => { const R = window.WF_APP && window.WF_APP.st.results; return R && R.res && R.res.length && !document.querySelector("#runbtn").disabled; }, null, { timeout: 1800000, polling: 2000 }); }
      catch (e) { out.weapons.push({ w: wj.w, err: "timeout" }); await pg.close(); continue; }
      start = await pg.evaluate(() => { const A = window.WF_APP, R = A.st.results.res[0]; return { ids: R.ids, arcane: R.arcane, val: R.val || null, evo: A.st.base && A.st.base.evos ? Object.assign({}, A.st.evoSel) : null, atk: A.st.atk }; });
    }
    await pg.close();
    const wres = { w: wj.w, a: wj.a, start, sec0: Math.round((Date.now() - t0) / 1000), v: [] };
    for (const v of job.variants) {
      const S = Object.assign({}, S0, { f: Object.assign({}, fBase, v.f || {}), ab: v.ab || S0.ab, a: start.atk != null ? start.atk : S0.a });
      if (start.evo) S.evo = start.evo;
      const pv = await b.newPage(); pv.on("pageerror", (e) => errs.push(e.message));
      // no optimisation run in the variant pages (the hash would start one in a Worker): a Worker that never answers
      await pv.addInitScript(() => { window.Worker = function () { return { postMessage() {}, terminate() {}, addEventListener() {} }; }; });
      if (v.patch) await pv.addInitScript(init, v.patch);
      await pv.goto("file://" + repo + "/index.html#s=" + mk(S));
      await pv.waitForFunction((w) => window.WF_APP && window.WF_APP.st.weapon && (window.WF_APP.st.base || window.WF_APP.st.weapon).id === w, wj.w);
      const r = await pv.evaluate(({ start, starts, W8, search }) => {
        const A = window.WF_APP, E = window.WFEngine, st = A.st, w = st.weapon, atk = w.attacks[st.atk];
        const scen = Object.keys(W8), O = {};
        for (const s of scen) { const i = s.indexOf("+"); const sc = i < 0 ? s : s.slice(0, i), extra = i < 0 ? null : JSON.parse(s.slice(i + 1));
          O[s] = Object.assign(A.readOpts(), { scenario: sc }, extra || {}); O[s].targets = E.targetsFor(O[s]); }
        const cands = [...new Map([].concat(A.candidateMods(w, atk, { boss: false }), A.candidateMods(w, atk, { boss: true })).filter((m) => !m.exilus && !m.manual).map((m) => [m.id, m])).values()];
        const arcs = A.arcAuto(w);
        const memo = new Map();
        const score = (ids, arcane) => { const key = ids.join(",") + "|" + arcane; if (memo.has(key)) return memo.get(key);
          let obj = 0; const per = {}; let stat = null;
          for (const s of scen) { const x = A.evalBuild(ids, start.val, arcane, O[s], undefined, null, w); per[s] = x.score; obj += W8[s] * Math.log(Math.max(1e-12, x.score)); if (!stat) stat = { cc: +x.cc.toFixed(2), cd: +x.cd.toFixed(2), rate: +x.rate.toFixed(2) }; }
          const r = { obj, per, stat }; memo.set(key, r); return r; };
        const legal = (ids, i, m) => !ids.includes(m.id) && !ids.some((x, j) => j !== i && E.clash(m, A.MOD_BY_ID[x]));
        let cur = { ids: start.ids.slice(), arcane: start.arcane };
        // multi-start (round 2): the best of the builds found for every variant in round 1 is this variant's start
        for (const s0 of starts || []) if (s0.ids.every((id) => A.MOD_BY_ID[id]) && score(s0.ids, s0.arcane).obj > score(cur.ids, cur.arcane).obj + 1e-9) cur = { ids: s0.ids.slice(), arcane: s0.arcane };
        if (search) for (let pass = 0; pass < 6; pass++) { const before = score(cur.ids, cur.arcane).obj;
          for (const a of arcs) if (score(cur.ids, a).obj > score(cur.ids, cur.arcane).obj + 1e-9) cur.arcane = a;
          for (let i = 0; i < cur.ids.length; i++) { let best = cur.ids[i], bo = score(cur.ids, cur.arcane).obj;
            for (const m of cands) { if (!legal(cur.ids, i, m)) continue; const ids = cur.ids.slice(); ids[i] = m.id; const o = score(ids, cur.arcane).obj; if (o > bo + 1e-9) { bo = o; best = m.id; } }
            cur.ids[i] = best; }
          if (score(cur.ids, cur.arcane).obj <= before + 1e-9) break; }
        const s0 = score(start.ids, start.arcane), s1 = score(cur.ids, cur.arcane);
        const o0 = O[scen[0]];
        return { ids: cur.ids, mods: cur.ids.map((id) => (A.MOD_BY_ID[id] || { ko: id }).ko), arcane: cur.arcane, obj: s1.obj, per: s1.per, stat: s1.stat, objStart: s0.obj,
          frame: { str: +(o0.exStr || 0).toFixed(3), ccFlat: +(o0.ext.ccFlat || 0).toFixed(2), faction: +(o0.ext.faction || 0).toFixed(3), final: +(o0.ext.final || 1).toFixed(3), cdAdd: +(o0.ext.cdAdd || 0).toFixed(3), frameArcs: o0.frameArcs, wind: o0.ext.windAdd || 0, hae: o0.ext.haeAdd || 0 } };
      }, { start, starts: wj.starts || null, W8, search: job.search !== false });
      wres.v.push(Object.assign({ n: v.n }, r));
      await pv.close();
    }
    const W = Object.values(W8).reduce((t, x) => t + x, 0), g0 = wres.v[0].obj;
    for (const x of wres.v) x.rel = +Math.exp((x.obj - g0) / W).toFixed(4);
    wres.sec = Math.round((Date.now() - t0) / 1000); wres.errs = errs.slice(0, 3);
    out.weapons.push(wres);
    console.error(wj.w, wres.sec + "s", wres.v.map((x) => x.n + "=" + x.rel).join(" | "));
  }
  // geometric mean over weapons per variant
  out.summary = job.variants.map((v, i) => { const xs = out.weapons.filter((w) => w.v).map((w) => w.v[i].rel); return { n: v.n, geo: +Math.exp(xs.reduce((t, x) => t + Math.log(x), 0) / xs.length).toFixed(4), min: Math.min(...xs), max: Math.max(...xs) }; });
  console.log(JSON.stringify(out, null, 1)); await b.close();
})();
