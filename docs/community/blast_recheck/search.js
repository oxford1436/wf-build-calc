// 2026-12-25: search again the builds that were chosen with "a one-shot kill does not detonate its own Blast procs" (o.blastKillShot = false),
// now that the wiki confirms it does. Same path as riven_ranges/scripts/table.js (share hash -> app state -> WF_APP.evalBuild, geometric mean
// over weighted scenarios) with many starting points: the recorded builds, Blast seeds and random builds; arcane and (optionally) riven free.
//   node search.js <job> [part i/n]   -> out/<job>[.i].json       jobs: jobs.js
const p = require("playwright"), fs = require("fs"), path = require("path"); const repo = process.env.WFREPO;
const { init } = require("../riven_pick/run.js"); const DEF = JSON.parse(fs.readFileSync(path.join(repo, "data/riven_stats.json"), "utf8"));
const JOBS = require("./jobs.js"); const name = process.argv[2], part = (process.argv[3] || "1/1").split("/").map(Number);
const job = JOBS[name]; job.part = part; if (process.env.SEED) job.seed0 = +process.env.SEED;
(async () => {
  const b = await p.chromium.launch(), pg = await b.newPage(); const errs = []; pg.on("pageerror", (e) => errs.push(e.message));
  if (job.patch) await pg.addInitScript(init, job.patch);
  const S = { w: job.w, a: job.a, f: Object.assign({ rivmode: "none" }, job.f || {}), ab: job.ab || [], abp: {}, mb: job.mb || ["tenacious_bond", "reinforced_bond"], s: [] }; if (job.evo) S.evo = job.evo;
  const h = Buffer.from(JSON.stringify(S), "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  await pg.goto("file://" + (process.env.WF_HTML || repo + "/index.html") + "#s=" + h); await pg.waitForFunction((w) => window.WF_APP && window.WF_APP.st.weapon && (window.WF_APP.st.base || window.WF_APP.st.weapon).id === w, job.w, { timeout: 60000 }); await pg.waitForTimeout(500);
  const r = await pg.evaluate(({ job, DEF }) => {
    const t0 = performance.now(), A = window.WF_APP, E = window.WFEngine, st = A.st, w = st.weapon, cls = w.cls;
    if (job.reload != null) for (const q0 of w.attacks) for (const q of [q0].concat(q0.parts || [])) if (q.reload) q.reload = job.reload;
    if (job.frB) for (const q0 of w.attacks) for (const q of [q0].concat(q0.parts || [])) if (q.burst) q.fr *= job.frB;
    const wt = Object.assign({}, job.weights); for (const s of job.extra || []) if (!(s in wt)) wt[s] = 0;
    const scen = Object.keys(wt), Wt = scen.reduce((t, s) => t + wt[s], 0), O = {}, atkOf = {}, atk0 = st.atk;
    for (const s of scen) { const i = s.indexOf("+"), h0 = i < 0 ? s : s.slice(0, i), [sc, at] = h0.split("@"), ex = i < 0 ? {} : JSON.parse(s.slice(i + 1)); atkOf[s] = at == null ? atk0 : +at;
      O[s] = Object.assign(A.readOpts(), { scenario: sc, handPenalty: false }, job.o || {}, ex);
      if (job.extAdd) { O[s].ext = Object.assign({}, O[s].ext); for (const k in job.extAdd) O[s].ext[k] = (O[s].ext[k] || 0) + job.extAdd[k]; }
      O[s].targets = E.targetsFor(O[s]);
      if (O[s].hpMult) for (const k of ["lo", "hi", "top"]) for (const fa of Object.keys(O[s].targets[k])) for (const t of Object.values(O[s].targets[k][fa])) if (t && t.hp) { t.hp *= O[s].hpMult; t.sh *= O[s].hpMult; } }
    const MODS = window.WF_MODS, idOf = (n) => n === "Riven" ? "__riven" : (MODS.find((m) => m.en === n || m.ko === n) || { id: "?" + n }).id;
    const ko = (id) => id === "__riven" ? "리벤" : (A.MOD_BY_ID[id] || { ko: id }).ko, en = (id) => id === "__riven" ? "Riven" : A.MOD_BY_ID[id].en;
    const exRe = new RegExp(job.exclude || "^Primed Shred|Kinbound|^Umbral|^Sacrificial", "i"), ats = [...new Set(Object.values(atkOf))], mixAtk = ats.length > 1;
    const cands = [...new Map([].concat(...ats.map((q) => [].concat(A.candidateMods(w, w.attacks[q], { boss: false }), A.candidateMods(w, w.attacks[q], { boss: true })))).filter((m) => !m.exilus && !m.manual && !exRe.test(m.en)).map((m) => [m.id, m])).values()];
    const arcs = job.fixArc ? null : Object.keys(window.WF_ARCANES).filter((k) => { const a = window.WF_ARCANES[k]; return a.slot === (w.slot === "primary" ? "primary" : "secondary") && !a.manual && !a.none && !(a.types && !a.types.includes(w.type)); });
    let nEval = 0; const memo = new Map();
    const score = (ids, stats, arc) => { const k0 = ids.slice().sort().join() + "|" + arc + "|" + JSON.stringify(stats || 0); if (memo.has(k0)) return memo.get(k0);
      const eff = ids.includes("__riven") && stats ? A.effFromStats(stats) : undefined; let n = 1, best = -Infinity, per = null, lay = "", stat = null; const tab = {};
      for (let i = 0; i < n; i++) for (const s of scen) { nEval++; st.atk = atkOf[s]; const x = A.evalBuild(ids, job.val || null, arc || null, Object.assign({}, O[s], { layoutIdx: i }), eff, job.elemOrder || null, w); n = Math.max(n, x.nLayouts || 1);
        const L = x.layout ? Object.entries(x.layout.coef).filter(([t, q]) => q > 0.005 && !(mixAtk && /^(impact|punct|slash)$/.test(t))).map(([t, q]) => t + q.toFixed(2)).join("+") : ""; (tab[L] = tab[L] || {})[s] = x; if (!stat) stat = x; }
      for (const L in tab) { if (scen.some((s) => !tab[L][s])) continue; if (job.needElem && !L.split("+").some((q) => q.startsWith(job.needElem))) continue; const o = scen.reduce((t, s) => t + wt[s] * Math.log(Math.max(1e-12, tab[L][s].score)), 0) / Wt; if (o > best) { best = o; lay = L; per = scen.map((s) => tab[L][s].score); } }
      if (!per) per = scen.map(() => 0); const r = { o: best, per, lay, hand: !!stat.handOver, stat: { cc: +stat.cc.toFixed(3), cd: +stat.cd.toFixed(2), sc: +stat.sc.toFixed(3), ms: +stat.ms.toFixed(2), rate: +(stat.rate || 0).toFixed(2) } }; if (memo.size > 400000) memo.clear(); memo.set(k0, r); return r; };
    const D = DEF.stats, ci = DEF.cls.indexOf(cls), val = (k, roll) => D[k].base[ci] / (D[k].unit === "m" || D[k].unit === "n" || D[k].unit === "s" ? 1 : 100) * DEF.disposition * DEF.form["3+1"].pos * roll, P = (ks) => ks.map((k) => [k, val(k, 1.1)]);
    const splice = (k) => !!D[k].need, noEff = new Set(["x_zoom", "x_recoil", "x_speed", "x_finisher", "x_slidecc", "x_combodur", "x_range", "holster", "block", "x_pt", "x_ammo"]);
    const share = {}; { const a0 = w.attacks[0], tot = Object.values(a0.dmg || {}).reduce((t, x) => t + x, 0) || 1; for (const t of ["impact", "punct", "slash"]) share[t] = ((a0.dmg || {})[t] || 0) / tot; }
    const keys = Object.keys(D).filter((k) => D[k].base[ci] && !D[k].negOnly && !noEff.has(k) && !(D[k].ips && share[k] < 0.25) && !/^fac_|^ammoeff$|^mag$|^reload$|^dur$/.test(k)).concat(job.rivMore || []);
    const tri = []; for (let a = 0; a < keys.length; a++) for (let b = a + 1; b < keys.length; b++) for (let c = b + 1; c < keys.length; c++) { const t = [keys[a], keys[b], keys[c]]; if (t.filter(splice).length <= 1) tri.push(t); }
    const legal = (ids, i, m) => !ids.includes(m.id) && !ids.some((x, j) => j !== i && x !== "__riven" && E.clash(m, A.MOD_BY_ID[x]));
    const seeds = job.seeds.map((s) => ({ n: s.n, ids: s.mods.map(idOf), arc: s.arcane || job.arcane, riv: s.riv || job.riv || null })); const bad = seeds.flatMap((s) => s.ids.filter((x) => x[0] === "?")); if (bad.length) return { bad };
    const RS = (riv) => riv ? (typeof riv[0] === "string" ? P(riv) : riv) : null, sc = (x) => score(x.ids, RS(x.riv), x.arc), base = seeds[0], g0 = sc(base), hasR = base.ids.includes("__riven"), len = base.ids.length;
    let z = job.seed0 || 20261225; const rnd = () => { z = (z * 1103515245 + 12345) & 0x7fffffff; return z / 0x7fffffff; };
    const starts = seeds.slice(); for (let q = 0; q < (job.random || 0); q++) { const ids = hasR ? ["__riven"] : []; let gd = 0; while (ids.length < len && gd++ < 900) { const m = cands[Math.floor(rnd() * cands.length)]; if (!legal(ids.concat([null]), ids.length, m)) continue; ids.push(m.id); } starts.push({ n: "random" + (q + 1), ids, arc: arcs ? arcs[Math.floor(rnd() * arcs.length)] : job.arcane, riv: job.rivFree ? tri[Math.floor(rnd() * tri.length)] : base.riv }); }
    const okH = (s) => !s.hand || g0.hand;
    const climb = (x0) => { let cur = x0; for (let pass = 0; pass < 8; pass++) { const bef = sc(cur).o;
        if (job.rivFree && cur.ids.includes("__riven")) { let bs = cur, bo = sc(cur).o; for (const t of tri) { const q = Object.assign({}, cur, { riv: t }), s = sc(q); if (s.o > bo + 1e-9) { bo = s.o; bs = q; } } cur = bs; }
        if (arcs) { let bs = cur, bo = sc(cur).o; for (const a of arcs) { const q = Object.assign({}, cur, { arc: a }), s = sc(q); if (okH(s) && s.o > bo + 1e-9) { bo = s.o; bs = q; } } cur = bs; }
        for (let i = 0; i < cur.ids.length; i++) { if (cur.ids[i] === "__riven") continue; let bs = cur, bo = sc(cur).o; for (const m of cands) { if (!legal(cur.ids, i, m)) continue; const ids = cur.ids.slice(); ids[i] = m.id; const q = Object.assign({}, cur, { ids }), s = sc(q); if (okH(s) && s.o > bo + 1e-9) { bo = s.o; bs = q; } } cur = bs; }
        if (sc(cur).o <= bef + 1e-6) break; } return cur; };
    // best two-slot change from a local optimum (over the 14 best single candidates of each slot), then climb again
    const pair = (cur) => { const top = cur.ids.map((id, i) => { if (id === "__riven") return []; const l = []; for (const m of cands) { if (!legal(cur.ids, i, m)) continue; const ids = cur.ids.slice(); ids[i] = m.id; l.push([m, score(ids, RS(cur.riv), cur.arc).o]); } return l.sort((x, y) => y[1] - x[1]).slice(0, job.pair || 14).map((x) => x[0]); });
      let bs = cur, bo = sc(cur).o; for (let i = 0; i < len; i++) for (let j = i + 1; j < len; j++) for (const m of top[i]) for (const q of top[j]) { if (m.id === q.id || E.clash(m, q)) continue; const ids = cur.ids.slice(); ids[i] = m.id; if (!legal(ids, j, q)) continue; ids[j] = q.id; const s = score(ids, RS(cur.riv), cur.arc); if (okH(s) && s.o > bo + 1e-9) { bo = s.o; bs = Object.assign({}, cur, { ids }); } } return bs; };
    const [pi, pn] = job.part, res = new Map(), show = (x, n) => { const s = sc(x); return { n: n || x.n, mods: x.ids.map(ko), en: x.ids.map(en), arcane: x.arc, arcKo: x.arc ? window.WF_ARCANES[x.arc].ko : "", riv: x.riv, lay: s.lay, stat: s.stat, r: +(100 * Math.exp(s.o - g0.o)).toFixed(1), rel: s.per.map((v, i) => Math.round(100 * v / g0.per[i])), per: s.per.map((v) => +v.toFixed(3)) }; };
    const out = { name: job.name, atk: ats.map((q) => w.attacks[q].name), nCand: cands.length, nTri: tri.length, scen, wt, seeds: seeds.map((x) => show(x)), found: [] };
    starts.forEach((s, i) => { if (i % pn !== pi - 1) return; const lim = (+job.maxSec || 40) * 1000; if (performance.now() - t0 > lim) { out.skipped = (out.skipped || 0) + 1; return; } let c = climb(s); for (let q = 0; q < 2 && performance.now() - t0 < lim; q++) { const d = pair(c); if (d === c) break; c = climb(d); } const k = c.ids.slice().sort().join() + c.arc + JSON.stringify(c.riv); if (!res.has(k)) res.set(k, show(c, s.n)); else res.get(k).n += "," + s.n; });
    st.atk = atk0; out.found = [...res.values()].sort((x, y) => y.r - x.r); out.nEval = nEval; out.sec = +((performance.now() - t0) / 1000).toFixed(1); return out;
  }, { job: Object.assign({ name }, job), DEF });
  fs.writeFileSync(path.join(__dirname, "out", name + (part[1] > 1 ? "." + part[0] : "") + ".json"), JSON.stringify(Object.assign(r, { errs }), null, 1));
  console.log(name, part.join("/"), r.bad || "", r.nEval, r.sec + "s", "skipped", r.skipped || 0, errs.slice(0, 2)); await b.close();
})();
