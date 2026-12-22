// 2026-12-22 every Update 45 melee mod in every slot (per-slam damage, same conditions as magistar_focus.js) — originally: Focus Radon vs Focus Energy with the user's riven (Acri-critaata in Primed Pressure Point's slot), per faction (2026-12-17).
const p = require("playwright"); const fs = require("fs"); const repo = process.env.WFREPO || "/home/claude/wf-build-calc";
const src = fs.readFileSync(__dirname + "/../riven_pick/magistar_scan.js", "utf8");
const BUILD = JSON.parse(src.match(/const BUILD = (\[[^\]]*\]);/)[1]);
const F = eval("(" + src.match(/const F = (\{[\s\S]*?\});/)[1] + ")");
const RIV = [["cc", 2.193], ["dmg", 1.907], ["cd", 1.107], ["sc", -0.793]];
(async () => {
  const b = await p.chromium.launch(); const pg = await b.newPage();
  const S = { w: "sancti_magistar", a: 2, evo: { 2: 1, 3: 0, 4: 2 }, f: F, mb: ["nira_hatred", "nira_anguish", "tenacious_bond"], s: [] };
  const h = Buffer.from(JSON.stringify(S), "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  await pg.goto("file://" + repo + "/index.html#s=" + h); await pg.waitForFunction(() => window.WF_APP && window.WF_APP.st.weapon && (window.WF_APP.st.base || window.WF_APP.st.weapon).id === "sancti_magistar", null, { timeout: 120000 });
  await pg.waitForTimeout(1500);
  const r = await pg.evaluate(({ BUILD, RIV }) => {
    const A = window.WF_APP, E = window.WFEngine, st = A.st, MODS = window.WF_MODS;
    const ids = BUILD.map((n) => (MODS.find((m) => m.en === n) || { id: "?" + n }).id); ids[1] = "__riven";
    const alts = [["포커스 에너지", 2, "focus_energy"]]; const cand = MODS.filter((m) => m.u45 && (m.compat || []).includes("melee") && !m.manual);
    ids.forEach((x, i) => { if (i === 1) return; for (const m of cand) if (!ids.includes(m.id) && !ids.some((y, k) => k !== i && k !== 1 && E.clash(m, A.MOD_BY_ID[y]))) alts.push([(A.MOD_BY_ID[x] || { ko: x }).ko + " → " + m.ko, i, m.id]); });
    const riv = A.effFromStats(RIV); const out = {};
    for (const f of ["grineer", "corpus", "infested", "corrupted"]) for (const V of [{ v: "kept", o: { killRamp: false } }, { v: "from0", o: {} }]) {
      const o = Object.assign(A.readOpts(), V.o, { factions: [f] }); o.targets = E.targetsFor(o);
      const m = (a) => { const x = A.evalBuild(a, null, "melee_exposure", o, riv, null, st.weapon); return { d: x.critf * x.perF[f].perShot * x.rate, el: x.perF[f].elems || null }; };
      const a = m(ids); for (const [n, i, id] of alts) { const t = ids.slice(); t[i] = id; (out[n] = out[n] || []).push(+(m(t).d / a.d).toFixed(3)); }
    }
    return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, { geo: +Math.exp(v.reduce((q, x) => q + Math.log(x), 0) / v.length).toFixed(3), v }]).sort((x, y) => y[1].geo - x[1].geo).slice(0, 8));
  }, { BUILD, RIV });
  console.log(JSON.stringify(r, null, 1)); fs.writeFileSync(process.argv[2] || "focus_out.json", JSON.stringify(r, null, 1)); await b.close();
})();
