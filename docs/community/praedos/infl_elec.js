// Praedos normal attack: best build when the arcane is fixed to Melee Influence (the 2026 community skeleton), greedy one-slot
// swaps from the #1 build under the app's default condition; ratio vs the #1 (Melee Duplicate) in each condition.
const p = require("playwright"); const fs = require("fs"); const repo = "/home/claude/wf-build-calc";
const IDS = ["masters_edge", "galvanized_steel", "primed_pressure_point", "primed_fever_strike", "gladiator_might", "shocking_touch", "berserker_fury", "gladiator_vice", "buzz_kill"];
const EVO = { 2: 1, 3: 2, 4: 1, 5: 1 };
(async () => {
  const b = await p.chromium.launch(); const pg = await b.newPage();
  const S = { w: "praedos", a: 0, evo: EVO, f: { rivmode: "none" }, mb: ["tenacious_bond", "reinforced_bond"], s: [] };
  const h = Buffer.from(JSON.stringify(S), "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  await pg.goto("file://" + repo + "/index.html#s=" + h); await pg.waitForFunction(() => window.WF_APP && window.WF_APP.st.weapon && (window.WF_APP.st.base || window.WF_APP.st.weapon).id === "praedos", null, { timeout: 120000 });
  await pg.waitForTimeout(1500);
  const r = await pg.evaluate(({ IDS }) => {
    const A = window.WF_APP, E = window.WFEngine, st = A.st, w = st.weapon, atk = w.attacks[st.atk];
    const ko = (id) => (A.MOD_BY_ID[id] || { ko: id }).ko;
    const mkO = (x) => { const o = Object.assign(A.readOpts(), x || {}); o.targets = E.targetsFor(o); return o; };
    const C = { def: mkO(), kept: mkO({ killRamp: false }), g: mkO({ factions: ["grineer"] }), c: mkO({ factions: ["corpus"] }), i: mkO({ factions: ["infested"] }), o: mkO({ factions: ["corrupted"] }), boss: mkO({ scenario: "boss" }) };
    const sc = (ids, arc, o) => A.evalBuild(ids, null, arc, o, undefined, null, w).score;
    const ref = Object.fromEntries(Object.keys(C).map((k) => [k, sc(IDS, "melee_duplicate", C[k])]));
    const clash = (a, b) => a && b && a !== b && ((a.group && b.group && a.group === b.group) || (a.excl && b.en && a.excl.includes(b.en)) || (b.excl && a.en && b.excl.includes(a.en)));
    const cands = A.candidateMods(w, atk, {}).filter((m) => !m.exilus && !(m.eff && ["tox", "heat", "cold", "radm", "viralm", "corrm", "gasm", "blastm", "magm"].some((k) => m.eff[k] > 0)));
    const evo3 = (ids) => sc(ids, "melee_influence", C.def);
    let cur = IDS.slice(); cur[3] = "voltaic_strike"; let best = evo3(cur);
    for (let it = 0; it < 8; it++) { let imp = null;
      for (let s = 1; s < cur.length; s++) for (const m of cands) { if (cur.includes(m.id)) continue; const others = cur.filter((_, i) => i !== s).map((id) => A.MOD_BY_ID[id]); if (others.some((o) => clash(m, o))) continue;
        const ids = cur.slice(); ids[s] = m.id; const v = evo3(ids); if (v > best * 1.0001 && (!imp || v > imp.v)) imp = { v, ids }; }
      if (!imp) break; best = imp.v; cur = imp.ids; }
    const x = A.evalBuild(cur, null, "melee_influence", C.def, undefined, null, w);
    return { mods: cur.map(ko), rel: Object.fromEntries(Object.keys(C).map((k) => [k, +(sc(cur, "melee_influence", C[k]) / ref[k]).toFixed(3)])), layout: x.layout ? Object.fromEntries(Object.entries(x.layout.coef).filter(([, v]) => v > 0.005).map(([t, v]) => [t, +v.toFixed(2)])) : null,
      evoAdept: Object.fromEntries(Object.keys(C).map((k) => [k, +ref[k].toFixed(3)])) };
  }, { IDS });
  console.log(JSON.stringify(r, null, 1)); fs.writeFileSync("infl_elec_out.json", JSON.stringify(r, null, 1)); await b.close();
})();
