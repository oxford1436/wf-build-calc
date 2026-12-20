// Xaku Prime helminth choice, weapon side (2026-12-20): the user's recorded builds (u45/jobs) with Xata's Whisper (26% x str extra
// Void hit; x1.5 on enemies hit by The Vast Untime — wiki "vulnerable to Xata's Whisper", engine has no Untime) vs subsumed Roar
// (30% x str, faction-type). str = Xaku's ability strength. Score = the job's weighted scenarios (geometric), vs no Xaku buff.
const p = require("playwright"); const fs = require("fs"); const repo = "/home/claude/wf-build-calc";
const { init } = require("../riven_pick/run.js");
const STR = +(process.env.STR || 2.28);
const jobs = (process.env.JOBS || "laetum,glaxion4,toxo5,burston,ichor,magistar").split(",");
(async () => {
  const b = await p.chromium.launch(); const res = {};
  for (const jn of jobs) {
    const job = JSON.parse(fs.readFileSync("../u45/jobs/" + jn + ".json", "utf8"));
    const pg = await b.newPage(); if (job.patch) await pg.addInitScript(init, job.patch);
    const S = { w: job.w, a: job.a, f: Object.assign({ rivmode: "none" }, job.f || {}), ab: job.ab || [], abp: {}, mb: job.mb || ["tenacious_bond", "reinforced_bond"], s: [] };
    if (job.evo) S.evo = job.evo;
    const h = Buffer.from(JSON.stringify(S), "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    await pg.goto("file://" + repo + "/index.html#s=" + h); await pg.waitForFunction((w) => window.WF_APP && window.WF_APP.st.weapon && (window.WF_APP.st.base || window.WF_APP.st.weapon).id === w, job.w, { timeout: 120000 });
    res[jn] = await pg.evaluate(({ job, STR }) => {
      const A = window.WF_APP, E = window.WFEngine, B = window.WF_BUFFS, st = A.st, w = st.weapon, cls = w.cls === "pistol" ? "pistol" : w.cls;
      const wt = job.weights || { crowd: 1, boss: 1 }, scen = Object.keys(wt), W = scen.reduce((t, s) => t + wt[s], 0);
      const idOf = (n) => /^riven$/i.test(n) ? "__riven" : (window.WF_MODS.find((m) => m.en === n) || { id: "?" + n }).id;
      const ids = job.build.mods.map(idOf), arc = job.build.arcane || null;
      const eff = job.build.rivStats ? A.effFromStats(job.build.rivStats) : job.build.riv ? A.effFromStats(job.build.riv.map((k) => [k, A.rivPlanVal(cls, k, "3+1")])) : undefined;
      const V = { none: {}, xata: { xata: 0.26 * STR }, xataVuln: { xata: 0.26 * STR * 1.5 }, roar: { faction: 0.3 * STR } };
      const out = {};
      for (const [vn, x] of Object.entries(V)) { let lg = 0; const per = {};
        for (const s of scen) { const i = s.indexOf("+"); const sc = i < 0 ? s : s.slice(0, i), extra = i < 0 ? null : s.slice(i + 1);
          const o = Object.assign(A.readOpts(), { scenario: sc, handPenalty: false }, job.o || {}, extra ? JSON.parse(extra) : {}); o.targets = E.targetsFor(o);
          if (o.hpMult) for (const k of ["lo", "hi", "top"]) for (const fa of Object.keys(o.targets[k])) for (const t of Object.values(o.targets[k][fa])) { if (t && t.hp) { t.hp *= o.hpMult; t.sh *= o.hpMult; } }
          o.ext = B.merge([o.ext || {}, x]);
          const r = A.evalBuild(ids, job.val || null, arc, o, eff, job.elemOrder || null, w); per[s] = r.score; lg += wt[s] * Math.log(Math.max(1e-12, r.score)); }
        out[vn] = { geo: Math.exp(lg / W), per }; }
      const rel = {}; for (const vn in out) rel[vn] = { geo: +(out[vn].geo / out.none.geo).toFixed(3), per: Object.fromEntries(Object.entries(out[vn].per).map(([k, v]) => [k, +(v / out.none.per[k]).toFixed(3)])) };
      return { atk: w.attacks[st.atk].name, rel };
    }, { job, STR });
    await pg.close();
  }
  fs.writeFileSync("weap_out_" + STR + ".json", JSON.stringify(res, null, 1));
  for (const jn in res) { const r = res[jn].rel; console.log(jn.padEnd(10), "xata", r.xata.geo, "xata(Untime)", r.xataVuln.geo, "roar", r.roar.geo, "| roar/xata", (r.roar.geo / r.xata.geo).toFixed(3), "roar/xataV", (r.roar.geo / r.xataVuln.geo).toFixed(3)); }
  await b.close();
})();
