// Praedos normal attack (+ tennokai exilus) #1 from run.js praedos0 (2026-12-17, v2.32): robustness, arcanes, evolutions,
// exilus, one-slot swaps and the community build. score = the app's crowd kill speed; ratio vs the #1 in the same condition.
const p = require("playwright"); const fs = require("fs"); const repo = "/home/claude/wf-build-calc";
const IDS = ["masters_edge", "galvanized_steel", "primed_pressure_point", "primed_fever_strike", "gladiator_might", "shocking_touch", "berserker_fury", "gladiator_vice", "buzz_kill"];
const EVO = { 2: 1, 3: 0, 4: 1, 5: 0 };
(async () => {
  const b = await p.chromium.launch(); const pg = await b.newPage(); const errs = []; pg.on("pageerror", (e) => errs.push(e.message));
  const S = { w: "praedos", a: 0, evo: EVO, f: { rivmode: "none" }, mb: ["tenacious_bond", "reinforced_bond"], s: [] };
  const h = Buffer.from(JSON.stringify(S), "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  await pg.goto("file://" + repo + "/index.html#s=" + h); await pg.waitForFunction(() => window.WF_APP && window.WF_APP.st.weapon && (window.WF_APP.st.base || window.WF_APP.st.weapon).id === "praedos", null, { timeout: 120000 });
  await pg.waitForTimeout(1500);
  const r = await pg.evaluate(({ IDS, EVO }) => {
    const A = window.WF_APP, E = window.WFEngine, st = A.st, MODS = window.WF_MODS;
    const ko = (id) => (A.MOD_BY_ID[id] || { ko: id }).ko;
    const idOf = (n) => (MODS.find((m) => m.en === n) || { id: "?" + n }).id;
    const W = (sel) => A.applyEvos(st.base, Object.assign({}, EVO, sel || {}));
    const w0 = W();
    const mkO = (x) => { const o = Object.assign(A.readOpts(), x || {}); o.targets = E.targetsFor(o); return o; };
    const C = { "기본(무리마다 0부터)": mkO(), "중첩 유지": mkO({ killRamp: false }), "그리니어": mkO({ factions: ["grineer"] }), "코퍼스": mkO({ factions: ["corpus"] }), "인페스티드": mkO({ factions: ["infested"] }), "커럽티드": mkO({ factions: ["corrupted"] }), "보스": mkO({ scenario: "boss" }) };
    const sc = (ids, arc, o, w) => A.evalBuild(ids, null, arc, o, undefined, null, w || w0).score;
    const base = {}; for (const c in C) base[c] = sc(IDS, "melee_duplicate", C[c]);
    const rel = (ids, arc, w) => Object.fromEntries(Object.keys(C).map((c) => [c, +(sc(ids, arc, C[c], w) / base[c]).toFixed(3)]));
    const out = { base: Object.fromEntries(Object.entries(base).map(([k, v]) => [k, +v.toFixed(3)])) };
    const x0 = A.evalBuild(IDS, null, "melee_duplicate", C["기본(무리마다 0부터)"], undefined, null, w0);
    out.stat = { cc: +x0.cc.toFixed(3), cd: +x0.cd.toFixed(2), sc: +x0.sc.toFixed(3), rate: +x0.rate.toFixed(2), M: x0.M, layout: x0.layout ? Object.fromEntries(Object.entries(x0.layout.coef).filter(([, v]) => v > 0.005).map(([t, v]) => [t, +v.toFixed(2)])) : null };
    // arcanes
    const AR = window.WF_ARCANES || {}; const arcs = Object.keys(AR).filter((k) => AR[k].slot === "melee" && !AR[k].none).concat(["melee_duplicate1"]);
    out.arcIds = arcs; out.arc = {}; for (const a of arcs.concat([null])) { try { out.arc[a || "없음"] = rel(IDS, a); } catch (e) { out.arc[a || "없음"] = "err " + e.message; } }
    // evolutions
    out.evo = {}; for (const [t, n] of [[2, 3], [3, 3], [5, 3]]) for (let i = 0; i < n; i++) { const w = W({ [t]: i }); out.evo[t + ":" + ((st.base.evos.find((e) => e.tier === t) || { perks: [] }).perks[i] || {}).name] = rel(IDS, "melee_duplicate", w); }
    // exilus
    const atk = w0.attacks[st.atk];
    const all = A.candidateMods(w0, atk, {});
    out.exilus = {}; for (const m of MODS.filter((m) => m.exilus && m.compat.includes("melee"))) { const ids = IDS.slice(); ids[0] = m.id; try { out.exilus[m.ko] = rel(ids, "melee_duplicate"); } catch (e) {} }
    { const ids = IDS.slice(1); out.exilus["(없음)"] = rel(ids, "melee_duplicate"); }
    // one-slot swaps of the 8 normal slots
    const clash = (a, b) => a && b && a !== b && ((a.group && b.group && a.group === b.group) || (a.excl && b.en && a.excl.includes(b.en)) || (b.excl && a.en && b.excl.includes(a.en)));
    out.slots = [];
    for (let s = 1; s < IDS.length; s++) {
      const others = IDS.filter((_, i) => i !== s).map((id) => A.MOD_BY_ID[id]);
      const drop = rel(IDS.filter((_, i) => i !== s), "melee_duplicate");
      const alts = [];
      for (const m of all) { if (m.exilus || IDS.includes(m.id) || others.some((o) => clash(m, o))) continue; const ids = IDS.slice(); ids[s] = m.id;
        const v = sc(ids, "melee_duplicate", C["기본(무리마다 0부터)"]) / base["기본(무리마다 0부터)"]; alts.push([m.ko, +v.toFixed(3), m.id]); }
      alts.sort((a, b) => b[1] - a[1]);
      const best = alts[0]; const bestRel = best ? rel(IDS.map((x, i) => i === s ? best[2] : x), "melee_duplicate") : null;
      out.slots.push({ mod: ko(IDS[s]), drop, best: best ? best[0] : null, bestRel, top3: alts.slice(0, 3).map((a) => a[0] + " " + a[1]) });
    }
    // community (Overframe 1031750, 2026-10-18): 8 mods + Melee Influence, no exilus; and with Master's Edge added
    const comm = ["Weeping Wounds", "Condition Overload", "Galvanized Elementalist", "Blood Rush", "Amalgam Organ Shatter", "Berserker Fury", "Primed Reach", "Voltaic Strike"].map(idOf);
    out.community = { ids: comm, asRead: rel(comm, "melee_influence"), withMastersEdge: rel(["masters_edge"].concat(comm), "melee_influence") };
    return out;
  }, { IDS, EVO });
  fs.writeFileSync(process.argv[2] || "check_out.json", JSON.stringify(r, null, 1));
  console.log(JSON.stringify(r, null, 0).slice(0, 200)); if (errs.length) console.log("ERR", errs.slice(0, 3));
  await b.close();
})();
