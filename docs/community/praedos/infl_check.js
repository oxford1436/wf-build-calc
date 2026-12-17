// Influence build (robust pick, 2026-12-17): exilus options and every slot's drop/best swap under pooled and separate swing/Tennokai,
// plus o.tennoAdd. Ratios vs the build itself in each condition.
const p = require("playwright"); const fs = require("fs"); const repo = "/home/claude/wf-build-calc";
const BUILD = ["Discipline's Merit", "Weeping Wounds", "Shocking Touch", "Primed Pressure Point", "Galvanized Steel", "Blood Rush", "Berserker Fury", "Galvanized Elementalist", "Voltaic Strike"];
(async () => {
  const b = await p.chromium.launch(); const pg = await b.newPage();
  const S = { w: "praedos", a: 0, evo: { 2: 1, 3: 2, 4: 1, 5: 1 }, f: { rivmode: "none" }, mb: ["tenacious_bond", "reinforced_bond"], s: [] };
  const h = Buffer.from(JSON.stringify(S), "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  await pg.goto("file://" + repo + "/index.html#s=" + h); await pg.waitForFunction(() => window.WF_APP && window.WF_APP.st.weapon && (window.WF_APP.st.base || window.WF_APP.st.weapon).id === "praedos", null, { timeout: 120000 });
  await pg.waitForTimeout(1500);
  const r = await pg.evaluate(({ BUILD }) => {
    const A = window.WF_APP, E = window.WFEngine, st = A.st, w = st.weapon, atk = w.attacks[st.atk], MODS = window.WF_MODS;
    const ko = (id) => (A.MOD_BY_ID[id] || { ko: id }).ko; const ids0 = BUILD.map((n) => (MODS.find((m) => m.en === n) || { id: "?" + n }).id);
    const mkO = (x) => { const o = Object.assign(A.readOpts(), x || {}); o.targets = E.targetsFor(o); return o; };
    const C = { "평균": mkO(), "따로": mkO({ noPool: true }), "평균+합연산": mkO({ tennoAdd: true }), "따로+합연산": mkO({ noPool: true, tennoAdd: true }), "보스": mkO({ scenario: "boss" }) };
    const sc = (ids, c, arc) => A.evalBuild(ids, null, arc || "melee_influence", C[c], undefined, null, w).score;
    const base = Object.fromEntries(Object.keys(C).map((c) => [c, sc(ids0, c)]));
    const rel = (ids, arc) => Object.fromEntries(Object.keys(C).map((c) => [c, +(sc(ids, c, arc) / base[c]).toFixed(3)]));
    const out = { base: Object.fromEntries(Object.entries(base).map(([k, v]) => [k, +v.toFixed(3)])), exilus: {}, slots: [], arc: {} };
    for (const m of MODS.filter((m) => m.exilus && m.group === "x_tenno")) { const ids = ids0.slice(); ids[0] = m.id; out.exilus[m.ko] = rel(ids); }
    out.exilus["(없음)"] = rel(ids0.slice(1));
    for (const a of ["melee_duplicate", "melee_exposure", "melee_animosity", null]) out.arc[a || "없음"] = rel(ids0, a);
    const clash = (a, b) => a && b && a !== b && ((a.group && b.group && a.group === b.group) || (a.excl && b.en && a.excl.includes(b.en)) || (b.excl && a.en && b.excl.includes(a.en)));
    const cands = A.candidateMods(w, atk, {}).filter((m) => !m.exilus);
    for (let s = 1; s < ids0.length; s++) { const others = ids0.filter((_, i) => i !== s).map((id) => A.MOD_BY_ID[id]);
      const alts = []; for (const m of cands) { if (ids0.includes(m.id) || others.some((o) => clash(m, o))) continue; const ids = ids0.slice(); ids[s] = m.id; const rr = rel(ids);
        alts.push({ ko: m.ko, rr, g: Math.sqrt(rr["평균"] * rr["따로"]) }); }
      alts.sort((a, b) => b.g - a.g);
      out.slots.push({ mod: ko(ids0[s]), drop: rel(ids0.filter((_, i) => i !== s)), best: alts.slice(0, 2) }); }
    const x = A.evalBuild(ids0, null, "melee_influence", C["평균"], undefined, null, w);
    out.stat = { cc: +x.cc.toFixed(3), cd: +x.cd.toFixed(2), sc: +x.sc.toFixed(3), rate: +x.rate.toFixed(2) };
    return out;
  }, { BUILD });
  fs.writeFileSync("infl_check.json", JSON.stringify(r, null, 1));
  console.log("base", JSON.stringify(r.base), "stat", JSON.stringify(r.stat));
  for (const k in r.exilus) console.log("X", k.padEnd(12), JSON.stringify(r.exilus[k]));
  for (const k in r.arc) console.log("A", k.padEnd(16), JSON.stringify(r.arc[k]));
  for (const s of r.slots) console.log("S", s.mod.padEnd(14), "drop", JSON.stringify(s.drop), "| best", s.best.map((a) => a.ko + " " + JSON.stringify(a.rr)).join(" ; "));
  await b.close();
})();
