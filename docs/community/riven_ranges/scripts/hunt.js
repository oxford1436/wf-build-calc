// Absolute comparison over valence elements × riven triples (12-30, Coda Bassocyst): mods re-fitted from several starts in a pool, one score scale.
// node hunt.js '{"w":"coda_bassocyst","a":0,"vals":["tox"],"rivs":[["dmg","ms","fr"]],"starts":[[…]],"pool":[…],"arc":"primary_merciless","o":{}}'
const p = require("playwright"), fs = require("fs"), path = require("path"); const repo = process.env.WFREPO, J = JSON.parse(process.argv[2].startsWith("{") ? process.argv[2] : fs.readFileSync(process.argv[2], "utf8"));
const DEF = JSON.parse(fs.readFileSync(path.join(repo, "data/riven_stats.json"), "utf8"));
(async () => { const b = await p.chromium.launch(), pg = await b.newPage(); const errs = []; pg.on("pageerror", (e) => errs.push(e.message));
  const S = { w: J.w, a: J.a, f: { rivmode: "none" }, ab: [], abp: {}, mb: ["tenacious_bond", "reinforced_bond"], s: [] }; if (J.evo) S.evo = J.evo;
  const h = Buffer.from(JSON.stringify(S), "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  await pg.goto("file://" + repo + "/index.html#s=" + h); await pg.waitForFunction((w) => window.WF_APP && window.WF_APP.st.weapon && (window.WF_APP.st.base || window.WF_APP.st.weapon).id === w, J.w); await pg.waitForTimeout(400);
  const r = await pg.evaluate(({ J, DEF }) => { const A = window.WF_APP, E = window.WFEngine, w = A.st.weapon, cls = w.cls, M = window.WF_MODS, ci = DEF.cls.indexOf(cls), D = DEF.stats;
    const id = (n) => n === "Riven" ? "__riven" : (M.find((m) => m.en === n) || { id: "?" + n }).id, ko = (i) => i === "__riven" ? "리벤" : A.MOD_BY_ID[i].ko;
    const W = J.weights || { crowd: 1, 'crowd+{"killRamp":false}': 1, 'single+{"tier":"heavy"}': 1, boss: 1 }, sc = Object.keys(W), O = {}, Wt = sc.reduce((t, s) => t + W[s], 0);
    for (const s of sc) { const i = s.indexOf("+"); O[s] = Object.assign(A.readOpts(), { scenario: i < 0 ? s : s.slice(0, i), handPenalty: false }, J.o || {}, i < 0 ? {} : JSON.parse(s.slice(i + 1))); O[s].targets = E.targetsFor(O[s]); }
    const val = (k, roll) => D[k].base[ci] / (/^[mns]$/.test(D[k].unit) ? 1 : 100) * DEF.disposition * DEF.form["3+1"].pos * roll;
    const pool = J.pool.map(id), bad = pool.concat(...J.starts.map((s) => s.map(id))).filter((x) => x[0] === "?"); if (bad.length) return { bad };
    const ok = (ids, i, m) => !ids.includes(m) && !ids.some((x, j) => j !== i && x !== "__riven" && E.clash(A.MOD_BY_ID[m], A.MOD_BY_ID[x])), out = [];
    for (const v of J.vals) for (const T of J.rivs) { const memo = new Map(), st = T.map((k) => Array.isArray(k) ? k : [k, val(k, J.roll || 1.1)]), eff = T.length ? A.effFromStats(st) : undefined;
      const score = (ids, arc) => { const k0 = ids.join() + "|" + arc; if (memo.has(k0)) return memo.get(k0); const tab = {}; let n = 1, stat = null;
        for (let i = 0; i < n; i++) for (const s of sc) { const x = A.evalBuild(ids, v ? { type: v, pct: J.pct || 0.6 } : null, arc, Object.assign({}, O[s], { layoutIdx: i }), eff, null, w); n = Math.max(n, x.nLayouts || 1); const L = x.layout ? Object.entries(x.layout.coef).filter(([, q]) => q > 0.005).map(([t, q]) => t + q.toFixed(2)).join("+") : ""; (tab[L] = tab[L] || {})[s] = x; if (!stat) stat = x; }
        let best = { o: -Infinity }; for (const L in tab) { if (sc.some((s) => !tab[L][s])) continue; const o = sc.reduce((t, s) => t + W[s] * Math.log(Math.max(1e-12, tab[L][s].score)), 0) / Wt; if (o > best.o) best = { o, L, per: sc.map((s) => tab[L][s].score) }; }
        best.stat = stat; memo.set(k0, best); return best; };
      let top = null; for (const s0 of J.starts) { let cur = s0.map(id), arc = J.arc; if (T.length ? !cur.includes("__riven") : cur.includes("__riven")) continue;
        if (!J.fixed) for (let pass = 0; pass < 6; pass++) { const bef = score(cur, arc).o; for (let i = 0; i < cur.length; i++) { if (cur[i] === "__riven") continue; let bs = cur, bo = score(cur, arc).o; for (const m of pool) { if (!ok(cur, i, m)) continue; const q = cur.slice(); q[i] = m; const s = score(q, arc); if (s.o > bo + 1e-9) { bo = s.o; bs = q; } } cur = bs; }
          for (const a of J.arcs || []) if (score(cur, a).o > score(cur, arc).o + 1e-9) arc = a; if (score(cur, arc).o <= bef + 1e-6) break; }
        const s = score(cur, arc); if (!top || s.o > top.o + 1e-6) top = { o: s.o, cur, arc, s }; if (J.all) out.push({ v, T: T.join("·"), g: +Math.exp(s.o).toFixed(4), per: s.per.map((x) => +x.toFixed(3)), mods: cur.map(ko).join("|"), arc, L: s.L }); }
      if (!J.all) { const x = top.s.stat; out.push({ v, T: T.map((k) => Array.isArray(k) ? k[0] : k).join("·"), g: +Math.exp(top.o).toFixed(4), per: top.s.per.map((x) => +x.toFixed(3)), mods: top.cur.map(ko).join("|"), arc: top.arc, L: top.s.L, cc: +x.cc.toFixed(2), cd: +x.cd.toFixed(2), sc: +x.sc.toFixed(2), ms: +x.ms.toFixed(2), rate: +x.rate.toFixed(2) }); } }
    return out.sort((x, y) => y.g - x.g); }, { J, DEF });
  for (const x of r.length ? r : [r]) console.log(JSON.stringify(x)); if (errs.length) console.log("ERR", errs.slice(0, 2)); await b.close(); })();
