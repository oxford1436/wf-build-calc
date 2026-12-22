// 쿠바 톤코어 최강 세팅 + 최강 리벤 (2026-12-20, 계산기 v2.33) — 사이트-09 전용 (CLAUDE.md "런처는 사이트-09로만").
// Same staged search as riven_pick/glaxion_search.js, but the app state is the user's Cyte-09 (riven_pick/run.js CYTE:
// strength 298, 4 tauforged violet shards = primary Electricity, amber cast speed, Nourish, Growing Power) with Resupply
// (cast time args.cast, default 0.15 s = the Kuva Zarr Nox x20 video) and the companion Bond mods, loaded through the share hash
// like u45/recheck.js.  Conditions = app defaults otherwise (Steel Path Lv150/250/400, 3 factions, 12-enemy pack, kill stacks
// from 0) unless args.f / args.o say otherwise.
//   stage 0  probe: one build's stats (casts per minute, magazine, rate)
//   stage 1  no riven: E.optimize per valence (60%) over the primary arcanes
//   stage 2  riven scan: every 3-stat riven (≤1 spliced stat, max roll) in every slot of the given builds
//   stage 3  riven re-search: E.optimize with the riven locked, valence + arcanes free
//   stage 4  evaluate builds (ids/val/arcane/riven stats) under several option sets (args.sets)
//   node search.js <stage> '<json args>'
const p = require("playwright"); const repo = process.env.WFREPO || "/home/claude/wf-build-calc";
const { CYTE, init } = require("../riven_pick/run.js");
const stage = process.argv[2], args = JSON.parse(process.argv[3] || "{}");
(async () => {
  const b = await p.chromium.launch(); const pg = await b.newPage(); const errs = []; pg.on("pageerror", (e) => errs.push(e.message));
  if (args.patch) await pg.addInitScript(init, args.patch);
  const f = Object.assign({ rivmode: "none" }, CYTE, args.f || {});
  const S = { w: "kuva_tonkor", a: 0, f, ab: ["Resupply"].concat(args.ab || ["Nourish"]), abp: { Resupply: String(args.cast != null ? args.cast : 0.15) }, mb: args.mb || ["tenacious_bond", "reinforced_bond"], s: [] };
  const h = Buffer.from(JSON.stringify(S), "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  await pg.goto("file://" + repo + "/index.html#s=" + h);
  await pg.waitForFunction(() => window.WF_APP && window.WF_APP.st.weapon && window.WF_APP.st.weapon.id === "kuva_tonkor");
  const r = await pg.evaluate(({ stage, args }) => {
    const A = window.WF_APP, E = window.WFEngine, st = A.st, w = st.weapon, atk = w.attacks[st.atk];
    const mkO = (extra) => { const o = Object.assign(A.readOpts(), { targets: null }, args.o || {}, extra || {}); if (args.fx != null && o.ext) o.ext = Object.assign({}, o.ext, { xhit: (o.ext.xhit || 0) * args.fx }); o.targets = E.targetsFor(o); return o; };   // args.fx: share of shots that carry the Resupply element (0 = never)
    const o0 = mkO(); st.results = { o: o0 };
    const ARCS = args.arcs || Object.keys(window.WF_ARCANES).filter((k) => { const a = window.WF_ARCANES[k]; return a.slot === "primary" && !a.manual && !a.none && !(a.types && !a.types.includes(w.type)); }).concat([null]);
    const cands = A.candidateMods(w, atk, { aim: false, cast: false, boss: true }).filter((c) => !(args.exclude || []).includes(c.id));
    const ko = (id) => id === "__riven" ? "리벤" : (A.MOD_BY_ID[id] || { ko: id }).ko;
    const V = (t) => t ? ({ type: t, pct: args.pct || 0.6 }) : null;
    const form = args.form || "3+1";
    const rivVal = (k) => A.rivPlanVal("rifle", k, form);
    const rivEff = (stats) => A.effFromStats(stats.map((s) => Array.isArray(s) ? s : [s, rivVal(s)]));
    const stat = (x) => ({ score: +x.score.toFixed(4), rate: +(x.rate || 0).toFixed(3), fr: x.frRaw != null ? +x.frRaw.toFixed(2) : null, cc: +x.cc.toFixed(3), cd: +x.cd.toFixed(2), sc: +x.sc.toFixed(3), ms: +x.ms.toFixed(2),
      mag: x.mag != null ? x.mag : x.magS, ae: x.ammoEff, lay: x.layout ? Object.entries(x.layout.coef).filter(([, q]) => q > 0.005).map(([t, q]) => t + q.toFixed(2)).join("+") : "" });
    const t0 = performance.now();
    if (stage === "0") {
      const x = A.evalBuild(args.ids, V(args.val), args.arcane || null, o0, args.riv ? rivEff(args.riv) : undefined);
      return { atk: atk.name, keys: Object.keys(x), stat: stat(x), ammo: x.ammo, perF: Object.fromEntries(Object.entries(x.perF || {}).map(([k, v]) => [k, { clear: v.clear, hi: v.hi && v.hi.clear, top: v.top && v.top.clear, one: v.oneLv }])), cands: cands.length, arcs: ARCS };
    }
    if (stage === "1") {
      const out = [];
      for (const vt of args.vals) {
        const res = E.optimize(w, atk, cands, o0, { slots: 8, beam: args.beam || 20, valOptions: [V(vt)], arcOptions: ARCS });
        const seen = new Set(), top = [];
        for (const x of res.sort((a, b) => b.score - a.score)) { const k = x.mods.map((m) => m.id).sort().join() + x.arcane; if (seen.has(k)) continue; seen.add(k); top.push({ score: +x.score.toFixed(4), arcane: x.arcane, ids: x.mods.map((m) => m.id), mods: x.mods.map((m) => ko(m.id)) }); if (top.length >= 5) break; }
        out.push({ val: vt, top });
      }
      return { atk: atk.name, ms: Math.round(performance.now() - t0), out };
    }
    if (stage === "2") {
      const NS = args.ns || ["cd", "cc", "ms", "dmg", "fr", "sc", "tox", "cold", "elec", "heat", "mag", "slash", "punct"], SP = args.sp || ["corrm", "viralm", "radm", "magm", "gasm", "blastm", "sd", "ammoeff"];
      const combos = [];
      for (let i = 0; i < NS.length; i++) for (let j = i + 1; j < NS.length; j++) { for (let k = j + 1; k < NS.length; k++) combos.push([NS[i], NS[j], NS[k]]); for (const s of SP) combos.push([NS[i], NS[j], s]); }
      const out = [];
      for (const bd of args.builds) {
        const base = A.evalBuild(bd.ids, V(bd.val), bd.arcane, o0).score, rows = [];
        for (const c of combos) { const eff = rivEff(c); for (let s = 0; s < bd.ids.length; s++) { const ids = bd.ids.slice(); ids[s] = "__riven"; rows.push([c.join("+"), ko(bd.ids[s]), +(A.evalBuild(ids, V(bd.val), bd.arcane, o0, eff).score / base).toFixed(4)]); } }
        rows.sort((a, b) => b[2] - a[2]);
        const bestByCombo = {}; for (const x of rows) if (!(x[0] in bestByCombo)) bestByCombo[x[0]] = x;
        out.push({ val: bd.val, arcane: bd.arcane, base: +base.toFixed(4), top: Object.values(bestByCombo).slice(0, args.n || 30) });
      }
      return { ms: Math.round(performance.now() - t0), out };
    }
    if (stage === "3") {
      const out = [];
      for (const rs of args.rivens) {
        const riv = { id: "__riven", eff: rivEff(rs) };
        const res = E.optimize(w, atk, cands, o0, { slots: 8, beam: args.beam || 30, locked: [riv], valOptions: args.vals.map(V), arcOptions: ARCS });
        const seen = new Set(), top = [];
        for (const x of res.sort((a, b) => b.score - a.score)) { const k = x.mods.map((m) => m.id).sort().join() + x.arcane + (x.val && x.val.type); if (seen.has(k)) continue; seen.add(k); top.push({ score: +x.score.toFixed(4), val: x.val && x.val.type, arcane: x.arcane, ids: x.mods.map((m) => m.id), mods: x.mods.map((m) => ko(m.id)) }); if (top.length >= 6) break; }
        out.push({ riven: rs, top });
      }
      return { ms: Math.round(performance.now() - t0), out };
    }

    if (stage === "5" || stage === "6" || stage === "7") {
      // weighted multi-scenario coordinate search (u45/recheck.js scoring): args.weights {"crowd":1,"single":1,"crowd+{\"hpMult\":4}":1},
      // args.seeds [{n, ids, val, arcane}], args.riv (stats, locked in the riven slot when "__riven" is in ids), args.vals (valence choices)
      // stage 6: riven scan with the same weighted score — every 3-stat riven (≤1 spliced) in every slot of args.builds
      const wt = args.weights || { crowd: 1 }, scen = Object.keys(wt), W = scen.reduce((t, s) => t + wt[s], 0);
      const O = {}; for (const s of scen) { const i = s.indexOf("+"); const sc = i < 0 ? s : s.slice(0, i), extra = i < 0 ? null : JSON.parse(s.slice(i + 1));
        O[s] = mkO(Object.assign({ scenario: sc === "single" ? "single" : sc === "boss" ? "boss" : "crowd", tier: sc === "crowd" ? "light" : "heavy", kills: sc !== "boss" }, extra || {}));
        if (extra && extra.hpMult) for (const k of ["lo", "hi", "top"]) for (const fa of Object.keys(O[s].targets[k] || {})) for (const t of Object.values(O[s].targets[k][fa])) { if (t && t.hp) { t.hp *= extra.hpMult; t.sh *= extra.hpMult; } } }
      const eff = args.riv ? rivEff(args.riv) : undefined;
      const memo = new Map();
      const score = (bd) => {
        const key = bd.ids.join(",") + "|" + bd.arcane + "|" + bd.val + "|" + (bd.rk || ""); if (memo.has(key)) return memo.get(key);
        const tab = {}; let n = 1; const out = { obj: -Infinity, per: {} };
        for (let i = 0; i < n; i++) for (const s of scen) { const x = A.evalBuild(bd.ids, V(bd.val), bd.arcane || null, Object.assign({}, O[s], { layoutIdx: i }), bd.ids.includes("__riven") ? (bd.eff || eff) : undefined);
          n = Math.max(n, x.nLayouts || 1); const k = x.layout ? Object.entries(x.layout.coef).filter(([, q]) => q > 0.005).map(([t, q]) => t + q.toFixed(2)).join("+") : ""; (tab[k] = tab[k] || {})[s] = x; }
        for (const k in tab) { if (scen.some((s) => !tab[k][s])) continue; const o_ = scen.reduce((t, s) => t + wt[s] * Math.log(Math.max(1e-12, tab[k][s].score)), 0) / W;
          if (o_ > out.obj) { out.obj = o_; out.lay = k; for (const s of scen) out.per[s] = +tab[k][s].score.toFixed(4); out.st = stat(tab[k][scen[0]]); } }
        memo.set(key, out); return out;
      };
      if (stage === "6") {
        const NS = args.ns || ["cd", "cc", "ms", "dmg", "fr", "sc", "tox", "cold", "elec", "heat", "mag", "slash", "punct"], SP = args.sp || ["corrm", "viralm", "radm", "magm", "gasm", "blastm", "sd", "ammoeff"];
        const combos = []; for (let i = 0; i < NS.length; i++) for (let j = i + 1; j < NS.length; j++) { for (let k = j + 1; k < NS.length; k++) combos.push([NS[i], NS[j], NS[k]]); for (const sp of SP) combos.push([NS[i], NS[j], sp]); }
        const out = [];
        for (const bd0 of args.builds) { const bd = Object.assign({ arcane: "primary_merciless" }, bd0); const base = score(bd).obj, rows = [];
          for (const c of combos) { const e = rivEff(c); for (let sl = 0; sl < bd.ids.length; sl++) { const ids = bd.ids.slice(); ids[sl] = "__riven"; const sc = score(Object.assign({}, bd, { ids, eff: e, rk: c.join("+") }));
            rows.push([c.join("+"), ko(bd.ids[sl]), +Math.exp(sc.obj - base).toFixed(4), Object.fromEntries(Object.entries(sc.per).map(([k, v]) => [k, v]))]); } }
          rows.sort((a, b) => b[2] - a[2]); const best = {}; for (const x of rows) if (!(x[0] in best)) best[x[0]] = x;
          out.push({ n: bd.n, val: bd.val, base: +Math.exp(base).toFixed(4), basePer: score(bd).per, top: Object.values(best).slice(0, args.n || 40) }); }
        return { ms: Math.round(performance.now() - t0), scen, out };
      }
      if (stage === "7") {
        // slot report for args.final {ids, val, arcane}: each slot removed / its 3 best replacements, each exilus mod added,
        // each arcane, each valence — all relative to the final build (geo over args.weights)
        const legal7 = (ids, i, m) => !ids.includes(m.id) && !ids.some((x, j) => j !== i && x !== "__riven" && E.clash(m, A.MOD_BY_ID[x]));
        const fb = Object.assign({ arcane: "primary_merciless" }, args.final), base = score(fb), rel = (x) => +Math.exp(x.obj - base.obj).toFixed(4);
        const slots = fb.ids.map((id, i) => { if (id === "__riven") { const ids = fb.ids.filter((_, j) => j !== i); return { slot: "리벤", without: rel(score(Object.assign({}, fb, { ids }))) }; }
          const ids = fb.ids.filter((_, j) => j !== i), alts = [];
          for (const m of cands) { if (!legal7(fb.ids, i, m)) continue; const c = fb.ids.slice(); c[i] = m.id; alts.push([ko(m.id), rel(score(Object.assign({}, fb, { ids: c })))]); }
          alts.sort((a, b) => b[1] - a[1]); return { slot: ko(id), without: rel(score(Object.assign({}, fb, { ids }))), alts: alts.slice(0, 4) }; });
        const exs = window.WF_MODS.filter((m) => m.exilus && m.compat.includes("rifle")).map((m) => { try { return [m.ko, m.id, rel(score(Object.assign({}, fb, { ids: fb.ids.concat([m.id]) })))]; } catch (e) { return [m.ko, m.id, "err " + e.message]; } }).filter((x) => x[2] !== 1).sort((a, b) => b[2] - a[2]);
        const arcs = ARCS.map((a) => [a, rel(score(Object.assign({}, fb, { arcane: a })))]).sort((a, b) => b[1] - a[1]);
        const vals = ["tox", "elec", "heat", "cold", "mag", "rad", "impact"].map((v) => [v, rel(score(Object.assign({}, fb, { val: v })))]).sort((a, b) => b[1] - a[1]);
        const fullX = A.evalBuild(fb.ids, V(fb.val), fb.arcane, Object.assign({}, O[scen[0]]), eff);
        return { ms: Math.round(performance.now() - t0), scen, base: { geo: +Math.exp(base.obj).toFixed(4), per: base.per, st: base.st, lay: base.lay, ammo: fullX.ammo }, slots, exs, arcs, vals };
      }
      const legal = (ids, i, m) => !ids.includes(m.id) && !ids.some((x, j) => j !== i && x !== "__riven" && E.clash(m, A.MOD_BY_ID[x]));
      const vals = args.vals || [null];
      const found = (args.seeds || []).map((sd) => { let cur = Object.assign({ val: vals[0], arcane: "primary_merciless" }, sd);
        for (let pass = 0; pass < 8; pass++) { const before = score(cur).obj;
          for (const v of vals) { const c = Object.assign({}, cur, { val: v }); if (score(c).obj > score(cur).obj + 1e-9) cur = c; }
          if (!args.fixArc) for (const a of ARCS) { const c = Object.assign({}, cur, { arcane: a }); if (score(c).obj > score(cur).obj + 1e-9) cur = c; }
          for (let i = 0; i < cur.ids.length; i++) { if (cur.ids[i] === "__riven" || (args.lock || []).includes(cur.ids[i])) continue; let bs = cur;
            for (const m of cands) { if (!legal(cur.ids, i, m)) continue; const ids = cur.ids.slice(); ids[i] = m.id; const c = Object.assign({}, cur, { ids }); if (score(c).obj > score(bs).obj + 1e-9) bs = c; } cur = bs; }
          if (score(cur).obj <= before + 1e-7) break; }
        const s = score(cur); return { n: sd.n, val: cur.val, arcane: cur.arcane, ids: cur.ids, mods: cur.ids.map(ko), geo: +Math.exp(s.obj).toFixed(4), per: s.per, lay: s.lay, st: s.st }; });
      // optional: score given builds without search (args.evals) relative to found[0]
      // a riven stat is a key (max roll, positive) or [key, value] (e.g. a negative: [key, "neg"] = middle roll of the 3+1 negative)
      const effOf = (bd) => bd.riv ? A.effFromStats(bd.riv.map((k) => Array.isArray(k) ? [k[0], k[1] === "neg" ? -A.rivPlanVal("rifle", k[0], "3+1") * (0.75 / 0.9375) / 1.1 : k[1]] : [k, A.rivPlanVal("rifle", k, bd.form || form)])) : undefined;
      const ev = (args.evals || []).map((bd) => { const s = score(Object.assign({ arcane: "primary_merciless" }, bd, { eff: effOf(bd), rk: JSON.stringify(bd.riv || []) + (bd.form || "") })); return { n: bd.n, mods: bd.ids.map(ko), val: bd.val, arcane: bd.arcane, geo: +Math.exp(s.obj).toFixed(4), per: s.per, lay: s.lay, st: s.st }; });
      return { ms: Math.round(performance.now() - t0), scen, found, ev };
    }
    if (stage === "4") {
      // args.builds: [{n, ids, val, arcane, riv}], args.sets: {name: extra opts}
      const sets = args.sets || { base: {} }; const O = Object.fromEntries(Object.entries(sets).map(([k, v]) => [k, mkO(v)]));
      const out = [];
      for (const bd of args.builds) {
        const row = { n: bd.n, mods: bd.ids.map(ko) };
        for (const [k, o] of Object.entries(O)) { const x = A.evalBuild(bd.ids, V(bd.val), bd.arcane || null, o, bd.riv ? rivEff(bd.riv) : undefined); row[k] = stat(x); }
        out.push(row);
      }
      return { ms: Math.round(performance.now() - t0), out };
    }
  }, { stage, args });
  console.log(JSON.stringify(Object.assign(r, { errs }))); await b.close();
})();
