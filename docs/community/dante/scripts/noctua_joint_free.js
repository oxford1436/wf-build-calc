// node joint.js arcane strengthNoctua strength4 seedIndex : best 8 mods for five situations at once (geometric mean), seated on the user's polarities
// with Khra Canticle (7) in the exilus slot, at most 1 new forma, 60 capacity. Pageflight on for packs that survive and for single targets.
const { chromium } = require("playwright"); const path = require("path");
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  const S = { w: "noctua", a: 0, f: { rivmode: "none" }, ab: [], abp: {}, mb: ["tenacious_bond", "reinforced_bond"], s: [] };
  const h = Buffer.from(JSON.stringify(S)).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  await p.goto("file://" + path.resolve(process.env.PFPAGE) + "#s=" + h); await p.waitForFunction(() => window.WF_APP && window.WF_APP.st.weapon && window.WF_APP.st.weapon.id === "noctua");
  const r = await p.evaluate(([arc, s1, s4, si]) => { const t0 = performance.now(), A = window.WF_APP, E = window.WFEngine, w = A.st.weapon, K = (ko) => { const m = window.WF_MODS.find((x) => x.ko === ko); if (!m) throw new Error(ko); return m; };
    const pf = 1 + 0.5 * s4, sg = { scenario: "single", killRamp: false }, C = [{}, { level: 400 }, { level: 400, _pf: pf }, { ...sg, _pf: pf }, { ...sg, level: 400, _pf: pf }, { level: 1000, _pf: pf }, { ...sg, level: 1000, _pf: pf }].map((c) => { const o = Object.assign(A.readOpts(), { frameArcs: ["arcane_velocity"], exStr: s1 }, c); o.targets = null; o.targets = E.targetsFor(o); return o; });
    const memo = {}; const ev = (l) => { const k = l.map((m) => m.id).sort().join(); if (memo[k]) return memo[k]; const v = C.map((o) => { A.st.results = { o }; return A.evalBuild(l.map((m) => m.id), null, arc, o, null).score; }); return (memo[k] = { v, g: Math.exp(v.reduce((x, y) => x + Math.log(y), 0) / v.length) }); };
    const POL = ["vazarin", "madurai", "*", "naramon", "madurai", "naramon", "madurai", "madurai"], cost = (m, q) => !q ? m.drain : q === "*" || q === m.pol ? Math.ceil(m.drain / 2) : Math.round(m.drain * 1.25);
    const seat = (ms, pol) => { let dp = new Float64Array(256).fill(1e9); dp[0] = 0; for (let i = 0; i < 8; i++) { const nd = new Float64Array(256).fill(1e9); for (let q = 0; q < 256; q++) if (dp[q] < 1e9) for (let s = 0; s < 8; s++) if (!(q >> s & 1)) { const c = dp[q] + cost(ms[i], pol[s]), n = q | 1 << s; if (c < nd[n]) nd[n] = c; } dp = nd; } return dp[255]; };
    const cap = (ms) => { const c = ms.reduce((x, m) => x + Math.ceil(m.drain / 2), 0) + 4; return [c <= 60 ? 0 : 9, c]; };
    const H = "프라임드 히티드 차지", D = "갈바나이즈드 디퓨젼", G = "프라임드 피스톨 갬빗", T = "프라임드 타겟 크래커", M = "메임", L = "리썰 토렌트", CF = "코스틱 포튜이티", HS = "호넷 스트라이크", F = "프로스트바이트", P = "피스톨 페스틸런스", AN = "아네믹 어질리티", SC = "스코치", EL = "피스톨 엘리멘탈리스트", CO = "프라임드 컨벌션";
    const seeds = [[CF, D, T, "크리핑 불스아이", L, H, F, P], [HS, D, T, G, L, H, F, P], [CO, HS, D, T, G, L, M, P], [H, D, G, T, M, L, CF, HS], [D, HS, F, P, T, CF, L, AN], [HS, D, F, CO, T, EL, SC, L], [D, HS, P, F, G, L, T, CF]]; let cur = seeds[si].map(K), best = ev(cur);
    const pool = A.candidateMods(w, w.attacks[0], { aim: false, cast: false, boss: true }).filter((m) => !m.exilus && !/^Kinbound/.test(m.en)); const okc = (ms) => !ms.some((q, a) => ms.some((z, d) => d > a && (q === z || E.clash(q, z))));
    if (cap(cur)[0] > 1) best = { v: [], g: 0 }; const log = [];
    for (let it = 0; it < 12 && performance.now() - t0 < 50000; it++) { let nb = null; const cand = []; for (let i = 0; i < 8; i++) for (const m of pool) { const l = cur.slice(); l[i] = m; if (!okc(l)) continue; const x = ev(l); if (x.g > best.g * 1.0005) cand.push([x, l]); } cand.sort((x, y) => y[0].g - x[0].g); for (const [x, l] of cand) if (cap(l)[0] <= 1) { nb = [x, l]; break; } if (!nb) { log.push("local optimum"); break; } [best, cur] = nb; }
    const top = Object.entries(memo).sort((x, y) => y[1].g - x[1].g).map(([k, x]) => [k.split(",").map((i) => A.MOD_BY_ID[i]), x]).filter(([l]) => cap(l)[0] <= 1).slice(0, 3);
    return { n: Object.keys(memo).length, s: (performance.now() - t0) / 1000, log, top: top.map(([l, x]) => [x.g, x.v.map((q) => +q.toFixed(2)), l.map((m) => m.ko).join(", "), cap(l)]) }; }, [process.argv[2] === "none" ? null : process.argv[2], +process.argv[3], +process.argv[4], +process.argv[5]]);
  for (const t of r.top) console.log([process.argv[2], "s" + process.argv[5], t[0].toFixed(3), JSON.stringify(t[1]), t[2], JSON.stringify(t[3])].join(" | ")); console.log("   ", r.n, r.s.toFixed(0) + "s", r.log.join()); await b.close();
})();
