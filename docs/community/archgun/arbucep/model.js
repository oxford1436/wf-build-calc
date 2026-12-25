// Arbucep and Mausolon on foot (Archgun Deployer) in the calculator engine (src/engine.js), same crowd model as the app. Usage: see search.js.
// Wiki Arbucep / Mausolon / Primed Deadly Efficiency / Archgun (read 2026-12-25), game data Arch-Gun.json, Mods.json of the same day.
// Arbucep: six homing rockets per trigger pull, each 32 direct + 228 radial (4 m) of its own combined element; crit 10% x2.9, status 34.9%, 1.5/s,
// magazine 36, reload 2.0 s. "Multishot increases weapon damage instead of creating additional projectiles", multiplicative → status rolls stay 6 + 6.
// Game data magazineSize 6 (wiki 36): 36 / 6 = 6 rounds per trigger pull, the same pattern as Ballistica Prime 8 = 32 / 4 and Twin Grakatas 60 = 120 / 2.
const fs = require("fs"), vm = require("vm"), path = require("path"), R = process.env.WFREPO || path.join(__dirname, "../../../..");
globalThis.self = globalThis; globalThis.window = globalThis;
const load = (f, fix) => { let s = fs.readFileSync(path.join(R, f), "utf8"); if (fix) s = fix(s); vm.runInThisContext(s, { filename: f }); };
load("src/mods.js");
// atk.msDmg: multishot multiplies the damage of the six rockets, not their number (Arbucep only; the app's engine has no such weapon)
load("src/engine.js", (s) => { const a = "const fin = (ext.final || 1) *"; if (s.split(a).length !== 2) throw new Error("engine changed: fin"); return s.replace(a, "const fin = (atk.msDmg ? Math.max(0, 1 + a.ms + (ext.msAdd || 0)) : 1) * (ext.final || 1) *")
  // o.spill (sens.js): the rockets left after the lethal one fly on to other enemies — 1 / kf enemies a shot (the rule is not on the wiki; off by default)
  .replace("const pblK = pbl * kf;", "const pblK = pbl * kf; if (o.spill && kf < 1) Keff = Math.min(main.N, Math.max(Keff, 1 / kf));"); });
const E = globalThis.WFEngine, ARC = globalThis.WF_ARCANES;
const six = (x) => Object.fromEntries(["blast", "corr", "gas", "mag", "rad", "viral"].map((k) => [k, x / 6]));
const aB = { cc: 0.1, cd: 2.9, sc: 0.349, fr: 1.5, pellets: 6, mag: 36, reload: 2, ammoCost: 6, ptLock: true, msLock: true, msDmg: true, spread: [0, 0] };
const mB = { cc: 0.3, cd: 2.2, sc: 0.26, fr: 8.33, pellets: 1, mag: 300, reload: 2, spread: [1, 1.5] };
const gun = (id, ko, base, d, r) => ({ id, ko, en: ko, slot: "archgun", cls: "archgun", type: "Arch-Gun", valence: false, pol: ["madurai"], rank: 30,
  attacks: [Object.assign({ name: "한 발 전체", kind: "gun", dmg: d.dmg }, base, { parts: [Object.assign({ name: "직격", kind: "gun" }, base, d), Object.assign({ name: "폭발", kind: "radial", hsMult: 1 }, base, r)] })] });
const W = {
  arb: gun("arbucep", "아르뷰셉", aB, { dmg: six(32) }, { dmg: six(228), radius: 4, rfo: 0 }),
  maus: gun("mausolon", "머솔론", mB, { dmg: { impact: 35, punct: 70, heat: 75 } }, { dmg: { heat: 72 }, radius: 1.8, rfo: 0.2, noMs: true }),
};
// Mausolon charged shot (after 5 primary kills, no ammo): laser 100/400/500 x1.5 in atmosphere = 1500, explosion 4500 heat 8 m (100 → 60%), 0.5/s
W.alt = gun("mausolon_alt", "머솔론 보조 사격", { cc: 0.5, cd: 3.5, sc: 0.5, fr: 0.5, pellets: 1, mag: 0, reload: 0, ammoCost: 0, spread: [0, 0] }, { dmg: { impact: 150, punct: 600, heat: 750 } }, { dmg: { heat: 4500 }, radius: 8, rfo: 0.4 });
const AM = Object.fromEntries([
  ["prb", "프라임드 루비도-라인드 배럴", { dmg: 1.87 }, "dmg", "madurai", 16], ["sabot", "사보트 라운즈", { dmg: 0.6 }, null, "naramon", 15],
  ["pde", "프라임드 데들리 이피션시", {}, "de", "madurai", 14, { de: 2.2, t: 16.5 }],
  ["pdr", "프라임드 듀얼 라운즈", { ms: 1.1 }, "ms", "madurai", 16], ["cb", "컨테인먼트 브리치", { radm: 0.6, ms: 0.3 }, null, "madurai", 7],
  ["mc", "마그네타이즈드 사이클", { magm: 0.6, fr: 0.3 }, null, "madurai", 7], ["at", "오토매틱 트리거", { fr: 0.6 }, null, "madurai", 15],
  ["ps", "패럴락스 스코프", { cc: 1.0 }, null, "naramon", 7], ["hb", "할로우드 불렛", { cd: 0.8 }, null, "madurai", 7], ["cf", "크리티컬 포커스", { cc: 0.6, cd: 0.6 }, null, "madurai", 11, { aim: 1 }],
  ["pcr", "프라임드 컴버스쳔 라운즈", { heat: 1.87 }, "heat", "madurai", 14], ["ppm", "프라임드 폴라 매거진", { cold: 1.87 }, "cold", "vazarin", 14],
  ["pvc", "프라임드 베노머스 클립", { tox: 1.87 }, "tox", "vazarin", 14], ["peb", "프라임드 일렉트리파이드 배럴", { elec: 1.87 }, "elec", "naramon", 14],
  ["mgc", "마그마 체임버", { heat: 0.6, sc: 0.6 }, null, "madurai", 7], ["hys", "하이포써믹 쉘", { cold: 0.6, sc: 0.6 }, null, "madurai", 7],
  ["cbul", "차지드 불릿", { elec: 0.6, sc: 0.6 }, null, "madurai", 7], ["ccas", "컨테미네이션 케이싱", { tox: 0.6, sc: 0.6 }, null, "madurai", 7],
  ["mm", "모디파이드 뮤니션즈", { sc: 0.6 }, null, "vazarin", 9], ["mt", "마크드 타겟", { sc: 1.2 }, null, "naramon", 11, { aim: 1 }],
  ["cbar", "코스틱 바릴레", { corrm: 0.6 }, null, "madurai", 7], ["tau", "센세이트 배럴", { taum: 1.2 }, null, "naramon", 9],
  ["qr", "퀵 리로드", { reload: 1.0 }, null, "naramon", 5], ["me", "매거진 익스텐션", { mag: 0.6 }, null, "naramon", 9],
  ["qd", "퀘이사 드릴", { punct: 1.5 }, null, "naramon", 7],
].map(([id, ko, eff, group, pol, drain, x]) => [id, Object.assign({ id, ko, en: id, compat: ["archgun"], eff, group, pol, drain }, x)]));
// two arcane slots on arch-guns (wiki Archgun: one Primary + one Secondary arcane) → one merged record
function arcane(p, s) {
  const id = p + "+" + s; if (ARC[id]) return id; const a = p ? ARC[p] : {}, b = s ? ARC[s] : {}; if (p && !ARC[p] || s && !ARC[s]) throw new Error(id);
  if (a.procStack && b.procStack) return null;
  const eff = Object.assign({}, a.eff); for (const k in b.eff || {}) eff[k] = (eff[k] || 0) + b.eff[k];
  ARC[id] = Object.assign({}, a, b, { ko: [a.ko, b.ko].filter(Boolean).join(" + "), eff, cond: [].concat(a.cond || [], b.cond || []), manual: false }); return id;
}
const ELS = ["heat", "cold", "elec", "tox"], ORD = (els) => els.length < 3 ? [els] : els.length === 3 ? [[0, 1, 2], [0, 2, 1], [1, 2, 0]].map((p) => p.map((i) => els[i])) : [[0, 1, 2, 3], [0, 2, 1, 3], [0, 3, 1, 2]].map((p) => p.map((i) => els[i]));
function opts(sc) {
  const o = Object.assign(E.defaults(), { hs: 0, aim: !!sc.aim, steel: sc.steel !== false, level: sc.level || 150, maxEnergy: sc.energy || 300, armor: sc.armor || 0 });
  for (const k of ["levelSteps", "factions", "tAcq", "hs", "eximus"]) if (sc[k] != null) o[k] = sc[k];
  if (sc.dens) o.density *= sc.dens; if (sc.crowdN) o.crowdN = sc.crowdN; if (sc.single) { o.scenario = "single"; o.tier = "heavy"; }
  o.ext = { frAdd: sc.haste || 0, cdFinalAdd: sc.bond ? 1.2 : 0, faction: sc.roar || 0 }; o.targets = E.targetsFor(o); return o;
}
function ev(w, ids, o, arc, order) {
  const at = w.attacks[0]; let fr = 1 + (o.ext.frAdd || 0), mg = 1; for (const i of ids) { fr += AM[i].eff.fr || 0; mg += AM[i].eff.mag || 0; }
  const cost = at.ammoCost != null ? at.ammoCost : 1, tMag = cost ? Math.round(at.mag * mg) / cost / (at.fr * fr) : 1e9;
  const mods = ids.filter((i) => o.aim || !AM[i].aim).map((i) => AM[i].de ? Object.assign({}, AM[i], { eff: { dmg: AM[i].de * Math.min(1, AM[i].t / tMag) } }) : AM[i]);
  const els = ELS.filter((e) => mods.some((m) => m.eff[e])); let best = null;
  for (const od of order ? [order] : ORD(els)) { const x = E.evaluate(w, at, mods, Object.assign({}, o, { arcane: arc, elemOrder: od })); if (!best || x.score > best.score) { best = x; best.order = od; } }
  return best;
}
const okG = (ids) => { const g = {}; for (const i of ids) { const x = AM[i].group; if (x) { if (g[x]) return false; g[x] = 1; } } return true; };
// steepest swap search from a start set (all single swaps, then the best pair swap of the two weakest slots is covered by several starts)
function climb(w, start, o, arc, pool) {
  let cur = start.slice(), s = ev(w, cur, o, arc).score;
  for (;;) { let b = null; for (let i = 0; i < 8; i++) for (const c of pool) { if (cur.includes(c)) continue; const t = cur.slice(); t[i] = c; if (!okG(t)) continue; const v = ev(w, t, o, arc).score; if (v > s * 1.00001 && (!b || v > b.v)) b = { t, v }; } if (!b) break; cur = b.t; s = b.v; }
  return { ids: cur, s };
}
module.exports = { E, W, AM, ARC, arcane, opts, ev, climb, okG };
if (require.main === module) { const o = opts({}), t0 = Date.now(); for (const [k, ids] of [["maus", ["pdr", "mc", "hb", "ppm", "at", "peb", "pcr", "prb"]], ["arb", ["pdr", "prb", "at", "hb", "qr", "ccas", "hys", "pcr"]], ["alt", ["pdr", "mc", "hb", "ppm", "at", "peb", "pcr", "prb"]]]) { const x = ev(W[k], ids, o, arcane("primary_merciless", "secondary_enervate")); console.log(k, x.score, x.order, Object.entries(x.perF).map(([f, v]) => f + " " + v.clear.toFixed(2)).join(" ")); } console.log(Date.now() - t0, "ms"); }
