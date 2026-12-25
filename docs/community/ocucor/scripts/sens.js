// node sens.js <job.json> : {riv:[[k,v]..]|null, arc, mods:[en|R], tests:["remove","swap","arcs","riven","conds"], alts:[{n,mods,arc?,riv?}]}
// Checks one Ocucor build through the app page: what each slot is worth, best single swaps, arcanes, riven stat triples, other conditions.
const { chromium } = require("playwright"); const path = require("path"), fs = require("fs");
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const S = { w: "ocucor", a: 0, f: { rivmode: "none" }, ab: [], abp: {}, mb: ["tenacious_bond", "reinforced_bond"], s: [] };
  const h = Buffer.from(JSON.stringify(S)).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  await p.goto("file://" + path.resolve(process.env.WFREPO, "index.html") + "#s=" + h); await p.waitForFunction(() => window.WF_APP && window.WF_APP.st.weapon && window.WF_APP.st.weapon.id === "ocucor");
  const r = await p.evaluate((J) => {
    const A = window.WF_APP, E = window.WFEngine, W = window.WF_WEAPONS.find((x) => x.id === "ocucor"); const o0 = A.readOpts(); o0.targets = E.targetsFor(o0); A.st.results = { o: o0 };
    const id = (en) => { if (en === "R") return "__riven"; const m = window.WF_MODS.find((x) => x.en === en || x.id === en) ; if (!m) throw new Error("mod " + en); return m.id; };
    const ko = (i) => i === "__riven" ? "리벤" : (A.MOD_BY_ID[i] || { ko: i }).ko, arcKo = (a) => a ? window.WF_ARCANES[a].ko : "없음";
    const eff = (rv) => rv ? A.parseRiven(rv.map(([k, v]) => ({ k, v, inc: true }))).eff : null;
    const mk = (patch) => { const { tend, ...q } = patch || {}; const oo = Object.assign({}, o0, q); oo.targets = null; oo.targets = E.targetsFor(oo); return oo; };
    const ev = (ids, arc, rv, patch) => { const atk = A.st.weapon.attacks[0], n0 = atk.tendril.n; if (patch && patch.tend != null) atk.tendril.n = Math.max(1e-6, patch.tend); const x = A.evalBuild(ids, null, arc, patch ? mk(patch) : o0, eff(rv)); atk.tendril.n = n0; return x; };
    const sc = (...a) => { const x = ev(...a); return x ? x.score : 0; };
    const ids = J.mods.map(id), arc = J.arc || null, rv = J.riv || null, base = sc(ids, arc, rv), out = { base };
    const conds = { "기본": null, "중첩 유지": { killRamp: false }, "모든 처치가 힘줄": { tendrilAll: true }, "힘줄 2개까지": { tend: 2 }, "힘줄 0": { tend: 0 },
      "그리니어": { factions: ["grineer"] }, "코퍼스": { factions: ["corpus"] }, "인페": { factions: ["infested"] }, "Lv150": { levelSteps: [0, 0, 0] }, "Lv250": { level: 250, levelSteps: [0, 0, 0] }, "Lv400": { level: 400, levelSteps: [0, 0, 0] },
      "본드 없음": { ext: Object.assign({}, o0.ext, { cdFinalAdd: 0, frAdd: 0, gearExt: undefined }) }, "단일 중장갑": { scenario: "single", killRamp: false }, "보스": { scenario: "boss" }, "퍼짐 75%": { irrLos: 0.75 }, "퍼짐 50%": { irrLos: 0.5 }, "퍼짐 25%": { irrLos: 0.25 }, "실드게이트 끔": { shieldGate: false }, "탄약 제한 끔": { ammoLimit: false } };
    const all = [{ n: "이 세팅", mods: J.mods, arc, riv: rv }].concat(J.alts || []);
    if (J.tests.includes("conds")) out.conds = Object.entries(conds).map(([n, c]) => { const v = all.map((q) => sc(q.mods.map(id), q.arc === undefined ? arc : q.arc, q.riv === undefined ? rv : q.riv, c)); return [n, v[0]].concat(v.map((x) => x / v[0])); });
    if (J.tests.includes("detail")) { const x = ev(ids, arc, rv); out.detail = { cc: x.cc, cd: x.cd, sc: x.sc, ms: x.ms, fr: x.frRaw, tend: x.tendril, layout: Object.keys(x.layout.coef), perF: Object.fromEntries(Object.entries(x.perF).map(([f, y]) => [f, [y.clear, y.hi && y.hi.clear, y.top && y.top.clear]])), procs: x.procs, ammo: x.ammo }; }
    if (J.tests.includes("remove")) out.remove = ids.map((x, i) => [ko(x), sc(ids.filter((_, j) => j !== i), arc, x === "__riven" ? null : rv) / base - 1]);
    if (J.tests.includes("arcs")) out.arcs = A.arcAuto(W).map((a) => [arcKo(a), sc(ids, a, rv) / base]).sort((a, b) => b[1] - a[1]);
    if (J.tests.includes("swap")) { const c = A.candidateMods(A.st.weapon, A.st.weapon.attacks[0], { aim: false, cast: false, boss: true }).filter((m) => !ids.includes(m.id) && !m.exilus); const l = [];
      for (const m of c) for (let i = 0; i < ids.length; i++) { if (ids[i] === "__riven") continue; const t = ids.slice(); t[i] = m.id; const ms = t.filter((x) => x !== "__riven").map((x) => A.MOD_BY_ID[x]); if (ms.some((a, j) => ms.some((b2, k) => k > j && E.clash(a, b2)))) continue; l.push([ko(ids[i]) + " → " + m.ko, sc(t, arc, rv) / base]); }
      out.swap = l.sort((a, b) => b[1] - a[1]).slice(0, 14); }
    if (J.tests.includes("riven")) { const keys = J.rivKeys, l = []; for (let a = 0; a < keys.length; a++) for (let b2 = a + 1; b2 < keys.length; b2++) for (let c = b2 + 1; c < keys.length; c++) { const t = [keys[a], keys[b2], keys[c]]; if (t.filter((x) => ["viralm", "corrm", "magm", "radm", "gasm", "blastm", "ammoeff"].includes(x[0])).length > 1) continue; l.push([t.map((x) => x[0]).join("+"), sc(ids, arc, t) / base]); } out.riven = l.sort((a, b) => b[1] - a[1]).slice(0, 20); }
    return out; }, JSON.parse(fs.readFileSync(process.argv[2], "utf8")));
  for (const k in r) { console.log("## " + k); if (Array.isArray(r[k])) for (const x of r[k]) console.log(x.map((v) => typeof v === "number" ? v.toFixed(3) : v).join(" | ")); else console.log(JSON.stringify(r[k])); } if (errs.length) console.log("ERR", errs); await b.close();
})();
