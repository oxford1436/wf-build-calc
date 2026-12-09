// Dual Toxocyst (Incarnon form, general use) best build + riven — 2026-12-09, calculator v2.25.
//   node toxo_search.js <stage> '<json>'
// Scenarios: "A" = app default (no headshots, no Frenzy), "B" = headshot play (aim mods allowed, o.hs 0.5, Frenzy kept up — the
// app's "aim/headshot" option). Evolutions: II 0 Carnage Reign / 1 Fevered Frenzy (+100% multishot, v2.25), III 2 Marksman's Hand
// (no damage effect — Ready Retaliation does nothing per wiki, Autoloader is holster reload), IV 0 Commodore's Fortune /
// 1 Neurotoxin (On Headshot +70% Toxin 3 s — only in B, as an extra toxin "mod" like Frenzy's) / 2 Ripper Rounds.
// stage 1: no riven — E.optimize per (evo, scenario) over the secondary arcanes
// stage 2: riven scan — every slot of given builds, 3 stats (≤1 splice), pistol 3+1 max values
// stage 3: riven locked — E.optimize per (evo, scenario) with the given rivens
// stage 6: Incarnon charge-cycle inputs (score with/without retarget time, fire rate) · stage 7: exilus mods + riven roll levels for one build
// stage 4: evaluate given builds under many conditions (crowd/kept/single/boss/factions/levels) + slot removal / swaps / negatives
const p = require("playwright");
const repo = process.env.WFREPO || "/home/claude/wf-build-calc";
const stage = +process.argv[2];
const args = JSON.parse(process.argv[3] || "{}");
(async () => {
  const b = await p.chromium.launch(); const pg = await b.newPage();
  await pg.goto("file://" + repo + "/index.html"); await pg.waitForFunction(() => window.WFEngine && window.WF_APP && window.WF_WEAPONS);
  const t0 = Date.now();
  const out = await pg.evaluate(({ stage, args }) => {
    const A = window.WF_APP, E = window.WFEngine;
    const w0 = window.WF_WEAPONS.find((x) => x.id === "dual_toxocyst");
    const ARCS = args.arcs || ["secondary_merciless", "secondary_deadhead", "secondary_shiver", "cascadia_flare", "conjunction_voltage", "secondary_enervate", "secondary_encumber", "cascadia_empowered", "secondary_cryogenic", "secondary_irradiate", "secondary_fortifier", null];
    const ko = (id) => id === "__riven" ? "리벤" : (A.MOD_BY_ID[id] || { ko: id }).ko;
    const rivMax = (k) => A.rivPlanVal("pistol", k, "3+1");
    const rivEff = (riv) => A.effFromStats(riv.map((k) => Array.isArray(k) ? k : [k, rivMax(k)]));
    const R = (x) => +(+x).toFixed(4);
    const setup = (evo, sc, patch) => {
      const ww = A.applyEvos(w0, evo); A.st.base = w0; A.st.weapon = ww; A.st.atk = 1;
      // noPst: Carnage Reign's per-status-type bonus off (wiki note: unlisted requirement "With Energy Max ≥ 200")
      if ((args.patch || {}).noPst || (patch || {}).noPst) for (const at of ww.attacks) if (at.evoEff && at.evoEff.evoPst) at.evoEff = Object.assign({}, at.evoEff, { evoPst: 0 });
      // noChain: the Incarnon ricochet (convert.py CHAIN — 1 jump within 5 m at the full hit) off, to see what it is worth
      if ((args.patch || {}).noChain || (patch || {}).noChain) for (const at of ww.attacks) if (at.chain) delete at.chain;
      const o = Object.assign(A.readOpts(), { targets: null });
      if (sc === "B") Object.assign(o, { aim: true, hs: 0.5, frenzy: true }); else Object.assign(o, { aim: false, hs: 0, frenzy: false });
      Object.assign(o, args.patch || {}, patch || {});   // args.patch: for every evaluation (e.g. {"blastKillShot": false})
      // Neurotoxin (On Headshot: +70% Toxin for 3s) has the same trigger and duration as Frenzy: on whenever Frenzy is assumed kept up
      if (o.frenzy && evo[4] === 1) { const ex = o.ext || {}; o.ext = Object.assign({}, ex, { elem: Object.assign({}, ex.elem || {}, { toxmod: ((ex.elem || {}).toxmod || 0) + 0.7 }) }); }
      o.targets = E.targetsFor(o); A.st.results = { o };
      const atk = ww.attacks[1];
      const cands = A.candidateMods(ww, atk, { aim: sc === "B", cast: false, boss: true }).filter((c) => !(args.exclude || []).includes(c.id));
      return { ww, atk, o, cands };
    };
    const opt = (evo, sc, locked, beam) => {
      const { ww, atk, o, cands } = setup(evo, sc);
      const cfg = { slots: 8, beam: beam || args.beam || 12, valOptions: [null], arcOptions: ARCS };
      if (locked) cfg.locked = locked;
      return E.optimize(ww, atk, cands, o, cfg).slice(0, 4).map((t) => ({ score: R(t.score), arcane: t.arcane, ids: t.mods.filter(Boolean).map((m) => m.id), mods: t.mods.filter(Boolean).map((m) => ko(m.id)) }));
    };
    const evalB = (bd, patch, ids) => { const { ww, o } = setup(bd.evo, bd.sc, Object.assign({}, bd.patch || {}, patch || {}));   // bd.patch: per-build options (e.g. elemOrder)
      return A.evalBuild(ids || bd.ids, null, bd.arcane, o, bd.riv ? rivEff(bd.riv) : null, (bd.patch || {}).elemOrder || null, ww); };   // elemOrder: fixed slot order (app evalBuild arg), else best layout
    if (stage === 1) {
      const res = [];
      for (const evo of args.evos) for (const sc of args.scs) {
        if (evo[4] === 1 && sc !== "B" && !(args.patch || {}).frenzy) continue;
        res.push({ evo, sc, top: opt(evo, sc, null) });
      }
      return res;
    }
    if (stage === 2) {
      const NS = ["cd", "cc", "ms", "dmg", "fr", "sc", "tox", "cold", "elec", "heat"], SP = ["corrm", "viralm", "radm", "magm", "gasm", "blastm", "sd"];
      const all = NS.concat(SP), res = [];
      for (const bd of args.builds) {
        const base = evalB(bd).score, seen = {};
        for (let j = 0; j < bd.ids.length; j++) {
          const ids = bd.ids.slice(); ids[j] = "__riven";
          for (let a = 0; a < all.length; a++) for (let c = a + 1; c < all.length; c++) for (let d = c + 1; d < all.length; d++) {
            const st = [all[a], all[c], all[d]]; if (st.filter((k) => SP.includes(k)).length > 1) continue;
            const s = evalB(Object.assign({}, bd, { riv: st }), null, ids).score / base, key = st.join("+");
            if (!seen[key] || seen[key][0] < s) seen[key] = [s, ko(bd.ids[j])];
          }
        }
        res.push({ evo: bd.evo, sc: bd.sc, arcane: bd.arcane, top: Object.entries(seen).sort((x, y) => y[1][0] - x[1][0]).slice(0, 15).map(([k, v]) => [k, R(v[0]), v[1]]) });
      }
      return res;
    }
    if (stage === 3) {
      const res = [];
      for (const riv of args.rivens) for (const evo of args.evos) for (const sc of args.scs) {
        if (evo[4] === 1 && sc !== "B" && !(args.patch || {}).frenzy) continue;
        res.push({ riv, evo, sc, top: opt(evo, sc, [{ id: "__riven", eff: rivEff(riv) }]) });
      }
      return res;
    }
    if (stage === 5) {
      // matrix: every build × evo × scenario × named patch (e.g. {"noBlast": {"blastKillShot": false}}), arcane from the build
      // (or each of args.arcList), riven optional
      const res = [];
      for (const bd of args.builds) for (const arc of (args.arcList || [bd.arcane])) for (const evo of args.evos) for (const sc of args.scs) {
        if (evo[4] === 1 && sc !== "B" && !(args.patch || {}).frenzy) continue;
        if (arc === "secondary_deadhead" && sc !== "B" && !args.patches) continue;
        const row = { k: bd.k, arcane: arc, evo, sc, s: {} };
        for (const [pn, pt] of Object.entries(args.patches || { base: {} })) row.s[pn] = R(evalB(Object.assign({}, bd, { arcane: arc, evo, sc }), pt).score);
        res.push(row);
      }
      return res;
    }
    if (stage === 7) {
      // extras for the final build: exilus mods (9th mod), riven roll levels, scenario scores
      const bd = args.build, base = (pt) => evalB(bd, pt).score;
      const P = args.patches || { A: {} }, res = { exilus: [], rolls: [] };
      const ex = Object.values(A.MOD_BY_ID).filter((m) => m.exilus && (m.compat || []).includes("pistol") && !(m.weapons && !m.weapons.includes(w0.en)));
      for (const m of ex) {
        const row = { id: m.id, ko: m.ko, c: {} };
        for (const [pn, pt] of Object.entries(P)) { try { row.c[pn] = R(evalB(bd, pt, bd.ids.concat([m.id])).score / base(pt)); } catch (e) { row.c[pn] = String(e).slice(0, 60); } }
        res.exilus.push(row);
      }
      for (const f of args.rollF || [1, 0.9545, 0.9091, 0.8636, 0.8182]) {
        const riv = bd.riv.map((k) => [k, rivMax(k) * f]);
        const row = { f, c: {} };
        for (const [pn, pt] of Object.entries(P)) row.c[pn] = R(evalB(Object.assign({}, bd, { riv }), pt).score / base(pt));
        res.rolls.push(row);
      }
      res.vals = bd.riv.map((k) => [k, R(rivMax(k))]);
      return res;
    }
    if (stage === 8) {
      // per-build crowd detail: shots to kill the main target (normal / heavy) per faction and level step
      const res = [];
      for (const bd of args.builds) for (const [pn, pt] of Object.entries(args.patches || { base: {} })) {
        const x = evalB(bd, pt), row = { k: bd.k, p: pn, score: R(x.score), rate: R(x.rate), f: {} };
        for (const f of Object.keys(x.perF || {})) { const y = x.perF[f]; row.f[f] = [y, y.hi, y.top].filter(Boolean).map((z) => ({ ttk: z.ttk != null ? R(z.ttk) : null, clear: z.clear != null ? R(z.clear) : null, shots: z.ttk != null ? R(1 + z.ttk * x.rate) : null, K: z.Keff != null ? R(z.Keff) : null })); }
        res.push(row);
      }
      return res;
    }
    if (stage === 9) {
      // riven scan scored on several situations at once (crowd · single heavy · boss, geometric mean vs the base riven) — for
      // weapons whose crowd score sits on the retarget-time floor, where a crowd-only scan cannot tell rivens apart
      const NS = ["cd", "cc", "ms", "dmg", "fr", "sc", "tox", "cold", "elec", "heat"], SP = ["corrm", "viralm", "radm", "magm", "gasm", "blastm", "sd"];
      const all = NS.concat(SP), res = [];
      const P = { crowd: {}, single: { scenario: "single", tier: "heavy", killRamp: false }, boss: { scenario: "boss", tier: "heavy", kills: false } };
      const bd = args.build, base = {};
      for (const [pn, pt] of Object.entries(P)) base[pn] = evalB(bd, pt).score;
      for (let a = 0; a < all.length; a++) for (let c = a + 1; c < all.length; c++) for (let d = c + 1; d < all.length; d++) {
        const st = [all[a], all[c], all[d]]; if (st.filter((k) => SP.includes(k)).length > 1) continue;
        const bx = Object.assign({}, bd, { riv: st }), row = { riv: st.join("+") };
        let lg = 0; for (const [pn, pt] of Object.entries(P)) { row[pn] = R(evalB(bx, pt).score / base[pn]); lg += Math.log(row[pn]); }
        row.gm = R(Math.exp(lg / 3)); res.push(row);
      }
      res.sort((x, y) => y.gm - x.gm);
      return res.slice(0, 25);
    }
    if (stage === 10) {
      // coordinate search on the geometric mean over situations (crowd · kept · single heavy · boss) with the riven and evolutions fixed:
      // for a weapon that sits on the crowd retarget-time floor, the crowd-only optimizer cannot rank mods that matter for tougher targets
      const P = args.sits || { crowd: {}, kept: { killRamp: false }, single: { scenario: "single", tier: "heavy", killRamp: false }, boss: { scenario: "boss", tier: "heavy", kills: false } };
      const out = [];
      for (const st of args.starts) {
        const { ww, cands } = setup(st.evo, st.sc || "A");
        const byId = Object.fromEntries(cands.map((c) => [c.id, c])), riv = { id: "__riven" };
        const ref = {}; for (const [pn, pt] of Object.entries(P)) ref[pn] = evalB(args.ref, pt).score;
        const gmOf = (ids, arc) => { const bd = Object.assign({}, st, { ids, arcane: arc }); let lg = 0; const row = {}; for (const [pn, pt] of Object.entries(P)) { const v = evalB(bd, pt).score / ref[pn]; row[pn] = R(v); lg += Math.log(Math.max(1e-9, v)); } row.gm = R(Math.exp(lg / Object.keys(P).length)); return row; };
        const capOk = (ids) => E.capacityPlan(ww, ids.map((id) => id === "__riven" ? riv : byId[id] || A.MOD_BY_ID[id]).filter(Boolean), null).drain <= 60 && E.capacityPlan(ww, ids.map((id) => id === "__riven" ? riv : byId[id] || A.MOD_BY_ID[id]).filter(Boolean), null).fits;
        const okIds = (ids) => { const ms = ids.filter((x) => x !== "__riven").map((id) => byId[id] || A.MOD_BY_ID[id]); for (let i = 0; i < ms.length; i++) for (let j = i + 1; j < ms.length; j++) if (ms[i].id === ms[j].id || E.clash(ms[i], ms[j])) return false; return capOk(ids); };
        let ids = st.ids.slice(), arc = st.arcane, cur = gmOf(ids, arc), pass = 0, improved = true;
        while (improved && pass++ < 4) {
          improved = false;
          for (let j = 0; j < ids.length; j++) {
            if (ids[j] === "__riven") continue;
            for (const c of cands) {
              if (ids.includes(c.id)) continue;
              const nx = ids.slice(); nx[j] = c.id; if (!okIds(nx)) continue;
              const r = gmOf(nx, arc); if (r.gm > cur.gm * 1.0005) { ids = nx; cur = r; improved = true; }
            }
          }
          for (const a2 of ARCS) { if (a2 === arc) continue; const r = gmOf(ids, a2); if (r.gm > cur.gm * 1.0005) { arc = a2; cur = r; improved = true; } }
        }
        out.push({ k: st.k, evo: st.evo, riv: st.riv, arcane: arc, ids, mods: ids.map(ko), m: cur, drain: E.capacityPlan(ww, ids.map((id) => id === "__riven" ? riv : byId[id] || A.MOD_BY_ID[id]).filter(Boolean), null) });
      }
      return out;
    }
    if (stage === 6) {
      // Incarnon charge cycle (review 2026-12-09): kills per Incarnon round = score with no retarget time (tAcq 0) ÷ fire rate;
      // the form holds 270 rounds (wiki), so kills per charge = 270 × that; the cycle model is worked out outside
      const res = [];
      for (const bd of args.builds) {
        const row = { k: bd.k, c: {} };
        for (const [pn, pt] of Object.entries(args.patches || { base: {} })) {
          const x = evalB(bd, pt), x0 = evalB(bd, Object.assign({}, pt, { tAcq: 0 }));
          row.c[pn] = { s: R(x.score), s0: R(x0.score), rate: R(x.rate), kpr: R(x0.score / x.rate) };
        }
        res.push(row);
      }
      return res;
    }
    if (stage === 4) {
      const metrics = (bd, ids) => {
        const x = evalB(bd, null, ids);
        const s = (patch) => R(evalB(bd, patch, ids).score);
        return { crowd: R(x.score), kept: s({ killRamp: false }), single: s({ scenario: "single", tier: "heavy", killRamp: false }), boss: s({ scenario: "boss", tier: "heavy", kills: false }),
          g: s({ factions: ["grineer"] }), c: s({ factions: ["corpus"] }), i: s({ factions: ["infested"] }), L150: s({ level: 150, levelSteps: [0, 0, 0] }), L400: s({ level: 400, levelSteps: [0, 0, 0] }),
          hs50: s({ aim: true, hs: 0.5, frenzy: true }), hs10: s({ aim: true, hs: 0.1, frenzy: true }),
          rate: R(x.rate), ms: R(x.ms), cc: R(x.cc), cd: R(x.cd), sc: R(x.sc), share: x.share };
      };
      const res = { rivVals: {}, builds: [], swaps: [], detail: null };
      for (const k of ["cd", "cc", "ms", "dmg", "fr", "sc", "tox", "viralm", "corrm", "heat", "cold", "elec"]) res.rivVals[k] = R(rivMax(k));
      const byK = {};
      for (const bd of args.builds || []) { byK[bd.k] = bd; res.builds.push({ k: bd.k, sc: bd.sc, evo: bd.evo, arcane: bd.arcane, riv: bd.riv, mods: bd.ids.map(ko), m: metrics(bd) }); }
      for (const s of args.swaps || []) {
        const bd = Object.assign({}, byK[s.base]); for (const f of ["arcane", "evo", "riv", "sc"]) if (s[f] !== undefined) bd[f] = s[f];
        let ids = bd.ids.slice(); (s.from || []).forEach((f, j) => { ids[ids.indexOf(f)] = s.to[j]; }); ids = ids.filter(Boolean);
        res.swaps.push({ k: s.k, base: s.base, mods: ids.map(ko), m: metrics(bd, ids) });
      }
      if (args.detail) {
        const bd = byK[args.detail], base = evalB(bd).score, baseK = evalB(bd, { killRamp: false }).score;
        const { cands } = setup(bd.evo, bd.sc);
        const slots = [];
        for (let j = 0; j < bd.ids.length; j++) {
          if (bd.ids[j] === "__riven") continue;
          const rest = bd.ids.filter((_, q) => q !== j);
          const alt = [];
          for (const c of cands) { if (bd.ids.includes(c.id)) continue; const ids = bd.ids.slice(); ids[j] = c.id; alt.push([c.id, evalB(bd, null, ids).score]); }
          alt.sort((x, y) => y[1] - x[1]);
          slots.push({ mod: ko(bd.ids[j]), without: R(evalB(bd, null, rest).score / base), withoutKept: R(evalB(bd, { killRamp: false }, rest).score / baseK), alt: alt.slice(0, 4).map(([id, s]) => [ko(id), R(s / base)]) });
        }
        const negs = [];
        for (const k of ["x_recoil", "x_zoom", "impact", "punct", "slash", "x_ammo", "reload", "mag", "dur", "x_speed", "fac_g", "fac_c", "fac_i", "sc", "fr", "dmg", "cc", "cd", "ms"]) {
          // worst roll of a 3+1 negative: base × 1.2 × 0.75 × 1.1 = the positive max ÷ 0.9375 × 0.75 (app RIV_FORM)
          const pv = rivMax(k), neg = isFinite(pv) && pv ? -Math.abs(pv) / 0.9375 * 0.75 : -0.6;
          const bx = Object.assign({}, bd, { riv: (bd.riv || []).concat([[k, neg]]) });
          negs.push([k, R(neg), R(evalB(bx).score / base), R(evalB(bx, { scenario: "boss", tier: "heavy", kills: false }).score / evalB(bd, { scenario: "boss", tier: "heavy", kills: false }).score)]);
        }
        const NS = ["cd", "cc", "ms", "dmg", "fr", "sc", "tox", "cold", "elec", "heat"], SP = ["corrm", "viralm", "radm", "magm", "gasm", "blastm", "sd"];
        const all = NS.concat(SP), combos = [];
        const bH = evalB(bd, { aim: true, hs: 0.5, frenzy: true }).score;
        for (let a = 0; a < all.length; a++) for (let c = a + 1; c < all.length; c++) for (let d = c + 1; d < all.length; d++) {
          const st = [all[a], all[c], all[d]]; if (st.filter((k) => SP.includes(k)).length > 1) continue;
          const bx = Object.assign({}, bd, { riv: st });
          combos.push([st.join("+"), R(evalB(bx).score / base), R(evalB(bx, { aim: true, hs: 0.5, frenzy: true }).score / bH)]);
        }
        combos.sort((x, y) => Math.min(y[1], y[2]) - Math.min(x[1], x[2]));
        res.detail = { k: bd.k, slots, negs, rivCombos: combos.slice(0, 16) };
      }
      return res;
    }
  }, { stage, args });
  console.log(JSON.stringify({ ms: Date.now() - t0, out })); await b.close();
})();
