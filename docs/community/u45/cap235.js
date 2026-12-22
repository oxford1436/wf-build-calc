// 2026-12-22: capacity / Forma of the builds in the Update 45 sheet — node cap235.js '[{"n":"…","w":"laetum","mods":["EN",…,"Riven"],"ex":"EN","rivPol":"madurai"}]'
const p = require("playwright"); const repo = process.env.WFREPO || "/home/claude/wf-build-calc";
(async () => { const b = await p.chromium.launch(); const pg = await b.newPage(); await pg.goto("file://" + repo + "/index.html"); await pg.waitForFunction(() => window.WF_APP && window.WF_WEAPONS);
  const r = await pg.evaluate((L) => { const A = window.WF_APP, E = window.WFEngine; return L.map((x) => { const w = window.WF_WEAPONS.find((y) => y.id === x.w); const f = (n) => /^riven$/i.test(n) ? { id: "__riven", ko: "리벤", pol: x.rivPol || "madurai", drain: 18, eff: {} } : window.WF_MODS.find((m) => m.en === n) || { id: "?" + n };
    const mods = x.mods.map(f), ex = x.ex ? f(x.ex) : null; let pl; try { pl = E.capacityPlan(w, ex ? mods.concat([Object.assign({}, ex, { exilus: true })]) : mods, x.fmax); } catch (e) { pl = { err: e.message }; }
    return { n: x.n, pol: w.pol, xpol: w.xpol, mods: mods.map((m) => (m.ko || m.id) + "/" + (m.pol || "?") + m.drain).join(" · "), ex: ex && ex.ko + "/" + ex.pol + ex.drain, plan: pl }; }); }, JSON.parse(process.argv[2]));
  for (const x of r) console.log(JSON.stringify(x)); await b.close(); })();
