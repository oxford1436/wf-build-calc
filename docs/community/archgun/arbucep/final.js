// final comparison, ammunition and one-mod swaps: node final.js cmp | swap <arb|maus> [part parts]
const X = require("./multi.js"), { W, AM, ARC, arcane, ev, okG, SET, OS, WT, score } = X;
const add = (id, ko, eff, group) => { AM[id] = Object.assign({}, AM.hb, { id, ko, en: id, eff, group }); };   // rank 5 non-Primed versions (game data Mods.json)
add("rb", "루비도-라인드 배럴", { dmg: 1.0 }, "dmg"); add("dr", "듀얼 라운즈", { ms: 0.6 }, "ms"); add("pm", "폴라 매거진", { cold: 1.2 }, "cold"); add("eb", "일렉트리파이드 배럴", { elec: 1.2 }, "elec");
add("cr", "컴버스쳔 라운즈", { heat: 1.2 }, "heat"); add("vc", "베노머스 클립", { tox: 1.2 }, "tox"); add("de", "데들리 이피션시", {}, "de"); Object.assign(AM.de, { de: 1.2, t: 9 });
const B = {
  "아르뷰셉": ["arb", ["primary_compression", "secondary_enervate"], "prb,pdr,at,hb,qr,pde,pcr,hys"], "아르뷰셉 머시리스": ["arb", ["primary_merciless", "secondary_enervate"], "prb,pdr,at,hb,qr,pde,pcr,hys"],
  "머솔론 최강": ["maus", ["primary_overcharge", "cascadia_flare"], "pdr,mc,cf,hb,at,ppm,pcr,pvc"], "머솔론 오버차지·에너베이트": ["maus", ["primary_overcharge", "secondary_enervate"], "pdr,prb,pde,hb,at,ppm,mc,pvc"], "머솔론 지금": ["maus", ["primary_overcharge", "secondary_enervate"], "pdr,mc,hb,pm,at,eb,pcr,prb"] };
module.exports = { B, X };
if (require.main === module && process.argv[2] === "cmp") {
  const N = Object.keys(B), r = N.map((n) => score(W[B[n][0]], B[n][2].split(","), arcane(...B[n][1]))); N.forEach((n, i) => console.log(i, n, r[i].v.toFixed(3), r[i].od.join(">")));
  console.log("전체".padEnd(16), r.map((x) => (x.v / r[2].v).toFixed(2).padStart(6)).join("")); for (const k in SET) console.log(k.padEnd(16), r.map((x) => (x.per[k] / r[2].per[k]).toFixed(2).padStart(6)).join(""), "| 초당 처치", r.map((x) => x.per[k].toFixed(2)).join(" "));
  // ammunition: rounds a second of steady fire, and what one full reserve kills (wiki ammo max: Arbucep 540; Mausolon see README)
  for (const k of ["중재 위습", "중재 다른 프레임", "강철 위습"]) N.forEach((n, i) => { const [w, a, l] = B[n], x = ev(W[w], l.split(","), OS[k][1], arcane(...a), r[i].od), at = W[w].attacks[0]; console.log(k, n, "발사/s", x.rate && x.rate.toFixed(2), "탄약", JSON.stringify(x.ammo || null), "치명타", x.cc && x.cc.toFixed(2), "Keff", Object.values(x.perF)[0].Keff.toFixed(2)); });
}
if (require.main === module && process.argv[2] === "swap") {
  const [, , , wk, pt, ps] = process.argv, n = wk === "arb" ? "아르뷰셉" : "머솔론 최강", [w, a, l] = B[n], ids = l.split(","), arc = arcane(...a), base = score(W[w], ids, arc);
  const two = (r) => { let c = 0, cw = 0; for (const k in SET) if (!SET[k][1].boss) { c += SET[k][0] * Math.log(r.per[k] / base.per[k]); cw += SET[k][0]; } return [100 * Math.exp(c / cw), 100 * r.per["보스 위습"] / base.per["보스 위습"]]; };
  const show = (t, r) => { const x = two(r); console.log(t, "|", x[0].toFixed(0), "|", x[1].toFixed(0), "| 전체", (100 * r.v / base.v).toFixed(1)); };
  const pool = Object.keys(AM).filter((i) => !ids.includes(i) && i !== (wk === "maus" ? "sabot" : "qd"));
  ids.forEach((id, i) => { if (ps && i % +ps !== +pt) return; const L = []; for (const c of pool) { const t = ids.slice(); t[i] = c; if (okG(t)) L.push([c, score(W[w], t, arc)]); } L.sort((p, q) => q[1].v - p[1].v); for (const [c, r] of L.slice(0, 2).concat(L.slice(2).filter(([c]) => AM[c].group && AM[c].group === AM[id].group))) show(AM[id].ko + " -> " + AM[c].ko, r); });
  if (!+pt) for (const [p, s] of [["primary_merciless", a[1]], ["primary_overcharge", a[1]], ["primary_blight", a[1]], ["primary_plated_round", a[1]], ["primary_frostbite", a[1]], ["primary_crux", a[1]], [a[0], "secondary_merciless"], [a[0], "secondary_deadhead"], [a[0], "secondary_enervate"], [a[0], "cascadia_flare"], [a[0], "secondary_encumber"], ["primary_compression", "secondary_enervate"], ["primary_merciless", "secondary_enervate"]]) { try { const x = arcane(p, s); if (x && x !== arc) show("아케인 " + ARC[x].ko, score(W[w], ids, x)); } catch (e) { console.log("skip", p, s, e.message); } }
}
