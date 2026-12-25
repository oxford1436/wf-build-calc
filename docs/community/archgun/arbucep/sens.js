// how the answer moves with the unknowns: node sens.js builds.json   {name: {w, a: [primary, secondary], ids}} — first = 100
const X = require("./final.js").X, { W, AM, ARC, arcane, SET, WT, mk, score } = X, B = JSON.parse(require("fs").readFileSync(process.argv[2], "utf8"));
const clone = (w, f) => { const c = JSON.parse(JSON.stringify(w)); f(c.attacks[0]); c.attacks[0].parts.forEach(f); return c; };
// rockets spread over six enemies instead of one (homing rule not on the wiki): each enemy takes one rocket a shot
const split = clone(W.arb, (p) => { p.pellets = 1; p.ammoCost = 6; });
const V = {
  "기본": {}, "폭발 상태이상 연쇄가 막타에는 없음": { o: { blastKillShot: false } }, "죽은 뒤 맞은 로켓의 폭발도 셈 (v2.44까지)": { o: { blastPellet: false } }, "남은 로켓이 다음 적에게": { o: { spill: true } }, "한 발에 탄약 1발": { arb: clone(W.arb, (p) => { p.ammoCost = 1; }) },
  "로켓 6발이 서로 다른 적에게": { arb: split, hits: 6 }, "헤이스트 +249%": { sc: (s) => s.haste ? { haste: 2.49 } : {} }, "터네이셔스 본드": { sc: () => ({ bond: 1 }) },
  "조준·탄 비행 0.4초": { o: { tAcq: 0.4 } }, "머솔론 헤드샷 30%": { sc: (s, w) => w === "maus" ? { hs: 0.3 } : {} }, "최대 에너지 600": { sc: () => ({ energy: 600 }) },
};
const rows = {}, per0 = {}, perV = {};
for (const v in V) { const d = V[v]; for (const n in B) { const b = B[n], os = Object.fromEntries(Object.entries(SET).map(([k, [w, sc]]) => { const o = mk(Object.assign({}, sc, d.sc ? d.sc(sc, b.w) : {}), d.o || {}); if (d.hits && b.w === "arb" && !sc.boss) o.hits = { "한 발 전체": Math.min(6, o.crowdN) }; return [k, [w, o]]; }));
  const wp = b.w === "arb" && d.arb ? d.arb : W[b.w], r = score(wp, b.ids, arcane(...b.a), os);
  // a lone boss takes all six rockets
  if (d.hits && b.w === "arb") for (const k in SET) if (SET[k][1].boss) { const one = score(W.arb, b.ids, arcane(...b.a), os).per[k]; r.v *= Math.pow(one / r.per[k], SET[k][0] / Object.values(SET).reduce((x, y) => x + y[0], 0)); r.per[k] = one; }
   (rows[v] = rows[v] || {})[n] = r.v; (perV[v] = perV[v] || {})[n] = r; if (v === "기본") per0[n] = r; } }
const N = Object.keys(B); console.log("세팅: " + N.map((n, i) => i + "=" + n).join(" | "));
for (const v in rows) console.log(v.padEnd(26), N.map((n) => (100 * rows[v][n] / rows[v][N[0]]).toFixed(0).padStart(6)).join(""), "| 기본 대비", N.map((n) => (rows[v][n] / rows["기본"][n]).toFixed(2)).join(" "));
// the three rocket rules, condition by condition (first build = 100)
for (const v of ["남은 로켓이 다음 적에게", "로켓 6발이 서로 다른 적에게"]) { console.log("조건별 — " + v); for (const k in SET) console.log(k.padEnd(18), N.map((n) => (100 * perV[v][n].per[k] / per0[N[0]].per[k]).toFixed(0).padStart(6)).join("")); }
console.log("조건별 (처치 속도)"); for (const k in SET) console.log(k.padEnd(18), N.map((n) => (100 * per0[n].per[k] / per0[N[0]].per[k]).toFixed(0).padStart(6)).join("")); N.forEach((n) => console.log(n, per0[n].v.toFixed(3), per0[n].od.join(">")));
