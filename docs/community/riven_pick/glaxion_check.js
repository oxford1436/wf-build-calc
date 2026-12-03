// 테넷 글랙시온 리벤 세팅 검수 (2026-12-01, v2.23): glaxion_search.js 3단계 결과를 여러 조건에서 다시 계산.
//   node glaxion_check.js '<json>'
//   { builds: [{k, ids:[mod id | "__riven"], riv:[stat keys] (3+1 최대치), neg?:[k, v], val:"tox"|null, arcane}],
//     detail: "<k>" (그 세팅만: 칸마다 빼면 / 한 칸 교체 상위 3 / 리벤 세 옵션 조합 / 부정 옵션),
//     swaps: [{k, base:"<k>", from:[ids], to:[ids], arcane?, val?}] (메타 쪽으로 바꾼 세팅) }
// 점수 = 처치 속도(클수록 빠름). crowd = 앱 기본(강철의 길 150·250·400, 3팩션, 12명 무리, 처치 중첩 0부터, 동반자 본드 켬),
// kept = 중첩 유지, single = 중장갑 한 명(중첩 유지), boss = 계산기 보스(체력 10배 중장갑, 중첩 0),
// g/c/i = 그리니어·코퍼스·인페스티드만, L150/L400 = 그 레벨 하나만(crowd 조건).
const p = require("playwright");
const repo = process.env.WFREPO || "/home/claude/wf-build-calc";
const args = JSON.parse(process.argv[2] || "{}");
(async () => {
  const b = await p.chromium.launch(); const pg = await b.newPage();
  await pg.goto("file://" + repo + "/index.html"); await pg.waitForFunction(() => window.WFEngine && window.WF_APP && window.WF_WEAPONS);
  const out = await pg.evaluate((args) => {
    const A = window.WF_APP, E = window.WFEngine;
    const w = window.WF_WEAPONS.find((x) => x.id === "tenet_glaxion"); A.st.base = w; A.st.weapon = w; A.st.atk = A.defaultAttack(w); const atk = w.attacks[A.st.atk];
    const o0 = Object.assign(A.readOpts(), { targets: null }); o0.targets = E.targetsFor(o0); A.st.results = { o: o0 };
    const ko = (id) => id === "__riven" ? "리벤" : (A.MOD_BY_ID[id] || { ko: id }).ko;
    const rivMax = (k) => A.rivPlanVal("rifle", k, "3+1");
    const rivEff = (riv, neg) => A.effFromStats(riv.map((k) => Array.isArray(k) ? k : [k, rivMax(k)]).concat(neg ? [neg] : []));   // riv item: key (3+1 max) or [key, value]
    const V = (t, pc) => t ? { type: t, pct: pc || 0.6 } : null;   // build.pct = valence bonus (default 60%)
    const run = (bd, patch, ids) => { const o = Object.assign({}, o0, patch || {}); o.targets = E.targetsFor(o); return A.evalBuild(ids || bd.ids, V(bd.val, bd.pct), bd.arcane, o, rivEff(bd.riv, bd.neg), null, w); };
    const R = (x) => +x.toFixed(4);
    const metrics = (bd, ids) => {
      const x = run(bd, null, ids);
      return { crowd: R(x.score), kept: R(run(bd, { killRamp: false }, ids).score), single: R(run(bd, { scenario: "single", tier: "heavy", killRamp: false }, ids).score),
        boss: R(run(bd, { scenario: "boss", tier: "heavy", kills: false }, ids).score),
        g: R(run(bd, { factions: ["grineer"] }, ids).score), c: R(run(bd, { factions: ["corpus"] }, ids).score), i: R(run(bd, { factions: ["infested"] }, ids).score),
        L150: R(run(bd, { level: 150, levelSteps: [0, 0, 0] }, ids).score), ammo: R(run(bd, { ammoLimit: true }, ids).score), L400: R(run(bd, { level: 400, levelSteps: [0, 0, 0] }, ids).score),
        rate: +x.rate.toFixed(2), cc: +x.cc.toFixed(3), cd: +x.cd.toFixed(3) };
    };
    const res = { rivVals: {}, builds: [], detail: null, swaps: [] };
    for (const k of ["cd", "cc", "ms", "corrm", "viralm", "fr", "dmg", "tox", "sc"]) res.rivVals[k] = +rivMax(k).toFixed(4);
    const byK = {};
    for (const bd of args.builds || []) { byK[bd.k] = bd; res.builds.push({ k: bd.k, val: bd.val, arcane: bd.arcane, riv: bd.riv, mods: bd.ids.map(ko), m: metrics(bd) }); }
    for (const s of args.swaps || []) {
      const bd = Object.assign({}, byK[s.base]); if (s.arcane !== undefined) bd.arcane = s.arcane; if (s.val !== undefined) bd.val = s.val; if (s.riv) bd.riv = s.riv;
      let ids = bd.ids.slice(); (s.from || []).forEach((f, j) => { ids[ids.indexOf(f)] = s.to[j]; }); ids = ids.filter(Boolean);   // to: null = empty slot
      res.swaps.push({ k: s.k, mods: ids.map(ko), val: bd.val, arcane: bd.arcane, m: metrics(bd, ids) });
    }
    if (args.detail) {
      const bd = byK[args.detail]; const base = run(bd).score, baseK = run(bd, { killRamp: false }).score;
      const cands = A.candidateMods(w, atk, { aim: false, cast: false, boss: true });
      const slots = [];
      for (let j = 0; j < bd.ids.length; j++) {
        if (bd.ids[j] === "__riven") continue;
        const rest = bd.ids.filter((_, q) => q !== j);
        const rm = run(bd, null, rest).score / base, rmK = run(bd, { killRamp: false }, rest).score / baseK;
        const alt = [];
        for (const c of cands) {
          if (bd.ids.includes(c.id)) continue;
          const ids = bd.ids.slice(); ids[j] = c.id; const s = run(bd, null, ids).score; alt.push([c.id, s]);
        }
        alt.sort((a, b2) => b2[1] - a[1]);
        slots.push({ mod: ko(bd.ids[j]), without: R(rm), withoutKept: R(rmK), alt: alt.slice(0, 3).map(([id, s]) => [ko(id), R(s / base)]) });
      }
      const NS = ["cd", "cc", "ms", "dmg", "fr", "sc", "tox", "cold", "elec", "heat"], SP = ["corrm", "viralm", "radm", "magm", "gasm", "blastm", "sd"];
      const all = NS.concat(SP), combos = [];
      for (let a = 0; a < all.length; a++) for (let c2 = a + 1; c2 < all.length; c2++) for (let d = c2 + 1; d < all.length; d++) {
        const st = [all[a], all[c2], all[d]]; if (st.filter((k) => SP.includes(k)).length > 1) continue;
        const bx = Object.assign({}, bd, { riv: st }); combos.push([st.join("+"), R(run(bx).score / base), R(run(bx, { killRamp: false }).score / baseK)]);
      }
      combos.sort((x, y) => y[1] - x[1]);
      const negs = [];
      for (const k of ["x_recoil", "x_zoom", "impact", "punct", "slash", "x_ammo", "holster", "reload", "mag", "dur", "x_speed", "fac_g", "fac_c", "fac_i", "sc", "fr", "dmg", "cc", "cd", "ms", "cold", "heat", "elec", "tox"]) {
        const bx = Object.assign({}, bd, { neg: [k, -0.6] });
        try { negs.push([k, R(run(bx).score / base), R(run(bx, { scenario: "boss", tier: "heavy", kills: false }).score / run(bd, { scenario: "boss", tier: "heavy", kills: false }).score)]); } catch (e) { negs.push([k, "err " + e.message]); }
      }
      res.detail = { k: bd.k, slots, rivCombos: combos.slice(0, 14), negs };
    }
    return res;
  }, args);
  console.log(JSON.stringify(out)); await b.close();
})();
