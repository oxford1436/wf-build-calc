// Update 45 re-check of the builds given to the user (2026-12-12, calculator v2.27). For each job: the recorded build, every
// slot's best legal replacement (same riven/arcane), extra variants (e.g. the Kinbound set in two slots) and, optionally, a
// coordinate search from the recorded build (slots + arcane; the riven stays as owned when `riv` is given as explicit stats).
// Conditions per job: the app state (share hash: f, evo, Cyte-09 Resupply via cyte: true, run.js init patches) and weighted
// scenarios like mix.js ("crowd", "boss", "single+{json}").  node u45/recheck.js job.json > out.json
const p = require("playwright"); const repo = process.env.WFREPO || "/home/claude/wf-build-calc";
const { CYTE, init } = require("../riven_pick/run.js");
const job = JSON.parse(require("fs").readFileSync(process.argv[2], "utf8"));
(async () => {
  const b = await p.chromium.launch(); const pg = await b.newPage(); const errs = []; pg.on("pageerror", (e) => errs.push(e.message));
  if (job.patch) await pg.addInitScript(init, job.patch);
  // kitguns: the app restores the assembled weapon from localStorage (as scripts/regress.js does)
  if (job.ls) await pg.addInitScript((v) => { try { localStorage.setItem("wfopt2", JSON.stringify(v)); } catch (e) {} }, job.ls);
  const f = Object.assign({ rivmode: "none" }, job.cyte ? CYTE : {}, job.f || {});
  const S = { w: job.w, a: job.a, f, ab: job.cyte ? ["Resupply"].concat(job.ab || ["Nourish"]) : (job.ab || []), abp: job.cyte ? { Resupply: String(job.cast != null ? job.cast : 0) } : {}, mb: job.mb || ["tenacious_bond", "reinforced_bond"], s: [] };
  if (job.evo) S.evo = job.evo;
  const h = Buffer.from(JSON.stringify(S), "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  if (job.ls) { await pg.goto("file://" + repo + "/index.html"); await pg.waitForFunction(() => window.WF_APP && window.WF_APP.st.weapon && window.WF_APP.st.weapon.modular); }
  else { await pg.goto("file://" + repo + "/index.html#s=" + h); await pg.waitForFunction((w) => window.WF_APP && window.WF_APP.st.weapon && (window.WF_APP.st.base || window.WF_APP.st.weapon).id === w, job.w); }
  const r = await pg.evaluate((job) => {
    const A = window.WF_APP, E = window.WFEngine, st = A.st, w = st.weapon; if (job.atkPatch) Object.assign(w.attacks[st.atk], job.atkPatch); if (job.frAlt) for (const q of [w.attacks[1]].concat(w.attacks[1].parts || [])) { q.fr = job.frAlt; delete q.burst; } if (job.reload != null) for (const q0 of w.attacks) for (const q of [q0].concat(q0.parts || [])) if (q.reload) q.reload = job.reload;   /* v2.37: 1e-6 = Infinite Ammo up (Arcane Pistoleer) */ if (job.frB) for (const q0 of w.attacks) for (const q of [q0].concat(q0.parts || [])) if (q.burst) q.fr *= job.frB;   /* longer trigger burst */ const atk = w.attacks[st.atk], cls = w.cls === "pistol" ? "pistol" : w.cls;
    const wt = job.weights || { crowd: 1, boss: 1 }, scen = Object.keys(wt);
    // v2.36: "crowd@1", "boss@0+{...}" = that scenario with attack 1 / 0 (one build used with two fire modes, e.g. Corecracker)
    const atk0 = st.atk, atkOf = {}; const O = {}; for (const s of scen) { const i = s.indexOf("+"); const sc0 = i < 0 ? s : s.slice(0, i), extra = i < 0 ? null : s.slice(i + 1); const sc = sc0.split("@")[0]; atkOf[s] = sc0.includes("@") ? +sc0.split("@")[1] : atk0;
      O[s] = Object.assign(A.readOpts(), { scenario: sc, handPenalty: false }, job.o || {}, extra ? JSON.parse(extra) : {}); if (job.extAdd) { O[s].ext = Object.assign({}, O[s].ext); for (const k in job.extAdd) O[s].ext[k] = k === "elem" ? Object.assign({}, O[s].ext.elem, Object.fromEntries(Object.entries(job.extAdd.elem).map(([t, q]) => [t, ((O[s].ext.elem || {})[t] || 0) + q]))) : (O[s].ext[k] || 0) + job.extAdd[k]; } O[s].targets = E.targetsFor(O[s]);
      if (O[s].hpMult) for (const k of ["lo", "hi", "top"]) for (const fa of Object.keys(O[s].targets[k])) for (const t of Object.values(O[s].targets[k][fa])) { if (t && t.hp) { t.hp *= O[s].hpMult; t.sh *= O[s].hpMult; } } }
    const exRe = job.exclude ? new RegExp(job.exclude, "i") : null;   // v2.28 e.g. "Kinbound" (Umbra-polarity mods — user: no Umbra Forma on weapons)
    const cands = [...new Map([].concat(...[...new Set([st.atk].concat(Object.values(atkOf)))].map((q) => [].concat(A.candidateMods(w, w.attacks[q], { boss: false }), A.candidateMods(w, w.attacks[q], { boss: true })))).filter((m) => !m.exilus && !m.manual && !(exRe && exRe.test(m.en + " " + m.id))).map((m) => [m.id, m])).values()];
    const idOf = (n) => /^riven$/i.test(n) ? "__riven" : (window.WF_MODS.find((m) => m.en === n) || { id: "?" + n }).id;
    const ko = (id) => id === "__riven" ? "리벤" : (A.MOD_BY_ID[id] || { ko: id }).ko;
    const rivEff = (bd) => bd.rivStats ? A.effFromStats(bd.rivStats) : bd.riv ? A.effFromStats(bd.riv.map((k) => [k, A.rivPlanVal(cls, k, "3+1")])) : undefined;
    const mixAtk = new Set(Object.values(atkOf)).size > 1;   // the two attacks have their own physical split: compare layouts by elements only
    const memo = new Map(); let nEval = 0;
    const score = (bd) => {
      const key = bd.ids.join(",") + "|" + bd.arcane + "|" + JSON.stringify(bd.rivStats || bd.riv || null);
      if (memo.has(key)) return memo.get(key);
      const eff = bd.ids.includes("__riven") ? rivEff(bd) : undefined, out = { per: {}, obj: -Infinity };
      const tab = {}; let n = 1;
      const layStr = (x) => x.layout ? Object.entries(x.layout.coef).filter(([t, q]) => q > 0.005 && !(mixAtk && /^(impact|punct|slash)$/.test(t))).map(([t, q]) => t + q.toFixed(2)).join("+") : "";
      for (let i = 0; i < n; i++) for (const s of scen) { nEval++; st.atk = atkOf[s]; const x = A.evalBuild(bd.ids, job.val || null, bd.arcane || null, Object.assign({}, O[s], { layoutIdx: i }), eff, job.elemOrder || null, w);
        n = Math.max(n, x.nLayouts || 1); const k = layStr(x); (tab[k] = tab[k] || {})[s] = x; if (!out.stat) out.stat = { cc: +x.cc.toFixed(3), cd: +x.cd.toFixed(2), sc: +x.sc.toFixed(3), rate: +x.rate.toFixed(2), fr: x.frRaw != null ? +x.frRaw.toFixed(2) : null, ms: +x.ms.toFixed(2), tauG: x.tauG, mag: x.magS != null ? +x.magS.toFixed(1) : null, tMag: x.tMag != null ? +x.tMag.toFixed(2) : null, frHand: x.frHand != null ? +x.frHand.toFixed(2) : null, handOver: !!x.handOver }; }
      for (const k in tab) { if (scen.some((s) => !tab[k][s])) continue; if (job.needElem && !k.split("+").some((q) => q.startsWith(job.needElem))) continue;   // v2.36: e.g. "heat" for Hot Shot / Topaz shards (they need Heat status from this weapon)
         const o_ = scen.reduce((t, s) => t + wt[s] * Math.log(Math.max(1e-12, tab[k][s].score)), 0);
        if (o_ > out.obj) { out.obj = o_; out.lay = k; for (const s of scen) out.per[s] = tab[k][s].score; } }
      memo.set(key, out); return out;
    };
    const W = scen.reduce((t, s) => t + wt[s], 0);
    const mk = (sd) => ({ n: sd.n, ids: sd.ids || sd.mods.map(idOf), arcane: sd.arcane === undefined ? null : sd.arcane, riv: sd.riv || null, rivStats: sd.rivStats || null });
    const rec = mk(job.build); const bad = rec.ids.filter((i) => i[0] === "?"); if (bad.length) return { bad };
    const g0 = score(rec);
    // v2.28 job.frCap: "base" = the recorded build's modded fire rate (no change may fire faster), or a number (shots/s)
    const cap = job.frCap === "base" ? g0.stat.fr : job.frCap || null;
    // v2.29: a build over the handling range (magazine empties in under o.tMagMin s, engine handOver) is not a candidate either;
    // job.hand: false lets over-range builds through (to show what the range costs)
    const ok = (bd) => { const t = score(bd).stat; return !(cap && t.fr > cap * 1.0005) && !(job.hand !== false && t.handOver); };
    const rel = (s) => ({ geo: +Math.exp((s.obj - g0.obj) / W).toFixed(4), per: Object.fromEntries(scen.map((k) => [k, +(s.per[k] / g0.per[k]).toFixed(3)])) });
    const show = (bd) => { const s = score(bd); return Object.assign({ n: bd.n, mods: bd.ids.map(ko), arcane: bd.arcane, lay: s.lay, stat: s.stat }, rel(s)); };
    const out = { atk: atk.name, evo: st.evoSel, scen, frCap: cap, base: { per: g0.per, lay: g0.lay, stat: g0.stat, mods: rec.ids.map(ko) } };
    if (job.statOnly) { out.baseHand = { ok: ok(rec) }; return out; }
    const legal = (ids, i, m) => !ids.includes(m.id) && !ids.some((x, j) => j !== i && x !== "__riven" && E.clash(m, A.MOD_BY_ID[x]));
    // every slot: top 3 replacements
    out.slots = rec.ids.map((id, i) => { if (id === "__riven") return { slot: "리벤" };
      const alts = []; for (const m of cands) { if (!legal(rec.ids, i, m)) continue; const ids = rec.ids.slice(); ids[i] = m.id; const bd_ = Object.assign({}, rec, { ids }); if (!ok(bd_)) continue; const s = score(bd_); alts.push({ ko: m.ko, u45: !!m.u45, o: s.obj, r: rel(s) }); }
      alts.sort((x, y) => y.o - x.o); return { slot: ko(id), best: alts.slice(0, 3).map((a) => ({ ko: a.ko, u45: a.u45, geo: a.r.geo, per: a.r.per })), u45best: (alts.find((a) => a.u45) || null) && (({ ko, geo }) => ({ ko, geo }))(Object.assign({}, alts.find((a) => a.u45), { geo: alts.find((a) => a.u45).r.geo })) }; });
    // variants: { n, swap: { "EN old": "EN new", ... } } or full builds
    out.variants = (job.variants || []).map((v) => { let ids = rec.ids.slice(); if (v.swap) for (const [a, c] of Object.entries(v.swap)) { const i = ids.indexOf(idOf(a)); if (i < 0) return { n: v.n, err: "no " + a }; ids[i] = idOf(c); }
      if (v.mods) ids = v.mods.map(idOf); const bd = Object.assign({}, rec, { n: v.n, ids, arcane: v.arcane !== undefined ? v.arcane : rec.arcane });
      const clash = ids.some((x, i) => x !== "__riven" && ids.some((y, j) => j > i && y !== "__riven" && E.clash(A.MOD_BY_ID[x], A.MOD_BY_ID[y]))); return Object.assign(show(bd), { clash, overCap: !ok(bd) }); });
    // coordinate search from the recorded build (and from each variant), slots + arcane
    if (job.search) {
      const arcs = job.arcanes || Object.keys(window.WF_ARCANES).filter((k) => { const a = window.WF_ARCANES[k]; return a.slot === (w.slot === "primary" ? "primary" : w.slot === "melee" ? "melee" : "secondary") && !a.manual && !a.none && !(a.types && !a.types.includes(w.type)); });
      const starts = [rec].concat((job.variants || []).filter((v) => v.seed).map((v) => { let ids = rec.ids.slice(); for (const [a, c] of Object.entries(v.swap || {})) ids[ids.indexOf(idOf(a))] = idOf(c); return Object.assign({}, rec, { n: v.n, ids }); }));
      out.found = starts.map((st0) => { let cur = st0;
        for (let pass = 0; pass < 6; pass++) { const before = score(cur).obj;
          if (!job.fixArc) { let ba = cur; for (const a of arcs) { const c = Object.assign({}, cur, { arcane: a }); if (ok(c) && score(c).obj > score(ba).obj + 1e-9) ba = c; } cur = ba; }
          for (let i = 0; i < cur.ids.length; i++) { if (cur.ids[i] === "__riven" || (job.lock || []).includes(cur.ids[i])) continue; let bs = cur;
            for (const m of cands) { if (!legal(cur.ids, i, m)) continue; const ids = cur.ids.slice(); ids[i] = m.id; const c = Object.assign({}, cur, { ids }); if (ok(c) && score(c).obj > score(bs).obj + 1e-9) bs = c; } cur = bs; }
          if (score(cur).obj <= before + 1e-6) break; }
        return Object.assign(show(Object.assign({}, cur, { n: "found from " + (st0.n || "recorded") })), { ids: cur.ids }); });
    }
    // v2.35 job.pairs: best two-slot changes (each slot's top `pairs` single replacements + every U45 mod), arcane fixed
    if (job.pairs) {
      const per = rec.ids.map((id, i) => { if (id === "__riven") return []; const l = [];
        for (const m of cands) { if (!legal(rec.ids, i, m)) continue; const ids = rec.ids.slice(); ids[i] = m.id; const c = Object.assign({}, rec, { ids }); if (ok(c)) l.push([m, score(c).obj]); }
        l.sort((x, y) => y[1] - x[1]); return l.slice(0, job.pairs).concat(l.slice(job.pairs).filter((x) => x[0].u45)).map((x) => x[0]); });
      const res = []; for (let i = 0; i < rec.ids.length; i++) for (let j = i + 1; j < rec.ids.length; j++) for (const m of per[i]) for (const q of per[j]) {
        if (m.id === q.id || E.clash(m, q)) continue; const ids = rec.ids.slice(); ids[i] = m.id; if (!legal(ids, j, q)) continue; ids[j] = q.id; const c = Object.assign({}, rec, { ids }); if (!ok(c)) continue; res.push([score(c), ko(rec.ids[i]) + "→" + m.ko, ko(rec.ids[j]) + "→" + q.ko]); }
      res.sort((x, y) => y[0].obj - x[0].obj); out.pairs = res.slice(0, 12).map(([s, x, y]) => Object.assign({ x, y }, rel(s)));
    }
    // v2.36 job.enum: every 8-mod combination of a pool (job.enum.pool, English names; job.enum.must always in), per-scenario scores of all
    if (job.enum) {
      const pool = job.enum.pool.map(idOf), must = (job.enum.must || []).map(idOf), need = 8 - must.length, res = [];
      const rec_ = (i, cur) => { if (cur.length === need) { const ids = must.concat(cur); if (ids.some((x, k) => ids.some((y, l) => l > k && E.clash(A.MOD_BY_ID[x], A.MOD_BY_ID[y])))) return; const s = score(Object.assign({}, rec, { ids })); if (s.obj > -Infinity) res.push({ ids, per: scen.map((k) => +s.per[k].toFixed(3)), rate: s.stat.rate, lay: s.lay }); return; }
        for (let k = i; k < pool.length; k++) rec_(k + 1, cur.concat(pool[k])); };
      rec_(0, []); out.enum = res; out.enumKo = Object.fromEntries(pool.concat(must).map((x) => [x, ko(x)]));
    }
    out.nEval = nEval; return out;
  }, job);
  console.log(JSON.stringify(Object.assign(r, { errs }), null, 1)); await b.close();
})();
