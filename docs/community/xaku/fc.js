// Xaku Prime: the app's frame calculator (WF_FrameCalc._run) for several concepts (2026-12-20).
const p = require("playwright"); const fs = require("fs"); const repo = "/home/claude/wf-build-calc";
const g = JSON.parse(fs.readFileSync(repo + "/data/guides/xaku.json", "utf8"));
const CFGS = JSON.parse(process.env.CFGS);
(async () => {
  const b = await p.chromium.launch(); const pg = await b.newPage(); const errs = []; pg.on("pageerror", (e) => errs.push(e.message));
  await pg.goto("file://" + repo + "/index.html"); await pg.waitForFunction(() => window.WF_FrameCalc, null, { timeout: 120000 });
  const r = await pg.evaluate(({ g, CFGS }) => {
    const F = window.WF_FrameCalc, out = {};
    const M = Object.fromEntries((window.WF_FRAME_MODS || []).map((m) => [m.id, m]));
    for (const [name, c] of Object.entries(CFGS)) {
      const ui = Object.assign({ frameEn: "Xaku Prime", main: [2, 3, 4], bps: [], min: { str: 0, dur: 0, rng: 0, eff: 0 }, max: { str: 0, dur: 0, rng: 0, eff: 0 },
        dirs: { rng: "high", str: "high", dur: "mid", eff: "mid" }, fixed: [], aura: null, exilus: "auto", arcs: [], crimson: 3, tau: true }, c);
      const res = F._run(g, ui);
      if (!res) { out[name] = null; continue; }
      const pct = (v) => Math.round(v * 1000) / 10;
      out[name] = { mods: ui.fixed.map((id) => M[id] ? M[id].ko : id).concat(res.mods.map((m) => m.ko)), ex: res.ex ? res.ex.ko : null, aura: ui.aura && M[ui.aura] ? M[ui.aura].ko : null,
        crim: { str: res.nStr, dur: res.nDur }, sA: { str: pct(res.sA.str), dur: pct(res.sA.dur), rng: pct(res.sA.rng), eff: pct(res.sA.eff), energy: res.sA.energy },
        cap: res.cap, sc: Math.round(res.sc * 1000) / 1000 };
    }
    return out;
  }, { g, CFGS });
  console.log(JSON.stringify(r, null, 1)); if (errs.length) console.log("ERR", errs.slice(0, 3)); await b.close();
})();
