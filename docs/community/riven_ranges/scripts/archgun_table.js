// Kuva Grattler / Mausolon on the Bonewidow, Profit-Taker legs and body: riven tables with the recorded model (../../archgun/kg_riven.js). node archgun_table.js kg|maus
const path = require("path"), fs = require("fs"), A = path.join(__dirname, "../../archgun"); process.chdir(A);
const RV = require(A + "/kg_riven.js"), { MODS } = require(A + "/opt.js"), R2 = require(A + "/run2.js"), D = require("../../../../data/riven_stats.json");
const which = process.argv[2], opt = RV.B, best = which === "kg" ? RV.kgBest : RV.mBest, CI = D.cls.indexOf("archgun");
const K = { dmg: "dmg", ms: "ms", fr: "fr", cc: "cc", cd: "cd", cold: "cold", elec: "elec", heat: "heat", tox: "tox", fac_c: "fac", punct: "punct", mag: "magp", reload: "rl", magm: "smag" };
const val = (k, form, side, w) => D.stats[k].base[CI] / 100 * D.disposition * D.form[form][side] * w;
function setR(list) {   // [[key, value]]
  const m = { ko: "리벤" }; let fac = 1; const els = [];
  for (const [k, v] of list) { const a = K[k]; if (!a) continue; if (["cold", "elec", "heat", "tox"].includes(a)) els.push([a, v]); else if (a === "fac") fac += v; else if (a === "punct") m.ips = { punct: v }; else if (a === "smag") m.pre = { mag: v }; else m[a] = v; }
  m._els = els; RV.setRiv(m); return fac;
}
const T = which === "kg" ? ["dmg", "cd", "fac_c"] : (process.argv[3] || "dmg,cd,fac_c").split(",");
const base0 = { kg: ["prb", "pdr", "mc", "at", "hb", "ppm", "peb"], maus: ["pdr", "mc", "hb", "ppm", "at", "peb", "prb"] }[which];
const mk = (ks, form = "3+1", w = 1.1) => ks.map((k) => [k, val(k, form, "pos", w)]);
function score(slots, riv) { let s = slots.slice(), fac = 1; delete MODS.riv; delete MODS.riv2; if (riv) { fac = setR(riv); s = s.concat(MODS.riv2 ? ["riv", "riv2"] : ["riv"]); } const r = best(s, opt); return r ? [r.s * fac, r.r.r12.dps * fac, r.r.r34.dps * fac] : [0, 0, 0]; }
let B = base0;
if (which === "maus") {   // refit the 7 mods for this riven
  const st = [["pdr", "mc", "hb", "ppm", "at", "peb", "pcr", "prb"]]; const res = RV.rivenSearch("maus", st, opt, 8);
  console.log(res.slice(0, 5).map((x) => x.c.attrs.join("+") + " " + x.s.toFixed(0) + " " + x.best.ids.join(",")).join("\n"));
  const b = res.find((x) => x.c.attrs.length === 3); B = b.best.ids.filter((x) => !/^riv/.test(x)); T.splice(0, 3, ...b.c.attrs.map((a) => Object.keys(K).find((k) => K[k] === a)));
}
const b0 = score(B, mk(T)), rel = (x) => ({ r: +(100 * x[0] / b0[0]).toFixed(1), per: [Math.round(100 * x[1] / b0[1]), Math.round(100 * x[2] / b0[2])] });
const out = { key: which, w: which === "kg" ? "쿠바 그라틀러" : "머솔론", cls: "archgun", riv: T, mods: B.map((i) => MODS[i].ko), scen: ["1·2페이즈", "3·4페이즈"] };
out.low = rel(score(B, mk(T, "3+1", 0.9))).r; out.mid = rel(score(B, mk(T, "3+1", 1))).r;
out.alts = T.map((k) => { const rest = T.filter((x) => x !== k); return { k, low: rel(score(B, mk(rest).concat(mk([k], "3+1", 0.9)))).r, none: rel(score(B, mk(rest))).r, alts: Object.keys(K).filter((x) => !T.includes(x)).map((x) => ({ k: x, ...rel(score(B, mk(rest.concat([x])))) })).sort((a, b) => b.r - a.r) }; });
out.two = T.map((k) => { const t = T.filter((x) => x !== k); return { t, ...rel(score(B, mk(t, "2+1"))) }; }).sort((a, b) => b.r - a.r);
out.neg = [...["dmg", "ms", "cc", "cd", "fr", "reload", "mag", "punct", "fac_c"].filter((k) => !T.includes(k)).map((k) => ({ k, ...rel(score(B, mk(T).concat([[k, -val(k, "3+1", "neg", 1.1)]]))) })), ...["sc", "dur", "impact", "slash", "fac_g", "fac_i", "x_ammo", "x_zoom", "x_recoil"].map((k) => ({ k, r: 100, per: [100, 100] }))].sort((a, b) => b.r - a.r);
const pool = Object.keys(MODS).filter((x) => !/^riv/.test(x)), okG = (s) => { const g = {}; for (const i of s) { const x = MODS[i].grp; if (x) { if (g[x]) return false; g[x] = 1; } } return true; };
const subs = (rest, riv) => pool.filter((x) => !B.includes(x)).map((x) => rest.concat([x])).filter(okG).map((s) => ({ ko: MODS[s[s.length - 1]].ko, ...rel(score(s, riv)) })).sort((a, b) => b.r - a.r).slice(0, 5);
out.slots = B.map((m) => { const rest = B.filter((x) => x !== m); return { slot: MODS[m].ko, drop: rel(score(rest, mk(T))).r, best: subs(rest, mk(T)) }; });
out.noRiven = subs(B, null);
fs.writeFileSync(path.join(__dirname, "../out/" + which + ".json"), JSON.stringify(out, null, 1));
const ko = (k) => D.stats[k].ko; console.log(which, T.map(ko).join("+"), "low", out.low, "mid", out.mid, "| 2+1", out.two.map((x) => x.t.map(ko).join("+") + " " + x.r).join(" / "));
for (const a of out.alts) console.log(" ", ko(a.k), "low", a.low, "none", a.none, a.alts.slice(0, 5).map((x) => ko(x.k) + " " + x.r).join(" / "));
console.log("  neg", out.neg.map((x) => ko(x.k) + " " + x.r).join(" / ")); for (const s of out.slots) console.log(" ", s.slot, s.drop, s.best.slice(0, 3).map((x) => x.ko + " " + x.r + "[" + x.per + "]").join(" / ")); console.log("  no riven", out.noRiven.map((x) => x.ko + " " + x.r).join(" / "));
