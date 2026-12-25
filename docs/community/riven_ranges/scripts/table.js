// Riven / substitute tables for the guide pages (2026-12-25). node table.js <key>:<part> [...]  -> out/<key>.<part>.json
// part: slots (best replacement of every slot, arcanes, no-riven mod), riven (alternates, negatives, forms, rolls), none (one wanted option missing, per condition), find (target search)
// Same path as u45/recheck.js: share hash -> app state -> WF_APP.evalBuild, geometric mean over the weighted scenarios.
const p = require("playwright"), fs = require("fs"), path = require("path"); const repo = process.env.WFREPO;
const DEF = JSON.parse(fs.readFileSync(path.join(repo, "data/riven_stats.json"), "utf8"));
const { CYTE, init } = require("../../riven_pick/run.js"); const W = require("./weapons.js");
const TODO = process.argv.slice(2).map((x) => x.split(":")); // key:part
async function one(b, key, part) { const cfg = W[key];
const from = cfg.from ? JSON.parse(fs.readFileSync(path.join(__dirname, "../../u45/v235", cfg.from + ".json"), "utf8")) : {};
const job = Object.assign({}, from, cfg); job.key = key; job.part = part;
job.mods = cfg.mods || from.build.mods; job.arcane = cfg.arcane || from.build.arcane;
if (cfg.exclude === undefined) job.exclude = "^Primed Shred|Kinbound|^Umbral|^Sacrificial"; // the guide recommends without Umbra Forma
if (process.env.FIND) { const t = JSON.parse(fs.readFileSync(path.join(__dirname, "../out", key + ".find.json"), "utf8")); job.mods = t.pick.modsEn; job.riv = t.pick.riv; }
  const pg = await b.newPage(); const errs = []; pg.on("pageerror", (e) => errs.push(e.message));
  if (job.patch) await pg.addInitScript(init, job.patch);
  if (job.ls) await pg.addInitScript((v) => { try { localStorage.setItem("wfopt2", JSON.stringify(v)); } catch (e) {} }, job.ls);
  const f = Object.assign({ rivmode: "none" }, job.cyte ? CYTE : {}, job.f || {}, cfg.f || {});
  const S = { w: job.w, a: job.a, f, ab: job.cyte ? ["Resupply", "Nourish"] : [], abp: job.cyte ? { Resupply: String(job.cast != null ? job.cast : 0) } : {}, mb: job.mb || ["tenacious_bond", "reinforced_bond"], s: [] };
  if (job.evo) S.evo = job.evo;
  const h = Buffer.from(JSON.stringify(S), "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  if (job.ls) { await pg.goto("file://" + repo + "/index.html"); await pg.waitForFunction(() => window.WF_APP && window.WF_APP.st.weapon && window.WF_APP.st.weapon.modular); }
  else { await pg.goto("file://" + repo + "/index.html#s=" + h); await pg.waitForFunction((w) => window.WF_APP && window.WF_APP.st.weapon && (window.WF_APP.st.base || window.WF_APP.st.weapon).id === w, job.w, { timeout: 60000 }); }
  await pg.waitForTimeout(700);
  const r = await pg.evaluate(({ job, DEF }) => {
    const t0 = performance.now(), A = window.WF_APP, E = window.WFEngine, st = A.st, w = st.weapon, atk = w.attacks[st.atk], cls = w.cls;
    if (job.atkPatch) Object.assign(atk, job.atkPatch);
    const wt = Object.assign({}, job.weights); for (const s of job.extra || []) if (!(s in wt)) wt[s] = 0;   // extra: reported, not used to choose
    const scen = Object.keys(wt), Wt = scen.reduce((t, s) => t + wt[s], 0), O = {};
    for (const s of scen) { const i = s.indexOf("+"), sc = i < 0 ? s : s.slice(0, i), ex = i < 0 ? {} : JSON.parse(s.slice(i + 1));
      O[s] = Object.assign(A.readOpts(), { scenario: sc, handPenalty: false }, job.o || {}, ex); O[s].targets = E.targetsFor(O[s]);
      if (O[s].hpMult) for (const k of ["lo", "hi", "top"]) for (const fa of Object.keys(O[s].targets[k])) for (const t of Object.values(O[s].targets[k][fa])) if (t && t.hp) { t.hp *= O[s].hpMult; t.sh *= O[s].hpMult; } }
    const MODS = window.WF_MODS, idOf = (n) => n === "Riven" ? "__riven" : (MODS.find((m) => m.en === n || m.ko === n) || { id: "?" + n }).id;
    const ko = (id) => id === "__riven" ? "리벤" : (A.MOD_BY_ID[id] || { ko: id }).ko, en = (id) => id === "__riven" ? "Riven" : A.MOD_BY_ID[id].en;
    const exRe = new RegExp(job.exclude, "i");
    const cands = [...new Map([].concat(A.candidateMods(w, atk, { boss: false }), A.candidateMods(w, atk, { boss: true })).filter((m) => !m.exilus && !m.manual && !exRe.test(m.en)).map((m) => [m.id, m])).values()];
    // metric "slam" (Magistar): average damage of one slam × slams per second, as in riven_pick/magistar_*.js (kill speed is saturated: everything dies in one slam)
    const M = job.metric === "slam" ? (x) => { const fs = Object.keys(x.perF); return x.rate * x.critf * Math.exp(fs.reduce((t, f) => t + Math.log(x.perF[f].perShot), 0) / fs.length); } : (x) => x.score;
    let nEval = 0; const memo = new Map();
    const score = (ids, stats, arc, full) => { const k0 = ids.join() + "|" + arc + "|" + JSON.stringify(stats || 0); if (!full && memo.has(k0)) return memo.get(k0);
      const eff = ids.includes("__riven") && stats ? A.effFromStats(stats) : undefined; let n = 1, best = -Infinity, per = null, lay = "", stat = null; const tab = {};
      for (let i = 0; i < n; i++) for (const s of scen) { nEval++; const x = A.evalBuild(ids, job.val || null, arc || null, Object.assign({}, O[s], { layoutIdx: i }), eff, job.elemOrder || null, w); n = Math.max(n, x.nLayouts || 1);
        const L = x.layout ? Object.entries(x.layout.coef).filter(([, q]) => q > 0.005).map(([t, q]) => t + q.toFixed(2)).join("+") : ""; (tab[L] = tab[L] || {})[s] = x; if (!stat) stat = x; }
      for (const L in tab) { if (scen.some((s) => !tab[L][s])) continue; if (job.needElem && !["riven", "none", "slots"].includes(job.part) && !L.split("+").some((q) => q.startsWith(job.needElem))) continue; const o = scen.reduce((t, s) => t + wt[s] * Math.log(Math.max(1e-12, M(tab[L][s]))), 0) / Wt; if (o > best) { best = o; lay = L; per = scen.map((s) => M(tab[L][s])); } }
      if (!per) per = scen.map(() => 0); const r = { o: best, per, lay, hand: !!stat.handOver, stat: { cc: +stat.cc.toFixed(3), cd: +stat.cd.toFixed(2), sc: +stat.sc.toFixed(3), ms: +stat.ms.toFixed(2), rate: +(stat.rate || 0).toFixed(2) } }; memo.set(k0, r); return r; };
    const D = DEF.stats, ci = DEF.cls.indexOf(cls), val = (k, form, side, roll) => D[k].base[ci] / (D[k].unit === "m" || D[k].unit === "n" || D[k].unit === "s" ? 1 : 100) * DEF.disposition * DEF.form[form][side] * roll;
    const P = (ks, form, roll) => ks.map((k, i) => [k, val(k, form || "3+1", "pos", Array.isArray(roll) ? roll[i] : roll || 1.1)]);
    const splice = (k) => !!D[k].need, elm = new Set(["heat", "cold", "elec", "tox"]);
    const share = {}; { const parts = [w.attacks[0]].concat(w.attacks), a0 = parts[0], tot = Object.values(a0.dmg || {}).reduce((t, x) => t + x, 0) || 1; for (const t of ["impact", "punct", "slash"]) share[t] = +(((a0.dmg || {})[t] || 0) / tot).toFixed(3); }
    const noEff = new Set(["x_zoom", "x_recoil", "x_speed", "x_finisher", "x_slidecc", "x_combodur", "x_range", "holster", "block", "x_pt", "x_ammo"]);
    const keysPos = Object.keys(D).filter((k) => D[k].base[ci] && !D[k].negOnly && !noEff.has(k));
    const keysNeg = Object.keys(D).filter((k) => D[k].base[ci] && !D[k].posOnly && !D[k].need && !(k === "dmg" && cls === "melee"));
    const ids0 = job.mods.map(idOf), bad = ids0.filter((x) => x[0] === "?"); if (bad.length) return { bad };
    const arc = job.arcane, hold = new Set((job.hold || []).map(idOf).concat(job.exilus ? [idOf(job.exilus)] : []));
    const legal = (ids, i, m) => !ids.includes(m.id) && !ids.some((x, j) => j !== i && x !== "__riven" && E.clash(m, A.MOD_BY_ID[x]));
    const pct = (s, g) => +(100 * Math.exp(s.o - g.o)).toFixed(1), pers = (s, g) => s.per.map((x, i) => Math.round(100 * x / g.per[i]));
    const out = { key: job.key, part: job.part, w: w.ko, atk: atk.name, cls, evo: st.evoSel, scen, wt, share, arcane: arc, arcKo: arc ? window.WF_ARCANES[arc].ko : null, mods: ids0.map(ko) };
    if (job.part === "find") {
      // 1) no-riven build as recorded  2) riven in every slot × every triple (≤1 spliced)  3) best 14 triples: mods re-fitted, then triples again
      const g0 = score(ids0, null, arc); out.noRiven = { stat: g0.stat, lay: g0.lay };
      const tri = []; for (let a = 0; a < keysPos.length; a++) for (let b = a + 1; b < keysPos.length; b++) for (let c = b + 1; c < keysPos.length; c++) { const t = [keysPos[a], keysPos[b], keysPos[c]]; if (t.filter(splice).length <= 1 && !t.some((k) => D[k].ips && share[k] < 0.25)) tri.push(t); }
      // screen: single-option gains, so only options that do something are combined
      const slotsOk = ids0.map((x, i) => i).filter((i) => !hold.has(ids0[i]));
      const withR = (i) => ids0.map((x, j) => j === i ? "__riven" : x);
      const one = keysPos.map((k) => { let b = -Infinity; for (const i of slotsOk) b = Math.max(b, score(withR(i), P([k]), arc).o); return [k, b]; }).sort((x, y) => y[1] - x[1]);
      const keep = new Set(one.slice(0, job.keep || 13).map((x) => x[0]));
      const T = tri.filter((t) => t.every((k) => keep.has(k)));
      const lows = slotsOk.map((i) => [i, score(withR(i), P(["ms" in D && D.ms.base[ci] ? "ms" : "cc", "cd", "dmg"].filter((k) => D[k].base[ci])), arc).o]).sort((x, y) => y[1] - x[1]).slice(0, 3).map((x) => x[0]);
      const refit = (ids, st) => { let cur = ids; for (let pass = 0; pass < 4; pass++) { const bef = score(cur, st, arc).o; for (let i = 0; i < cur.length; i++) { if (cur[i] === "__riven" || hold.has(cur[i])) continue; let bs = cur, bo = score(cur, st, arc).o; for (const m of cands) { if (!legal(cur, i, m)) continue; const q = cur.slice(); q[i] = m.id; const s = score(q, st, arc); if (s.hand && !g0.hand) continue; if (s.o > bo + 1e-9) { bo = s.o; bs = q; } } cur = bs; } if (score(cur, st, arc).o <= bef + 1e-6) break; } return cur; };
      let rows = []; for (const t of T) { let b = null; for (const i of lows) { const s = score(withR(i), P(t), arc); if (!b || s.o > b.o) b = { o: s.o, i }; } rows.push({ t, o: b.o, ids: withR(b.i) }); }
      rows.sort((x, y) => y.o - x.o); out.screen = rows.slice(0, 12).map((x) => ({ t: x.t, r: +Math.exp(x.o - g0.o).toFixed(3) }));
      const fin = []; const starts = new Map(); for (const x of rows.slice(0, 6)) { const ids = refit(x.ids, P(x.t)); starts.set(ids.slice().sort().join(), ids); }
      for (const ids of starts.values()) for (const t of T) fin.push({ t, ids, o: score(ids, P(t), arc).o });
      fin.sort((x, y) => y.o - x.o); const seen = new Set(), top = []; for (const x of fin) { const k = x.t.join(); if (seen.has(k)) continue; seen.add(k); top.push(x); if (top.length >= 10) break; }
      for (const x of top) { x.ids = refit(x.ids, P(x.t)); x.s = score(x.ids, P(x.t), arc); } top.sort((x, y) => y.s.o - x.s.o);
      out.top = top.map((x) => ({ t: x.t, r: +Math.exp(x.s.o - g0.o).toFixed(3), per: x.s.per.map((v, i) => +(v / g0.per[i]).toFixed(2)), mods: x.ids.map(ko), lay: x.s.lay, stat: x.s.stat }));
      out.pick = { riv: top[0].t, modsEn: top[0].ids.map(en) }; out.nT = T.length;
    } else if (job.part === "best") {
      const st = job.now || P(job.riv), g = score(ids0, st, arc), run = (ids, w0) => { let cur = ids; for (let pass = 0; pass < 5; pass++) { const bef = score(cur, st, arc).o; for (let i = 0; i < cur.length; i++) { if (cur[i] === "__riven" || hold.has(cur[i])) continue; let bs = cur, bo = score(cur, st, arc).o; for (const m of cands) { if (!legal(cur, i, m)) continue; const q = cur.slice(); q[i] = m.id; const s = score(q, st, arc); if (s.hand && !g.hand) continue; if (s.o > bo + 1e-9) { bo = s.o; bs = q; } } cur = bs; } if (score(cur, st, arc).o <= bef + 1e-6) break; } return cur; };
      const starts = [ids0]; ids0.forEach((x, i) => { if (x === "__riven" || hold.has(x)) return; let b = null; for (const m of cands) if (legal(ids0, i, m)) { const q = ids0.slice(); q[i] = m.id; const s = score(q, st, arc); if (s.hand && !g.hand) continue; if (!b || s.o > b[1]) b = [q, s.o]; } if (b) starts.push(b[0]); });
      const res = new Map(); for (const s0 of starts) { const q = run(s0), s = score(q, st, arc), k = q.slice().sort().join(); if (!res.has(k)) res.set(k, { r: pct(s, g), per: pers(s, g), out: ids0.filter((x) => !q.includes(x)).map(ko), in: q.filter((x) => !ids0.includes(x)).map(ko), lay: s.lay, stat: s.stat }); }
      out.base = { stat: g.stat, lay: g.lay }; out.best = [...res.values()].sort((x, y) => y.r - x.r).slice(0, 4);
    } else {
      const base = ids0, T = job.riv, has = base.includes("__riven"), st0 = has ? P(T) : null, g = score(base, st0, arc);
      out.base = { stat: g.stat, lay: g.lay, per: g.per }; out.riv = T;
      if (job.now && has) { const s = score(base, job.now, arc); out.now = pct(s, g); }
      if (job.part === "none") { out.none = T.map((k, i) => { const s = score(base, P(T.filter((_, j) => j !== i)), arc); return { k, r: pct(s, g), per: pers(s, g) }; }); }
      else if (job.part === "slots") {

        out.slots = base.map((id, i) => { if (id === "__riven" || hold.has(id)) return id === "__riven" ? { slot: "리벤" } : { slot: ko(id), hold: true }; const l = [];
          for (const m of cands) { if (!legal(base, i, m)) continue; const q = base.slice(); q[i] = m.id; const s = score(q, st0, arc); if (s.hand && !g.hand) continue; l.push([m, s]); } l.sort((x, y) => y[1].o - x[1].o);
          const rm = score(base.filter((_, j) => j !== i), st0, arc); return { slot: ko(id), en: en(id), drop: pct(rm, g), best: l.slice(0, 5).map(([m, s]) => ({ ko: m.ko, en: m.en, r: pct(s, g), per: pers(s, g) })) }; });
        if (has) { const i = base.indexOf("__riven"), l = []; for (const m of cands) { if (!legal(base, i, m)) continue; const q = base.slice(); q[i] = m.id; const s = score(q, null, arc); if (s.hand && !g.hand) continue; l.push([m, s]); } l.sort((x, y) => y[1].o - x[1].o); out.noRiven = l.slice(0, 4).map(([m, s]) => ({ ko: m.ko, r: pct(s, g), per: pers(s, g) })); }
        const arcs = Object.keys(window.WF_ARCANES).filter((k) => { const a = window.WF_ARCANES[k]; return a.slot === (w.slot === "primary" ? "primary" : w.slot === "melee" ? "melee" : "secondary") && !a.manual && !a.none && !(a.types && !a.types.includes(w.type)); });
        out.arcs = arcs.concat([null]).map((k) => { const s = score(base, st0, k); return { ko: k ? window.WF_ARCANES[k].ko : "없음", r: pct(s, g), per: pers(s, g) }; }).sort((x, y) => y.r - x.r).slice(0, 7);
      } else {
        const okIps = (k) => !(D[k].ips && share[k] < 0.25);
        out.alts = T.map((k, i) => ({ k, alts: keysPos.filter((q) => !T.includes(q) && okIps(q) && !(splice(q) && T.some((z, j) => j !== i && splice(z)))).map((q) => { const t = T.slice(); t[i] = q; const s = score(base, P(t), arc); return { k: q, r: pct(s, g), per: pers(s, g) }; }).sort((x, y) => y.r - x.r).slice(0, 8), none: pct(score(base, P(T.filter((_, j) => j !== i)), arc), g), noneper: pers(score(base, P(T.filter((_, j) => j !== i)), arc), g), low: pct(score(base, P(T, "3+1", T.map((_, j) => j === i ? 0.9 : 1.1)), arc), g) }));
        out.low = pct(score(base, P(T, "3+1", 0.9), arc), g); out.mid = pct(score(base, P(T, "3+1", 1.0), arc), g);
        out.neg = keysNeg.filter((k) => !T.includes(k)).map((k) => { const v = val(k, "3+1", "neg", 1.1), s = score(base, st0.concat([[k === "x_combogain" ? "x_combochance" : k, D[k].inv ? v : -v]]), arc)   /* negative-only "chance to gain combo count" = the engine's negative x_combochance */; return { k, r: pct(s, g), per: pers(s, g), noEff: noEff.has(k), share: share[k] }; }).sort((x, y) => y.r - x.r);
        out.two = [[0, 1], [0, 2], [1, 2]].map(([a, b]) => ({ t: [T[a], T[b]], r: pct(score(base, P([T[a], T[b]], "2+1"), arc), g) })).sort((x, y) => y.r - x.r);
        out.three0 = pct(score(base, P(T, "3+0"), arc), g);
      }
    }
    out.nEval = nEval; out.sec = +((performance.now() - t0) / 1000).toFixed(1); return out;
  }, { job, DEF });
  fs.writeFileSync(path.join(__dirname, "../out", key + "." + part + ".json"), JSON.stringify(Object.assign(r, { errs }), null, 1)); console.log(key, part, r.bad || "", r.nEval, r.sec + "s", errs.slice(0, 2)); await pg.close();
}
(async () => { const b = await p.chromium.launch(); for (const [k, q] of TODO) await one(b, k, q || "riven"); await b.close(); })();
