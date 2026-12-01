// 테넷 글랙시온 최종 세팅을 사용자가 완성한 다른 무기 세팅과 같은 조건(범용, 강철의 길 Lv150·250·400, 3팩션, 12명 무리,
// 동반자 본드 켬)에서 비교 (2026-12-01, v2.23). 점수 = 처치 속도(클수록 빠름). crowd = 앱 기본(처치 중첩 0부터),
// kept = 중첩 유지, single = 중장갑 한 명(중첩 유지), boss = 계산기 보스(체력 10배 중장갑, 중첩 0).
//   node compare_owned.js '<json: [{k, w, a?, evo?, mods:[en names|"Riven"], riven:[[k,v]], val:{type,pct}|null, arcane, optimize?}]>'
const p = require("playwright");
const repo = process.env.WFREPO || "/home/claude/wf-build-calc";
const LIST = JSON.parse(process.argv[2]);
(async () => {
  const b = await p.chromium.launch(); const pg = await b.newPage();
  await pg.goto("file://" + repo + "/index.html"); await pg.waitForFunction(() => window.WFEngine && window.WF_APP && window.WF_WEAPONS);
  const out = await pg.evaluate((LIST) => {
    const A = window.WF_APP, E = window.WFEngine, MODS = window.WF_MODS;
    const idOf = (n) => n === "Riven" ? "__riven" : (MODS.find((m) => m.en === n) || { id: "?" + n }).id;
    const ko = (id) => id === "__riven" ? "리벤" : (A.MOD_BY_ID[id] || { ko: id }).ko;
    const res = [];
    for (const c of LIST) {
      const w0 = window.WF_WEAPONS.find((x) => x.id === c.w);
      let w = w0; A.st.base = w0;
      if (c.evo) { A.st.evoSel = c.evo; w = A.applyEvos(w0, c.evo); } else if (w0.evos && A.autoEvo) { A.st.evoSel = A.autoEvo(w0, {}); w = A.applyEvos(w0, A.st.evoSel); }
      A.st.weapon = w; A.st.atk = c.a != null ? c.a : A.defaultAttack(w0); const atk = w.attacks[A.st.atk];
      const o = Object.assign(A.readOpts(), { targets: null }); o.targets = E.targetsFor(o); A.st.results = { o };
      let ids = (c.mods || []).map(idOf), arcane = c.arcane, val = c.val;
      if (c.optimize) {
        const cands = A.candidateMods(w, atk, { aim: false, cast: false, boss: true });
        const top = E.optimize(w, atk, cands, o, { slots: 8, beam: 20, valOptions: [val || null], arcOptions: c.arcs })[0];
        ids = top.mods.map((m) => m.id); arcane = top.arcane;
      }
      const rivEff = c.riven ? A.effFromStats(c.riven) : undefined;
      const sc = (patch) => { const o2 = Object.assign({}, o, patch || {}); o2.targets = E.targetsFor(o2); const x = A.evalBuild(ids, val, arcane, o2, rivEff, null, w); return x; };
      const x0 = sc();
      const pf = {}; for (const f in x0.perF) pf[f] = +((x0.perF[f].clear != null ? x0.perF[f].clear : x0.perF[f].t) || 0).toFixed(2);
      res.push({ k: c.k, weapon: w0.ko, attack: atk.name, evo: c.evo || A.st.evoSel, mods: ids.map(ko), arcane, val,
        crowd: +x0.score.toFixed(4), kept: +sc({ killRamp: false }).score.toFixed(4), single: +sc({ scenario: "single", tier: "heavy", killRamp: false }).score.toFixed(4), boss: +sc({ scenario: "boss", tier: "heavy", kills: false }).score.toFixed(4),   // same flags readOpts() sets for these scenarios
        clear: pf, rate: +x0.rate.toFixed(2), cc: +x0.cc.toFixed(2), cd: +x0.cd.toFixed(2), missing: ids.filter((i) => i[0] === "?") });
    }
    return res;
  }, LIST);
  console.log(JSON.stringify(out)); await b.close();
})();
