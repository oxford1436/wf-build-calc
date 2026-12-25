// node fin.js : the final candidates at the strength each warframe arcane gives, 4 conditions; plus capacity and flare stacks
const { chromium } = require("playwright"); const path = require("path");
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  const S = { w: "noctua", a: 0, f: { rivmode: "none" }, ab: [], abp: {}, mb: ["tenacious_bond", "reinforced_bond"], s: [] };
  const h = Buffer.from(JSON.stringify(S)).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  await p.goto("file://" + path.resolve(process.env.WFREPO, "index.html") + "#s=" + h); await p.waitForFunction(() => window.WF_APP && window.WF_APP.st.weapon && window.WF_APP.st.weapon.id === "noctua");
  const r = await p.evaluate(() => { const A = window.WF_APP, E = window.WFEngine, w = A.st.weapon, K = (ko) => window.WF_MODS.find((x) => x.ko === ko);
    const C = [{}, { level: 400 }, { scenario: "single", killRamp: false }, { scenario: "single", killRamp: false, level: 400 }];
    const ev = (l, arc, str, ord, x) => C.map((c) => { const o = Object.assign(A.readOpts(), { frameArcs: ["arcane_velocity"], exStr: str }, c, x || {}); o.targets = null; o.targets = E.targetsFor(o); A.st.results = { o }; return A.evalBuild(l.map((k) => K(k).id), null, arc, o, null, ord || null); });
    const H = "프라임드 히티드 차지", D = "갈바나이즈드 디퓨젼", G = "프라임드 피스톨 갬빗", g = "피스톨 갬빗", T = "프라임드 타겟 크래커", M = "메임", L = "리썰 토렌트", CF = "코스틱 포튜이티", HS = "호넷 스트라이크", GS = "갈바나이즈드 샷", F = "프로스트바이트", P = "피스톨 페스틸런스", CB = "크리핑 불스아이";
    const F0 = [HS, D, T, M, L, H, G, CF], cur = [GS, D, T, g, L, H, F, P]; const out = [];
    const add = (n, x) => out.push([n, x.map((y) => y.score), x[1].cc, x[1].sc, x[1].ms, x[1].frRaw, x[1].layout.coef, x.map((y) => Object.values(y.perF).map((q) => q.ttk.toFixed(2)).join("/")).join("  "), x[3].arcStacks]);
    const RS = "레이저 샷", MM = "마그네틱 마이트", SC = "스코치", rp = (a, b) => F0.map((x) => x === a ? b : x), FL = "cascadia_flare";
    const AR = window.WF_ARCANES; AR.enc2 = Object.assign({}, AR.secondary_encumber, { encumber: 0.12 }); const z = ["heat", "cold", "tox"];
    const imp = (q, ms, fr) => { const per = 1 - Math.pow(1 - q, ms), n = per * fr * 20; return 13 * (1 - Math.pow(12 / 13, n)); }; out.push(["imp", imp(0.12 * 0.875, 3.65, 5.1), imp(0.24 * 0.375, 3.65, 5.1), imp(0.24 * 0.875, 3.65, 5.1)]);
    add("지금 인컴버2 임페3", ev(cur, "enc2", 2.86, z)); add("지금 인컴버2 임페12", ev(cur, "enc2", 3.40, z)); add("지금 인컴버5 임페13", ev(cur, "secondary_encumber", 3.46, z)); add("최종", ev(F0, FL, 3.68)); add("최종 몰트0", ev(F0, FL, 3.08));
    add("최종모드 인컴버5 임페13", ev(F0, "secondary_encumber", 3.86)); add("최종모드 인컴버2 임페12", ev(F0, "enc2", 3.80));
    const pl = E.capacityPlan(w, F0.concat("크라 캔티클").map(K)); return { out, pl, pt: window.WF_MODS.filter((m) => m.compat.includes("pistol") && m.eff && m.eff.pt).map((m) => m.ko) }; });
  console.log(r.out.shift()); const gm = (a) => Math.exp(a.reduce((x, y) => x + Math.log(y), 0) / a.length), ref = r.out[3][1]; for (const x of r.out) { const v = x[1].map((s, i) => s / ref[i]); console.log(x[0].padEnd(26), gm(v).toFixed(3), v.map((q) => q.toFixed(2)).join(" "), "| cc", (x[2] * 100).toFixed(0), "sc", (x[3] * 100).toFixed(1), "ms", x[4].toFixed(2), "fr", x[5].toFixed(2), JSON.stringify(x[6]), "|", x[7]); }
  console.log(JSON.stringify(r.pl).slice(0, 500), r.pt.join(",")); await b.close();
})();
