// node sweep.js cond : around the Flare build, every single swap; and the listed whole builds. cond = p150|p400|s150|s400
const { chromium } = require("playwright"); const path = require("path");
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  const S = { w: "noctua", a: 0, f: { rivmode: "none" }, ab: [], abp: {}, mb: ["tenacious_bond", "reinforced_bond"], s: [] };
  const h = Buffer.from(JSON.stringify(S)).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  await p.goto("file://" + path.resolve(process.env.WFREPO, "index.html") + "#s=" + h); await p.waitForFunction(() => window.WF_APP && window.WF_APP.st.weapon && window.WF_APP.st.weapon.id === "noctua");
  const r = await p.evaluate((cond) => { const A = window.WF_APP, E = window.WFEngine, w = A.st.weapon, K = (ko) => { const m = window.WF_MODS.find((x) => x.ko === ko); if (!m) throw new Error(ko); return m; };
    const C = { p150: {}, p400: { level: 400 }, s150: { scenario: "single", killRamp: false }, s400: { scenario: "single", killRamp: false, level: 400 } }[cond];
    const cache = {}; const O = (str, x) => { const k = str + JSON.stringify(x || {}); if (cache[k]) return cache[k]; const o = Object.assign(A.readOpts(), { frameArcs: ["arcane_velocity"], exStr: str }, C, x || {}); o.targets = null; o.targets = E.targetsFor(o); return (cache[k] = o); };
    const ev = (l, arc, str, ord, x) => { const o = O(str, x); A.st.results = { o }; return A.evalBuild(l.map((k) => K(k).id), null, arc, o, null, ord || null); };
    const H = "프라임드 히티드 차지", D = "갈바나이즈드 디퓨젼", G = "프라임드 피스톨 갬빗", g = "피스톨 갬빗", T = "프라임드 타겟 크래커", M = "메임", L = "리썰 토렌트", CF = "코스틱 포튜이티", HS = "호넷 스트라이크", GS = "갈바나이즈드 샷", F = "프로스트바이트", P = "피스톨 페스틸런스";
    const F0 = [H, D, G, T, M, L, CF, HS], out = { b: {}, s: {} }; const base = ev(F0, "cascadia_flare", 3.26).score; const cur = [GS, D, T, g, L, H, F, P], XB = [D, HS, F, P, G, T, L, H], EN = [H, D, "크리핑 불스아이", T, M, L, "마그네틱 마이트", HS], CR = [HS, D, "프라임드 컨벌션", G, T, "패서전 라운즈", L, M];
    const add = (n, x) => { out.b[n] = [x.score / base, x.cc, x.sc, x.frRaw, x.layout && x.layout.coef, Object.values(x.perF).map((q) => +q.ttk.toFixed(2)).join("/"), x.ntypes]; };
    add("지금(인컴버 2랭크=없음 근사, 268%+4종)", ev(cur, null, 2.92, ["heat", "cold", "tox"])); add("지금, 단테만 교체", ev(cur, null, 3.32, ["heat", "cold", "tox"])); add("지금 + 인컴버5 임페13", ev(cur, "secondary_encumber", 3.86, ["heat", "cold", "tox"]));
    add("지금 + 플레어", ev(cur, "cascadia_flare", 3.32, ["heat", "cold", "tox"])); add("지금 순서만 바이+화", ev(cur, null, 3.32, ["cold", "tox", "heat"]));
    add("플레어 1위", ev(F0, "cascadia_flare", 3.26)); add("플레어 1위 + 로크", ev(F0.concat("로크 캔티클"), "cascadia_flare", 3.26)); add("플레어 1위, 일반 갬빗", ev(F0.map((x) => x === G ? g : x), "cascadia_flare", 3.26)); add("플레어 1위, 갬빗→불스아이", ev(F0.map((x) => x === G ? "크리핑 불스아이" : x), "cascadia_flare", 3.26));
    add("1위 모드 + 인컴버5 임페13", ev(F0, "secondary_encumber", 3.86)); add("1위 모드 + 인컴버2(없음 근사)", ev(F0, null, 3.32)); add("1위 모드 + 에너베이트", ev(F0, "secondary_enervate", 3.26)); add("인컴버용 1위", ev(EN, "secondary_encumber", 3.86)); add("플레어 임페13이면", ev(F0, "cascadia_flare", 3.86));
    add("부식(메임) + 인컴버5", ev(CR, "secondary_encumber", 3.86)); add("부식(메임) + 에너베이트", ev(CR, "secondary_enervate", 3.2)); add("벨로시티 없이 플레어", ev(F0, "cascadia_flare", 3.26, null, { frameArcs: [] })); add("스캔 안 된 적 플레어", ev(F0, "cascadia_flare", 3.26, null, { scanned: false }));
    add("플레어 바이+화 상태형", ev([D, HS, F, P, G, T, L, H], "cascadia_flare", 3.26)); add("플레어 1위: 디퓨젼 빼고 스코치", ev(F0.map((x) => x === CF ? "스코치" : x), "cascadia_flare", 3.26));
    const c = A.candidateMods(w, w.attacks[0], { aim: false, cast: false, boss: true }).filter((m) => !F0.includes(m.ko) && !m.exilus && !/^Kinbound/.test(m.en));
    for (let i = 0; i < 8; i++) for (const m of c) { const l = F0.slice(); l[i] = m.ko; const ms = l.map(K); if (ms.some((q, a) => ms.some((r2, d) => d > a && E.clash(q, r2)))) continue; out.s[F0[i] + " → " + m.ko] = ev(l, "cascadia_flare", 3.26).score / base; }
    return out; }, process.argv[2]);
  require("fs").writeFileSync(process.argv[3], JSON.stringify(r)); await b.close();
})();
