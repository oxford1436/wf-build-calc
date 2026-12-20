const p = require("playwright"); const repo = "/home/claude/wf-build-calc";
(async () => { const b = await p.chromium.launch(); const pg = await b.newPage(); await pg.goto("file://" + repo + "/index.html"); await pg.waitForFunction(() => window.WF_APP && window.WF_WEAPONS);
  const r = await pg.evaluate((builds) => { const A = window.WF_APP, E = window.WFEngine; const w = window.WF_WEAPONS.find((x) => x.id === "kuva_tonkor");
    return builds.map((ids) => { const mods = ids.map((id) => id === "__riven" ? { id: "__riven", eff: {} } : A.MOD_BY_ID[id]); const pl = E.capacityPlan(w, mods, null);
      return { ids: ids.map((id) => id === "__riven" ? "리벤" : A.MOD_BY_ID[id].ko + "(" + A.MOD_BY_ID[id].pol + " " + A.MOD_BY_ID[id].drain + ")"), drain: pl.drain, cap: pl.cap, forma: pl.forma, pols: pl.formaPols, fits: pl.fits }; }); },
    JSON.parse(process.argv[2]));
  console.log(JSON.stringify(r, null, 1)); await b.close(); })();
