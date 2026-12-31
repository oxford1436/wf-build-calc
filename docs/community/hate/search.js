// Hate Incarnon without a riven (2026-12-31, calculator v2.48). node search.js <out.json> <attack 0|1|2> <arcanes,> <evo IV 0|1|2> [start …]
// TOUGH=1: weights crowd 1, noPool 1, single heavy 0.5, heavy + overguard 0.25, boss 0.25 instead of crowd 1, noPool 1.
// Hill climb over every slot from each start, two readings of Tennokai weighted equally (praedos rule): crowd averaged / crowd+noPool. Reports single-heavy and boss too.
const p = require("playwright"), fs = require("fs"), path = require("path"), repo = process.env.WFREPO;
const [OUT, AT, ARCS, E4, ...ST] = process.argv.slice(2);
const STARTS = {
  elec: ["Dreamer's Wrath", "Shocking Touch", "Voltaic Strike", "Weeping Wounds", "Condition Overload", "Galvanized Steel", "Blood Rush", "Berserker Fury", "Primed Pressure Point"],
  blastelec: ["Dreamer's Wrath", "Volcanic Edge", "Vicious Frost", "Voltaic Strike", "Weeping Wounds", "Condition Overload", "Galvanized Steel", "Blood Rush", "Berserker Fury"],
  gaselec: ["Dreamer's Wrath", "Volcanic Edge", "Virulent Scourge", "Voltaic Strike", "Weeping Wounds", "Condition Overload", "Galvanized Steel", "Blood Rush", "Berserker Fury"],
  viral: ["Dreamer's Wrath", "Vicious Frost", "Virulent Scourge", "Burning Hate", "Weeping Wounds", "Galvanized Elementalist", "Galvanized Steel", "Blood Rush", "Berserker Fury"],
  viralelec: ["Dreamer's Wrath", "Vicious Frost", "Virulent Scourge", "Voltaic Strike", "Weeping Wounds", "Condition Overload", "Galvanized Steel", "Blood Rush", "Berserker Fury"],
  heat: ["Dreamer's Wrath", "Molten Impact", "Volcanic Edge", "Burning Hate", "Weeping Wounds", "Galvanized Elementalist", "Galvanized Steel", "Blood Rush", "Berserker Fury"],
  corr: ["Master's Edge", "Shocking Touch", "Primed Fever Strike", "Primed Pressure Point", "Gladiator Might", "Gladiator Vice", "Galvanized Steel", "Blood Rush", "Berserker Fury"],
  best1: ["Dreamer's Wrath", "Primed Fever Strike", "North Wind", "Shocking Touch", "Weeping Wounds", "Condition Overload", "Magnetic Rush", "Blood Rush", "Berserker Fury"],
  best2: ["Discipline's Merit", "Primed Fever Strike", "Vicious Frost", "Shocking Touch", "Weeping Wounds", "Condition Overload", "Galvanized Steel", "Gladiator Vice", "Berserker Fury"],
  praedos0: ["Discipline's Merit", "Weeping Wounds", "Shocking Touch", "Primed Pressure Point", "Galvanized Steel", "Blood Rush", "Berserker Fury", "Galvanized Elementalist", "Voltaic Strike"],
  heavy: ["Mentor's Legacy", "Primed Pressure Point", "Killing Blow", "Galvanized Reflex", "Corrupt Charge", "Galvanized Steel", "Organ Shatter", "Primed Fever Strike", "Vicious Frost"],
  heavyE: ["Mentor's Legacy", "Primed Pressure Point", "Shocking Touch", "Galvanized Reflex", "Corrupt Charge", "Galvanized Steel", "Voltaic Strike", "Galvanized Elementalist", "Blood Rush"],
  slam: ["Mentor's Legacy", "Seismic Wave", "Primed Pressure Point", "Galvanized Reflex", "Corrupt Charge", "Galvanized Steel", "Organ Shatter", "Primed Fever Strike", "Blood Rush"] };
(async () => { const b = await p.chromium.launch(); const pg = await b.newPage(); const errs = []; pg.on("pageerror", (e) => errs.push(e.message));
  const WP = process.env.W || "hate", EV = process.env.EVO ? JSON.parse(process.env.EVO) : { 2: 0, 3: +AT ? 1 : 0, 4: +E4 };   // W=praedos EVO={"2":1,"3":2,"4":1,"5":1}: the same search for another melee
  const S = { w: WP, a: +AT, evo: EV, f: { rivmode: "none" }, mb: ["tenacious_bond", "reinforced_bond"], s: [] };
  const h = Buffer.from(JSON.stringify(S)).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  await pg.goto("file://" + repo + "/index.html#s=" + h); await pg.waitForFunction(() => window.WF_APP && window.WF_APP.st.weapon && (window.WF_APP.st.base || window.WF_APP.st.weapon).id === JSON.parse(decodeURIComponent(escape(atob(location.hash.slice(3).replace(/-/g,"+").replace(/_/g,"/"))))).w, null, { timeout: 60000 }); await pg.waitForTimeout(700);
  const res = [];
  for (const arc of ARCS.split(",")) for (const sn of ST) { const r = await pg.evaluate(({ arc, sn, start, tough }) => {
    const t0 = performance.now(), A = window.WF_APP, E = window.WFEngine, w = A.st.weapon, atk = w.attacks[A.st.atk], MODS = window.WF_MODS, B = A.MOD_BY_ID;
    const id = (n) => { const m = MODS.find((x) => x.en === n); if (!m) throw new Error(n); return m.id; }, O = {};
    for (const [k, ex] of [["crowd", {}], ["noPool", { noPool: true }], ["heavy", { scenario: "single", tier: "heavy" }], ["ex", { scenario: "single", tier: "heavy", og: true }], ["boss", { scenario: "boss" }]]) { O[k] = Object.assign(A.readOpts(), { scenario: "crowd", handPenalty: false }, ex); O[k].targets = E.targetsFor(O[k]); }
    const melee = atk.kind === "melee", WT = tough ? { crowd: 1, noPool: 1, heavy: 0.5, ex: 0.25, boss: 0.25 } : { crowd: 1, noPool: 1 }, MAIN = melee ? Object.keys(WT) : ["crowd"], WS = MAIN.reduce((t, k) => t + (melee ? WT[k] : 1), 0);
    const exRe = /^Primed Shred|Kinbound|^Umbral|^Sacrificial/i;
    const all = [...new Map([].concat(A.candidateMods(w, atk, { boss: false }), A.candidateMods(w, atk, { boss: true })).filter((m) => !m.manual && !exRe.test(m.en)).map((m) => [m.id, m])).values()];
    const ev = (ids, k, i) => A.evalBuild(ids, null, arc === "none" ? null : arc, Object.assign({}, O[k], { layoutIdx: i }), null, null, w);
    const memo = new Map();
    const score = (ids) => { const key = ids.slice().sort().join(); if (memo.has(key)) return memo.get(key); let best = null, n = 1;
      for (let i = 0; i < n; i++) { const per = MAIN.map((k) => { const x = ev(ids, k, i); n = Math.max(n, x.nLayouts || 1); return [x.score, x.layout]; }); const s = Math.exp(per.reduce((t, x, q) => t + (melee ? WT[MAIN[q]] : 1) * Math.log(Math.max(1e-12, x[0])), 0) / WS); if (!best || s > best.s) best = { s, i, per: per.map((x) => x[0]), L: per[0][1] }; }
      memo.set(key, best); return best; };
    const legal = (ids, i, m) => !ids.includes(m.id) && !ids.some((x, j) => j !== i && E.clash(m, B[x])) && (i === 0 ? !!m.exilus : !m.exilus);
    let cur = start.map(id);
    if (new Set(cur).size < 9) throw new Error("dup");
    for (let pass = 0; pass < 6; pass++) { const bef = score(cur).s; for (let i = 0; i < 9; i++) { let bs = cur, bo = score(cur).s; for (const m of all) { if (!legal(cur, i, m)) continue; const q = cur.slice(); q[i] = m.id; const s = score(q).s; if (s > bo) { bo = s; bs = q; } } cur = bs; } if (score(cur).s <= bef * 1.0005) break; }
    const g = score(cur), x = ev(cur, "crowd", g.i);
    return { arc, sn, s: +g.s.toFixed(3), per: g.per.map((v) => +v.toFixed(3)), heavy: +ev(cur, "heavy", g.i).score.toFixed(4), boss: +ev(cur, "boss", g.i).score.toFixed(4), lay: Object.entries(g.L.coef).filter((q) => q[1] > 0.005).map(([a, q]) => a + q.toFixed(2)).join(" "), cc: +x.cc.toFixed(2), sc: +x.sc.toFixed(2), cd: +x.cd.toFixed(1), rate: +x.rate.toFixed(2), mods: cur.map((q) => B[q].ko).join(" · "), en: cur.map((q) => B[q].en), sec: +((performance.now() - t0) / 1000).toFixed(1) }; }, { arc, sn, start: STARTS[sn], tough: !!process.env.TOUGH });
    res.push(r); console.log(r.arc, r.sn, r.s, JSON.stringify(r.per), "h" + r.heavy, "b" + r.boss, r.lay, "cc" + r.cc, "sc" + r.sc, r.sec + "s\n   ", r.mods); fs.writeFileSync(path.join(__dirname, OUT), JSON.stringify(res, null, 1)); }
  if (errs.length) console.log("ERR", errs.slice(0, 3)); await b.close(); })();
