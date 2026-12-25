// Dante: every swap of up to 3 of the 9 slots (8 + exilus) in the user's own polarity layout, 0 or 1 forma; formulas from the wiki pages read today.
const fs = require("fs"), vm = require("vm"); global.self = global; global.window = global; const R = process.argv[2];
for (const f of ["data/frame_mods.js"]) vm.runInThisContext(fs.readFileSync(R + "/" + f, "utf8"));
const M = WF_FRAME_MODS, g = (en) => { const m = M.find((x) => x.en === en); if (!m) throw new Error(en); return m; };
const cur = ["Umbral Intensify", "Blind Rage", "Archon Stretch", "Overextended", "Transient Fortitude", "Primed Flow", "Archon Continuity", "Equilibrium"].map(g), ex = g("Preparation");
const POLS = [null, "madurai", "naramon", "vazarin", "madurai", "naramon", "madurai", "naramon"];   // from the screenshot (half cost shown = matching)
const cost = (m, p) => !p ? m.drain : p === m.pol ? Math.ceil(m.drain / 2) : Math.round(m.drain * 1.25);
console.log("check drains", cur.map((m, i) => m.ko + " " + cost(m, POLS[i])).join(", "), "+", ex.ko, Math.ceil(ex.drain / 2), "=", cur.reduce((s, m, i) => s + cost(m, POLS[i]), 0) + Math.ceil(ex.drain / 2), "/ 74");
// cheapest seating of 8 mods on the polarities (bitmask dp)
function seat(ms, pols) { const n = 8, INF = 1e9; let dp = new Array(256).fill(INF); dp[0] = 0; for (let i = 0; i < n; i++) { const nd = new Array(256).fill(INF); for (let b = 0; b < 256; b++) if (dp[b] < INF) for (let s = 0; s < n; s++) if (!(b >> s & 1)) { const c = dp[b] + cost(ms[i], pols[s]); if (c < nd[b | 1 << s]) nd[b | 1 << s] = c; } dp = nd; } return dp[255]; }
const st = (ms, four) => { const s = { str: 1.3, dur: 1, rng: 1, eff: 1, cast: 1.125 }; for (const m of ms) { if (m.id === "precision_intensify" && !four) continue; for (const k in m.stats) if (k in s) s[k] += m.stats[k]; } s.eff = Math.min(1.75, s.eff); return s; };
const add = 0.25;   // Growing Power up
// 3-3-4 with Pageflight up: Dark Verse slash (strength) x procs per hit (1 + 0.5 S4) x status damage (1 + 0.5 S4) x Tragedy 3 S4
const met = (ms, a) => { const s = st(ms, false), f = st(ms, true), S = s.str + a, F = f.str + a; const pf = 1 + 0.5 * F; const perProc = 1250 * S * 0.35 * 6 * pf, procs = 4 * pf; return { S: s.str, F: f.str, dur: s.dur, rng: s.rng, eff: s.eff, nuke: perProc * procs * 3 * F, og: 3000 * F, cap: 15000 * F, noct: S, cast: s.cast }; };
const c0 = met(cur, add); const p = (x) => (100 * x).toFixed(1);
const show = (n, ms, a = add) => { const m = met(ms, a), r = met(cur, a); console.log(n, `| 위력 ${p(m.S)} / 4번 ${p(m.F)} 거리 ${p(m.rng)} 지속 ${p(m.dur)} 효율 ${p(m.eff)} | 334 ${(m.nuke / 1e6).toFixed(2)}M x${(m.nuke / r.nuke).toFixed(2)} | 오버가드 x${(m.og / r.og).toFixed(2)} (상한 ${m.cap.toFixed(0)}) | 녹투아 x${(m.noct / r.noct).toFixed(2)}`); };
module.exports = { M, g, cur, ex, POLS, cost, seat, st, met, show };
if (require.main === module) {
  show("지금", cur);
  const rep = (o) => cur.map((m) => o[m.en] ? g(o[m.en]) : m);
  const A = rep({ "Umbral Intensify": "Precision Intensify", Overextended: "Augur Secrets" }), B = rep({ Overextended: "Augur Secrets" }), C = rep({ "Umbral Intensify": "Precision Intensify" }), D = rep({ Overextended: "Archon Vitality" });
  for (const [n, ms] of [["A 프리시젼+어거시크릿츠", A], ["B 움브랄+어거시크릿츠", B], ["C 프리시젼만(오버 유지)", C]]) { show(n, ms); console.log("   드레인", seat(ms, POLS) + 6, "/74"); }
  // full enumeration
  const pool = M.filter((m) => m.compat === "WARFRAME" && !m.ex && ["str", "dur", "rng", "eff"].some((k) => m.stats[k])); console.log("stat mods", pool.length);
  const fam = (m) => /intensify/i.test(m.en) ? "Intensify" : m.fam; const out = [];
  const need = (m) => m.dur >= 1.27 && m.rng >= 1.449 && m.eff >= 0.449;
  const P1 = [POLS]; for (let i = 0; i < 8; i++) for (const q of ["madurai", "naramon", "vazarin", "zenurik"]) if (q !== POLS[i]) P1.push(POLS.map((x, j) => j === i ? q : x));
  const keep = ["Primed Flow", "Equilibrium"]; const idx = cur.map((m, i) => i).filter((i) => !keep.includes(cur[i].en));
  const rec = (start, left, ms, ch) => { if (ch.length) { const F = ms.map(fam); if (new Set(F).size === 8) { const m = met(ms, add); if (need(m)) out.push({ ms: ms.slice(), ch: ch.slice(), m }); } } if (!left) return; for (let a = start; a < idx.length; a++) { const i = idx[a], old = ms[i]; for (const q of pool) if (q !== old && !ms.includes(q)) { ms[i] = q; ch.push(old.ko + "→" + q.ko); rec(a + 1, left - 1, ms, ch); ch.pop(); } ms[i] = old; } };
  rec(0, 3, cur.slice(), []); console.log("candidates", out.length); out.sort((x, y) => y.m.nuke - x.m.nuke);
  const pick = (forma) => { const res = []; for (const x of out) { if (res.length >= 7) break; const best = forma ? Math.min(...P1.map((q) => seat(x.ms, q))) : seat(x.ms, POLS); if (best + 6 <= 74) res.push([x, best + 6]); } return res; };
  for (const f of [0, 1]) { console.log(`== 포르마 ${f}개까지, 334 순`); for (const [x, d] of pick(f)) { console.log("  " + x.ch.join(", ") + `  [${d}/74]`); show("     ", x.ms); } }
}
