// Praedos normal attack + Tennokai (final evolutions II Whirling Flurry · III Adept Reflexes · IV Evolved Ascension · V Kinetic Harmony):
// the open swing/Tennokai assumption (pooled average hit = app default, separate streams = o.noPool) flips Duplicate vs Influence
// (independent review 2026-12-17). Greedy one-slot search per arcane under a robust objective = geometric mean of the default
// and kept-stacks conditions under BOTH assumptions; then every build in every condition. Ratios vs the app #1 (Duplicate + Magnetic Rush, pooled).
const p = require("playwright"); const fs = require("fs"); const repo = "/home/claude/wf-build-calc";
const EVO = { 2: 1, 3: 2, 4: 1, 5: 1 };
const START = {
  dup: ["masters_edge", "galvanized_steel", "primed_pressure_point", "primed_fever_strike", "gladiator_vice", "shocking_touch", "berserker_fury", "gladiator_might", "magnetic_rush"],
  infl: ["Discipline's Merit", "Weeping Wounds", "Shocking Touch", "Primed Pressure Point", "Galvanized Steel", "Blood Rush", "Berserker Fury", "Galvanized Elementalist", "Voltaic Strike"],
  expo: ["masters_edge", "galvanized_steel", "primed_pressure_point", "primed_fever_strike", "gladiator_vice", "blood_rush", "berserker_fury", "gladiator_might", "quickening"],
};
(async () => {
  const b = await p.chromium.launch(); const pg = await b.newPage(); const errs = []; pg.on("pageerror", (e) => errs.push(e.message));
  const S = { w: "praedos", a: 0, evo: EVO, f: { rivmode: "none" }, mb: ["tenacious_bond", "reinforced_bond"], s: [] };
  const h = Buffer.from(JSON.stringify(S), "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  await pg.goto("file://" + repo + "/index.html#s=" + h); await pg.waitForFunction(() => window.WF_APP && window.WF_APP.st.weapon && (window.WF_APP.st.base || window.WF_APP.st.weapon).id === "praedos", null, { timeout: 120000 });
  await pg.waitForTimeout(1500);
  const r = await pg.evaluate(({ START }) => {
    const A = window.WF_APP, E = window.WFEngine, st = A.st, w = st.weapon, atk = w.attacks[st.atk], MODS = window.WF_MODS;
    const ko = (id) => (A.MOD_BY_ID[id] || { ko: id }).ko;
    const idOf = (n) => A.MOD_BY_ID[n] ? n : (MODS.find((m) => m.en === n) || { id: "?" + n }).id;
    const mkO = (x) => { const o = Object.assign(A.readOpts(), x || {}); o.targets = E.targetsFor(o); return o; };
    const C = {};
    for (const [k, x] of [["기본", {}], ["중첩유지", { killRamp: false }], ["그리니어", { factions: ["grineer"] }], ["코퍼스", { factions: ["corpus"] }], ["인페스티드", { factions: ["infested"] }], ["커럽티드", { factions: ["corrupted"] }], ["보스", { scenario: "boss" }]])
      for (const [s, y] of [["평균", {}], ["따로", { noPool: true }]]) C[k + "·" + s] = mkO(Object.assign({}, x, y));
    const OBJ = ["기본·평균", "기본·따로", "중첩유지·평균", "중첩유지·따로"];
    const memo = new Map();
    const sc = (ids, arc, c) => { const key = ids.join() + "|" + arc + "|" + c; if (memo.has(key)) return memo.get(key); const v = A.evalBuild(ids, null, arc, C[c], undefined, null, w).score; memo.set(key, v); return v; };
    const obj = (ids, arc) => Math.exp(OBJ.reduce((t, c) => t + Math.log(Math.max(1e-9, sc(ids, arc, c))), 0) / OBJ.length);
    const clash = (a, b) => a && b && a !== b && ((a.group && b.group && a.group === b.group) || (a.excl && b.en && a.excl.includes(b.en)) || (b.excl && a.en && b.excl.includes(a.en)));
    const cands = A.candidateMods(w, atk, {}).filter((m) => !m.exilus);
    const exis = MODS.filter((m) => m.exilus && m.group === "x_tenno" && !m.manual);
    const search = (ids0, arc) => { let cur = ids0.map(idOf), best = obj(cur, arc);
      for (let it = 0; it < 10; it++) { let imp = null;
        for (let s = 0; s < cur.length; s++) { const pool = s === 0 ? exis : cands;
          for (const m of pool) { if (cur.includes(m.id)) continue; const others = cur.filter((_, i) => i !== s).map((id) => A.MOD_BY_ID[id]); if (others.some((o) => clash(m, o))) continue;
            const ids = cur.slice(); ids[s] = m.id; const v = obj(ids, arc); if (v > best * 1.0001 && (!imp || v > imp.v)) imp = { v, ids }; } }
        if (!imp) break; best = imp.v; cur = imp.ids; }
      return cur; };
    const ref = Object.fromEntries(Object.keys(C).map((c) => [c, sc(START.dup, "melee_duplicate", c)]));
    const B = {
      "듀플리케이트 앱 1위(마그네틱 러쉬)": [START.dup, "melee_duplicate"],
      "듀플리케이트 버즈 킬": [["masters_edge", "galvanized_steel", "primed_pressure_point", "primed_fever_strike", "gladiator_might", "shocking_touch", "berserker_fury", "gladiator_vice", "buzz_kill"], "melee_duplicate"],
      "인플루언스 앱 대안(디시플린즈 메리트)": [START.infl.map(idOf), "melee_influence"],
    };
    B["인플루언스 견고 탐색"] = [search(START.infl, "melee_influence"), "melee_influence"];
    B["듀플리케이트 견고 탐색"] = [search(START.dup, "melee_duplicate"), "melee_duplicate"];
    B["익스포저 견고 탐색"] = [search(START.expo, "melee_exposure"), "melee_exposure"];
    B["듀플리케이트 랭크1 견고 탐색"] = [search(START.dup, "melee_duplicate1"), "melee_duplicate1"];
    const out = {};
    for (const n in B) { const [ids, arc] = B[n]; const x = A.evalBuild(ids, null, arc, C["기본·평균"], undefined, null, w);
      out[n] = { mods: ids.map(ko), arc, obj: +(obj(ids, arc) / obj(START.dup, "melee_duplicate")).toFixed(3), rel: Object.fromEntries(Object.keys(C).map((c) => [c, +(sc(ids, arc, c) / ref[c]).toFixed(3)])),
        layout: x.layout ? Object.entries(x.layout.coef).filter(([, v]) => v > 0.005).map(([t, v]) => t + v.toFixed(2)).join("+") : null, cap: E.capacityPlan(w, ids.map((id) => A.MOD_BY_ID[id]), null) }; }
    out.spol = w.spol; out.pol = w.pol;
    return out;
  }, { START });
  fs.writeFileSync("robust_out.json", JSON.stringify(r, null, 1));
  for (const n in r) { if (!r[n].mods) continue; console.log("==", n, r[n].arc, "obj", r[n].obj, r[n].layout, "cap", r[n].cap.drain + "/" + r[n].cap.cap, "forma", r[n].cap.forma, r[n].cap.formaPols.join("/")); console.log("  ", r[n].mods.join(", ")); console.log("  ", Object.entries(r[n].rel).map(([k, v]) => k + " " + v).join(" | ")); }
  console.log("spol", r.spol, "pol", r.pol); if (errs.length) console.log("ERR", errs.slice(0, 3)); await b.close();
})();
