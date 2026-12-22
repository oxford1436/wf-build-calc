// 2026-12-22 Update 45: does any new/changed arch-gun mod beat a slot of the recorded Mausolon build (Profit-Taker legs, Voidrig)?
// Caustic Barillet +60% Corrosive, +40% max ammo; Sensate Barrel +120% Tau; Quasar Drill / Comet Blast 90 -> 150 (Mods.json)
const { evalBuild, MODS } = require("./opt.js");
Object.assign(MODS, { cbar: { ko: "코스틱 바릴레", pre: { corr: 0.6 } }, tau: { ko: "센세이트 배럴", pre: { tau: 1.2 } } });
MODS.qd.ips.punct = 1.5; MODS.cbl.ips.impact = 1.5;
const B = ["pdr", "mc", "hb", "ppm", "at", "peb", "pcr", "prb"];
const f = (ids) => { let s = 0; for (const [ov, w] of [[1.575, 1], [0, 1]]) for (const ex of [1, 0]) s += w * Math.log(evalBuild(ids, { overMs: ov, explW: ex, mReload: 5.5 }).dps); return s / 4; };
const b0 = f(B); const out = [];
for (const m of ["cbar", "tau", "qd", "cbl"]) B.forEach((x, i) => { const c = B.slice(); c[i] = m; out.push([Math.exp(f(c) - b0) * 100, MODS[x].ko, MODS[m].ko]); });
out.sort((a, b) => b[0] - a[0]); for (const r of out.slice(0, 5)) console.log(r[0].toFixed(1), r[1], "->", r[2]);
