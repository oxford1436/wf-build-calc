// one build for all uses: weighted geometric mean over the scenarios below. node multi.js <arb|maus> <primary> <secondary>
const M = require("./model.js"), { W, AM, ARC, arcane, opts, ev, okG } = M;
const A = { steel: false, level: 80, levelSteps: [0, 70, 170], aim: true }, S = { aim: true };
const SET = {   // name: [weight, scenario] — W = Wisp's Haste Mote at 596% Strength (+179% fire rate); d3 = three times the default crowd density
  "중재 위습": [2, Object.assign({ haste: 1.79 }, A)], "중재 위습 밀집": [2, Object.assign({ haste: 1.79, dens: 3 }, A)], "중재 다른 프레임": [1, A], "중재 다른 프레임 밀집": [1, Object.assign({ dens: 3 }, A)],
  "강철 위습": [1, Object.assign({ haste: 1.79 }, S)], "강철 다른 프레임": [1, S], "강철 다른 프레임 밀집": [1, Object.assign({ dens: 3 }, S)], "보스 위습": [1, Object.assign({ haste: 1.79, boss: 1 }, S)] };
const mk = (sc, more) => { const o = opts(Object.assign({}, sc, more)); if (sc.boss) { o.scenario = "boss"; o.tier = "boss"; o.targets = M.E.targetsFor(o); } if (more) for (const k of ["blastKillShot", "hits", "blastPellet", "spill"]) if (more[k] != null) o[k] = more[k]; return o; };
const OS = Object.fromEntries(Object.entries(SET).map(([k, [w, sc]]) => [k, [w, mk(sc, process.env.NOBK ? { blastKillShot: false } : process.env.SPILL ? { spill: true } : process.env.ALLBL ? { blastPellet: false } : undefined)]]));
// v2.45: what the rockets left after the lethal one do is not on the wiki, and the answer hangs on it (0.64x or 2x the Mausolon). The Arbucep's mods and riven
// are therefore chosen on the geometric mean of the two ends: all six on one enemy (the rest wasted) and the rest flying on to the next enemies (o.spill).
const OS2 = Object.fromEntries(Object.entries(SET).map(([k, [w, sc]]) => [k, [w, mk(sc, { spill: true })]])), BOTH = !process.env.ONE && !process.env.NOBK && !process.env.SPILL && !process.env.ALLBL;
const WT = Object.values(SET).reduce((s, x) => s + x[0], 0);
// Mausolon's charged shot (wiki: a gauge filled by 5 primary-fire kills, no ammo, 0.5 shots/s): per faction and level the faster of the primary
// alone and the cycle 5 primary kills + one charged shot (2 s). Bosses: no kills, no gauge.
function charged(ids, o, arc, od) {
  const a = ev(W.maus, ids, o, arc, od); if (o.scenario !== "crowd") return a.score; const b = ev(W.alt, ids, o, arc, od); let l = 0, n = 0;
  for (const f in a.perF) for (const L of [null, "hi", "top"]) { const x = L ? a.perF[f][L] : a.perF[f], y = L ? b.perF[f][L] : b.perF[f], kp = L ? x.kps : a.perF[f].kpsLo, ka = (L ? y.kps : b.perF[f].kpsLo) * 2; l += Math.log(Math.max(kp, (5 + ka) / (5 / kp + 2))); n++; }
  return Math.exp(l / n);
}
function score(w, ids, arc, os = OS) {   // the same element order everywhere
  const els = ["heat", "cold", "elec", "tox"].filter((e) => ids.some((i) => AM[i].eff[e])), ords = els.length < 3 ? [els] : els.length === 3 ? [[0, 1, 2], [0, 2, 1], [1, 2, 0]].map((p) => p.map((i) => els[i])) : [[0, 1, 2, 3], [0, 2, 1, 3], [0, 3, 1, 2]].map((p) => p.map((i) => els[i]));
  let b = null; for (const od of ords) { let l = 0; const per = {}; for (const k in os) { let s = w === W.maus && !process.env.NOALT ? charged(ids, os[k][1], arc, od) : ev(w, ids, os[k][1], arc, od).score; if (BOTH && os === OS && w === W.arb && !SET[k][1].boss) s = Math.sqrt(s * ev(w, ids, OS2[k][1], arc, od).score); per[k] = s; l += os[k][0] * Math.log(Math.max(1e-9, s)); } const v = Math.exp(l / WT); if (!b || v > b.v) b = { v, per, od }; } return b;
}
function climb(w, start, arc, pool) { let cur = start.slice(), s = score(w, cur, arc).v;
  for (;;) { let b = null; for (let i = 0; i < 8; i++) for (const c of pool) { if (cur.includes(c)) continue; const t = cur.slice(); t[i] = c; if (!okG(t)) continue; const v = score(w, t, arc).v; if (v > s * 1.00001 && (!b || v > b.v)) b = { t, v }; } if (!b) return { ids: cur, s }; cur = b.t; s = b.v; } }
module.exports = Object.assign({ SET, OS, WT, mk, score, mclimb: climb }, M);
if (require.main === module) { const [, , wk, p, s] = process.argv, arc = arcane(p, s), pool = Object.keys(AM).filter((x) => x !== (wk === "maus" ? "sabot" : "qd")), out = [];
  for (const st of wk === "arb" ? [["prb", "pdr", "at", "hb", "qr", "pde", "pcr", "hys"], ["pdr", "at", "hb", "qr", "pde", "pvc", "ccas", "peb"]] : [["pdr", "prb", "pde", "hb", "at", "ppm", "pcr", "ccas"], ["pdr", "cf", "hb", "peb", "at", "pvc", "pcr", "ps"]]) out.push(climb(W[wk], st, arc, pool));
  out.sort((a, b) => b.s - a.s); const x = out[0], r = score(W[wk], x.ids, arc); console.log(x.s.toFixed(3), wk, ARC[arc].ko, "|", x.ids.join(","), "|", x.ids.map((i) => AM[i].ko).join(" · "), "|", r.od.join(">"), "|", Object.entries(r.per).map(([k, v]) => k + " " + v.toFixed(2)).join(", ")); }
