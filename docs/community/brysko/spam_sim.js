// Corecracker alt-fire spam with Arcane Pistoleer (2026-12-22): average shots/s over a long fight.
// Measured in video raf5F5-LSiw: while Infinite Ammo is up the magazine freezes at the rounds left (n) and every pull fires n rounds;
// n = 6, fire rate x1.6: 6 shots every 0.50 s (energy counter, 3.75 per shot) = shots 0.0667 s apart, 0.167 s between pulls.
// At 0 rounds the buff still lets one round out per pull (the video author: "fires, but slower").
// q = chance that one shot ends in a proc (video: 2, 0, 3, 5, 6 shots before the buff came up, mean 3.2 at rank 5 -> q about 0.25-0.3).
const period = (n, f) => n < 1 ? 0.267 / f : ((n - 1) * 0.1067 + 0.267) / f;
function sim(M, R, f, q, dur = 12, T = 200000, seed = 1) {
  let s = seed; const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  let t = 0, n = M, shots = 0, up = 0, rel = 0;
  while (t < T) {
    let proc = false;
    if (n > 0) { const dt = period(n, f) / n; while (n > 0) { n--; shots++; t += dt; if (rnd() < q) { proc = true; break; } } }
    if (proc) { const r = Math.max(1, n) / period(n, f); shots += r * dur; t += dur; up += dur; if (n < 1) { t += R; rel += R; n = M; } }
    else if (n < 1) { t += R; rel += R; n = M; }
  }
  return { rate: shots / t, up: up / t, rel: rel / t };
}
module.exports = { sim };
if (require.main === module) {
  for (const f of [1.6, 2.2, 2.5, 3.1]) for (const [M, R, nm] of [[8, 2, "8"], [8, 1.064, "8+PQuickdraw"], [12, 2, "12"], [12, 1.064, "12+PQuickdraw"]])
    console.log("fr x" + f, nm.padEnd(14), [0.1, 0.2, 0.3, 0.5].map((q) => { const r = sim(M, R, f, q); return `q${q}: ${r.rate.toFixed(1)}/s up ${(r.up * 100).toFixed(0)}%`; }).join(" | "));
}
