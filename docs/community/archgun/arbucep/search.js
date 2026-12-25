// best 8 mods + 2 arcanes per weapon and scenario: node search.js <arb|maus> [scenario,…]
const M = require("./model.js"), { W, AM, ARC, arcane, opts, ev, climb } = M;
const ARBI = { steel: false, level: 80, levelSteps: [0, 70, 170] };
const SC = { arbW: Object.assign({ haste: 1.79 }, ARBI), arb0: ARBI, spW: { haste: 1.79 }, sp0: {}, hvW: { haste: 1.79, single: 1 }, hv0: { single: 1 } };
const P = ["primary_merciless", "primary_frostbite", "primary_blight", "primary_overcharge", "primary_plated_round", "primary_compression"], S = ["secondary_merciless", "secondary_enervate", "secondary_encumber", "secondary_shiver", "secondary_irradiate", "cascadia_flare", "conjunction_voltage", "cascadia_empowered"];
const ST = { arb: [["prb", "pdr", "at", "hb", "qr", "pde", "ccas", "hys"], ["prb", "pdr", "at", "mc", "pde", "pcr", "pvc", "peb"], ["pdr", "prb", "at", "hb", "ps", "ppm", "peb", "pcr"]], maus: [["pdr", "mc", "hb", "ppm", "at", "peb", "pcr", "prb"], ["pdr", "prb", "at", "hb", "ps", "peb", "pvc", "pcr"], ["pdr", "prb", "at", "hb", "ps", "ppm", "pvc", "pcr"]] };
function run(wk, sk, aims = [true], ps = P, ss = S) {
  const out = [], pool = Object.keys(AM).filter((x) => wk === "maus" ? x !== "sabot" : x !== "qd");   // Sabot: "punch-through stat has no effect on this weapon" (Mausolon); no physical damage on Arbucep
  for (const aim of aims) { const o = opts(Object.assign({ aim }, SC[sk])), scr = [];
    for (const p of ps) for (const s of ss) { const a = arcane(p, s); if (!a) continue; scr.push([a, Math.max(...ST[wk].map((b) => ev(W[wk], b, o, a).score))]); }
    scr.sort((x, y) => y[1] - x[1]);
    for (const [a] of scr.slice(0, 6)) for (const st of ST[wk].slice(0, 2)) { const r = climb(W[wk], st, o, a, pool.filter((x) => aim || !AM[x].aim)); out.push({ a, aim, s: r.s, ids: r.ids }); } }
  return out.sort((x, y) => y.s - x.s);
}
module.exports = { SC, P, S, ST, run };
if (require.main === module) for (const sk of (process.argv[3] || Object.keys(SC).join(",")).split(",")) { const r = run(process.argv[2], sk), seen = new Set(); let n = 0;
  for (const x of r) { const k = x.a + x.ids.slice().sort(); if (seen.has(k)) continue; seen.add(k); if (n++ >= 3) break; const o = opts(Object.assign({ aim: x.aim }, SC[sk])), e = ev(W[process.argv[2]], x.ids, o, x.a); console.log(sk, x.s.toFixed(3), ARC[x.a].ko, "|", x.ids.map((i) => AM[i].ko).join(", "), "|", e.order.join(">"), Object.values(e.perF).map((v) => v.clear.toFixed(2)).join("/")); } }
