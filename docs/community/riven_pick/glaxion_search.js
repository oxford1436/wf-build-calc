// 테넷 글랙시온 최강 세팅 + 최강 리벤 (2026-12-01, 계산기 v2.23). The app's own "맞출 예정" run (all valences, all arcanes,
// riven re-search) took > 15 min per valence for this beam weapon, so the same steps run here in stages, with the
// engine's own optimize():
//   stage 1  no riven: E.optimize per valence (60%) over the primary arcanes      -> best mods per valence
//   stage 2  riven scan: every 3-stat riven (≤1 spliced stat, max roll) in every slot of the stage-1 best (evalBuild)
//   stage 3  riven re-search: E.optimize with the top riven candidates locked, valence + arcanes free (like planRivenPhase)
// Conditions = app defaults (general use, no warframe, Steel Path Lv150/250/400, 3 factions, 12-enemy pack, kill stacks
// from 0, companion Bond mods on).
//   node glaxion_search.js <stage> '<json args>'  -> JSON on stdout
const p = require("playwright");
const repo = process.env.WFREPO || "/home/claude/wf-build-calc";
const stage = process.argv[2], args = JSON.parse(process.argv[3] || "{}");
const ARCS = ["primary_merciless", "primary_debilitate", "primary_plated_round", "primary_frostbite", "primary_blight", "primary_crux", null];
(async () => {
  const b = await p.chromium.launch(); const pg = await b.newPage();
  await pg.goto("file://" + repo + "/index.html"); await pg.waitForFunction(() => window.WFEngine && window.WF_APP && window.WF_WEAPONS);
  const r = await pg.evaluate(({ stage, args, ARCS }) => {
    const A = window.WF_APP, E = window.WFEngine, MODS = window.WF_MODS;
    const w = window.WF_WEAPONS.find((x) => x.id === "tenet_glaxion");
    A.st.base = w; A.st.weapon = w; A.st.atk = A.defaultAttack(w); const atk = w.attacks[A.st.atk];
    const o0 = Object.assign(A.readOpts(), { targets: null }, args.o || {}); o0.targets = E.targetsFor(o0); A.st.results = { o: o0 };
    const cands = A.candidateMods(w, atk, { aim: false, cast: false, boss: true }).filter((c) => !(args.exclude || []).includes(c.id));   // args.exclude: mod ids the user does not own
    const ko = (id) => id === "__riven" ? "리벤" : (A.MOD_BY_ID[id] || { ko: id }).ko;
    const V = (t) => ({ type: t, pct: args.pct || 0.6 });   // args.pct: valence bonus (default 60%)
    const rivMax = (k) => A.rivPlanVal("rifle", k, "3+1");
    const rivEff = (stats) => A.effFromStats(stats.map((k) => [k, rivMax(k)]));
    const t0 = performance.now();
    if (stage === "1") {
      const out = [];
      for (const vt of args.vals) {
        const res = E.optimize(w, atk, cands, o0, { slots: 8, beam: args.beam || 20, valOptions: [V(vt)], arcOptions: args.arcs || ARCS });
        const seen = new Set(), top = [];
        for (const x of res.sort((a, b) => b.score - a.score)) { const k = x.mods.map((m) => m.id).sort().join() + x.arcane; if (seen.has(k)) continue; seen.add(k); top.push({ score: +x.score.toFixed(4), arcane: x.arcane, ids: x.mods.map((m) => m.id), mods: x.mods.map((m) => ko(m.id)) }); if (top.length >= 5) break; }
        out.push({ val: vt, top });
      }
      return { atk: atk.name, ms: Math.round(performance.now() - t0), out };
    }
    if (stage === "2") {
      // args.builds: [{val, arcane, ids}]
      const NS = ["cd", "cc", "ms", "dmg", "fr", "sc", "tox", "cold", "elec", "heat"], SP = ["corrm", "viralm", "radm", "magm", "gasm", "blastm", "sd"];
      const combos = [];
      for (let i = 0; i < NS.length; i++) for (let j = i + 1; j < NS.length; j++) { for (let k = j + 1; k < NS.length; k++) combos.push([NS[i], NS[j], NS[k]]); for (const s of SP) combos.push([NS[i], NS[j], s]); }
      const out = [];
      for (const bd of args.builds) {
        const base = A.evalBuild(bd.ids, V(bd.val), bd.arcane, o0).score, rows = [];
        for (const c of combos) { const eff = rivEff(c); for (let s = 0; s < bd.ids.length; s++) { const ids = bd.ids.slice(); ids[s] = "__riven"; rows.push([c.join("+"), ko(bd.ids[s]), +(A.evalBuild(ids, V(bd.val), bd.arcane, o0, eff).score / base).toFixed(4)]); } }
        rows.sort((a, b) => b[2] - a[2]);
        const bestByCombo = {}; for (const x of rows) if (!(x[0] in bestByCombo)) bestByCombo[x[0]] = x;
        out.push({ val: bd.val, arcane: bd.arcane, base: +base.toFixed(4), top: Object.values(bestByCombo).slice(0, 25) });
      }
      return { ms: Math.round(performance.now() - t0), out };
    }
    if (stage === "3") {
      // args.rivens: [[stats...]], args.vals
      const out = [];
      for (const st of args.rivens) {
        const riv = { id: "__riven", eff: rivEff(st) };
        const res = E.optimize(w, atk, cands, o0, { slots: 8, beam: args.beam || 30, locked: [riv], valOptions: args.vals.map(V), arcOptions: args.arcs || ARCS });
        const seen = new Set(), top = [];
        for (const x of res.sort((a, b) => b.score - a.score)) { const k = x.mods.map((m) => m.id).sort().join() + x.arcane + x.val.type; if (seen.has(k)) continue; seen.add(k); top.push({ score: +x.score.toFixed(4), val: x.val && x.val.type, arcane: x.arcane, ids: x.mods.map((m) => m.id), mods: x.mods.map((m) => ko(m.id)) }); if (top.length >= 6) break; }
        out.push({ riven: st, top });
      }
      return { ms: Math.round(performance.now() - t0), out };
    }
  }, { stage, args, ARCS });
  console.log(JSON.stringify(r)); await b.close();
})();
