// two mods changed at once, for the final builds: node pairs.js <arb|maus> <primary> <secondary> <ids> <part> <parts>
const X = require("./multi.js"), { W, AM, arcane, okG, score } = X, [, , wk, p, s, l, pt, ps] = process.argv, arc = arcane(p, s), ids = l.split(","), pool = Object.keys(AM).filter((x) => !ids.includes(x) && x !== (wk === "maus" ? "sabot" : "qd"));
const b0 = score(W[wk], ids, arc).v, t0 = Date.now(); let n = 0, k = 0, best = { v: b0, t: ids }, cut = false;
const J = []; for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) for (let a = 0; a < pool.length; a++) for (let b = a + 1; b < pool.length; b++) J.push([i, j, pool[a], pool[b]]);
for (const [i, j, a, b] of J) { if (n++ % +ps !== +pt) continue; if (Date.now() - t0 > 85000) { cut = true; break; } const t = ids.slice(); t[i] = a; t[j] = b; if (!okG(t)) continue; k++; const v = score(W[wk], t, arc).v; if (v > best.v * 1.00001) best = { v, t }; }
console.log(wk, p, s, "part", pt, "tried", k, "of", J.length, cut ? "CUT" : "done", (100 * best.v / b0).toFixed(2) + "%", best.t.join(","));
