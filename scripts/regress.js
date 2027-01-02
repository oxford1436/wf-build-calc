// Regression checks for bugs that were found and fixed (see CLAUDE.md "오류 기록").
// Run after every engine/data change, before committing:  node scripts/regress.js
// Needs Playwright (preinstalled in the work container). Loads the built index.html straight from disk.
const path = require("path");
const { chromium } = require("playwright");
// On GitHub Actions each failure is also written as an annotation, so the reason shows on the run page without opening the log
const note = (m) => { if (process.env.GITHUB_ACTIONS) console.log("::error title=regress.js::" + String(m).slice(0, 1500).replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A")); };

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext();
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  // WF_HTML=<file> checks another build (e.g. the build before a fix, to see the new check fail there)
  const HTML = path.resolve(process.env.WF_HTML || path.resolve(__dirname, "..", "index.html"));
  await p.goto("file://" + HTML);
  await p.waitForFunction(() => window.WFEngine && window.WF_MODS && window.WF_APP);

  const results = await p.evaluate(() => {
    const A = window.WF_APP, E = window.WFEngine, W = window.WF_WEAPONS;
    const M = (id) => { const m = A.MOD_BY_ID[id] || window.WF_MODS.find((x) => x.en === id); if (!m) throw new Error("mod " + id); return m; };
    const out = [];
    const check = (name, ok, detail) => out.push({ name, ok: !!ok, detail: detail == null ? "" : String(detail) });
    const weapon = (id) => { const w = W.find((x) => x.id === id); if (!w) throw new Error("weapon " + id); return w; };
    const baseO = () => Object.assign(E.defaults(), { targets: null });
    const ev = (w, ids, o, riv) => E.evaluate(w, w.attacks[0], ids.map((id) => id === "__riven" ? { id: "__riven", eff: riv || {} } : M(id)), o);

    // v2.40 shields. Wiki Shield: "Shields absorb every Damage but Toxin"; Update 27.2: "Slash Status now does not bypass Shields and instead
    // deals damage over time to Shields. Slash Status still bypasses Armor." and, for Corpus, "5% of the damage dealt when hitting the shield
    // gate will target enemy Health" (weak points and Toxin excepted). All checked against numbers worked out by hand.
    {
      const near = (x, y) => Math.abs(x - y) < 1e-6 * Math.max(1, Math.abs(y));
      const q = { hp: 1000, sh: 100, og: 0, ar0: 0, strip: 0, r: 0, D: 0, blast: 0, F: 0, dot: {}, napH: 0, Tdur: 6, pv: 0, ph: 0, pc: 0, pk: 0, pm: 0, pp: 0, cc: 0, cd: 1, nc: 0, corrMax: 10, dt: 0.2, tmax: 60 };
      const dealt = (x, T) => E.ttk(Object.assign({}, q, x), T || 0.2);
      const slash = dealt({ ar0: 2700, dot: { slash: 600 }, dotN: { slash: 6 } }, 7.2), tox = dealt({ dot: { tox: 600 }, dotN: { tox: 6 } }, 7.2);
      check("v2.40 출혈 도트는 실드를 먼저 깎고 방어구만 무시 (600 중 실드 100 → 체력 500), 독 도트는 실드 관통 (600)", near(slash, 500) && near(tox, 600), slash.toFixed(1) + " / " + tox.toFixed(1));
      const one = dealt({ D: 150, gate: 0.95, nI: 1 }), ten = dealt({ D: 150, gate: 0.95, nI: 10 }), free = dealt({ D: 150 });
      check("v2.40 코퍼스 실드 게이트: 실드 100에 150 한 타 → 체력 2.5, 15짜리 10타 → 45.25, 게이트 없으면 50", near(one, 2.5) && near(ten, 45.25) && near(free, 50), [one, ten, free].join(" / "));
      const oc = Object.assign(baseO(), { factions: ["corpus", "grineer", "corrupted"], arcane: null }), sp = weapon("rubico_prime"), K = ["serration", "split_chamber", "vital_sense", "point_strike"];
      const g1 = ev(sp, K, oc).perF, g0 = ev(sp, K, Object.assign({}, oc, { shieldGate: false })).perF;
      check("v2.40 실드 게이트는 코퍼스에만 적용되고 o.shieldGate = false로 끔", g1.corpus.kps < g0.corpus.kps * 0.999 && g1.grineer.kps === g0.grineer.kps && g1.corrupted.kps === g0.corrupted.kps, (g1.corpus.kps / g0.corpus.kps).toFixed(3));
      // Melee Duplicate's second strike is a hit of its own: one strike breaks the shields and passes 5%, the second lands in full. Crit 100%
      // (Duplicate always strikes twice), far more damage than the Lv30 target has → dies in the first swing with Duplicate, not without it
      const di = weapon("dual_ichor"), da = Object.assign({}, di.attacks[0], { dmg: { heat: 3000 }, sc: 0, cc: 1, cd: 2, forced: undefined });
      const dT = (arc, g) => E.evaluate(di, da, [], Object.assign({}, E.defaults(), { targets: null, factions: ["corpus"], scenario: "single", level: 30, levelSteps: [0, 0, 0], steel: false, arcane: arc, shieldGate: g })).perF.corpus.ttk;
      const dV = [dT(null), dT(null, false), dT("melee_duplicate")];
      check("v2.40 밀리 듀플리케이트의 두 번째 타격은 게이트에서 별개의 한 타 (한 타로는 실드가 깨지며 생존, 두 타면 첫 휘두르기에 처치)", dV[0] > 0 && dV[1] === 0 && dV[2] === 0, dV.map((x) => x.toFixed(3)).join(" / "));
      const alts = A.boundAlts(sp, sp.attacks[0], oc).some((x) => x.o.shieldGate === false), altsG = A.boundAlts(sp, sp.attacks[0], Object.assign({}, oc, { factions: ["grineer"] })).some((x) => x.o.shieldGate === false);
      check("v2.40 실드 게이트를 끈 경우도 추천에서 같이 확인 (코퍼스가 있을 때만)", alts && !altsG);
      // Toxin hits: a pure Toxin weapon kills a shielded Corpus as fast as one without shields; Heat doesn't
      const T0 = (el, cut) => { const w0 = weapon("soma_prime"), a = Object.assign({}, w0.attacks[0], { dmg: { [el]: 300 }, sc: 0, forced: undefined }); const o = Object.assign(baseO(), { factions: ["corpus"], arcane: null, ext: { shieldCut: cut } }); return E.evaluate(w0, a, [], o).perF.corpus.ttk; };
      const tS = T0("tox", 0), tN = T0("tox", 1), hS = T0("heat", 0), hN = T0("heat", 1);
      check("v2.40 독 직격은 실드를 관통 — 순수 독 무기는 실드가 있든 없든 처치 시간이 같고, 화염은 실드만큼 느림", Math.abs(tS / tN - 1) < 1e-9 && hS > hN * 1.01, [tS, tN, hS, hN].map((x) => x.toFixed(2)).join(" / "));
    }
    // v2.40 faction resistances. Wiki Damage/Orokin: −50% Radiation; Damage/The_Murmur: −50% Viral (weaknesses +50% as before)
    {
      const w0 = weapon("soma_prime"), D = (el, f) => E.evaluate(w0, Object.assign({}, w0.attacks[0], { dmg: { [el]: 300 }, sc: 0 }), [], Object.assign(baseO(), { factions: [f], arcane: null })).perF[f].direct;
      const x = [D("rad", "corrupted") / D("rad", "grineer"), D("viral", "murmur") / D("viral", "grineer"), D("rad", "murmur") / D("rad", "grineer"), D("viral", "corrupted") / D("viral", "grineer")];
      check("v2.40 팩션 저항 −50%: 커럽티드 방사능 ×0.5, 머머 바이러스 ×0.5 (약점은 그대로 ×1.5)", [0.5, 0.5, 1.5, 1.5].every((v, i) => Math.abs(x[i] - v) < 1e-9), x.join(" / "));
    }
    // v2.40 guaranteed procs per projectile. Wiki Status Effect: "Average Number of Procs Per Shot = Multishot × (Number of Forced Procs +
    // Status Chance per Projectile)"; continuous weapons get one per interval whatever the multishot (wiki Multishot)
    {
      const o = Object.assign(baseO(), { factions: ["grineer"], arcane: null }), sc = (w, i) => E.evaluate(w, w.attacks[i], [M("split_chamber")], o);
      const lp = weapon("latron_prime"), li = lp.attacks.findIndex((a) => a.en === "Incarnon Form"), r = sc(lp, li), forced = r.procs.impact - r.sc * r.ms * (r.share.impact || 0);
      check("v2.40 확정 상태이상은 투사체마다 하나 (라트론 프라임 인카논 + 멀티샷 1.9 → 확정 충격 1.9)", Math.abs(r.ms - 1.9) < 1e-6 && Math.abs(forced - 1.9) < 1e-6, forced.toFixed(3));
      // v2.50: this check used to expect 12 from Strun Prime's Incarnon Form itself — that was the bug (one projectile, wiki Multishot 1); 12 pellets are set by hand
      const sg = weapon("strun_prime"), sa = sg.attacks.find((a) => a.en === "Incarnon Form"), fp = (n) => { const q = E.evaluate(sg, Object.assign({}, sa, { pellets: n }), [], o); return q.procs.impact - q.sc * q.ms * (q.share.impact || 0); }, fs = fp(12), f1 = fp(sa.pellets);
      check("v2.40 확정 상태이상은 펠릿마다 하나 (12펠릿이면 12, 스트런 프라임 인카논 형태는 1)", Math.abs(fs - 12) < 1e-6 && Math.abs(f1 - 1) < 1e-6, fs.toFixed(3) + " / " + f1.toFixed(3));
      const bm = Object.assign({}, lp.attacks[li], { beamRamp: [0.3, 0.6] }), b = E.evaluate(lp, bm, [M("split_chamber")], o), fb = b.procs.impact - b.sc * b.ms * (b.share.impact || 0);
      check("v2.40 빔 무기의 확정 상태이상은 멀티샷과 관계없이 하나", Math.abs(fb - 1) < 1e-6, fb.toFixed(3));
    }
    // v2.40 Melee Animosity: +42% heavy crit chance per swing since the last heavy (game data, up to 420%), additive with True Steel
    {
      const w = weapon("dual_ichor"), a0 = w.attacks.find((x) => x.kind === "melee"), hv = w.attacks.find((x) => x.en === "Heavy Attack"), o = Object.assign(baseO(), { factions: ["grineer"], arcane: null });
      const cc = (atk, ids, arc, x) => E.evaluate(w, atk, ids.map(M), Object.assign({}, o, { arcane: arc }, x || {})).cc;
      const dH = cc(hv, [], "melee_animosity") - cc(hv, [], null);
      const merit = ["disciplines_merit"], every = M("disciplines_merit").eff.tenno.every, dT = cc(a0, merit, "melee_animosity", { _tennoOnly: true }) - cc(a0, merit, null, { _tennoOnly: true });
      check("v2.40 밀리 애니모시티: 강공만 쓰면 0중첩, 텐노카이 강공은 그 사이 휘두른 타수만큼 +42%씩", Math.abs(dH) < 1e-9 && Math.abs(dT - hv.cc * 0.42 * Math.min(10, every)) < 1e-6, dH.toFixed(3) + " / " + dT.toFixed(3) + " (" + every + "타마다)");
    }
    // v2.40 the page spreads the search over several workers in pieces — same answer as the search in one go
    {
      const w = weapon("soma_prime"), at = w.attacks[0], o = Object.assign(baseO(), { factions: ["grineer", "corpus", "infested"] });
      const cands = ["serration", "split_chamber", "vital_sense", "point_strike", "infected_clip", "cryo_rounds", "hellfire", "stormbringer", "bane_of_grineer", "speed_trigger"].filter((i) => A.MOD_BY_ID[i]).map(M);
      const cfg = { slots: 4, beam: 6, locked: [], valOptions: [null, { type: "heat", pct: 0.6 }], arcOptions: ["primary_merciless", "primary_frostbite", null] };
      const key = (r) => r && r.slice(0, 5).map((x) => x.score.toFixed(9) + x.arcane + JSON.stringify(x.val) + x.mods.map((m) => m.id).sort().join()).join("|");
      let same = false, n = 0;
      if (E.searchPieces) {
        const done = {}, run = (l) => l.forEach((t) => { done[E.pieceKey(t)] = E.runPiece(w, at, cands, o, cfg, t); n++; });
        const first = E.searchPieces(o, cfg); run(first);
        run(E.fullPieces(first.map((t) => ({ val: t.val, arcane: t.arcane, score: done[E.pieceKey(t)][0].score }))));
        same = key(E.optimize(w, at, cands, o, Object.assign({}, cfg, { done }))) === key(E.optimize(w, at, cands, o, cfg));
      }
      check("v2.40 조각으로 나눠 여러 코어에서 찾은 결과 = 한 번에 찾은 결과", same && n > 6, n + "조각");
    }

    // v1.74 (wiki melee audit 2026-11-05): swings don't get the infinite body punch through of Corufell's gunblade shots etc.;
    // Destreza/Obex Evo II base damage does nothing; Hespar heavy = 3 x 560; open documented gaps are attached for the app to withhold
    {
      const cor = weapon("corufell"), des = weapon("destreza"), hes = weapon("hespar"), fur = weapon("furax");
      check("v1.74 코루펠 근접 휘두르기에 무한 관통 없음 (위키: 건블레이드 사격만)", !cor.attacks.some((a) => a.kind !== "radial" && a.punch), cor.attacks.map((a) => a.en + ":" + !!a.punch).join(" "));
      const dII = des.evos.find((t) => t.tier === 2);
      check("v1.74 데스트레자 진화 II 기본 피해 미적용 (위키)", !dII.perks.some((p) => p.items.some((it) => it.key === "baseDmg")));
      const hH = hes.attacks.find((a) => a.en === "Heavy Attack"), tot = Object.values(hH.dmg).reduce((q, v) => q + v, 0);
      check("v1.74 헤스파 강공 1680 (560×3, 위키)", Math.abs(tot - 1680) < 1, tot);
      check("v1.74 퓨락스: 계산에 없는 위키 메커니즘이 붙어 있음 (앱이 추천 보류)", (fur.gaps || []).length > 0, (fur.gaps || []).length + "개");
      // v1.79: Truth's Flame is opt-in (Tennokai chaining on kills not modeled, self-damage curse) — never an optimizer candidate
      {
        const A = window.WF_APP, di = weapon("dual_ichor");
        const cands = A.candidateMods(di, di.attacks[0], {});
        check("v1.79 트루스 플레임은 자동 추천 후보가 아님 (처치 시 추가 텐노카이 기회 미반영·저주)", !cands.some((m) => m.id === "truths_flame") && cands.some((m) => m.id === "disciplines_merit"), cands.filter((m) => m.exilus).map((m) => m.id).join(","));
      }
      // v1.83 (wiki status pages): Viral/Corrosive/Cold/Magnetic/Puncture stacks run out after their duration (each stack its
      // own timer; Corrosive 8 s, the rest 6 s, Puncture 10 s) x status duration — a −84.5% status duration riven keeps few stacks
      {
        const P = (Tdur, pv, pc) => ({ hp: 1e12, sh: 0, ar0: 1000, strip: 0, r: 2, D: 100, blast: 0, F: 0, dot: {}, Tdur, pv, ph: 0, pc, pk: 0, pm: 0, pp: 0, cc: 0, cd: 1, corrMax: 10, dt: 0.01, tmax: 30 });
        const steady = (q) => (E.ttk(q, 10) - E.ttk(q, 5)) / (5 * q.D * q.r);
        // corrosive only, status duration 25% (Tdur 1.5): 2 shots/s x 8 s x 0.25 = 4 stacks → armor 1000 x (1 − 0.44) → 1 − 0.9√(560/2700)
        const c4 = 1 - 0.9 * Math.sqrt(560 / 2700), got = steady(P(1.5, 0, 1));
        check("v1.83 부식 중첩은 8초 × 상태이상 지속 뒤 사라짐 (위키: 중첩마다 따로) — 지속 25%면 초당 2발에 4중첩", Math.abs(got - c4) < 0.01, got.toFixed(3) + " / 기대 " + c4.toFixed(3));
        const vFull = steady(P(6, 1, 0)), vShort = steady(P(0.93, 1, 0));
        check("v1.83 바이러스 중첩은 6초 × 상태이상 지속 뒤 사라짐 — 지속 −84.5%(0.93초)면 2발/초에 약 1.9중첩", vShort < vFull * 0.6 && Math.abs(vShort - (2 + 0.25 * 0.86) * (1 - 0.9 * Math.sqrt(1000 / 2700))) < 0.03, vShort.toFixed(3) + " / 지속 100% " + vFull.toFixed(3));
      }
      // v1.87 (Simulacrum 2026-11-07, Kuva Zarr vs 20 Nox): shots land whole (a 2-shot kill at 5 shots/s takes 0.2 s, the smeared
      // continuous model said 0.02 s), and the next target's first shot comes max(interval, re-aim) after the killing shot
      {
        const q = { hp: 1000, sh: 0, ar0: 0, strip: 0, r: 5, D: 600, blast: 0, F: 0, dot: {}, Tdur: 6, pv: 0, ph: 0, pc: 0, pk: 0, pm: 0, pp: 0, cc: 0, cd: 1, corrMax: 10, dt: 0.2, tmax: 30 };
        const t2 = E.ttk(q);
        check("v1.87 두 발에 죽는 적은 두 번째 발이 들어가는 1/연사(0.2초)에 죽음 (이전: 0.02초)", Math.abs(t2 - 0.2) < 0.011, t2.toFixed(3));
        const sp = weapon("rubico_prime"), K2 = ["serration", "split_chamber", "vital_sense", "point_strike"];
        const oc = Object.assign(baseO(), { factions: ["corpus"], level: 60, steel: false, levelSteps: [0, 0, 0] });
        const r0 = ev(sp, K2, Object.assign({}, oc, { tAcq: 0 })), per = 1 / Math.max(0.05, r0.rate);
        const rP = ev(sp, K2, Object.assign({}, oc, { tAcq: per }));
        const c0 = r0.perF.corpus.clear, cP = rP.perF.corpus.clear;
        check("v1.87 다음 적 첫 발은 처치한 발 뒤 max(발 간격, 다시 조준) — 다시 조준 0초와 발 간격만큼일 때 전멸 시간이 같음", Math.abs(c0 / cP - 1) < 0.01, c0.toFixed(3) + " / " + cP.toFixed(3) + " (처치 " + r0.perF.corpus.ttk.toFixed(2) + "초)");
      }
      // v1.86 (independent review 2026-11-06, Kuva Zarr): the re-aim time between one-shot kills (T_ACQ 0.2 s, no source) decides
      // what fire rate is worth — guns are checked at 0.15 s and 0.3 s, and the engine takes o.tAcq
      {
        const A = window.WF_APP, kz = weapon("kuva_zarr");
        const alts = typeof A.boundAlts === "function" ? A.boundAlts(kz, kz.attacks[0], Object.assign(A.readOpts(), { scenario: "crowd" })).map((x) => x.o.tAcq).filter((x) => x != null) : [];
        check("v1.86 총기 추천은 다시 조준 시간 0.15초·0.3초 양끝에서 확인", alts.includes(0.15) && alts.includes(0.3), alts.join(","));
        const sp = weapon("soma_prime"), oz = Object.assign(baseO(), { factions: ["corpus"], level: 30, steel: false, levelSteps: [0, 0, 0] }), K = ["serration", "split_chamber", "vital_sense", "point_strike"];
        const a = ev(sp, K, Object.assign({}, oz, { tAcq: 0.1 })).score, c = ev(sp, K, Object.assign({}, oz, { tAcq: 0.4 })).score;
        check("v1.86 엔진이 다시 조준 시간 옵션(o.tAcq)을 씀 — 한 방 무기에서 0.1초가 0.4초보다 빠름", a > c * 1.05, (a / c).toFixed(2));
      }
      // v1.88 (queue bundle 6, wiki weapon notes): beam-end AoE (Ignis Wraith 3 m, Glaxion Vandal 2 m, "Not affected by multishot")
      // is part of the default attack; Phantasma's default is its beam (not the charged Plasma Bomb alt-fire) with the 15% → 100%
      // ramp; Quanta's "Beam" gets its 30% → 100% ramp (v1.74 only matched attacks named "Normal Attack")
      {
        const A = window.WF_APP, iw = weapon("ignis_wraith"), gv = weapon("glaxion_vandal"), pp = weapon("phantasma_prime"), qu = weapon("quanta");
        const aI = iw.attacks[A.defaultAttack(iw)], aoeI = (aI.parts || []).find((q) => q.beamAoe);
        check("v1.88 이그니스 레이스 기본 공격 = 빔 + 끝점 3m 범위(멀티샷 미적용, 위키)", aoeI && aoeI.radius === 3 && aoeI.noMs && aI.punch, aI.en);
        const aG = gv.attacks[A.defaultAttack(gv)], oG = Object.assign(baseO(), { factions: ["grineer"] }), K = ["serration", "split_chamber"];
        const sA = E.evaluate(gv, aG, K.map(M), oG).score, sN = E.evaluate(gv, aG, K.map(M), Object.assign({}, oG, { noBeamAoe: true })).score;
        check("v1.88 글랙시온 반달 끝점 2m 범위가 계산에 들어감 (o.noBeamAoe로 빼면 느려짐)", (aG.parts || []).some((q) => q.beamAoe && q.radius === 2) && sA > sN * 1.05, (sA / sN).toFixed(2));
        const alts = A.boundAlts(gv, aG, Object.assign(A.readOpts(), { scenario: "crowd" })).some((x) => x.o.noBeamAoe);
        check("v1.88 빔 끝점 범위를 맞은 적이 받는지 양끝에서 확인 (앱 보류 검사)", alts, String(alts));
        const aP = pp.attacks[A.defaultAttack(pp)];
        check("v1.88 판타즈마 프라임 기본 공격 = 빔(주 사격), 피해 상승 15% → 100%", aP.en === "Beam" && aP.beamRamp && aP.beamRamp[0] === 0.15, aP.en + " " + JSON.stringify(aP.beamRamp));
        const aQ = qu.attacks[A.defaultAttack(qu)];
        check("v1.88 퀀타 빔 피해 상승 30% → 100% (위키)", aQ.beamRamp && aQ.beamRamp[0] === 0.3, aQ.en + " " + JSON.stringify(aQ.beamRamp));
      }
      // v1.94 (queue bundle 7, wiki weapon notes): Trumna / Trumna Prime primary explosion "is unaffected by multishot" and its
      // range "cannot be increased with Firestorm"; Acceltra / Tonkor explosions don't happen inside the minimum arming distance
      {
        const tp = weapon("trumna_prime"), aT = tp.attacks[0], aoeT = (aT.parts || []).find((q) => q.kind === "radial");
        check("v1.94 트럼나 프라임 기본 사격 폭발: 멀티샷·파이어스톰 미적용 (위키)", aoeT && aoeT.noMs && aoeT.fsLock, JSON.stringify({ noMs: aoeT && aoeT.noMs, fs: aoeT && aoeT.fsLock }));
        const KT = ["serration", "split_chamber", "vital_sense", "point_strike"];
        const ac = weapon("acceltra_prime"), aA = ac.attacks[0], ex = (aA.parts || []).find((q) => q.kind === "radial");
        const oN = Object.assign(baseO(), { factions: ["grineer"], scenario: "single", dist: 5 }), oF = Object.assign({}, oN, { dist: 15 });
        const n5 = E.evaluate(ac, aA, KT.map(M), oN).score, n15 = E.evaluate(ac, aA, KT.map(M), oF).score;
        check("v1.94 액셀트라 프라임 최소 폭발 거리 7m: 5m 단일 대상은 폭발 없음(15m보다 느림)", ex && ex.arm === 7 && n5 < n15 * 0.9, (n5 / n15).toFixed(2));
      }
      // v1.84 (independent review 2026-11-06): ① swings pooled with Tennokai heavies decide Melee Influence's "no spread on a
      // one-hit kill" hit by hit — the pooled average (≈10x a swing) one-shot Corpus and Influence did almost nothing there;
      // ② the withhold check climbs single swaps from the #1 under each unverified assumption instead of only re-scoring its list
      {
        const A = window.WF_APP, st = A.st, sv = [st.base, st.weapon, st.atk, st.results];
        const di0 = weapon("dual_ichor"); st.base = di0; st.weapon = A.applyEvos(di0, { 2: 1, 3: 1, 4: 0 }); st.atk = 0;
        const o = Object.assign(A.readOpts(), { targets: null }); st.results = { o };
        const TOPI = ["masters_edge", "galvanized_steel", "blood_rush", "primed_fever_strike", "north_wind", "shocking_touch", "weeping_wounds", "berserker_fury", "condition_overload"];
        const oc = Object.assign({}, o, { factions: ["corpus"] });
        const inf = A.evalBuild(TOPI, null, "melee_influence", oc).score / A.evalBuild(TOPI, null, null, oc).score;
        check("v1.84 텐노카이 섞인 휘두르기: 밀리 인플루언스 전염을 타격마다 판정(코퍼스에서 인플루언스 효과 ×1.25 이상, 이전 ×1.10)", inf > 1.25, inf.toFixed(3));
        let bad = -1;
        try { const bc = typeof A.boundCheck === "function" ? A.boundCheck({ res: [{ ids: TOPI, val: null, arcane: "melee_influence", score: 1 }], o, flags: {} }) : null; bad = bc ? bc.bad.length : -1; } catch (e) { bad = -2; }
        check("v1.84 보류 검사가 1위에서 한 칸 바꾼 세팅도 찾음 (목록이 1개뿐이어도 다른 가정에서 2% 넘게 빠른 이웃이 있으면 보류)", bad > 0, bad);
        // second review: hits before the kill are whole hits (continuous t·r/(1+t·r) made x2 damage score lower), and a pooled
        // Tennokai keeps its own crit (it was scored with the swing's)
        const BRI = ["disciplines_merit", "galvanized_steel", "primed_fever_strike", "vicious_frost", "shocking_touch", "weeping_wounds", "condition_overload", "berserker_fury", "blood_rush"].map(M);
        const oI = Object.assign({}, o, { arcane: "melee_influence", layoutTTK: true });
        const evI = (extra) => E.evaluate(st.weapon, st.weapon.attacks[0], BRI.concat(extra), oI).score;
        const x2 = evI([{ id: "t_dmg", ko: "t", en: "t", slots: ["melee"], eff: { dmg: 1 } }]) / evI([]);
        check("v1.84 피해가 2배면 3팩션 점수가 줄지 않음 (적을 죽이기 전 타격 수는 정수, 이전 ×0.955)", x2 >= 1, x2.toFixed(3));
        oI.shieldGate = false;   // v2.40, see below
        const t0 = BRI.slice(1), tA = E.evaluate(st.weapon, st.weapon.attacks[0], t0.concat([{ id: "t_a", ko: "a", en: "a", slots: ["melee"], exilus: true, eff: { tenno: { on: 1, freq: 1.5 } } }]), oI).score;
        const tB = E.evaluate(st.weapon, st.weapon.attacks[0], t0.concat([{ id: "t_b", ko: "b", en: "b", slots: ["melee"], exilus: true, eff: { tenno: { on: 1, freq: 1.5, cd: 0.32 } } }]), oI).score;
        // v2.23: Tenacious Bond now adds +1.2 to melee too, which moves the whole-hit thresholds (+32% → ×1.009, +100% → ×1.10 with the
        // bond; ×1.112 without it) — the original threshold is checked without the bond, and with it the score must still rise with the bonus
        // v2.40: scored without the Corpus shield gate — with it +32% stays on the same whole-hit step (×1.000, +60% already ×1.013); this check
        // is about whose crit the Tennokai uses, and without the gate it gives the numbers above unchanged
        const oIn = Object.assign({}, oI, { ext: Object.assign({}, oI.ext, { cdFinalAdd: 0 }) });
        const tKn = (cd, oo) => E.evaluate(st.weapon, st.weapon.attacks[0], t0.concat([{ id: "t_k", ko: "k", en: "k", slots: ["melee"], exilus: true, eff: { tenno: cd ? { on: 1, freq: 1.5, cd } : { on: 1, freq: 1.5 } } }]), oo).score;
        const rNo = tKn(0.32, oIn) / tKn(0, oIn), rOn = tB / tA, rOn1 = tKn(1, oI) / tA;
        check("v1.84 휘두르기와 섞은 텐노카이도 자기 치명타로 계산 (텐노카이 치명타 피해 +32%가 점수를 올림, 이전 ×1.000 — 본드 없이 ×1.03 이상, 본드 켜면 +32%도 1 초과·+100%는 ×1.05 이상)", rNo > 1.03 && rOn > 1.001 && rOn1 > 1.05, [rNo, rOn, rOn1].map((x) => x.toFixed(3)).join(" / "));
        [st.base, st.weapon, st.atk, st.results] = sv;
      }
      // v1.80 (independent review): Berserker Fury stacks ramp; melee swing+Tennokai model choices are checked at both ends;
      // the first hit on a fresh enemy gets no Condition Overload; 10-stack Blast detonations need a struck enemy that lives
      {
        const A = window.WF_APP, di = A.applyEvos(weapon("dual_ichor"), { 2: 1, 3: 1, 4: 0 });
        check("v1.80 버서커 퓨리 처치 중첩 최대 2 (0부터 쌓임)", (M("berserker_fury").cond || [])[0] && M("berserker_fury").cond[0].stk === 2);
        const alts = typeof A.boundAlts === "function" ? A.boundAlts(di, di.attacks[0], Object.assign(A.readOpts(), { scenario: "crowd" })).map((x) => Object.keys(x.o)[0]) : [];
        check("v1.80 근접 휘두르기 추천은 평균/분리·텐노카이 합연산을 양끝 계산", ["noPool", "tennoAdd"].every((k) => alts.includes(k)), alts.join(","));
        check("v1.82 텐노카이 기회는 휘두른 횟수로 셈(게임 확인: 적 1명·20명에서 기회 간격이 휘두르기 3~5번으로 같음) — 이 가정으로는 보류 안 함", !alts.includes("tennoPerHit"), alts.join(","));
        const o = Object.assign(baseO(), { factions: ["grineer"] });
        const X = ["galvanized_steel", "north_wind", "molten_impact", "weeping_wounds", "berserker_fury", "gladiator_vice", "gladiator_might", "masters_edge"];
        const lvNo = E.evaluate(di, di.attacks[0], X.map(M), o).perF.grineer.oneLv, lvCO = E.evaluate(di, di.attacks[0], X.concat(["condition_overload"]).map(M), o).perF.grineer.oneLv;
        check("v1.80 첫 타(상태이상 없는 적)에는 컨디션 오버로드 없음 — 한 방 처치 레벨이 컨디션 오버로드로 안 오름", lvCO === lvNo, lvNo + " / " + lvCO);
        const T = ["masters_edge", "galvanized_steel", "condition_overload", "gladiator_vice", "berserker_fury", "weeping_wounds", "molten_impact", "gladiator_might", "north_wind"];
        const st = A.st, sv = [st.base, st.weapon, st.atk, st.results];
        st.base = weapon("dual_ichor"); st.weapon = di; st.atk = 0;
        const oc = Object.assign(A.readOpts(), { targets: null, factions: ["corpus"] }); st.results = { o: oc };
        const rT = A.evalBuild(T, null, "melee_duplicate", oc);
        [st.base, st.weapon, st.atk, st.results] = sv;
        check("v1.80 폭발 10중첩 폭발은 살아서 10중첩이 쌓인 적만 — 듀얼 이코르 폭발 세팅 코퍼스 무리가 '휘두르기 2번'(0.54초)에 끝나지 않음", rT.perF.corpus.clear > 0.6, rT.perF.corpus.clear.toFixed(2));
      }
      // v1.76: Dual Ichor heavy = 610 in the in-game arsenal (wiki 488)
      const ich = weapon("dual_ichor"), iH = ich.attacks.find((a) => a.en === "Heavy Attack"), iT = Object.values(iH.dmg).reduce((q, v) => q + v, 0);
      check("v1.76 듀얼 이코르 강공 610 (게임 아스날, 위키 488)", Math.abs(iT - 610) < 1, iT);
      const amp = weapon("amprex").attacks.find((a) => a.en === "Normal Attack");
      check("v1.74 빔 피해 상승 (앰프렉스 30% → 100%, 0.6초, 위키)", amp.beamRamp && amp.beamRamp[0] === 0.3 && amp.beamRamp[1] === 0.6, JSON.stringify(amp.beamRamp));
    }
    // v1.53: mods the game won't equip together
    check("v1.53 크리티컬 딜레이 ↔ 포인트 스트라이크는 같이 못 낌", E.clash(M("critical_delay"), M("point_strike")));
    // v1.54: wrong groups removed — these two do go together in game
    check("v1.54 테인티드 매그 + 프라임드 매거진 워프는 같이 낄 수 있음", !E.clash(M("tainted_mag"), M("primed_magazine_warp")));
    // v1.53: the optimizer never returns a clashing pair
    {
      const w = weapon("kuva_zarr"), o = baseO();
      const cands = window.WF_MODS.filter((m) => m.compat && m.compat.includes("rifle") && !m.exilus && !m.noCalc);
      const top = E.optimize(w, w.attacks[0], cands, o, { slots: 8, beam: 20 })[0];
      const ms = top.mods.filter(Boolean); let bad = "";
      for (let i = 0; i < ms.length; i++) for (let j = i + 1; j < ms.length; j++) if (E.clash(ms[i], ms[j])) bad += ms[i].ko + "+" + ms[j].ko + " ";
      check("v1.53 추천 세팅에 동시 장착 불가 조합 없음 (쿠바 자르)", !bad, bad);
    }
    // v1.55: mismatched polarity drain is rounded like the game (9 -> 11; in-game Kuva Zarr arsenal = 51 for these 8 mods)
    {
      const w = Object.assign({}, weapon("kuva_zarr"), { pol: ["madurai", "madurai", "madurai", "madurai", "madurai", "vazarin", "naramon", "naramon"], xpol: "naramon" });
      const ids = ["split_chamber", "semi_rifle_cannonade", "primed_cryo_rounds", "malignant_force", "primed_fast_hands", "vital_sense", "critical_delay", "thermite_rounds"];
      const pl = E.capacityPlan(w, ids.map(M), 0);
      check("v1.55 극성 불일치 용량 반올림 (게임 화면 51)", pl.drain === 51, "drain " + pl.drain);
    }
    // Galvanized with no kill stacks: base +80% loses to Split Chamber +90%
    {
      const w = weapon("kuva_zarr"), o = Object.assign(baseO(), { kills: false });
      const rest = ["serration", "primed_cryo_rounds", "vital_sense", "critical_delay"];
      const s = ev(w, rest.concat(["split_chamber"]), o).score, g = ev(w, rest.concat(["galvanized_chamber"]), o).score;
      check("처치 중첩 없으면 스플릿 체임버 > 갈바나이즈드 체임버", s > g, (s / g).toFixed(3));
    }
    // v1.57: ammo efficiency stretches the magazine -> fewer reloads -> higher sustained rate
    {
      const w = weapon("tenet_arca_plasmor"), o = baseO();
      const ids = ["__riven", "toxic_barrage", "primed_chilling_grasp", "galvanized_hell", "shotgun_barrage"];
      const r0 = ev(w, ids, o, { ms: 1.3, fr: 1.0 }).rate, r1 = ev(w, ids, o, { ms: 1.3, fr: 1.0, ammoEff: 0.54 }).rate;
      check("v1.57 탄약 효율이 재장전 간격을 늘림 (연사 평균 증가)", r1 > r0 * 1.05, (r1 / r0).toFixed(3));
    }
    // v1.50/1.51: Cyte-09 Resupply = instant reload, infinite ammo
    {
      const w = weapon("kuva_zarr"), o = Object.assign(baseO(), { ext: { reloadCast: 0 } });
      const r = ev(w, ["serration", "split_chamber"], o);
      const fr = w.attacks[0].fr || (w.attacks[0].parts && w.attacks[0].parts[0].fr);
      check("v1.50 리서플라이: 재장전 시간 0, 탄약 무한", r.ammo && r.ammo.resupply && Math.abs(r.rate - fr) / fr < 0.02, "rate " + r.rate.toFixed(2) + " / fr " + fr);
    }
    // v2.34: Resupply has a 0.35 s cooldown between casts (wiki "Resupply") — Kuva Tonkor (magazine 1) with Vile Acceleration +
    // Speed Trigger (fire rate 7.9) would be 1 / (1/7.9 + 0.15) = 3.6 shots/s if every shot could be reloaded by a cast; the
    // cooldown caps it at 1 / 0.35 = 2.86. Kuva Zarr (magazine 5) is not affected.
    {
      const w = weapon("kuva_tonkor"), atk = w.attacks[A.defaultAttack(w)];
      const r = E.evaluate(w, atk, ["Vile Acceleration", "Speed Trigger"].map(M), Object.assign(baseO(), { ext: { reloadCast: 0.15 } })).rate;
      const wz = weapon("kuva_zarr"), az = wz.attacks[A.defaultAttack(wz)];
      const rz = E.evaluate(wz, az, ["Vile Acceleration"].map(M), Object.assign(baseO(), { ext: { reloadCast: 0.15 } })).rate;
      const frz = (az.fr || az.parts[0].fr) * 1.9, ez = 5 / (5 / frz + 0.15);
      check("v2.34 리서플라이 재시전 대기 0.35초: 쿠바 톤코어(탄창 1) 초당 2.86발 상한, 쿠바 자르(탄창 5)는 그대로", Math.abs(r - 1 / 0.35) < 0.02 && Math.abs(rz - ez) / ez < 0.02, `톤코어 ${r.toFixed(2)} · 자르 ${rz.toFixed(2)} (기대 ${ez.toFixed(2)})`);
    }
    // v2.01: Primary Compression on projectile weapons is multiplicative with Serration (wiki note "On projectile weapons, the
    // damage bonus is multiplicative to other damage bonus sources (e.g. Serration)"; effectiveness table: Tonkor (Kuva Tonkor)
    // "Multiplies") — adding Serration must scale the shot by 2.65, not (1 + 1.65 + 5.6) / (1 + 5.6) = 1.25
    {
      const w = weapon("kuva_tonkor"), o = Object.assign(baseO(), { aim: true, arcane: "primary_compression", factions: ["grineer"] });
      const d = (ids) => E.evaluate(w, w.attacks[0], ids.map(M), o).perF.grineer.direct;
      const k = d(["Serration"]) / d([]);
      check("v2.01 프라이머리 컴프레션: 투사체 무기(쿠바 톤코어)는 곱연산 — 서레이션을 넣으면 직격 ×2.65 (합연산이면 ×1.25)", Math.abs(k - 2.65) < 0.06, k.toFixed(3));
    }
    // v2.02: modded magazine capacity rounds to the nearest whole number (wiki Primed Magazine Warp: "For any non-integer magazine
    // values the magazine size is simply rounded to the nearest whole number"). Kuva Tonkor (1 round): Primed Magazine Warp
    // 1.55 -> 2 (arsenal screenshot 2026-11-08 shows 2), Magnetic Capacity 1.4 -> 1
    {
      const w = weapon("kuva_tonkor"), o = baseO();
      const mag = (ids) => { const r = E.evaluate(w, w.attacks[0], ids.map(M), o); return r.ammo ? r.ammo.mag : null; };
      const a = mag(["Primed Magazine Warp"]), b = mag(["Magnetic Capacity"]);
      check("v2.02 탄창 반올림: 쿠바 톤코어 + 프라임드 매거진 워프 = 2발, + 마그네틱 캐퍼시티 = 1발 (위키: 가장 가까운 정수)", a === 2 && b === 1, `PMW ${a} · MC ${b}`);
    }
    // v1.56: proc-stack arcanes expire all at once -> with frequent heat procs Cascadia Flare is near its cap
    {
      const w = weapon("kuva_nukor");   // heat-heavy secondary (kitguns are assembled in app.js)
      const ids = ["primed_heated_charge", "pistol_pestilence", "frostbite", "galvanized_diffusion", "lethal_torrent", "primed_target_cracker", "hornet_strike"];
      const o = baseO();
      const none = ev(w, ids, Object.assign({}, o, { arcane: null })).score;
      const flare = ev(w, ids, Object.assign({}, o, { arcane: "cascadia_flare" })).score;
      const merc = ev(w, ids, Object.assign({}, o, { arcane: "secondary_merciless" })).score;
      // Flare at its cap (+480%) beats Merciless at its cap (+360%) on a weapon that procs heat constantly
      check("v1.56 캐스케디아 플레어 중첩: 화염이 자주 걸리면 머시리스(+360%)보다 강함", flare > merc && flare > none * 1.5, "flare/merc " + (flare / merc).toFixed(2));
    }
    // v1.58: kill stacks start from zero every pack -> between "held the whole time" and "never"
    {
      const w = weapon("kuva_zarr"), ids = ["serration", "galvanized_chamber", "primed_cryo_rounds", "vital_sense"];
      const sc = (patch) => ev(w, ids, Object.assign(baseO(), { arcane: "primary_merciless" }, patch)).score;
      const full = sc({ killRamp: false }), ramp = sc({}), none = sc({ kills: false });
      check("v1.58 처치 중첩은 무리마다 0부터 (중첩 0 < 기본 < 처음부터 최대)", none < ramp && ramp < full * 0.99, `${(none / full).toFixed(2)} < ${(ramp / full).toFixed(2)} < 1`);
    }
    // v1.58: Merciless reload +30% is passive (wiki) -> also on bosses
    {
      const w = weapon("kuva_zarr"), o = Object.assign(baseO(), { scenario: "boss" });
      const r0 = ev(w, ["serration"], Object.assign({}, o, { arcane: null })).rate, r1 = ev(w, ["serration"], Object.assign({}, o, { arcane: "primary_merciless" })).rate;
      check("v1.58 머시리스 재장전 +30%는 보스전에도 적용", r1 > r0 * 1.02, (r1 / r0).toFixed(3));
    }
    // v1.58: an Eximus with Overguard in every pack
    {
      const w = weapon("kuva_zarr"), ids = ["serration", "split_chamber", "primed_cryo_rounds", "vital_sense"];
      const c1 = ev(w, ids, baseO()).perF.grineer.clear, c0 = ev(w, ids, Object.assign(baseO(), { eximus: false })).perF.grineer.clear;
      check("v1.58 무리에 오버가드 엑시무스 포함 (전멸 시간 증가)", c1 > c0 * 1.01, `${c0.toFixed(2)} → ${c1.toFixed(2)}초`);
    }
    // v1.61 (META 팩트체크 ①): valence/innate elements combine after the mods (wiki "Elemental Damage") — the trap
    // "Toxin valence + Cold mod + Heat mod" gives Blast + Toxin, not Viral + Heat
    {
      const o = Object.assign(baseO(), { val: { type: "tox", pct: 0.6 } });
      const w = weapon("kuva_zarr"), sh = ev(w, ["serration", "cryo_rounds", "hellfire"], o).share;
      check("v1.61 독 베일런스 + 냉기 + 화염 모드 = 폭발 + 독 (바이러스 아님)", sh.blast > 0 && sh.tox > 0 && !sh.viral && !sh.heat, JSON.stringify(Object.keys(sh)));
      const pl = weapon("tenet_plinx"), semi = pl.attacks.find((x) => x.en === "Semi-Auto");
      const s2 = E.evaluate(pl, semi, [], o).share;
      check("v1.61 테넷 플링크스(고유 화염) + 독 베일런스 = 가스", s2.gas > 0 && !s2.heat && !s2.tox, JSON.stringify(Object.keys(s2)));
      const nk = weapon("kuva_nukor"), s3 = E.evaluate(nk, nk.attacks[0], [M("Pistol Pestilence")], Object.assign(baseO(), { val: { type: "heat", pct: 0.6 } })).share;
      check("v1.61 고유 2차 원소(뉴코어 방사능)는 조합 안 됨: 독 모드 + 화염 베일런스 = 방사능 + 가스", s3.rad > 0 && s3.gas > 0, JSON.stringify(Object.keys(s3)));
    }
    // v1.61 (META 팩트체크 ②): Devouring/Devastating Attrition works on non-critical hits only and "Bosses ignore this perk" (wiki Laetum)
    {
      const w = weapon("laetum"), a0 = w.attacks[0], a1 = Object.assign({}, a0, { evoEff: Object.assign({}, a0.evoEff || {}, { nc: 10 }) });
      const ids = ["Primed Heated Charge", "Pistol Pestilence", "Frostbite"];
      const ob = Object.assign(baseO(), { scenario: "boss" }), oc = baseO();
      const b0 = E.evaluate(w, a0, ids.map(M), ob).score, b1 = E.evaluate(w, a1, ids.map(M), ob).score;
      const c0 = E.evaluate(w, a0, ids.map(M), oc).score, c1 = E.evaluate(w, a1, ids.map(M), oc).score;
      check("v1.61 어트리션 진화: 보스에겐 미적용, 무리에선 적용", Math.abs(b1 / b0 - 1) < 0.005 && c1 > c0 * 1.5, `boss ${(b1 / b0).toFixed(3)} · crowd ${(c1 / c0).toFixed(2)}`);
    }
    // v2.18: Overwhelming Attrition (wiki Laetum Evolution V: "On Hit that is neither Critical nor applies a Status Effect: +400%
    // damage for 10 seconds. Stacks up to 3 times.", "additive to base damage bonuses such as Hornet Strike") was left out as
    // "conditional", so the 1200% crit Laetum (Secondary Enervate) scored like a weapon with no Evolution V at all.
    {
      const w = weapon("laetum"), a0 = w.attacks.find((x) => x.en === "Incarnon Form");
      const oa = Object.assign({}, a0, { evoEff: Object.assign({}, a0.evoEff || {}, { oaDmg: 4, oaMax: 3, oaDur: 10 }) });
      const ob = Object.assign(baseO(), { scenario: "boss", arcane: "secondary_enervate" });
      const crit = ["Primed Target Cracker", "Lethal Torrent", "Galvanized Diffusion", "Primed Heated Charge", "Pistol Pestilence", "Primed Convulsion"].map(M), hs = crit.concat([M("Hornet Strike")]);
      const r0 = E.evaluate(w, a0, crit, ob).score, r1 = E.evaluate(w, oa, crit, ob).score;          // no base damage mod: damage x13 (kill speed less: armor strip builds up in a long fight)
      const h0 = E.evaluate(w, a0, hs, ob).score, h1 = E.evaluate(w, oa, hs, ob).score;              // with Hornet Strike: damage x15.2 / 3.2 — additive, so less
      // crit chance at 100% or more without Enervate: no hit qualifies, so the buff never starts
      const oc = Object.assign(baseO(), { scenario: "boss", ext: { ccFlat: 1 } });
      const c0 = E.evaluate(w, a0, crit, oc).score, c1 = E.evaluate(w, oa, crit, oc).score;
      check("v2.18 오버웰밍 어트리션(1200%): 에너베이트 치명타 세팅에서 3중첩 = 기본 피해 +1200% 합연산, 치명타 100% 이상이면 발동 안 함",
        r1 / r0 > 5 && r1 / r0 < 13.5 && h1 / h0 > 3 && h1 / h0 < 5 && h1 / h0 < r1 / r0 && Math.abs(c1 / c0 - 1) < 0.005, `x${(r1 / r0).toFixed(2)} · 호넷 x${(h1 / h0).toFixed(2)} · 치명타 122% x${(c1 / c0).toFixed(3)}`);
      // the Devouring Attrition boss switch (v1.61's wiki sentence could not be found again): off by default, o.ncBoss applies it
      const a1 = Object.assign({}, a0, { evoEff: Object.assign({}, a0.evoEff || {}, { nc: 10 }) });
      const nb = ["Primed Heated Charge", "Pistol Pestilence", "Frostbite", "Hornet Strike", "Lethal Torrent", "Galvanized Diffusion"].map(M);
      const b0 = E.evaluate(w, a1, nb, Object.assign(baseO(), { scenario: "boss" })).score, b1 = E.evaluate(w, a1, nb, Object.assign(baseO(), { scenario: "boss", ncBoss: true })).score;
      check("v2.18 디바우링 어트리션 보스 적용 여부는 옵션(o.ncBoss) — 켜면 보스 점수가 크게 오름", b1 > b0 * 3, `x${(b1 / b0).toFixed(2)}`);
      // a riven with −118.8% Impact (the negative players look for on the Laetum) empties the all-Impact direct hit; with no
      // elemental mod that part had no result at all and the riven search stopped with "Cannot read properties of null"
      const w3 = w.attacks.find((x) => x.parts && x.parts.length > 1 && /인카논/.test(x.name || "")) || w.attacks[3];
      const rv = { id: "__riven", ko: "리벤", eff: { ms: 1.48, cd: 1.11, impact: -1.1877 }, drain: 18 };
      let z = null, zerr = "";
      try { z = E.evaluate(w, w3, [rv], Object.assign(baseO(), { arcane: "secondary_enervate" })).score; } catch (e) { zerr = e.message; }
      check("v2.18 부정 충격 리벤으로 직격 피해가 0이 되어도 계산이 멈추지 않음", z > 0 && !zerr, zerr || String(z));
      // Blast on death: counting the killing shot's own procs is an assumption — with o.blastKillShot = false a build that kills every
      // pack enemy in one shot gets no chain from Blast (the 1200% Laetum's Blast order then scores like its other element orders)
      {
        const oaA = Object.assign({}, w3, { parts: w3.parts.map((q) => Object.assign({}, q, { evoEff: Object.assign({}, q.evoEff || {}, { oaDmg: 4, oaMax: 3, oaDur: 10 }) })) });
        const bl = ["Primed Heated Charge", "Frostbite", "Lethal Torrent", "Galvanized Diffusion", "Primed Target Cracker"].map(M);
        const oB = Object.assign(baseO(), { arcane: "secondary_enervate", shieldGate: false });   // v2.40: without the Corpus shield gate, which stops one blast from killing a shielded neighbour (this check is about the option alone)
        const k1 = E.evaluate(w, oaA, bl, oB).score, k0 = E.evaluate(w, oaA, bl, Object.assign({}, oB, { blastKillShot: false })).score;
        const kA = E.evaluate(w, oaA, bl, Object.assign({}, oB, { blastPellet: false })).score;
        check("v2.18 한 방 처치의 폭발 연쇄는 옵션(o.blastKillShot) — 끄면 한 방에 다 죽이는 폭발 세팅의 무리 점수가 내려감", k0 < kA * 0.75 && k0 > 0, `x${(k0 / kA).toFixed(2)}`);
        // v2.45: only the Blast procs of the pellets up to the lethal one go off ("killing blows that inflict at least 1 Blast proc") — between
        // the two bounds; a single target and a build without Blast don't move
        const single = Object.assign({}, oB, { scenario: "single" }); single.targets = E.targetsFor(single);
        const s1 = E.evaluate(w, oaA, bl, single).score, s0 = E.evaluate(w, oaA, bl, Object.assign({}, single, { blastPellet: false })).score;
        const nb = ["Primed Heated Charge", "Lethal Torrent", "Galvanized Diffusion", "Primed Target Cracker"].map(M), n1 = E.evaluate(w, oaA, nb, oB).score, n0 = E.evaluate(w, oaA, nb, Object.assign({}, oB, { blastPellet: false })).score;
        check("v2.45 한 방 처치의 폭발은 적을 죽인 탄까지의 상태이상만 셈 — 전부 셀 때보다 낮고, 안 셀 때보다 높음", k1 < kA * 0.97 && k1 > k0 * 1.02 && s1 === s0 && n1 === n0, `끔 ${k0.toFixed(2)} < ${k1.toFixed(2)} < 전부 ${kA.toFixed(2)}`);
      }
      // v2.19 o.stCap: a target that takes only a few stacks of each status (wiki Acolyte: "can only receive up to 4 stacks of any
      // Status Effect") — off by default (the generic boss takes the full 10); a small cap lowers a boss score that leans on Corrosive
      {
        const cr = ["Primed Target Cracker", "Lethal Torrent", "Galvanized Diffusion", "Pistol Pestilence", "Primed Convulsion", "Primed Heated Charge"].map(M);
        const oG = Object.assign(baseO(), { scenario: "boss", factions: ["grineer"], arcane: "secondary_enervate" });
        const s0 = E.evaluate(w, oa, cr, oG).score, s10 = E.evaluate(w, oa, cr, Object.assign({}, oG, { stCap: 10 })).score, s1 = E.evaluate(w, oa, cr, Object.assign({}, oG, { stCap: 1 })).score;
        check("v2.19 상태이상 중첩 제한 대상은 옵션(o.stCap) — 기본은 10중첩 그대로, 1중첩으로 제한하면 부식에 기대는 그리니어 보스 점수가 내려감", Math.abs(s10 / s0 - 1) < 1e-9 && s1 < s0 * 0.9 && s1 > 0, `x${(s1 / s0).toFixed(2)}`);
      }
      // v2.20: one step of the kill-time loop is never longer than one fire interval (status stacks are read once per step; at a
      // fixed 0.2 s a 16.7 shots/s weapon landed 3 shots on the stacks of the step's start) — so a fast weapon's score no longer
      // moves with o.dt (0.2 vs 0.1 s; both become 1/16.7 s)
      {
        const fast = ["Primed Target Cracker", "Lethal Torrent", "Anemic Agility", "Galvanized Diffusion", "Primed Heated Charge", "Pistol Pestilence", "Primed Convulsion"].map(M);
        const oF = Object.assign(baseO(), { scenario: "boss", arcane: "secondary_enervate" });
        const d2 = E.evaluate(w, oa, fast, Object.assign({}, oF, { dt: 0.2 })).score, d1 = E.evaluate(w, oa, fast, Object.assign({}, oF, { dt: 0.1 })).score;
        check("v2.20 처치 시간 계산의 한 스텝이 발 간격을 넘지 않음 — 연사가 빠른 무기의 점수가 스텝 길이(0.2초 ↔ 0.1초)에 따라 달라지지 않음", Math.abs(d2 / d1 - 1) < 1e-6 && d2 > 0, `x${(d2 / d1).toFixed(4)}`);
      }
    }
    // v1.62: community builds read from their source compete with the search (cfg.seeds) — a stronger one becomes #1,
    // one with mods the game won't equip together is never returned
    {
      const w = weapon("kuva_zarr"), o = baseO();
      const cands = ["serration", "split_chamber"].map(M);
      const strong = { name: "seed", mods: ["serration", "split_chamber", "primed_cryo_rounds", "vital_sense"].map(M) };
      const clashing = { name: "clash", mods: ["serration", "split_chamber", "critical_delay", "point_strike", "primed_cryo_rounds", "vital_sense"].map(M) };
      const top = E.optimize(w, w.attacks[0], cands, o, { slots: 8, beam: 5, seeds: [strong, clashing] })[0];
      const ids = top.mods.map((m) => m.id);
      check("v1.62 더 강한 커뮤니티 세팅이 1위가 되고, 같이 못 끼는 세팅은 제외", top.community === "seed" && !ids.includes("point_strike"), ids.join(","));
    }
    // v1.64: Nightwatch Napalm ticks "each have a fixed 68% chance to proc Heat status ... only 3 seconds" and
    // "Heat status damage is affected by Heat mods" (wiki Nightwatch Napalm) — even when the heat mod is combined away
    {
      const w = weapon("kuva_ogris"), atk = w.attacks[A.defaultAttack(w)], o = baseO();
      const nh = (names) => (E.evaluate(w, atk, names.map(M), o).perF.grineer.dotBy || {}).napalmHeat || 0;
      const base = nh(["Nightwatch Napalm", "Infected Clip"]), hot = nh(["Nightwatch Napalm", "Infected Clip", "Hellfire"]);
      check("v1.65 나이트워치 네이팜 틱의 화염 상태이상 피해 반영, 화염 모드로 증가 (가스로 섞여도)", base > 0 && hot > base * 1.5, `${Math.round(base)} → ${Math.round(hot)}`);
    }
    // v1.64: those napalm Heat procs also strip armor (wiki "Heat": "reduces their armor by up to 50%") — napalm speeds up
    // Grineer kills more while they still have armor than once the armor is already gone
    {
      const w = weapon("kuva_ogris"), atk = w.attacks[A.defaultAttack(w)];
      const cl = (names, strip) => E.evaluate(w, atk, names.map(M), Object.assign(baseO(), { factions: ["grineer"], level: 150, ext: { armorStrip: strip } })).perF.grineer.clear;
      const g0 = cl(["Serration"], 0) / cl(["Serration", "Nightwatch Napalm"], 0), g1 = cl(["Serration"], 0.999) / cl(["Serration", "Nightwatch Napalm"], 0.999);
      check("v1.65 네이팜 화염 상태이상이 방어구를 깎음 (방어구가 남은 그리니어에서 네이팜 효과가 더 큼)", g0 > g1 * 1.1, `방어구 있음 ×${g0.toFixed(2)} · 없음 ×${g1.toFixed(2)}`);
    }
    // v1.66 (user's arsenal 2026-11-03, Kuva Ogris on Cyte-09): Malignant Force toxin + Heat valence = Gas, the Violet shard's
    // Electricity stays Electricity — shard elements come after the valence, not before it
    {
      const w = weapon("kuva_ogris"), atk = w.attacks[A.defaultAttack(w)];
      const o = Object.assign(baseO(), { val: { type: "heat", pct: 0.287 }, ext: { elem: { elecmod: 1 } } });
      const sh = E.evaluate(w, atk, [M("Malignant Force")], o).share;
      check("v1.66 멀리그난트 포스(독) + 화염 베일런스 + 보라 샤드(전기) = 가스 + 전기 (부식 아님, 아스날)", sh.gas > 0 && sh.elec > 0 && !sh.corr, JSON.stringify(Object.keys(sh)));
    }
    // v1.66: semi-auto weapons fire at their modded rate (Accessibility "Fire Manual Trigger Weapons Continuously") — no 3.5 cap
    {
      const w = weapon("kuva_ogris"), atk = w.attacks[A.defaultAttack(w)];
      const r = E.evaluate(w, atk, ["Vile Acceleration", "Speed Trigger"].map(M), Object.assign(baseO(), { ext: { reloadCast: 0 } })).rate;   // Resupply: no reload pause
      check("v1.66 반자동 연사 상한 없음 (쿠바 오그리스 + 바일 액셀러레이션 + 스피드 트리거 = 3.75발)", Math.abs(r - 3.75) < 0.05, r.toFixed(2));
    }
    // v1.66: napalm Heat stacks refresh each other and keep ramping (wiki "Heat") — Heat damage grows faster than linearly
    {
      const p = { hp: 1e12, sh: 0, og: 0, ar0: 0, strip: 0, r: 2, D: 0, blast: 0, F: 0, dot: {}, napH: 1, pv: 0, ph: 0, pc: 0, pk: 0, pm: 0,
        cc: 0, cd: 1, nc: 0, corrMax: 10, dt: 0.05, tmax: 60, Tdur: 6, dotN: {} };
      const d5 = E.ttk(p, 5), d10 = E.ttk(p, 10);
      check("v1.66 네이팜 화염 중첩은 서로 갱신되어 계속 쌓임 (10초 피해 > 5초 피해 × 3)", d5 > 0 && d10 > d5 * 3, `5초 ${d5.toFixed(0)} · 10초 ${d10.toFixed(0)}`);
    }
    // v1.64: Cyte-09 Resupply = an Extra Hit of 25% x strength per hit in the chosen element with its forced status
    // (wiki Resupply/Extra Hit); napalm ticks don't trigger it ("Extra Hit mechanics which function by buffing your
    // weapon's magazine (e.g. Resupply) do not")
    {
      const w = weapon("kuva_ogris"), atk = w.attacks[A.defaultAttack(w)], ids = ["Serration", "Nightwatch Napalm"].map(M);
      const r0 = E.evaluate(w, atk, ids, Object.assign(baseO(), { ext: { reloadCast: 0 } }));
      const r1 = E.evaluate(w, atk, ids, Object.assign(baseO(), { ext: { reloadCast: 0, xhit: 0.25 * 2.98, xhitElem: "corr" } }));
      const g0 = r0.perF.grineer, g1 = r1.perF.grineer;
      check("v1.65 리서플라이 추가 타격(위력 298% → 74.5%)이 직격·폭발 피해를 올리고 네이팜은 그대로", g1.direct > g0.direct * 1.4 && Math.abs((g1.dotBy.napalm || 0) / (g0.dotBy.napalm || 1) - 1) < 0.01,
        `hit ×${(g1.direct / g0.direct).toFixed(2)} · napalm ×${((g1.dotBy.napalm || 0) / (g0.dotBy.napalm || 1)).toFixed(3)}`);
    }
    // v2.21: a status effect made by an Extra Hit uses the Extra Hit's damage as its Modded Base Damage (wiki "Extra Hit" notes:
    // "This allows Elemental Bonuses to contribute to the Modded Base Damage of a status effect when they normally would not",
    // example "100 base damage with Infected Clip will deal an Extra Hit of 100 × (1 + .9) × 0.3 = 57 damage. The resulting Toxin
    // status effect will deal 57 × (1 + .9) × 0.5 = 54.15 damage per tick") — an ordinary Toxin proc of that weapon ticks for
    // 100 × 1.9 × 0.5 = 95, so the forced one is worth 0.57 of it. Before: 0.30 (only the Extra Hit percentage), which left the
    // forced Electricity procs of Cyte-09's Resupply about 8 times too small on a weapon with +585% elemental damage.
    {
      const w = weapon("braton_prime"), atk = w.attacks.find((a) => a.en === "Normal Attack" && !a.parts), ids = ["Infected Clip"].map(M);
      const o = (x) => Object.assign(baseO(), { ext: { reloadCast: 0, xhit: x, xhitElem: "tox" } });
      const r0 = E.evaluate(w, atk, ids, o(1e-9)), r1 = E.evaluate(w, atk, ids, o(0.3));
      const f = Object.keys(r0.perF)[0], d0 = r0.perF[f].dotBy.tox, d1 = r1.perF[f].dotBy.tox;
      const own = r0.procs.tox - r0.ms;            // Toxin procs from the shot's own status chance (one forced proc per projectile taken out)
      const wgt = (d1 - d0) / d0 * own / r0.ms;    // one forced proc against one ordinary Toxin proc
      check("v2.21 추가 타격(리서플라이)의 확정 상태이상은 추가 타격 피해가 기준 — 위키 예시 57 × 1.9 × 0.5 = 54.15 (보통 독 틱 95의 0.57배)", Math.abs(wgt - 0.57) < 0.01, `0.57 기대, 계산 ${wgt.toFixed(3)} (독 자체 ${own.toFixed(3)}/발, 멀티샷 ${r0.ms})`);
      // the matching elemental bonus counts when it is combined away (wiki: "This also works if the mod is part of a combined
      // element, such as having both an Infected Clip and Cryo Rounds"): Viral build, forced Toxin → 100 × 2.8 × 0.3 × 1.9 × 0.5
      // = 79.8 a tick against 95 for a plain Infected Clip Toxin proc
      const ids2 = ["Infected Clip", "Cryo Rounds"].map(M);
      const v1 = E.evaluate(w, atk, ids2, o(0.3)), fv = v1.perF[f];
      const per1 = d0 / own;                       // total damage of one ordinary Toxin proc (Infected Clip only)
      const wv = (fv.dotBy.tox || 0) / (v1.ms * per1);
      check("v2.21 합쳐진 원소(바이러스)에서도 확정 독은 독 모드 보너스를 받음 — 100 × 2.8 × 0.3 × 1.9 × 0.5 = 79.8 (보통 독 틱 95의 0.84배)", Math.abs(wv - 0.84) < 0.015, `0.84 기대, 계산 ${wv.toFixed(3)}`);
    }
    // v2.21 (independent review): the two checks above run with no faction mod. "The Damage over Time formula applies Faction
    // Damage Bonuses again, allowing status effects created by an Extra Hit to 'triple-dip'" — an ordinary proc already takes the
    // faction bonus twice, so with Primed Bane of Grineer (x1.55) the forced proc is worth 0.57 × 1.55 = 0.8835 of an ordinary one
    // against Grineer and stays 0.57 against the others.
    {
      const w = weapon("braton_prime"), atk = w.attacks.find((a) => a.en === "Normal Attack" && !a.parts), ids = ["Infected Clip", "Primed Bane Of Grineer"].map(M);
      const o = (x) => Object.assign(baseO(), { ext: { reloadCast: 0, xhit: x, xhitElem: "tox" } });
      const r0 = E.evaluate(w, atk, ids, o(1e-9)), r1 = E.evaluate(w, atk, ids, o(0.3));
      const own = r0.procs.tox - r0.ms;
      const wg = (f) => (r1.perF[f].dotBy.tox - r0.perF[f].dotBy.tox) / r0.perF[f].dotBy.tox * own / r0.ms;
      check("v2.21 추가 타격의 확정 상태이상은 팩션 피해를 세 번 받음 — 프라임드 베인 오브 그리니어: 그리니어 0.57 × 1.55 = 0.88, 코퍼스 0.57", Math.abs(wg("grineer") - 0.8835) < 0.01 && Math.abs(wg("corpus") - 0.57) < 0.01, `그리니어 ${wg("grineer").toFixed(3)} · 코퍼스 ${wg("corpus").toFixed(3)}`);
    }
    // v2.21: a conditional "+X Base Damage" of an Incarnon evolution (Boar Reified Bane "On Reload From Empty: Increase Base Damage
    // by +14") is base damage like the unconditional one — the shot's own Impact/Puncture/Slash grow with it. Before, only the
    // elemental base grew: the physical coefficients of Boar Prime summed to 40 / 54 = 0.74 instead of 1.
    {
      const w = weapon("boar_prime"), atk = w.attacks.find((a) => a.en === "Normal Attack");
      const r = E.evaluate(w, atk, [{ id: "__riven", eff: { baseAdd: 14 } }], baseO());
      const phys = ["impact", "punct", "slash"].reduce((q, t) => q + (r.layout.coef[t] || 0), 0);
      check("v2.21 진화의 조건부 기본 피해(보어 리이파이드 베인 +14)가 물리 피해에도 나뉨 — 물리 계수 합 1", Math.abs(phys - 1) < 0.005 && Math.abs(r.Btot - 54) < 0.01, `물리 계수 합 ${phys.toFixed(3)} · 기준 피해 ${r.Btot}`);
    }
    // v1.63 (대기열 0): impact + explosion of one shot under different wiki names must be one default attack
    // (wiki AttackParentIndex). Lenz = Charged Shot + Initial Blast + Bubble Collapse; Penta = Grenade Impact + Grenade Detonation.
    {
      const want = { lenz: ["Charged Shot", "Initial Blast", "Bubble Collapse"], penta: ["Grenade Impact", "Grenade Detonation"], aegrit: ["Direct Hit", "Detonation"],
        astilla: ["Slug Impact", "Glass Explosion"], tenet_envoy: ["Grenade Impact", "Rocket Explosion"], stug: ["Blob Embed", "Blob Explosion"] };
      let bad = "";
      for (const id in want) {
        const a = weapon(id).attacks[0], got = (a.parts || [a]).map((x) => x.en);
        if (want[id].some((n) => !got.includes(n))) bad += `${id}: ${got.join("+")} · `;
      }
      // Castanas: mid-flight and embedded detonation are either/or (wiki) — never summed
      const c = weapon("castanas").attacks.find((x) => x.parts && x.parts.some((p) => /Mid-Flight/.test(p.en)) && x.parts.some((p) => /Embedded/.test(p.en)));
      if (c) bad += "castanas 비행 중 + 박힌 뒤 기폭을 합침";
      check("v1.63 직격·폭발 이름이 다른 무기의 기본 공격 = 한 발 전체 (렌즈 3부분·펜타·아에그리트·아스틸라·엔보이·스터그)", !bad, bad);
    }
    // v1.68 (묶음 3 런처): cluster bombs come out of every cannonball / charged arrow — wiki Zarr "splitting into 6 smaller
    // projectiles … each main projectile will always produce 6 cluster bombs", Kuva Bramma "explodes … then splits into 3 small
    // bombs" (wiki attack data Multishot 3 for Kuva Zarr / Kuva Bramma). The default attack must carry them.
    {
      const want = { kuva_zarr: ["Cannon Mode Cluster Bomb Explosion", 3], zarr: ["Cannon Mode Cluster Bomb Explosion", 6], kuva_bramma: ["Cluster Bomb Explosion", 3] };
      let bad = "";
      for (const id in want) {
        const a = weapon(id).attacks[0], n = (a.parts || [a]).filter((x) => x.en === want[id][0]).length;
        if (n !== want[id][1]) bad += `${id}: ${want[id][0]} ×${n} (위키 ${want[id][1]}) · `;
      }
      check("v1.68 쿠바 자르·자르·쿠바 브람마 기본 공격에 집속탄(위키 개수)이 들어감", !bad, bad);
    }
    // v1.69 (묶음 4 저격총): burst weapons — wiki Fire Rate: "Fire Rate: Number of bursts per second if Burst Delay is 0
    // seconds … This is the 'Fire Rate' value listed in the arsenal", Burst Count shots per burst. Shots per second must be
    // BurstCount / (1/FireRate + BurstCount × BurstDelay) (= DE export fireRate: Perigale 6.06, Hind 6.25, Quartakk 6.33,
    // Sicarus 7.39), not the arsenal value (bursts per second: Perigale 2).
    {
      const want = { perigale_prime: 6.06, perigale: 6.06, hind: 6.25, quartakk: 6.33, sicarus: 7.39, burston: 7.83 };
      let bad = "";
      for (const id in want) {
        const a = weapon(id).attacks.find((x) => x.burst) || weapon(id).attacks[0];
        if (!(Math.abs(a.fr - want[id]) < 0.05)) bad += `${id}: 초당 ${(+a.fr).toFixed(2)}발 (게임 ${want[id]}) · `;
      }
      // negative fire rate does not stretch the burst delay (wiki "Burst Delay is not affected by net negative Fire Rate bonuses")
      const w = weapon("perigale_prime"), a = w.attacks[0], o = baseO();
      const r0 = E.evaluate(w, a, ["Galvanized Chamber"].map(M), o).rate, r1 = E.evaluate(w, a, ["Galvanized Chamber", "Critical Delay"].map(M), o).rate;
      check("v1.69 점사 무기 연사 = 점사 발 수 ÷ (1/연사 + 발 수 × 점사 간격) (페리게일·힌드·쿼타크·시카루스·버스턴) · 음수 연사는 점사 간격을 늘리지 않음", !bad && r1 / r0 > 0.905, bad + "크리티컬 딜레이 연사 비 " + (r1 / r0).toFixed(3));
    }
    // v1.77 (묶음 5 활): wiki Fire Rate "Fire Rate and Charge Time": "Charge Time = Base Charge Time / (1 + Mod Bonus)", "charge time
    // cannot go above 10 times the base charge time"; bows: "Effective Fire Rate = 1 / (Modded Charge Time + Modded Reload Time)";
    // Lanka: "1 / Modded Charge Time"; other charge weapons: "1 / (Modded Charge Time + 1 / Modded Fire Rate)". Wiki comment check:
    // Daikyu + Speed Trigger charge time 0.45 s in game.
    {
      const near = (x, y) => Math.abs(x - y) < 0.01 * y;
      const rt = (id, en, mods) => { const w = weapon(id), a = w.attacks.find((x) => x.en === en) || w.attacks[0]; return E.evaluate(w, a, mods.map(M), baseO()).rate; };
      const got = {
        daikyu: rt("daikyu", "Charged Shot", []), daikyuST: rt("daikyu", "Charged Shot", ["Speed Trigger"]),
        lenz: rt("lenz", weapon("lenz").attacks[0].en, []), lanka: rt("lanka", "Charged Shot", []), opticor: rt("opticor", "Charged Shot", []),
        nataruk: rt("nataruk", "Perfect Shot", []),
      };
      const want = { daikyu: 1 / (1 + 0.6), daikyuST: 1 / (1 / 2.2 + 0.6), lenz: 1 / (1.2 + 0.6), lanka: 10 / (10 * 1 + 2), opticor: 5 / (5 * (2 + 1) + 2), nataruk: 1 / (0.7 + 0.05) };
      let bad = "";
      for (const k in want) if (!near(got[k], want[k])) bad += `${k}: 초당 ${got[k].toFixed(3)}발 (위키 공식 ${want[k].toFixed(3)}) · `;
      check("v1.77 충전 무기 발 간격 = 충전 시간 ÷ (1 + 연사 보너스) (+ 활은 재장전, 랑카는 충전만, 나머지는 + 1/연사) — 다이큐·렌즈 기본 공격·나타루크 퍼펙트 샷·랑카·옵티코", !bad, bad);
    }
    // v1.81 (묶음 5 활): bows default to the charged shot. Wiki Fire Rate gives the bow cadence only for charged shots
    // ("Effective Fire Rate = 1 / (Modded Charge Time + Modded Reload Time)"); uncharged/quick shots have no wiki cadence and are
    // not what bow builds are made for. Combined attacks (Lenz, Kuva Bramma, Evensong) already start with the charged shot.
    {
      const A = window.WF_APP;
      const ids = ["paris", "paris_prime", "nataruk", "daikyu_prime", "cernos_prime", "dread", "mk1_paris", "lenz", "evensong", "kuva_bramma"];
      let bad = "";
      for (const id of ids) { const w = W.find((x) => x.id === id); if (!w) { bad += id + " 없음 · "; continue; } const en = w.attacks[A.defaultAttack(w)].en; if (!/Charged/.test(en) || /^Incarnon/.test(en)) bad += `${id}: ${en} · `; }
      check("v1.81 활 기본 공격 = 충전 사격 (패리스·나타루크·다이큐 프라임·서노스 프라임·드레드 — 비충전·퀵 사격 아님, 인카논 형태 아님)", !bad, bad);
    }
    // v2.13 (대기열 7b, 2026-11-12): Epitaph/Epitaph Prime default to the Charged Shot. The wiki weapon data lists it as the weapon's
    // first attack (AttackIndex 1 "Charged Shot", weapon Trigger "Semi / Charge" — the only non-bow weapons that do); before this the
    // default was the uncharged direct + AoE shot, which the calculator itself scores 13% (Prime) / 45% (Epitaph) slower in the crowd.
    {
      const A = window.WF_APP;
      let bad = "";
      for (const id of ["epitaph", "epitaph_prime"]) { const w = W.find((x) => x.id === id); if (!w) { bad += id + " 없음 · "; continue; } const en = w.attacks[A.defaultAttack(w)].en; if (en !== "Charged Shot") bad += `${id}: ${en} · `; }
      for (const id of ["drakgoon", "kuva_drakgoon", "staticor", "mutalist_cernos"]) { const w = W.find((x) => x.id === id); if (w && /^(Charged|Fully)/.test(w.attacks[A.defaultAttack(w)].en)) bad += `${id}: 충전 사격이 기본이 됨 · `; }
      check("v2.13 에피타프·에피타프 프라임 기본 공격 = 충전 사격 (위키 첫 공격), 드락군·스태티코어·뮤탈리스트 세르노스는 그대로", !bad, bad);
    }
    // v2.14 (대기열 0b, 2026-11-13): Zakti/Zakti Prime "Gas Cloud" is the dart's one-time AoE burst, not a lingering cloud — wiki
    // data: AttackParentIndex 1, no EffectDuration, FireRate equal to the dart (the lingering clouds of Pox/Mutalist Cernos all have
    // EffectDuration and FireRate 1); Overframe 131876 "Darts explode in a 3.8 meter radius after 1 second on impact", 20081 "~70% of
    // the damage is in the gas explosion". Before v2.14 the default attack was the dart alone (30 of 130 damage, Prime).
    {
      const A = window.WF_APP;
      let bad = "";
      for (const id of ["zakti", "zakti_prime"]) { const w = W.find((x) => x.id === id); if (!w) { bad += id + " 없음 · "; continue; } const en = w.attacks[A.defaultAttack(w)].en; if (!/Gas Cloud/.test(en) || !/\+/.test(en)) bad += `${id}: ${en} · `; }
      for (const id of ["pox", "mutalist_cernos"]) { const w = W.find((x) => x.id === id); if (w && w.attacks.some((a) => /\+.*(Poison|Toxin) Cloud/.test(a.en))) bad += `${id}: 지속 구름이 묶임 · `; }
      check("v2.14 자크티·자크티 프라임 기본 공격 = 다트 + 가스 폭발 한 번 (폭스·뮤탈리스트 세르노스 지속 구름은 그대로 따로)", !bad, bad);
    }
    // v2.15 (대기열 0b, 2026-11-14): Torid "Poison Cloud" — wiki data Toxin 40 with EffectDuration 10 / FireRate 1; wiki3.jp Torid
    // stats "合計ダメージ 400", "damage over time for 10 seconds", Update 14.2 "40 DPS in Gas Cloud" → 10 ticks per grenade (was 1).
    {
      const w = W.find((x) => x.id === "torid");
      const a = w && w.attacks.find((x) => /Poison Cloud/.test(x.en) && /\+/.test(x.en));
      const n = a ? a.parts.filter((q) => q.en === "Poison Cloud").length : 0;
      check("v2.15 토리드 독 구름 = 1초마다 40 × 10초 (한 발에 10틱)", n === 10, "구름 틱 " + n);
    }
    // v1.85 (묶음 5, 2026-11-06 22시): Nataruk reload — wiki data Reload 0.6 vs game data 0.05; bow cadence 1/(charge + reload)
    // flips the #1 (both-ends run) → every Nataruk attack (Perfect Shot too) is withheld until the Arsenal value is known. The old
    // punch-through gap is handled (INF_BODY_PT), so it no longer withholds by itself.
    {
      const g = weapon("nataruk").gaps || [];
      check("v1.85 나타루크 재장전 0.6/0.05 미확정 → 모든 공격 추천 보류 (관통 항목은 처리됨)", g.some((x) => x.cat === "all") && !g.some((x) => x.type === "punch-through-rule"), JSON.stringify(g.map((x) => x.cat + ":" + x.type)));
    }
    // v1.90 (버스튼 프라임 질문 2026-11-07): Reaver's Rapture "On Full Burst Hit: +20% Damage, resets on Reload", "Caps at 5x",
    // "cannot be stacked in Incarnon form" was a flat +100% on both forms; Forceful Finality "+5 Base Multishot on final magazine
    // burst" ("added before mods") was left out; auto evolutions were picked with no mods (Reaver's Rapture over Absolute Valor)
    {
      const A = window.WF_APP, st = A.st, w0 = weapon("burston_prime"), o = baseO();
      const ev = (sel, ai, mods) => { const w = A.applyEvos(w0, sel); return E.evaluate(w, w.attacks[ai], mods || [], o); };
      const riv = { id: "__riven", eff: { cd: 1.466, cc: 1.701, tox: 0.957, mag: -0.432 } };
      const rA = ev({ 2: 1, 3: 2, 4: 0 }, 1), rB = ev({ 2: 1, 3: 2, 4: 0 }, 1, [riv]), rI = ev({ 2: 1, 3: 2, 4: 0 }, 0);
      check("v1.90 버스튼 리버즈 랩처: 탄창 45발 = 점사 15번 → 평균 4중첩(+80%), 탄창 −43.2% = 26발(점사 8번 + 2발) → 발마다 평균 (3×25 + 2×5)/26중첩, 인카논 형태 미적용", Math.abs(rA.dmgb - 0.8) < 1e-6 && Math.abs(rB.dmgb - 0.2 * 85 / 26) < 1e-6 && rI.dmgb === 0, [rA.dmgb, rB.dmgb, rI.dmgb].join(" / "));
      // v1.90 독립 검토: 3의 배수가 아닌 탄창은 마지막 점사가 1~2발 — 마지막 점사 멀티샷 +5는 그 발에만 (위키 Burston Prime 팁)
      const mR = ev({ 2: 0, 3: 2, 4: 1 }, 1, [riv]).ms;
      check("v1.90 포스풀 피날리티 + 탄창 26발: 마지막 점사는 2발 → 발마다 평균 멀티샷 1 + 5×2/26", Math.abs(mR - (1 + 10 / 26)) < 1e-6, mR);
      const mF = ev({ 2: 0, 3: 2, 4: 1 }, 1).ms, mS = ev({ 2: 1, 3: 2, 4: 1 }, 1).ms, mI = ev({ 2: 0, 3: 2, 4: 1 }, 0).ms;
      check("v1.90 버스튼 포스풀 피날리티: 마지막 점사 기본 멀티샷 +5 → 점사 15번 평균 ×1.333 (포트리스 샐보·인카논 형태는 1)", Math.abs(mF - 4 / 3) < 1e-6 && mS === 1 && mI === 1, [mF, mS, mI].join(" / "));
      const ids = ["amalgam_serration", "critical_delay", "primed_cryo_rounds", "vile_acceleration", "galvanized_chamber", "gilded_truth", "vital_sense", "__riven"];
      const keep = { base: st.base, weapon: st.weapon, atk: st.atk, evoSel: st.evoSel, evoManual: st.evoManual, results: st.results };
      st.base = w0; st.evoSel = { 2: 1, 3: 1, 4: 0 }; st.evoManual = {}; st.weapon = A.applyEvos(w0, st.evoSel); st.atk = 1;
      st.results = { o: Object.assign(A.readOpts(), { targets: null }), owned: { eff: riv.eff } };
      const ns = typeof A.betterEvo === "function" ? A.betterEvo({ ids, val: null, arcane: "primary_merciless" }) : null;
      Object.assign(st, keep);
      check("v1.90 자동 진화를 추천 세팅으로 다시 고름: 치명타 세팅이면 진화 IV = 앱솔루트 밸러 (모드 없이 고른 리버즈 랩처 아님)", ns && ns[4] === 1, JSON.stringify(ns));
    }
    // v1.91 (사용자 2026-11-07 "적이 일자로 정렬되어 있을 확률이 얼마나 된다고"): punch-through extra hits came from a flat
    // "2 enemies lined up behind the target" — now from the crowd model (density × body width × mean depth ≈ 0.17)
    {
      const w = weapon("burston_prime"), a = w.attacks.find((q) => q.en === "Normal Attack");
      const rS = E.evaluate(w, a, [M("Primed Shred")], baseO()), rN = E.evaluate(w, a, [], baseO());
      check("v1.91 관통 무리: 프라임드 슈레드(2.2m)로 한 발이 맞히는 적 1.1~1.25명 (줄 선 적 = 밀도 × 몸 폭 × 무리 깊이), 관통 없으면 1명", rS.K > 1.1 && rS.K < 1.25 && rN.K === 1, rS.K.toFixed(3) + " / " + rN.K);
    }
    // v1.92 (사용자 2026-11-07 "헤비 칼리버의 정확도 패널티 … 정확히 얼마나"): Heavy Caliber "+2.97 spread" (wiki rank table, flat
    // degrees on the max deviation) was free in the calculator — now the share of shots that still land on a 0.6 × 1.8 m enemy at
    // 2–20 m falls with the wider cone (Burston Prime 0–8° → 0–10.97°: avg 4° → 5.49°)
    {
      const w = weapon("burston_prime"), a = w.attacks.find((q) => q.en === "Normal Attack");
      const r = E.evaluate(w, a, [M("Heavy Caliber")], baseO()), r0 = E.evaluate(w, a, [M("Serration")], baseO());
      const sg = W.find((x) => x.id === "hek") || W.find((x) => x.cls === "shotgun" && x.attacks[0].spread);
      const rv = E.evaluate(sg, sg.attacks[0], [M("Vicious Spread")], baseO());
      check("v1.92 헤비 칼리버 탄 퍼짐 +2.97°: 버스튼 프라임 맞는 비율 ×0.76 (평균 퍼짐 4° → 5.49°), 서레이션은 1, 비셔스 스프레드도 1 미만", r.accF > 0.70 && r.accF < 0.82 && r0.accF === 1 && rv.accF < 1, [r.accF, r0.accF, sg.id + " " + rv.accF].join(" / "));
    }
    // v1.93 (머솔론 질문 2026-11-07): the "+60% fire rate / crit damage" seen on every Arsenal screenshot (open issue since
    // Kuva Ogris) is the companion's Bond mods — Tenacious Bond "+1.2x" flat final crit multiplier (formula 1 + tier × (crit multi
    // − 1 + final)) and Reinforced Bond "+60% Fire Rate". Burston Prime build A + riven: crit 6.6 → 7.8 (Arsenal 7.8); on by default.
    {
      const mb = (id) => document.querySelector(`#miscbuffs input.mb[value="${id}"]`);
      const G = (window.WF_BUFFS.misc || []).filter((x) => x.gear);
      const w = A.applyEvos(weapon("burston_prime"), { 2: 1, 3: 2, 4: 1 }), a = w.attacks.find((q) => q.en === "Normal Attack");
      const ids = ["Amalgam Serration", "Critical Delay", "Primed Cryo Rounds", "Vile Acceleration", "Galvanized Chamber", "Gilded Truth", "Vital Sense"].map(M)
        .concat([{ id: "__riven", eff: { cd: 1.466, cc: 1.701, tox: 0.957, mag: -0.432 } }]);
      const ext = window.WF_BUFFS.merge(G.map((x) => x.fx(w)));
      const r0 = E.evaluate(w, a, ids, baseO()), r1 = E.evaluate(w, a, ids, Object.assign(baseO(), { ext }));
      const wm = weapon("dual_ichor"), rm0 = E.evaluate(wm, wm.attacks[0], [], baseO()), rm1 = E.evaluate(wm, wm.attacks[0], [], Object.assign(baseO(), { ext: window.WF_BUFFS.merge(G.map((x) => x.fx(wm))) }));
      const ok = G.length === 2 && mb("tenacious_bond") && mb("tenacious_bond").checked && mb("reinforced_bond") && mb("reinforced_bond").checked
        && Math.abs(r0.cd - 6.6) < 0.05 && Math.abs(r1.cd - 7.8) < 0.05 && r1.rate > r0.rate * 1.05 && Math.abs(rm1.cd - rm0.cd - 1.2) < 1e-9 && rm1.rate === rm0.rate;
      check("v1.93 동반자 본드 모드(기본 켬): 터네이셔스 본드 치명타 배율 +1.2 (버스튼 빌드 A 6.6 → 7.8 = 아스날), 리인포스드 본드 연사 +60%, 근접은 치명타 배율만 +1.2(v2.23)·공격 속도 그대로", ok,
        [G.length, r0.cd.toFixed(2), r1.cd.toFixed(2), (r1.rate / r0.rate).toFixed(3), rm0.cd + "=" + rm1.cd].join(" / "));
    }
    // v2.08 (묶음 18 인카논): Braton Munitions Grit "Multishot consumes ammo … and does +54% Damage" — wiki Braton Prime Incarnon
    // notes: "Damage bonus only applies to shots generated by multishot", "multiplicative to other damage buffs". With n projectiles
    // per shot only (n − 1) get it → average 1 + 0.54 (n − 1) / n (no mods: Munitions Grit's own +20% → n = 1.2 → ×1.09, not ×1.54).
    {
      const w = A.applyEvos(weapon("braton_prime"), { 2: 1, 3: 0, 4: 0 }), a = w.attacks.find((q) => q.en === "Incarnon Form");
      const mods = ["Split Chamber", "Vigilante Armaments"].map(M);
      const r1 = E.evaluate(w, a, mods, baseO()), k0 = E.evaluate(w, a, [], baseO()).evoM, k1 = r1.evoM, dn = r1.inc && r1.inc.drainN;
      const n1 = 1 + 0.2 + 0.9 + 0.6, want1 = 1 + 0.54 * (n1 - 1) / n1;
      check("v2.08 브래튼 무니션즈 그릿 피해 +54%는 멀티샷으로 생긴 탄에만 (모드 없음 ×1.09, 멀티샷 2.7배 ×" + want1.toFixed(2) + "), 인카논 탄은 탄마다 소모(×2.7 빨리 닳음)", k0 != null && Math.abs(k0 - (1 + 0.54 * 0.2 / 1.2)) < 0.01 && Math.abs(k1 - want1) < 0.01 && Math.abs((dn || 0) - n1) < 0.05, [k0, k1, dn].map((x) => x == null ? "없음" : x.toFixed(3)).join(" / "));
    }
    // v1.96 (테넷 글랙시온 질문 2026-11-07): shots per magazine = magazine / AmmoCost — beams use 0.5 ammo per tick (wiki Tenet
    // Glaxion "Consumes 0.5 ammo per tick of damage"), so a 90-round magazine lasts 180 ticks; Primary Plated Round's 10 s covers
    // 10 / (180/12 + 2 s reload) of the cycle (wiki Plated Round: "Double the amount shown for most continuous weapons")
    {
      const tg = weapon("tenet_glaxion"), a0 = tg.attacks[0], o = Object.assign(baseO(), { killRamp: false });
      const r0 = E.evaluate(tg, a0, [], o), rP = E.evaluate(tg, a0, [], Object.assign({}, o, { arcane: "primary_plated_round" }));
      const wantRate = 180 / (180 / 12 + (1 - 0.2) * 0.6 / 2 + 2), wantPl = 15 * Math.sqrt(5 * 90) / 100 * 10 / (180 / 12);
      check("v1.96 빔 탄약 0.5/틱: 테넷 글랙시온 탄창 90 = 180틱 (발 간격·재장전 주기), 연속 사격 플레이티드 라운드 지속 비율 10/15초", Math.abs(r0.rate - wantRate) < 0.05 && Math.abs((rP.dmgb - r0.dmgb) - wantPl) < 0.02,
        "rate " + r0.rate.toFixed(2) + " (기대 " + wantRate.toFixed(2) + "), plated " + (rP.dmgb - r0.dmgb).toFixed(3) + " (기대 " + wantPl.toFixed(3) + ")");
    }
    // v1.96 independent review: game-data magazines counted in shots (wiki counts rounds) must not be divided by AmmoCost again —
    // Twin Grakatas 60 shots (wiki 120 rounds, 2 per shot), Ballistica Prime 8 (32 at 4), Fulmin full auto 60 (wiki magazine 60)
    {
      const shots = (id, en) => { const w = weapon(id), a = w.attacks.find((x) => x.en === en); const c = a.ammoCost != null ? a.ammoCost : a.parts && a.parts[0].ammoCost != null ? a.parts[0].ammoCost : 1; return a.mag / c; };
      const tg = shots("twin_grakatas", "Normal Attack"), bp = shots("ballistica_prime", "Normal Shot"), fu = shots("fulmin", "Full Auto Mode");
      check("v1.98 탄창 단위: 트윈 그라카타 60발·발리스티카 프라임 8발·풀민 자동 60발 (위키 탄창 ÷ 발당 소모)", Math.abs(tg - 60) < 0.5 && Math.abs(bp - 8) < 0.5 && Math.abs(fu - 60) < 0.5, tg + " / " + bp + " / " + fu);
    }
    // v1.96 independent review: Primary Plated Round must follow the same pack assumption as kill stacks — packs start from 0
    // stacks, so Plated gets the partial reload bonus of one pack (wiki "Partial Damage Bonus"); with stacks kept (continuous fire)
    // the bonus covers the whole magazine when it is fired within 10 s (Tenet Glaxion riven build: 252 ticks at ~36/s)
    {
      const tg = weapon("tenet_glaxion"), a0 = tg.attacks[0];
      const riv = A.effFromStats([["cd", 1.485], ["cc", 1.856], ["corrm", 1.114]]);
      const ids = ["__riven", "galvanized_chamber", "primed_cryo_rounds", "malignant_force", "galvanized_aptitude", "magnetic_capacity", "vile_acceleration", "primed_shred"];
      const o0 = Object.assign(baseO(), { val: { type: "heat", pct: 0.6 } });
      const mods = ids.map((id) => id === "__riven" ? { id: "__riven", eff: riv } : M(id));
      const sc = (arc, kr) => E.evaluate(tg, a0, mods, Object.assign({}, o0, { arcane: arc, killRamp: kr })).score;
      const none = E.evaluate(tg, a0, mods, Object.assign({}, o0, { arcane: null, killRamp: false })), pl = E.evaluate(tg, a0, mods, Object.assign({}, o0, { arcane: "primary_plated_round", killRamp: false }));
      const full = 15 * Math.sqrt(5 * 126) / 100;
      check("v1.98 플레이티드 라운드: 무리마다 중첩 0이면 머시리스보다 약함(부분 재장전), 연속 사격이면 탄창 내내 +" + Math.round(full * 100) + "%", sc("primary_merciless") > sc("primary_plated_round") && Math.abs((pl.dmgb - none.dmgb) - full) < 0.03,
        "머시리스/플레이티드 " + (sc("primary_merciless") / sc("primary_plated_round")).toFixed(3) + ", 연속 " + (pl.dmgb - none.dmgb).toFixed(3));
    }
    // v1.96 (사용자 설문 2026-11-02 "리벤 '맞출 예정' 수치는 최대값", 테넷 글랙시온 질문 2026-11-07): plan-mode riven values are the
    // top of the roll range — wiki Riven Mods, Rifle Attribute Ranges, 3 positives + 1 negative: Critical Damage 121.5% — 148.5%
    {
      const v = A.rivPlanVal ? A.rivPlanVal("rifle", "cd", "3+1") : null;
      check("v1.96 리벤 '맞출 예정' = 최대치: 소총 치명타 피해 3긍1부 148.5% (위키 범위 상한)", v != null && Math.abs(v - 1.485) < 0.002, v);
    }
    // v1.97 (묶음 8 레이텀): Secondary/Primary Dexterity — game data "On Melee Kill: +60% Damage for 20s. Stacks up to 6x." The
    // arcane had no stack count, so the pack got the full +360% from the first kill (no ramp like Merciless)
    {
      const w = weapon("laetum"), a = w.attacks[0];
      const o1 = Object.assign(baseO(), { arcane: "secondary_dexterity" }), o2 = Object.assign(baseO(), { arcane: "secondary_dexterity", killRamp: false });
      const ids = ["Hornet Strike", "Lethal Torrent", "Frostbite", "Pistol Pestilence"].map(M);   // no other on-kill stacks
      const s1 = E.evaluate(w, a, ids, o1).score, s2 = E.evaluate(w, a, ids, o2).score;
      check("v1.97 덱스터리티는 6중첩(무리에서 0부터 쌓임) — 처음부터 최대인 것보다 느림", s1 < s2 * 0.97, (s1 / s2).toFixed(3));
    }
    // v1.97 (묶음 8 렉스 프라임): Hemorrhage turns Impact status effects into Slash ones — the Lex Incarnon form's forced Impact
    // proc (wiki "guarantees Impact procs") must roll too: at fire rate 0.67 (< 2.5, x2) that is 0.7 Slash procs per shot
    {
      const w = weapon("lex_prime"), a = w.attacks.find((x) => x.inc), o = baseO();
      const r0 = E.evaluate(w, a, [M("Hornet Strike")], o), r1 = E.evaluate(w, a, [M("Hornet Strike"), M("Hemorrhage")], o);
      const d = ((r1.procs || {}).slash || 0) - ((r0.procs || {}).slash || 0);
      check("v1.97 헤모리지: 렉스 인카논 확정 충격 상태이상도 출혈로 (연사 2.5 미만 x2 → 한 발에 출혈 +0.7 이상)", d >= 0.69, "출혈 +" + d.toFixed(2));
    }
    // v1.95 (세도 프라임 질문 2026-11-07): Cedo's own "+60% bonus damage per unique status effect on target … additive to all base
    // damage bonuses" (wiki) was not in the engine (gaps: handled null), the alt-fire glaive used the buckshot's 7 pellets (wiki
    // attack data Multishot 1), and its explosion's "two separate guaranteed procs" never counted as status types on the target.
    {
      const w = weapon("cedo_prime"), a1 = w.attacks.find((q) => q.en === "Normal Attack"), a0 = w.attacks.find((q) => q.en === "Normal Attack+primer");
      const ms = ["Primed Chilling Grasp", "Toxic Barrage", "Critical Deceleration", "Primed Ravage"].map(M), o = Object.assign(baseO(), { kills: false });
      const r1 = E.evaluate(w, a1, ms, o), r0 = E.evaluate(w, a0, ms, o);
      const glaive = w.attacks.find((q) => q.en === "Alt-Fire Glaive");
      const ok = a1.pst === 0.6 && Math.abs(r1.gco - 0.6 * r1.ntypes) < 1e-6 && r1.ntypes > 0.5 && glaive.pellets === 1 && a0 && a0.primer.pellets === 1 && a0.primerAoe && r0.ntypes > r1.ntypes + 1 && r0.score > r1.score * 1.3;
      check("v1.95 세도: 기본 사격 상태이상 종류당 +60%(기본 피해 합연산), 글레이브 1개(멀티샷 1), 글레이브 폭발 확정 상태이상 2개가 종류 수에 들어감", ok,
        [a1.pst, r1.gco && r1.gco.toFixed(2), r1.ntypes.toFixed(2), r0.ntypes.toFixed(2), glaive.pellets, (r0.score / r1.score).toFixed(2)].join(" / "));
    }
    // v1.95 independent review (2026-11-07): the glaive's procs must also feed status-triggered arcanes (Primary Frostbite "On Cold
    // Status Effect") — the viral layout (no cold on the main fire) had 0 stacks — and the explosion's procs are the 2 guaranteed
    // ones, not its 50% status chance
    {
      const w = weapon("cedo_prime"), a0 = w.attacks.find((q) => q.en === "Normal Attack+primer"), gx = w.attacks.find((q) => q.en === "Glaive Radial Attack");
      const ms = ["Primed Chilling Grasp", "Toxic Barrage", "Critical Deceleration", "Primed Ravage"].map(M);
      const o = Object.assign(baseO(), { arcane: "primary_frostbite", elemOrder: ["cold", "tox"] });
      const r = E.evaluate(w, a0, ms, o), rx = E.evaluate(w, gx, [], baseO());
      const pt = Object.values(rx.procs || {}).reduce((q, v) => q + v, 0);
      check("v1.95 세도 글레이브 상태이상이 프라이머리 프로스트바이트 중첩에도 들어감(바이러스 배치에서 0 → 쌓임), 글레이브 폭발 상태이상 = 확정 2개", gx.explProcs === 2 && r.fArc > 0.5 && Math.abs(pt - 2) < 1e-6,
        [gx.explProcs, r.fArc && r.fArc.toFixed(2), pt.toFixed(2)].join(" / "));
    }
    // v1.70 (대기열 4b): Perigale "Gale Force" — wiki: "Landing 4 headshots in a burst or a headshot kill grants the "Gale Force"
    // buff, granting Infinite Ammo. The buff lasts 4 seconds". With headshots (o.hs 0.5, aimed) the magazine lasts longer →
    // fewer reloads → higher average rate and less ammo used; without headshots nothing changes.
    {
      const w = weapon("perigale_prime"), a = w.attacks[0], ids = ["Galvanized Chamber", "Vile Acceleration"].map(M);
      const oH = Object.assign(baseO(), { hs: 0.5, aim: true }), o0 = baseO();
      const wNo = Object.assign({}, w, { galeForce: undefined });
      const rH = E.evaluate(w, a, ids, oH), rHn = E.evaluate(wNo, a, ids, oH), r0 = E.evaluate(w, a, ids, o0), r0n = E.evaluate(wNo, a, ids, o0);
      const ok = !!w.galeForce && rH.rate / rHn.rate > 1.2 && rH.ammo.use < rHn.ammo.use * 0.5 && Math.abs(r0.rate / r0n.rate - 1) < 1e-9;
      check("v1.70 페리게일 갈 포스: 헤드샷 조건에서 탄약 무소모(재장전 줄고 탄약 사용 감소), 헤드샷 없으면 그대로", ok,
        `연사 ${(rHn.rate).toFixed(2)} → ${(rH.rate).toFixed(2)}, 탄약 ${(rHn.ammo.use).toFixed(2)} → ${(rH.ammo.use).toFixed(2)}/초`);
    }
    // v2.10 (묶음 24): innate Ammo Efficiency — wiki AX-52 "When hip-firing, the weapon has +75% ammo efficiency" (patch 44.1.3
    // "Hip-fired shots have +75% Ammo Efficiency"), wiki Velox "innate 20% Ammo Efficiency". Hip-fire (default) → longer magazine,
    // fewer reloads; aimed AX-52 unchanged.
    {
      const w = weapon("ax_52"), a = w.attacks[0], ids = ["Serration", "Split Chamber"].map(M);
      const wNo = Object.assign({}, w, { ammoEffInnate: undefined }), oA = Object.assign(baseO(), { aim: true });
      const r = E.evaluate(w, a, ids, baseO()), rn = E.evaluate(wNo, a, ids, baseO()), rA = E.evaluate(w, a, ids, oA), rAn = E.evaluate(wNo, a, ids, oA);
      const v = weapon("velox"), rv = E.evaluate(v, v.attacks[0], [], baseO()), rvn = E.evaluate(Object.assign({}, v, { ammoEffInnate: undefined }), v.attacks[0], [], baseO());
      check("v2.10 AX-52 비조준 탄약 효율 +75%·벨록스 +20% (재장전 줄어 평균 연사 상승, 조준한 AX-52는 그대로)",
        !!w.ammoEffInnate && r.rate / rn.rate > 1.2 && Math.abs(rA.rate / rAn.rate - 1) < 1e-9 && rv.ammo.use < rvn.ammo.use * 0.9 && rv.rate > rvn.rate * 1.03,
        `AX-52 연사 ${rn.rate.toFixed(2)} → ${r.rate.toFixed(2)}, 벨록스 탄약 ${rvn.ammo.use.toFixed(2)} → ${rv.ammo.use.toFixed(2)}/초`);
    }
    // v2.11 (묶음 24): Magnus Prime / Akmagnus Prime "Chamber Cascade" — wiki: "Landing a successful hit (including from Multishot) …
    // has a 4% chance to grant the "Chamber Cascade" buff, granting Infinite Ammo for 4 seconds and can be refreshed". Shots under
    // the buff use no ammo → 8-round magazine lasts longer, fewer reloads.
    {
      const w = weapon("magnus_prime"), a = w.attacks[0], ids = ["Hornet Strike", "Barrel Diffusion"].map(M);
      const wNo = Object.assign({}, w, { chamberCascade: undefined });
      const r = E.evaluate(w, a, ids, baseO()), rn = E.evaluate(wNo, a, ids, baseO());
      check("v2.11 매그너스 프라임 챔버 캐스케이드: 명중마다 4% 확률 4초 탄약 무한 → 재장전 줄고 탄약 사용 감소", !!w.chamberCascade && r.rate / rn.rate > 1.1 && r.ammo.use < rn.ammo.use * 0.6,
        `연사 ${rn.rate.toFixed(2)} → ${r.rate.toFixed(2)}, 탄약 ${rn.ammo.use.toFixed(2)} → ${r.ammo.use.toFixed(2)}/초`);
    }
    // v1.69 (묶음 4 저격총): wiki Perigale Prime "Class = Sniper Rifle" (DE export says Rifle) → sniper-only mods, not assault-rifle ones
    check("v1.69 페리게일 프라임 = 저격총 (위키 분류)", weapon("perigale_prime").type === "Sniper", weapon("perigale_prime").type);
    // v1.68 (묶음 3 런처): Torid Incarnon beam — wiki "Punch Through mods have no effect on the behavior of the beam" —
    // Primed Shred must not change its score (same for Kunai / Latron / Vectis Incarnon forms per their wiki notes)
    {
      const w = weapon("torid"), a = w.attacks.find((x) => x.inc), o = baseO();
      const ids = ["Galvanized Chamber", "Vital Sense", "Critical Delay", "Primed Cryo Rounds"];
      const k1 = E.evaluate(w, a, ids.concat(["Primed Shred"]).map(M), o).K;
      const lt = weapon("latron_prime").attacks.find((x) => x.inc || (x.parts && x.parts[0].inc));
      check("v1.68 토리드 인카논 빔은 관통 모드로 맞히는 적이 늘지 않음 (프라임드 슈레드 → 한 번에 1명) · 레이트론 인카논도 관통 잠금", k1 === 1 && !!(lt && lt.ptLock), "K " + (+k1).toFixed(2) + " · latron " + (lt ? !!lt.ptLock : "없음"));
    }
    // v1.64 (커뮤니티 이유 분석): Soma Prime builds always carry Hata-Satya — wiki "+1.2% crit chance per hit", reset on reload
    {
      const w = weapon("soma_prime"), a = w.attacks[0], o = baseO();
      const ids = ["Galvanized Chamber", "Primed Cryo Rounds", "Malignant Force", "Vital Sense"];
      const s0 = E.evaluate(w, a, ids.map(M), o).score, s1 = E.evaluate(w, a, ids.concat(["Hata-Satya"]).map(M), o).score;
      check("v1.64 하타-사트야(맞힐 때마다 치명타 +1.2%)가 소마 프라임 처치 속도를 올림", s1 > s0 * 1.2, (s1 / s0).toFixed(2));
    }
    // v1.64: Gotva Prime — status effects have a 15% chance to set the next shot's crit chance to 300% (wiki)
    {
      const w = weapon("gotva_prime"), a = w.attacks[0], o = baseO();
      const r = E.evaluate(w, a, [M("Primed Cryo Rounds"), M("Malignant Force"), M("Galvanized Aptitude")], o);
      check("v1.64 고트바 프라임: 상태이상 시 다음 발 치명타 300% (기본 23%보다 평균 치명타 확률이 높음)", !!w.procCrit && r.cc > 0.23 * 1.05, "cc " + (r.cc || 0).toFixed(3));
    }
    // v1.64: long-fight ammo — Kuva Zarr (AmmoPickup 1, wiki) can't sustain its fire on kill drops; Soma Prime can at Lv150
    {
      const z = weapon("kuva_zarr"), oz = baseO();
      const ids = ["Primed Cryo Rounds", "Galvanized Chamber", "Critical Delay", "Vital Sense", "Malignant Force", "Hellfire"];
      const r = E.evaluate(z, z.attacks[0], ids.map(M), oz), r2 = E.evaluate(z, z.attacks[0], ids.map(M), Object.assign(baseO(), { ammoLimit: false }));
      const k = r.perF.grineer.top.ammoK;
      check("v1.64 긴 전투 탄약: 쿠바 자르는 처치 드롭으로 탄약을 못 메움 (Lv400 그리니어 ammoK < 1), 끄면 1", k < 0.9 && r2.perF.grineer.top.ammoK === 1, "ammoK " + (k || 0).toFixed(2));
    }
    // v1.67: each arcane got its own beam, and a mod set the Plated Round beam found (Corinth Prime pellets: Blaze +
    // Seeking Force + Magnetic Strafe ...) was 7% stronger with Merciless than anything the Merciless beam reached.
    // The optimizer now re-scores its leading sets with every arcane option.
    {
      const w = weapon("corinth_prime"), atk = w.attacks[1], o = baseO();
      A.st.weapon = w; A.st.atk = 1;
      const cands = A.candidateMods(w, atk, { aim: false, cast: false, boss: true });
      const T = ["galvanized_hell", "primed_chilling_grasp", "toxic_barrage", "galvanized_savvy", "magnetic_strafe", "seeking_force", "blaze", "shotgun_barrage"].map(M);
      const ref = E.evaluate(w, atk, T, Object.assign({}, o, { arcane: "primary_merciless", layoutTTK: true })).score;
      const top = E.optimize(w, atk, cands, o, { slots: 8, beam: 20, arcOptions: ["primary_merciless", "primary_plated_round"] })[0];
      check("v1.67 검색이 캐노네이드 세팅에 갇히지 않음: 코린트 프라임 추천이 '플레이티드 라운드 1위 세팅 + 머시리스'보다 약하지 않음", top.score >= ref * 0.995, (top.score / ref * 100).toFixed(1) + "% (" + top.arcane + ")");
    }
    // v1.67: weapon Heat status — a new proc refreshes every active Heat stack (wiki "Heat"), so with steady procs the
    // tick damage keeps ramping instead of levelling off at 6 s worth of stacks
    {
      const hp = { hp: 1e12, sh: 0, og: 0, ar0: 0, strip: 0, r: 2, D: 0, blast: 0, F: 0, dot: { heat: 600 }, dotN: { heat: 6 }, Tdur: 6,
        pv: 0, ph: 1, pc: 0, pk: 0, pm: 0, pp: 0, cc: 0, cd: 1, corrMax: 10, dt: 0.05, tmax: 60 };
      const d = (t) => E.ttk(hp, t);
      const early = d(10) - d(5), late = d(20) - d(15);
      check("v1.67 무기 화염 중첩 갱신: 화염이 계속 걸리면 15~20초 화염 피해가 5~10초의 1.5배 넘음", late > 1.5 * early, (late / early).toFixed(2) + "배");
    }
    return out;
  });

  // v1.56, the case the user caught: kitgun Sporelacer/Haymaker/Splat "setting A" (viral + heat, Cascadia Flare),
  // Corrupted, Steel Path 150, 20 enemies. Old rolling-window stacks: 7.8 s; stacks held while heat keeps landing: ~4.5 s.
  {
    const p2 = await ctx.newPage();
    p2.on("pageerror", (e) => errs.push(e.message));
    await p2.addInitScript(() => { try { localStorage.setItem("wfopt2", JSON.stringify({ mod: ["kit_secondary", "Sporelacer", "Haymaker", "Splat"] })); } catch (e) {} });
    await p2.goto("file://" + path.resolve(__dirname, "..", "index.html"));
    await p2.waitForFunction(() => window.WFEngine && window.WF_APP);
    const r = await p2.evaluate(() => {
      const A = window.WF_APP;
      if (!A.st.weapon.modular) return { err: "kitgun not loaded" };
      const en = (n) => window.WF_MODS.find((x) => x.en === n).id;
      const ids = ["Pathogen Rounds", "Deep Freeze", "Primed Heated Charge", "Galvanized Diffusion", "Pistol Gambit", "Lethal Torrent", "Primed Target Cracker", "Primed Fulmination"].map(en);
      const o = Object.assign(A.readOpts(), { factions: ["corrupted"], level: 150, steel: true, crowdN: 20, levelSteps: [0, 0, 0], targets: null, val: null, arcane: "cascadia_flare" });
      A.st.results = A.st.results || { o };
      return { clear: A.evalBuild(ids, null, "cascadia_flare", o, null).perF.corrupted.clear };
    });
    results.push({ name: "v1.56 킷건 세팅 A (캐스케디아 플레어) 커럽티드 강철의 길 150 20명 < 12초 (v1.87 정수 발·처치 후 간격: 4.5초 → 9.8초, 옛 롤링 창 버그는 같은 계산에서 약 1.7배)", ok: !r.err && r.clear < 12, detail: r.err || r.clear.toFixed(2) + "초" });
    await p2.close();
  }

  // v1.99: Secondary Irradiate spread only on hits that find 10 Radiation stacks already on the target. Kitgun Catchmoon
  // (innate heat + Primed Convulsion = Radiation, 0.4 procs a shot) one-shots Corpus up to Lv358, so a target never reaches
  // 10 stacks — before, the 12-second steady state made every hit spread (Irradiate x8.3 over no arcane, x4.8 over Merciless).
  {
    const p3 = await ctx.newPage();
    p3.on("pageerror", (e) => errs.push(e.message));
    await p3.addInitScript(() => { try { localStorage.setItem("wfopt2", JSON.stringify({ mod: ["kit_secondary", "Catchmoon", "Haymaker", "Splat"] })); } catch (e) {} });
    await p3.goto("file://" + path.resolve(__dirname, "..", "index.html"));
    await p3.waitForFunction(() => window.WFEngine && window.WF_APP);
    const r = await p3.evaluate(() => {
      const A = window.WF_APP, E = window.WFEngine;
      if (!A.st.weapon.modular) return { err: "kitgun not loaded" };
      const en = (n) => window.WF_MODS.find((x) => x.en === n).id;
      const ids = ["Galvanized Diffusion", "Primed Convulsion", "Hornet Strike", "Lethal Torrent", "Primed Pistol Gambit", "Primed Target Cracker", "Magnum Force", "Anemic Agility"].map(en);
      const o = Object.assign(A.readOpts(), { factions: ["corpus"], targets: null, val: null });
      o.targets = E.targetsFor(o); A.st.results = { o };
      const sc = (arc) => A.evalBuild(ids, null, arc, Object.assign({}, o, { arcane: arc }), null).score;
      return { k: sc("secondary_irradiate") / sc(null) };
    });
    results.push({ name: "v1.99 이레디에이트: 한두 발에 죽는 표적(캐치문 코퍼스)은 방사능 10중첩 전에 죽어 퍼짐이 거의 없음 — 아케인 없음의 1.5배 미만", ok: !r.err && r.k < 1.5, detail: r.err || "×" + r.k.toFixed(2) });
    await p3.close();
  }

  // v2.00: wiki Sancti Castanas "Guaranteed Electricity proc scales with Electricity mods regardless if they combine with other
  // elements as Corrosive, Radiation, or Magnetic" — with Pathogen Rounds (innate Electricity + Toxin = Corrosive) the forced
  // Electricity procs of the embedded detonation still take Convulsion's +90%
  {
    const p3 = await ctx.newPage();
    p3.on("pageerror", (e) => errs.push(e.message));
    await p3.goto("file://" + path.resolve(__dirname, "..", "index.html"));
    await p3.waitForFunction(() => window.WFEngine && window.WF_APP);
    const r = await p3.evaluate(() => {
      const A = window.WF_APP, E = window.WFEngine, w = window.WF_WEAPONS.find((x) => x.id === "sancti_castanas");
      if (!w) return { err: "no Sancti Castanas" };
      const ai = w.attacks.findIndex((a) => a.en === "Embedded Detonation");
      A.st.base = w; A.st.weapon = w; A.st.atk = ai;
      const o = Object.assign(A.readOpts(), { targets: null, val: null }); o.targets = E.targetsFor(o); A.st.results = { o };
      const en = (n) => window.WF_MODS.find((x) => x.en === n).id;
      const ids = ["Pathogen Rounds", "Convulsion", "Primed Heated Charge", "Hornet Strike", "Galvanized Diffusion", "Primed Pistol Gambit", "Primed Target Cracker", "Lethal Torrent"].map(en);
      const sc = () => A.evalBuild(ids, null, null, Object.assign({}, o, { arcane: null }), null).score;
      const s1 = sc(), fs = w.forcedScale; delete w.forcedScale; const s0 = sc(); if (fs) w.forcedScale = fs;
      return { k: s1 / s0, fs: !!fs };
    });
    results.push({ name: "v2.00 생티 캐스타나스 확정 전기 상태이상: 전기가 부식으로 합쳐져도 전기 모드 보너스 적용 (부착 폭발 점수가 미적용보다 5% 넘게 높음)", ok: !r.err && r.fs && r.k > 1.05, detail: r.err || "×" + r.k.toFixed(3) });
    await p3.close();
  }

  // v2.03: wiki Tatsu Prime "Heavy attacks with this weapon have a guaranteed Slash proc." — the heavy attack (built from the
  // normal attack's split) must carry the forced Slash, and with the combo-scaled bleed it must raise the heavy-attack score
  {
    const p3 = await ctx.newPage();
    p3.on("pageerror", (e) => errs.push(e.message));
    await p3.goto("file://" + path.resolve(__dirname, "..", "index.html"));
    await p3.waitForFunction(() => window.WFEngine && window.WF_APP);
    const r = await p3.evaluate(() => {
      const A = window.WF_APP, E = window.WFEngine, w = window.WF_WEAPONS.find((x) => x.id === "tatsu_prime");
      if (!w) return { err: "no Tatsu Prime" };
      const ai = w.attacks.findIndex((a) => a.en === "Heavy Attack"), atk = w.attacks[ai];
      A.st.base = w; A.st.weapon = w; A.st.atk = ai;
      const o = Object.assign(A.readOpts(), { targets: null, val: null }); o.targets = E.targetsFor(o); A.st.results = { o };
      const en = (n) => window.WF_MODS.find((x) => x.en === n).id;
      const ids = ["Condition Overload", "Blood Rush", "Weeping Wounds", "Amalgam Organ Shatter", "Sacrificial Steel", "Gladiator Might", "Reflex Coil", "Primed Pressure Point"].map(en);
      const sc = () => A.evalBuild(ids, null, null, Object.assign({}, o, { arcane: null }), null).score;
      const forced = (atk.forced || []).slice(), s1 = sc(); atk.forced = forced.filter((x) => x !== "slash"); const s0 = sc(); atk.forced = forced.length ? forced : undefined;
      return { has: forced.includes("slash"), k: s1 / s0 };
    });
    results.push({ name: "v2.03 타츠 프라임 강공 확정 베기 상태이상(위키) — 강공 데이터에 있고 점수를 올림", ok: !r.err && r.has && r.k > 1.02, detail: r.err || JSON.stringify(r) });
    await p3.close();
  }

  // v2.04: (1) Galariak Prime's wiki "Heavy Slam Attack" holds the direct value (1170 = game heavySlamAttack) where the other
  // 219 melee weapons hold the radial one (game heavySlamRadialDamage, 702 here) — the AoE attack must use the radial value.
  // (2) Seismic Wave "+200% Slam Attack Damage" (Mods.json) is its own multiplier — wiki Arca Titron: Slam Capacitor "is
  // multiplicative to Seismic Wave and the Nira's Set bonus, and additive to base damage (e.g. Pressure Point …)"; wiki Jat
  // Kusar: the heavy explosion "is treated as Slam Radial Damage and its damage can only be increased with Seismic Wave".
  {
    const p3 = await ctx.newPage();
    p3.on("pageerror", (e) => errs.push(e.message));
    await p3.goto("file://" + path.resolve(__dirname, "..", "index.html"));
    await p3.waitForFunction(() => window.WFEngine && window.WF_APP);
    const r = await p3.evaluate(() => {
      const A = window.WF_APP, E = window.WFEngine, W = window.WF_WEAPONS;
      const slamOf = (id) => { const w = W.find((x) => x.id === id); return w && w.attacks.find((a) => a.en === "Heavy Slam Attack"); };
      const tot = (a) => a ? Object.values(a.dmg).reduce((s, v) => s + v, 0) : NaN;
      const out = { gal: tot(slamOf("galariak_prime")), mag: tot(slamOf("sancti_magistar")) };
      const sw = window.WF_MODS.find((x) => x.en === "Seismic Wave");
      out.sw = !!sw && !sw.noCalc && sw.eff && sw.eff.slamDmg;
      const w = W.find((x) => x.id === "sancti_magistar"), ai = w.attacks.findIndex((a) => a.en === "Heavy Slam Attack");
      A.st.base = w; A.st.weapon = w; A.st.atk = ai;
      const o = Object.assign(A.readOpts(), { targets: null, val: null }); o.targets = E.targetsFor(o); A.st.results = { o };
      const en = (n) => (window.WF_MODS.find((x) => x.en === n) || {}).id;
      const base = ["Primed Pressure Point", "Primed Fever Strike", "Sacrificial Steel", "Blood Rush", "Organ Shatter", "Corrupt Charge", "Galvanized Reflex"].map(en);
      const sc = (ids) => A.evalBuild(ids, null, null, Object.assign({}, o, { arcane: null }), null).score;
      out.k = sw ? sc(base.concat([sw.id])) / sc(base.concat([en("Gladiator Might")])) : 0;
      return out;
    }).catch((e) => ({ err: e.message }));
    results.push({ name: "v2.04 갈라리아크 프라임 강한 내려찍기 범위 피해 = 게임 데이터 702 (위키 데이터의 1170은 직격 값), 생티 마기스타 720", ok: !r.err && Math.abs(r.gal - 702) < 1 && Math.abs(r.mag - 720) < 1, detail: r.err || JSON.stringify({ gal: r.gal, mag: r.mag }) });
    results.push({ name: "v2.04 세이스믹 웨이브 슬램 피해 +200%(별도 배율) — 생티 마기스타 강한 내려찍기에서 글래디에이터 마이트 자리보다 1.3배 넘게 빠름", ok: !r.err && r.sw === 2 && r.k > 1.3, detail: r.err || JSON.stringify({ sw: r.sw, k: r.k }) });
    await p3.close();
  }

  // v2.22: the Slam Damage multiplier has three sources that add to each other (wiki Melee "Slam Damage": "Sources of Slam Damage
  // include: Seismic Wave: +200% Melee Slam Damage / Nira's Set bonus: +150% Slam Damage per mod equipped: Nira's Anguish, Nira's
  // Hatred, and Nira's Contempt / Melee Riven Mods, when splicing the Melee Damage stat with Attack Speed"; wiki Seismic Wave:
  // "Nira's Set bonus is additive to Seismic Wave. Slam damage bonus is multiplicative to base damage (e.g., Pressure Point, Arcane
  // Fury)"). The spliced riven trait had no effect (eff: null) and the Nira set (warframe mods) was not in the calculator.
  {
    const p4 = await ctx.newPage();
    p4.on("pageerror", (e) => errs.push(e.message));
    await p4.goto("file://" + path.resolve(__dirname, "..", "index.html"));
    await p4.waitForFunction(() => window.WFEngine && window.WF_APP);
    const r = await p4.evaluate(() => {
      const A = window.WF_APP, E = window.WFEngine, W = window.WF_WEAPONS, B = window.WF_BUFFS;
      const w = W.find((x) => x.id === "sancti_magistar"), ai = w.attacks.findIndex((a) => a.en === "Heavy Slam Attack");
      A.st.base = w; A.st.weapon = w; A.st.atk = ai;
      const o = Object.assign(A.readOpts(), { targets: null, val: null }); o.targets = E.targetsFor(o); A.st.results = { o };
      const en = (n) => (window.WF_MODS.find((x) => x.en === n) || {}).id;
      const ids = ["Primed Pressure Point", "Primed Fever Strike", "Galvanized Steel", "Blood Rush", "Corrupt Charge", "Galvanized Reflex", "Seismic Wave"].map(en).concat(["__riven"]);
      const hit = (riv, ext) => { const x = A.evalBuild(ids, null, null, Object.assign({}, o, { arcane: null, ext: Object.assign({}, o.ext, ext || {}) }), A.effFromStats(riv)); const f = Object.keys(x.perF)[0]; return x.perF[f].direct; };
      const h0 = hit([["ic", 1]]), fx = (id) => { const m = (B.misc || []).find((x) => x.id === id); return m ? m.fx(w) : null; };
      const n1 = fx("nira_hatred"), n2 = fx("nira_anguish");
      // heavy slams have no wind-up (wiki Melee "Wind Up": "Heavy Slams do not have any wind up") — Wind Up Speed must not change the slam rate
      const rate = (ext) => A.evalBuild(ids, null, null, Object.assign({}, o, { arcane: null, ext: Object.assign({}, o.ext, ext || {}) }), A.effFromStats([["ic", 1]])).rate;
      // a standing heavy attack's own hits add no combo (wiki Melee "Wind Up": "connecting with a Heavy Attack does not add to the combo
      // counter"): Initial Combo 39.5 stays at 2x however many enemies the swing hits; a heavy slam still gains per enemy struck
      const hi = w.attacks.findIndex((a) => a.en === "Heavy Attack"), cch = en("Corrupt Charge");
      const mOf = (ai2, extra) => { A.st.atk = ai2; const x = A.evalBuild([cch, "__riven"], null, null, Object.assign({}, o, { arcane: null }, extra || {}), A.effFromStats([["ic", 9.5]])); A.st.atk = ai; return x.M; };
      const mHeavy = mOf(hi), mSlam = mOf(ai), mSlam0 = mOf(ai, { slamNoCombo: true });
      return { mHeavy, mSlam, mSlam0, riv: hit([["ic", 1], ["slam", 1.481]]) / h0, n1: n1 && n1.slamAdd, n2: n2 && n2.slamAdd, nira: n1 && n2 ? hit([["ic", 1]], B.merge([n1, n2])) / h0 : 0, gun: (fx("nira_hatred") && B.misc.find((x) => x.id === "nira_hatred").fx({ cls: "rifle" }).slamAdd) || 0, rate0: rate(), rateWind: rate({ windAdd: 1.0 }) };
    }).catch((e) => ({ err: e.message }));
    results.push({ name: "v2.22 리벤 접합 '슬램 피해'는 사이즈믹 웨이브와 합연산 — +148.1%면 강한 내려찍기 피해 (1 + 2 + 1.481) ÷ 3 = 1.494배 (위키 Melee 'Slam Damage')", ok: !r.err && Math.abs(r.riv - 4.481 / 3) < 0.005, detail: r.err || JSON.stringify({ riv: r.riv }) });
    results.push({ name: "v2.22 나이라 세트(워프레임 모드 2개, 개당 슬램 피해 +150%)는 사이즈믹 웨이브와 합연산 — 강한 내려찍기 피해 (1 + 2 + 3) ÷ 3 = 2배, 근접에만", ok: !r.err && r.n1 === 1.5 && r.n2 === 1.5 && Math.abs(r.nira - 2) < 0.005 && !r.gun, detail: r.err || JSON.stringify({ n1: r.n1, n2: r.n2, nira: r.nira, gun: r.gun }) });
    results.push({ name: "v2.22 강한 내려찍기에는 준비 시간이 없음 — 강공 준비 속도 +100%를 더해도 초당 슬램 수가 같음 (위키 Melee 'Wind Up')", ok: !r.err && r.rate0 > 0 && Math.abs(r.rate0 - r.rateWind) < 1e-9, detail: r.err || JSON.stringify({ rate0: r.rate0, rateWind: r.rateWind }) });
    results.push({ name: "v2.22 서서 쓰는 강공은 맞혀도 연속기가 오르지 않음 — 초기 연속기 39.5면 무리에서도 2배 (위키 Melee 'Wind Up'), 강한 내려찍기는 맞은 적 수만큼 올라 3배 이상", ok: !r.err && r.mHeavy === 2 && r.mSlam >= 3 && r.mSlam0 === 2, detail: r.err || JSON.stringify({ mHeavy: r.mHeavy, mSlam: r.mSlam, mSlam0: r.mSlam0 }) });
    await p4.close();
  }

  // v2.23: Tenacious Bond (+1.2x final crit multiplier) also applies to melee — wiki Tenacious Bond: "you gain +1.2x Final Critical Damage
  // Multiplier", only exclusion noted is Amp damage. The user's Sancti Magistar Arsenal (2026-11-28, evolution IV Critical Parallel = 2.2x):
  // 3.4x without and 8.4x with three Tauforged Violet shards (melee crit damage +37.5% each, doubled over 500 max energy = +225%).
  // Reinforced Bond stays gun-only (the same Arsenal shows attack speed 1.4 = 1.0 + 40% from Edge of Justice).
  {
    const p5 = await ctx.newPage();
    p5.on("pageerror", (e) => errs.push(e.message));
    await p5.goto("file://" + path.resolve(__dirname, "..", "index.html"));
    await p5.waitForFunction(() => window.WFEngine && window.WF_APP);
    const r = await p5.evaluate(() => {
      const A = window.WF_APP, E = window.WFEngine, W = window.WF_WEAPONS, B = window.WF_BUFFS;
      const w0 = W.find((x) => x.id === "sancti_magistar"), w = A.applyEvos(w0, { 2: 1, 3: 0, 4: 2 }), ai = w.attacks.findIndex((a) => a.en === "Normal Attack");
      A.st.base = w0; A.st.weapon = w; A.st.atk = ai;
      const o = Object.assign(A.readOpts(), { targets: null, val: null }); o.targets = E.targetsFor(o); A.st.results = { o };
      const en = (n) => (window.WF_MODS.find((x) => x.en === n) || {}).id;
      const tb = B.misc.find((x) => x.id === "tenacious_bond").fx(w), rb = B.misc.find((x) => x.id === "reinforced_bond").fx(w);
      const cd = (ext) => A.evalBuild([en("Primed Pressure Point")], null, null, Object.assign({}, o, { arcane: null, ext: B.merge([ext]) }), null, null, w).cd;
      const gr = window.WF_MODS.find((x) => x.id === "galvanized_reflex");
      return { bond: cd(tb), bondShards: cd(Object.assign({ cdAdd: 2.25 }, tb)), rbFr: rb.frAdd || 0, reflexIc: gr && gr.cond && gr.cond[0].eff.ic };
    }).catch((e) => ({ err: e.message }));
    results.push({ name: "v2.23 터네이셔스 본드는 근접에도 적용 — 생티 마기스타 치명타 배율 2.2 + 1.2 = 3.4x, 타우포지드 보라 샤드 3개면 8.35x (사용자 아스날 8.4x ▸ 3.4x). 리인포스드 본드는 근접 미적용", ok: !r.err && Math.abs(r.bond - 3.4) < 0.005 && Math.abs(r.bondShards - 8.35) < 0.005 && !r.rbFr, detail: r.err || JSON.stringify(r) });
    // wiki Galvanized Reflex rank table: rank 10 "+20.46" Initial Combo per stack, "Max Bonus +81.84" (the card rounds to +20) — was 81.4
    results.push({ name: "v2.23 갈바나이즈드 리플렉스 초기 연속기 중첩당 20.46 · 4중첩 81.84 (위키 랭크 표, 카드는 20으로 반올림 — 이전 81.4)", ok: !r.err && Math.abs(r.reflexIc - 81.84) < 1e-9, detail: r.err || r.reflexIc });
    await p5.close();
  }

  // v2.24: Photon Overcharge (Glaxion family, +90% crit damage; game data Mods.json — the 2nd line is an Energy Orb drop on kill) was
  // left out of every search because its orb line counted as an unparsed effect. Community Tenet Glaxion builds keep it in the core.
  {
    const p6 = await ctx.newPage();
    p6.on("pageerror", (e) => errs.push(e.message));
    await p6.goto("file://" + path.resolve(__dirname, "..", "index.html"));
    await p6.waitForFunction(() => window.WFEngine && window.WF_APP);
    const r = await p6.evaluate(() => {
      const A = window.WF_APP, W = window.WF_WEAPONS;
      const inC = (wid) => { const w = W.find((x) => x.id === wid); A.st.base = w; A.st.weapon = w; A.st.atk = A.defaultAttack(w); return A.candidateMods(w, w.attacks[A.st.atk], { aim: false, cast: false, boss: true }).some((c) => c.id === "photon_overcharge"); };
      const m = window.WF_MODS.find((x) => x.id === "photon_overcharge");
      return { cd: m && m.eff.cd, tg: inC("tenet_glaxion"), braton: inC("braton_prime") };
    }).catch((e) => ({ err: e.message }));
    results.push({ name: "v2.24 포톤 오버차지(글랙시온 계열, 치명타 피해 +90%)가 테넷 글랙시온 후보에 있음 — 처치 시 에너지 오브 줄은 처치 속도와 무관, 다른 무기에는 없음", ok: !r.err && r.cd === 0.9 && r.tg && !r.braton, detail: r.err || JSON.stringify(r) });
    await p6.close();
  }

  // v2.25 Dual Toxocyst (wiki Dual_Toxocyst_Incarnon_Genesis / Dual_Toxocyst): Fevered Frenzy "On Ability Cast: +5% Multishot. Stacks
  // up to 20x", notes "stacks additively with multishot mods", "remains active until the end of the mission" → +100% (was left out
  // as conditional); Frenzy on headshot: fire rate × 2.5 after mods and +100% Toxin that combines like an elemental mod ("having
  // Heated Charge … equipped will make the Dual Toxocyst deal Gas") — o.frenzy; Ready Retaliation "Currently does not work."
  {
    const p7 = await ctx.newPage();
    p7.on("pageerror", (e) => errs.push(e.message));
    await p7.goto("file://" + path.resolve(__dirname, "..", "index.html"));
    await p7.waitForFunction(() => window.WFEngine && window.WF_APP);
    const r = await p7.evaluate(() => {
      const A = window.WF_APP, E = window.WFEngine, w0 = window.WF_WEAPONS.find((x) => x.id === "dual_toxocyst");
      const ff = A.applyEvos(w0, { 2: 1, 3: 0, 4: 0 }), cr = A.applyEvos(w0, { 2: 0, 3: 0, 4: 0 });
      A.st.base = w0; A.st.weapon = ff; A.st.atk = 1;
      const o = Object.assign(A.readOpts(), { targets: null, aim: false, hs: 0, frenzy: false }); o.targets = E.targetsFor(o); A.st.results = { o };
      const xf = A.evalBuild([], null, null, o, null, null, ff), xc = A.evalBuild([], null, null, o, null, null, cr);
      const of = Object.assign({}, o, { frenzy: true });
      const xF = A.evalBuild([], null, null, of, null, null, ff), xH = A.evalBuild(["heated_charge"], null, null, of, null, null, ff);
      const rr = (w0.evos.find((t) => t.tier === 3).perks.find((p) => p.name === "Ready Retaliation").items || []).some((it) => it.key);
      return { msFF: xf.ms, msCR: xc.ms, rate: xf.rate, rateF: xF.rate, gas: xH.share && xH.share.gas || 0, heat: xH.share && xH.share.heat || 0, rr };
    }).catch((e) => ({ err: e.message }));
    results.push({ name: "v2.25 듀얼 톡소시스트 진화 II 피버드 프렌지 = 멀티샷 +100%(어빌리티 20번, 임무 끝까지) — 카니지 레인은 그대로", ok: !r.err && Math.abs(r.msFF - 2 * r.msCR) < 1e-9, detail: r.err || JSON.stringify(r) });
    results.push({ name: "v2.25 듀얼 톡소시스트 프렌지(헤드샷): 연사 × 2.5(모드 뒤 곱연산), 독 +100%가 히티드 차지 화염과 합쳐져 가스", ok: !r.err && Math.abs(r.rateF / r.rate - 2.5) < 1e-6 && r.gas > 0.5 && r.heat === 0, detail: r.err || JSON.stringify(r) });
    results.push({ name: "v2.25 위키가 '작동 안 함'으로 적은 진화(듀얼 톡소시스트 레디 리탤리에이션)는 효과 없음", ok: !r.err && r.rr === false, detail: r.err || JSON.stringify(r) });
    // v2.26 (user 2026-12-10): Frenzy is on by default like the Incarnon form; with only Primed Convulsion and a riven whose Viral is
    // spliced, the Frenzy Toxin goes after the mods and pairs with the Electricity (Corrosive); the spliced Viral stays apart
    const r2 = await p7.evaluate(() => {
      const A = window.WF_APP, E = window.WFEngine, w0 = window.WF_WEAPONS.find((x) => x.id === "dual_toxocyst");
      const ff = A.applyEvos(w0, { 2: 1, 3: 2, 4: 0 }); A.st.base = w0; A.st.weapon = ff; A.st.atk = 1;
      const o = Object.assign(A.readOpts(), { targets: null }); o.targets = E.targetsFor(o); A.st.results = { o };
      const x = A.evalBuild(["primed_convulsion", "__riven"], null, null, o, A.effFromStats([["viralm", 1.1138]]), null, ff);
      return { frenzy: o.frenzy, aim: o.aim, corr: x.share.corr || 0, elec: x.share.elec || 0, viral: x.share.viral || 0 };
    }).catch((e) => ({ err: e.message }));
    results.push({ name: "v2.26 듀얼 톡소시스트 프렌지 기본 켬(인카논 형태처럼) — 컨벌션 하나 + 접합 바이러스 리벤이면 프렌지 독이 전기와 부식, 바이러스는 따로", ok: !r2.err && r2.frenzy === true && r2.corr > 0.3 && r2.elec === 0 && r2.viral > 0.1, detail: r2.err || JSON.stringify(r2) });
    await p7.close();
  }

  // v2.05: Galariak Prime (wiki): "Gains a flat +10% Critical Chance bonus per unique Status Effect type on the target hit"
  // (Blast is not in the wiki's list of valid types) — every attack carries ccType 0.1 and it must raise a crit build's score
  {
    const p3 = await ctx.newPage();
    p3.on("pageerror", (e) => errs.push(e.message));
    await p3.goto("file://" + path.resolve(__dirname, "..", "index.html"));
    await p3.waitForFunction(() => window.WFEngine && window.WF_APP);
    const r = await p3.evaluate(() => {
      const A = window.WF_APP, E = window.WFEngine, W = window.WF_WEAPONS;
      const w = W.find((x) => x.id === "galariak_prime"); if (!w) return { err: "galariak_prime 없음" };
      const all = w.attacks.every((a) => a.ccType === 0.1);
      // single target (boss scenario): a crowd heavy slam kills on its first hit, which sees no statuses yet (first0)
      const ai = w.attacks.findIndex((a) => a.en === "Normal Attack");
      A.st.base = w; A.st.weapon = w; A.st.atk = ai;
      const o = Object.assign(A.readOpts(), { targets: null, val: null, scenario: "boss" }); o.targets = E.targetsFor(o); A.st.results = { o };
      const en = (n) => (window.WF_MODS.find((x) => x.en === n) || {}).id;
      const ids = ["Primed Pressure Point", "Primed Fever Strike", "Sacrificial Steel", "Blood Rush", "Organ Shatter", "North Wind", "Gladiator Might", "Shocking Touch"].map(en);
      const sc = () => A.evalBuild(ids, null, null, Object.assign({}, o, { arcane: null }), null).score;
      const on = sc(); const keep = w.attacks.map((a) => a.ccType); w.attacks.forEach((a) => delete a.ccType); const off = sc(); w.attacks.forEach((a, i) => { a.ccType = keep[i]; });
      return { all, k: on / off };
    }).catch((e) => ({ err: e.message }));
    results.push({ name: "v2.05 갈라리아크 프라임 고유 효과(상태이상 종류당 치명타 +10%) — 모든 공격에 있고 단일 대상(보스) 치명타 세팅 점수를 1.05배 넘게 올림", ok: !r.err && r.all && r.k > 1.05, detail: r.err || JSON.stringify(r) });
    await p3.close();
  }

  // v2.06: an attack striking Keff enemies also strikes the pack around the heavy/Eximus while they are worked on. Xoris charged
  // throw (9 m) + Volatile Quick Return (+3 m, game Mods.json) covers the whole 12-enemy pack — before, the heavy and the Eximus
  // were separate engagements plus a fresh sweep of the lights, and VQR in place of Voltaic Strike scored 0.77 (every read
  // Xoris build runs VQR, batch 15). Without Melee Influence too (no spread path involved).
  {
    const p3 = await ctx.newPage();
    p3.on("pageerror", (e) => errs.push(e.message));
    await p3.goto("file://" + path.resolve(__dirname, "..", "index.html"));
    await p3.waitForFunction(() => window.WFEngine && window.WF_APP);
    const r = await p3.evaluate(() => {
      const A = window.WF_APP, E = window.WFEngine, w = window.WF_WEAPONS.find((x) => x.id === "xoris"); if (!w) return { err: "xoris 없음" };
      A.st.base = w; A.st.weapon = w; A.st.atk = 0;
      const o = Object.assign(A.readOpts(), { targets: null, val: null }); o.targets = E.targetsFor(o); A.st.results = { o };
      const en = (n) => (window.WF_MODS.find((x) => x.en === n) || {}).id;
      const base = ["Galvanized Reflex", "Killing Blow", "Galvanized Steel", "Melee Elementalist", "Whirlwind", "Shocking Touch", "Amalgam Organ Shatter", "Primed Pressure Point"].map(en);
      const sc = (last, arc) => A.evalBuild(base.concat([en(last)]), null, arc, Object.assign({}, o, { arcane: arc }), null).score;
      return { infl: sc("Volatile Quick Return", "melee_influence") / sc("Voltaic Strike", "melee_influence"), none: sc("Volatile Quick Return", null) / sc("Voltaic Strike", null) };
    }).catch((e) => ({ err: e.message }));
    results.push({ name: "v2.06 무리 전체를 덮는 폭발은 중장갑·엑시무스를 칠 때 주변 적도 같이 처치 — 조리스 볼래틸 퀵 리턴(+3m)이 볼택 스트라이크보다 셈(인플루언스·아케인 없음 둘 다)", ok: !r.err && r.infl > 1.05 && r.none > 1.05, detail: r.err || JSON.stringify(r) });
    await p3.close();
  }

  // v1.71: the cases the user caught in game (2026-11-04).
  //  - Torid Incarnon Form, setting A (blast + corrosive) vs the old pick (viral + magnetic, Primed Shred): Simulacrum, Grineer Nox
  //    x20, Lv150, from zero stacks. In game A clears all 20 in < 3 s, the old pick takes 6 s for 5. Old engine: old pick faster.
  //    Needs the beam's 5 chains (wiki) and Blast's 10-stack AoE "300% base damage per stack" (wiki Blast Damage).
  //  - Dual Ichor setting A (viral + electricity, Melee Influence): Influence spreads the elemental damage, not just the status
  //    (wiki Melee Influence) — old engine had Influence = no arcane +15%.
  //  - melee Incarnon Form "+100% Melee Damage" (wiki, additive with Pressure Point) must reach the attack.
  {
    const p3 = await ctx.newPage();
    p3.on("pageerror", (e) => errs.push(e.message));
    await p3.goto("file://" + path.resolve(__dirname, "..", "index.html"));
    await p3.waitForFunction(() => window.WFEngine && window.WF_APP);
    const r = await p3.evaluate(() => {
      const A = window.WF_APP, E = window.WFEngine, st = A.st, out = {};
      if (!A.applyEvos) return { err: "applyEvos not exported" };
      const use = (id, en, evo) => { const w0 = window.WF_WEAPONS.find((x) => x.id === id); st.base = w0; st.weapon = A.applyEvos(w0, evo); st.atk = Math.max(0, st.weapon.attacks.findIndex((a) => a.en === en)); };
      // Torid vs Nox (wiki Module:Enemies/data/grineer: Nox Health 350, Armor 500, Overguard 5, BaseLevel 1)
      use("torid", "Incarnon Form", { 2: 0, 3: 0, 4: 1 });
      const keep = E.UNITS.grineer.heavy;
      E.UNITS.grineer.heavy = { ko: "녹스", lv: 1, hp: 350, ar: 500, sh: 0 };
      const t = E.enemyStats("grineer", "heavy", 150, false);
      E.UNITS.grineer.heavy = keep;
      t.og = 5 * (1 + 260 * Math.pow(149, 0.9));
      const T = { main: t, heavy: null, ex: null };
      const o = Object.assign(A.readOpts(), { factions: ["grineer"], crowdN: 20, killRamp: true, targets: { lo: { grineer: T }, hi: { grineer: T }, top: { grineer: T } } });
      st.results = { o };
      const SA = ["thermite_rounds", "vital_sense", "vile_acceleration", "primed_cryo_rounds", "galvanized_chamber", "rifle_elementalist", "high_voltage", "critical_delay", "vigilante_supplies"];
      const OLD = ["primed_cryo_rounds", "galvanized_chamber", "primed_shred", "vital_sense", "critical_delay", "magnetic_capacity", "galvanized_aptitude", "vile_acceleration"];
      out.tA = A.evalBuild(SA, null, "primary_merciless", o).perF.grineer.clear;
      out.tOld = A.evalBuild(OLD, null, "primary_merciless", o).perF.grineer.clear;
      // Torid chains in the default crowd
      const o2 = Object.assign(A.readOpts(), { targets: null }); st.results = { o: o2 };
      out.keff = A.evalBuild(SA, null, "primary_merciless", o2).perF.grineer.Keff;
      // Dual Ichor
      use("dual_ichor", "Normal Attack", { 2: 1, 3: 1, 4: 0 });
      out.form = (st.weapon.attacks[0].evoEff || {}).dmg || 0;
      const o3 = Object.assign(A.readOpts(), { targets: null }); st.results = { o: o3 };
      const DA = ["galvanized_steel", "virulent_scourge", "vicious_frost", "galvanized_elementalist", "primed_fury", "condition_overload", "blood_rush", "shocking_touch", "disciplines_merit"];
      out.infl = A.evalBuild(DA, null, "melee_influence", o3).score / A.evalBuild(DA, null, null, o3).score;
      // Ronin's Rush (evo II-2) in quick melee: +30% attack speed on the normal attack
      out.rateRonin = A.evalBuild(DA, null, "melee_influence", o3).rate;
      use("dual_ichor", "Normal Attack", { 2: 0, 3: 1, 4: 0 }); st.results = { o: o3 };
      out.rateAlch = A.evalBuild(DA, null, "melee_influence", o3).rate;
      // non-Incarnon chain beam (Amprex, wiki: 3 chains at 50/25/12.5%)
      use("amprex", "Normal Attack", {}); const o4 = Object.assign(A.readOpts(), { targets: null }); st.results = { o: o4 };
      out.amprexK = A.evalBuild(["serration", "split_chamber", "vital_sense", "point_strike"], null, null, o4).perF.grineer.Keff;
      out.exposureManual = !!(window.WF_ARCANES.melee_exposure || {}).manual;
      // Dual Ichor on-kill toxin field (tick interval not on the wiki): Lv150 without Steel Path, Influence build — ticking every
      // second must clear faster than one hit of 440
      use("dual_ichor", "Normal Attack", { 2: 1, 3: 1, 4: 0 });
      const o5 = Object.assign(A.readOpts(), { targets: null, level: 150, steel: false, levelSteps: [0, 0, 0] }); st.results = { o: o5 };
      const INF = ["truths_flame", "galvanized_steel", "primed_fever_strike", "vicious_frost", "shocking_touch", "weeping_wounds", "condition_overload", "berserker_fury", "gladiator_vice"];
      // (v1.84: with Melee Influence the swings' spread now clears this pack before the field matters — checked with Duplicate)
      out.fieldLo = A.evalBuild(INF, null, "melee_duplicate", o5).score;
      out.fieldHi = A.evalBuild(INF, null, "melee_duplicate", Object.assign({}, o5, { fieldHigh: true })).score;
      // v1.75: the combo-on-status assumption is checked at both ends — without it the Duplicate/Blast pick must lose to Influence
      const o6 = Object.assign(A.readOpts(), { targets: null, noComboStatus: true }); st.results = { o: o6 };
      const REC = ["truths_flame", "galvanized_steel", "north_wind", "gladiator_vice", "condition_overload", "berserker_fury", "weeping_wounds", "gladiator_might", "molten_impact"];
      out.ncsRatio = A.evalBuild(INF, null, "melee_influence", o6).score / A.evalBuild(REC, null, "melee_duplicate", o6).score;
      // v1.78: settled in game (Simulacrum 2026-11-06) — the combo multiplier reaches status damage, so the app must not withhold
      // over it any more
      out.comboAlt = typeof A.boundAlts === "function" ? A.boundAlts(st.weapon, st.weapon.attacks[st.atk], Object.assign(A.readOpts(), { scenario: "crowd" })).some((a) => a.o.noComboStatus) : "boundAlts 없음";
      return out;
    });
    const f2 = (x) => (x == null || isNaN(x) ? "-" : (+x).toFixed(2));
    results.push({ name: "v1.71 토리드 인카논 녹스 20명(Lv150 그리니어): 세팅 A(부식+폭발)가 바이러스+자성보다 빠름 — 게임 테스트", ok: !r.err && r.tA < r.tOld, detail: r.err || "A " + f2(r.tA) + "초 / 바이러스+자성 " + f2(r.tOld) + "초" });
    results.push({ name: "v1.71 토리드 인카논 빔 연쇄: 무리에서 한 번에 3명 넘게 처리", ok: !r.err && r.keff > 3, detail: r.err || "한 번에 " + f2(r.keff) + "명" });
    results.push({ name: "v1.71 근접 인카논 형태 근접 피해 +100% 적용 (듀얼 이코르)", ok: !r.err && r.form >= 1, detail: r.err || "+" + Math.round(r.form * 100) + "%" });
    results.push({ name: "v1.71 밀리 인플루언스 전염 피해: 듀얼 이코르 세팅 A 인플루언스가 아케인 없음의 1.5배 넘음", ok: !r.err && r.infl > 1.5, detail: r.err || "×" + f2(r.infl) });
    results.push({ name: "v1.72 퀵밀 Ronin's Rush: 듀얼 이코르 진화 II-2가 II-1보다 초당 타격 1.15배 넘음 (프라임드 퓨리 +55%와 합연산: 1.85/1.55)", ok: !r.err && r.rateRonin > 1.15 * r.rateAlch, detail: r.err || f2(r.rateRonin) + " / " + f2(r.rateAlch) });
    results.push({ name: "v1.72 일반 연쇄 빔: 앰프렉스가 무리에서 한 번에 1.5명 넘게 처리", ok: !r.err && r.amprexK > 1.5, detail: r.err || "한 번에 " + f2(r.amprexK) + "명" });
    results.push({ name: "v1.72 밀리 익스포저는 어빌리티 사용 조건부 (자동 추천 제외)", ok: !r.err && r.exposureManual, detail: r.err || String(r.exposureManual) });
    results.push({ name: "v1.73 듀얼 이코르 처치 시 독 장판 계산됨 (1초마다 가정 > 한 번 가정, Lv150 강철의 길 아님, 밀리 듀플리케이트)", ok: !r.err && r.fieldHi > r.fieldLo * 1.05, detail: r.err || "×" + f2(r.fieldHi / r.fieldLo) });
    results.push({ name: "v1.75 (민감도) 강공 연속기 배율을 상태이상에서 빼면 듀얼 이코르 인플루언스 세팅이 듀플리케이트·폭발 세팅보다 빠름 — 그래서 게임 확인이 필요했음", ok: !r.err && r.ncsRatio > 1.2, detail: r.err || "×" + f2(r.ncsRatio) });
    results.push({ name: "v1.78 연속기 배율은 상태이상에도 곱해짐(게임 확인: 12배 강공 출혈 1.3K, 인카논 3배 641) — 앱이 이 가정으로 추천을 보류하지 않음", ok: !r.err && r.comboAlt === false, detail: r.err || String(r.comboAlt) });
    // v1.89 (사용자 결정 2026-11-07 "보류같은거 하지마"): open wiki gaps / unconfirmed assumptions no longer replace the
    // recommendation — the #1 still renders, with the gaps as a note above it
    {
      const ui = await p3.evaluate(() => {
        const A = window.WF_APP, st = A.st, w0 = window.WF_WEAPONS.find((x) => x.id === "nataruk");
        st.base = w0; st.weapon = w0; st.atk = A.defaultAttack(w0);
        const o = Object.assign(A.readOpts(), { targets: null });
        st.results = { res: [{ ids: ["serration", "split_chamber", "vital_sense", "point_strike"], val: null, arcane: null, score: 1 }], o, flags: {} };
        A.renderResults();
        const h = document.querySelector("#results").innerHTML;
        return { gaps: (w0.gaps || []).length, withheld: /추천 보류 —/.test(h), table: /서레이션|세레이션/.test(h) && /참고 — 계산에 아직 없는 메커니즘/.test(h) };
      }).catch((e) => ({ err: e.message }));
      results.push({ name: "v1.89 위키 메커니즘이 남은 무기(나타루크)도 추천을 보류하지 않고 1위 + 참고 메모를 보여 줌", ok: !ui.err && ui.gaps > 0 && !ui.withheld && ui.table, detail: ui.err || JSON.stringify(ui) });
    }
    await p3.close();
  }

  // v2.07: Exalted Blade energy waves (wiki Exalted Blade: "same base damage as the attacks that release them", "will both deal
  // damage separately", 3 m wide, punch through, −20% per enemy hit, falloff 0–70 m). The normal swing must carry a wave part, the
  // wave must strike more than the target in a crowd, and a read community build (HighGround Umbra) must score over 1.5x without it.
  {
    const p3 = await ctx.newPage();
    p3.on("pageerror", (e) => errs.push(e.message));
    await p3.goto("file://" + path.resolve(__dirname, "..", "index.html"));
    await p3.waitForFunction(() => window.WFEngine && window.WF_APP);
    const r = await p3.evaluate(() => {
      const A = window.WF_APP, E = window.WFEngine, W = window.WF_WEAPONS;
      const w = W.find((x) => x.id === "exalted_umbra_blade"); if (!w) return { err: "exalted_umbra_blade 없음" };
      const atk = w.attacks[0], wv = (atk.parts || []).find((x) => x.wave);
      if (!wv) return { err: "검기 부분 없음" };
      A.st.base = w; A.st.weapon = w; A.st.atk = 0;
      const o = Object.assign(A.readOpts(), { targets: null, val: null, arcane: null }); o.targets = E.targetsFor(o); A.st.results = { o };
      const en = (n) => (window.WF_MODS.find((x) => x.en === n) || {}).id;
      const ids = ["Sacrificial Steel", "Sacrificial Pressure", "Shocking Touch", "Fever Strike", "Condition Overload", "Organ Shatter", "Gladiator Might", "Gladiator Vice"].map(en);
      const on = A.evalBuild(ids, null, null, o, null).score;
      const keep = atk.parts; delete atk.parts; const off = A.evalBuild(ids, null, null, o, null).score; atk.parts = keep;
      return { k: on / off, wave: wv.wave };
    }).catch((e) => ({ err: e.message }));
    results.push({ name: "v2.07 익절티드 블레이드 검기(에너지 웨이브)가 휘두르기와 따로 피해 — 엄브라 HighGround 세팅이 검기 없을 때의 1.5배 넘음", ok: !r.err && r.k > 1.5, detail: r.err || JSON.stringify(r) });
    await p3.close();
  }

  // v2.09: Primary Debilitate adds a base status on a proc of the 10-stack combined status (game data "inflicting the same Status
  // Effect again"; ProGameTalk "only triggers once per damage instance"), not on every pellet. Low-status Soma Prime viral build:
  // before v2.09 debilitate scored x2.33 over no arcane, after x1.53.
  {
    const p4 = await ctx.newPage();
    p4.on("pageerror", (e) => errs.push(e.message));
    await p4.goto("file://" + path.resolve(__dirname, "..", "index.html"));
    await p4.waitForFunction(() => window.WFEngine && window.WF_APP);
    const r = await p4.evaluate(() => {
      const A = window.WF_APP, E = window.WFEngine, W = window.WF_WEAPONS;
      const w = W.find((x) => x.id === "soma_prime"); if (!w) return { err: "soma_prime 없음" };
      A.st.base = w; A.st.weapon = w; A.st.atk = 0;
      const o = Object.assign(A.readOpts(), { targets: null }); o.targets = E.targetsFor(o); A.st.results = { o };
      const en = (n) => (window.WF_MODS.find((x) => x.en === n) || {}).id;
      const ids = ["Serration", "Split Chamber", "Point Strike", "Vital Sense", "Infected Clip", "Cryo Rounds", "Stormbringer", "Hellfire"].map(en);
      const s = (a) => A.evalBuild(ids, null, a, Object.assign({}, o, { val: null, arcane: a }), null).score;
      return { k: s("primary_debilitate") / s(null) };
    }).catch((e) => ({ err: e.message }));
    results.push({ name: "v2.09 디빌리테이트는 합성 상태이상이 걸릴 때만(명중마다 아님) — 상태이상 낮은 소마 프라임 바이러스 세팅에서 아케인 없음의 1.8배 미만", ok: !r.err && r.k < 1.8, detail: r.err || "×" + r.k.toFixed(2) });
    await p4.close();
  }

  // v2.12: Primary Debilitate only fires on hits that find 10 stacks of the combined status already on the target (game data
  // "On hitting an enemy with 10 stacks of a combined Status Effect, inflicting the same Status Effect again …"). A target that
  // dies within a few hits never reaches 10 stacks — before v2.12 the 10-stack share `up` was min(1, procs × rate × K × 6 / 10),
  // i.e. a target hit for six seconds, so the same Soma Prime build at Lv30 (dies in a few shots) still got the full bonus.
  {
    const p5 = await ctx.newPage();
    p5.on("pageerror", (e) => errs.push(e.message));
    await p5.goto("file://" + path.resolve(__dirname, "..", "index.html"));
    await p5.waitForFunction(() => window.WFEngine && window.WF_APP);
    const r = await p5.evaluate(() => {
      const A = window.WF_APP, E = window.WFEngine, W = window.WF_WEAPONS;
      const w = W.find((x) => x.id === "soma_prime"); if (!w) return { err: "soma_prime 없음" };
      A.st.base = w; A.st.weapon = w; A.st.atk = 0;
      const en = (n) => (window.WF_MODS.find((x) => x.en === n) || {}).id;
      const ids = ["Serration", "Split Chamber", "Point Strike", "Vital Sense", "Infected Clip", "Cryo Rounds", "Stormbringer", "Hellfire"].map(en);
      const k = (lv, sc) => {
        const o = Object.assign(A.readOpts(), { targets: null, level: lv, scenario: sc || "crowd" }); o.targets = E.targetsFor(o); A.st.results = { o };
        const s = (a) => A.evalBuild(ids, null, a, Object.assign({}, o, { val: null, arcane: a }), null).score;
        return s("primary_debilitate") / s(null);
      };
      return { low: k(10), base: k(150), boss: k(150, "boss") };
    }).catch((e) => ({ err: e.message }));
    results.push({ name: "v2.12 디빌리테이트: 몇 발에 죽는 적(Lv10~260 소마 프라임)은 10중첩 전에 죽어 이득이 작음 — 아케인 없음의 1.15배 미만, 보스는 더 큼", ok: !r.err && r.low < 1.15 && r.boss > r.low, detail: r.err || JSON.stringify(r) });
    await p5.close();
  }

  // v2.16: betterEvo swaps one evolution perk keeping the #1 build's mods, so a perk that needs other mods never wins — Braton
  // Prime kept IV Prelude of Might (non-crit build); Critical Parallel scored 0.906 with those mods but its own search is
  // x1.26 in the app (community 2/2 Critical Parallel). Now each close perk gets a search of its own (evoProbes).
  {
    const p6 = await ctx.newPage();
    p6.on("pageerror", (e) => errs.push(e.message));
    await p6.goto("file://" + path.resolve(__dirname, "..", "index.html"));
    await p6.waitForFunction(() => window.WFEngine && window.WF_APP);
    const r = await p6.evaluate(() => {
      const A = window.WF_APP, E = window.WFEngine, W = window.WF_WEAPONS;
      const w0 = W.find((x) => x.id === "braton_prime"); if (!w0) return { err: "braton_prime 없음" };
      if (typeof A.evoProbes !== "function") return { err: "evoProbes 없음 (진화 대안 재검색 안 함)" };
      const o = Object.assign(A.readOpts(), { targets: null, val: null }); o.targets = E.targetsFor(o);
      A.st.base = w0; A.st.atk = A.defaultAttack(w0); A.st.evoManual = {}; A.st.evoSel = { 2: 1, 3: 0, 4: 1 }; A.st.weapon = A.applyEvos(w0, A.st.evoSel); A.st.results = { o };
      const ids = ["galvanized_chamber", "primed_cryo_rounds", "malignant_force", "vital_sense", "serration", "primed_firestorm", "vile_acceleration", "magnetic_capacity"];
      const top = { ids, val: null, arcane: "primary_merciless" };
      const ref = A.evalBuild(ids, null, "primary_merciless", Object.assign({}, o, { arcane: "primary_merciless" }), null).score;
      const probes = A.evoProbes(top);
      const cp = probes.find((s) => s[4] === 0); if (!cp) return { err: "크리티컬 패럴렐이 재검색 후보에 없음", probes };
      const ww = A.applyEvos(w0, cp), a0 = ww.attacks[A.st.atk];
      const t = E.optimize(ww, a0, A.candidateMods(ww, a0, { aim: false, cast: false, boss: false }), Object.assign({}, o, { arcane: "primary_merciless" }), { slots: 8, beam: 20, valOptions: [null], arcOptions: ["primary_merciless"] })[0];
      return { k: t.score / ref };
    }).catch((e) => ({ err: e.message }));
    results.push({ name: "v2.16 진화 대안 재검색: 브래튼 프라임 IV 크리티컬 패럴렐은 프렐류드 오브 마이트 세팅 그대로면 느리지만 자기 세팅으로는 5% 넘게 빠름 → 후보에 들어감", ok: !r.err && r.k > 1.05, detail: r.err || "×" + r.k.toFixed(3) });
    const src = require("fs").readFileSync(path.resolve(__dirname, "..", "src", "app.js"), "utf8");
    results.push({ name: "v2.16 앱 계산(run)이 진화 대안 재검색 단계(evoProbePhase)를 거침", ok: /evoProbePhase\(wk,/.test(src.slice(src.indexOf("function run()"), src.indexOf("function evoProbes"))) });
    await p6.close();
  }

  // v1.96: every plan-mode riven multiplier in app.js goes through RIV_PLAN_W (only the displayed 0.9–1.1 range may skip it)
  {
    const src = require("fs").readFileSync(path.resolve(__dirname, "..", "src", "app.js"), "utf8");
    const bare = src.split("\n").filter((l) => /1\.2 \* (Math\.abs\()?RIV_FORM/.test(l) && !/rangeTxt/.test(l));
    results.push({ name: "v1.96 앱의 '맞출 예정' 리벤 배율이 모두 RIV_PLAN_W(최대치)를 거침", ok: bare.length === 0, detail: bare.map((l) => l.trim().slice(0, 60)).join(" | ") });
    const plan = src.slice(src.indexOf("function planRivenPhase"), src.indexOf("/* ---------------- evaluation helpers"));
    results.push({ name: "v1.98 '처음부터 리벤 전제' 세팅은 베일런스·아케인도 다시 고름 (테넷 글랙시온: 리벤 없으면 플레이티드+화염, 리벤 넣으면 머시리스+자성)", ok: /valOptions: valOptions\(\), arcOptions: arcOptions\(\)/.test(plan) && !/valOptions: \[top0\.val\]/.test(plan) });
  }
  // v2.17: a mod that sits in the game files but was never released must not be offered. Primed Blunderbuss (Mods.json: no release
  // version, no drop source; wiki Critical Deceleration, Update 30.5: "can no longer stack with Blunderbuss/Primed Blunderbuss")
  // was in the shotgun list and came out next to Critical Deceleration in Boar Prime / Strun Prime / Tenet Arca Plasmor builds.
  {
    const fs = require("fs"), src = fs.readFileSync(path.resolve(__dirname, "..", "src", "mods.js"), "utf8");
    const raw = JSON.parse(fs.readFileSync(path.resolve(__dirname, "..", "data", "raw", "Mods.json"), "utf8"));
    const by = {}; for (const m of raw) (by[m.name] = by[m.name] || []).push(m);
    const ens = [...src.matchAll(/add\("[a-z0-9_]+",\s*"[^"]*",\s*"([^"]+)"/g)].map((x) => x[1]);
    const bad = ens.filter((en) => by[en] && by[en].every((m) => m.introduced == null && !(m.drops && m.drops.length)));
    // the full game mod list the app reads (data/mods_ko.js WF_MODS_ALL) is where the shotgun candidates really came from
    const full = fs.readFileSync(path.resolve(__dirname, "..", "data", "mods_ko.js"), "utf8");
    const unrel = raw.filter((m) => /^(Primary|Secondary|Shotgun|Melee) Mod$/.test(m.type || "") && m.introduced == null && !(m.drops && m.drops.length) && !m.wikiaUrl).map((m) => m.name);
    const inFull = [...new Set(unrel)].filter((n) => full.includes('{"en":"' + n + '"'));
    results.push({ name: "v2.17 출시되지 않은 모드(게임 데이터에 출시 버전·획득처가 없음)는 후보에 없음 — 프라임드 블런더버스", ok: ens.length > 150 && bad.length === 0 && unrel.length >= 5 && inFull.length === 0, detail: bad.concat(inFull).join(", ") });
  }
  // v2.27 Update 45 (2026-12-09, Hotfix 45.0.2): IPS Mod Rework values, riven IPS ×1.5, new Caustic / Sensate / Kinbound mods, Tau
  // as a mod element (status vulnerability) and Bind/Marrow/Rend, Puncture max stacks +1. Before v2.27 none of these existed.
  {
    const pU = await ctx.newPage();
    pU.on("pageerror", (e) => errs.push(e.message));
    await pU.goto("file://" + path.resolve(__dirname, "..", "index.html"));
    await pU.waitForFunction(() => window.WFEngine && window.WF_APP);
    const r = await pU.evaluate(() => {
      const A = window.WF_APP, E = window.WFEngine, M = (id) => A.MOD_BY_ID[id] || null;
      const W = window.WF_WEAPONS.find((x) => x.id === "lex_prime");
      const run = (ids, patch) => {
        A.st.base = W; A.st.weapon = W; A.st.atk = 0;
        const o = Object.assign(A.readOpts(), { targets: null, aim: false, hs: 0, frenzy: false }, patch || {}); o.targets = E.targetsFor(o); A.st.results = { o };
        return A.evalBuild(ids, null, null, o, null, null, W);
      };
      const out = {};
      out.ips = !!(M("pummel") && M("pummel").eff.impact === 1.8 && M("pummel").eff.dmg === 0.6 && M("primed_heavy_trauma").eff.impact === 2.75 && M("bore").eff.punct === 1.8 && M("bore").eff.punctMax === 1 && M("maim").eff.dur === 0.45);
      out.riv = A.rivPlanVal("pistol", "impact", "3+1");
      out.newMods = ["caustic_induction", "caustic_ruinate", "caustic_fortuity", "caustic_span", "sensate_shot", "kinbound_hornet_strike", "kinbound_gunslinger", "overkill"].every((id) => M(id));
      out.group = M("kinbound_hornet_strike") && M("kinbound_hornet_strike").group === M("hornet_strike").group && M("kinbound_gunslinger").group === M("gunslinger").group;
      out.cand = A.candidateMods(W, W.attacks[0], {}).some((m) => m.id === "caustic_fortuity");
      if (!out.newMods) return out;
      const t1 = run(["sensate_shot"]), t2 = run(["sensate_shot", "pummel"]);
      out.tau = { share: t1.share.tau || 0, G: t1.tauG || 1, bind: t2.share.bind || 0, tau2: t2.share.tau || 0, imp2: t2.share.impact || 0 };
      out.kin = run(["kinbound_hornet_strike", "kinbound_gunslinger"], { scenario: "boss" }).score / run(["hornet_strike", "gunslinger"], { scenario: "boss" }).score;
      const bore = M("bore"), keep = bore.eff;
      const pids = ["bore", "jugulus_spines", "sure_shot", "primed_target_cracker", "pistol_gambit"];   // enough Puncture procs to pass 5 stacks
      const s1 = run(pids, { scenario: "boss" }).score;
      bore.eff = { punct: 1.8 };
      const s0 = run(pids, { scenario: "boss" }).score;
      bore.eff = keep; out.punctMax = s1 / s0;
      return out;
    }).catch((e) => ({ err: e.message }));
    results.push({ name: "v2.27 U45 충격·관통·베기 모드 개편 수치 (퍼멜 +180% 충격·+60% 피해, 프라임드 헤비 트라우마 +275%, 보어 관통 최대 중첩 +1, 메임 지속 +45%)", ok: r.ips === true, detail: JSON.stringify(r).slice(0, 160) });
    results.push({ name: "v2.27 U45 리벤 충격·관통·베기 ×1.5 (권총 3+1 최대 > 2.0, 이전 1.48)", ok: r.riv > 2.0 && r.riv < 2.4, detail: r.riv });
    results.push({ name: "v2.27 U45 신규 모드(코스틱 4종·센세이트·킨바운드·오버킬)가 있고 코스틱 포튜이티는 권총 후보, 킨바운드는 호넷 스트라이크·건슬링어와 같이 못 낌", ok: r.newMods === true && r.group === true && r.cand === true });
    results.push({ name: "v2.27 U45 타우: 센세이트만이면 타우 피해 + 상태이상 취약(G > 1), 충격 모드를 같이 끼면 충격 전체 + 타우 = 속박(타우·충격 0)", ok: !!(r.tau && r.tau.share > 0.2 && r.tau.G > 1.01 && r.tau.bind > 0.3 && r.tau.tau2 === 0 && r.tau.imp2 === 0), detail: JSON.stringify(r.tau) });
    results.push({ name: "v2.27 U45 킨바운드 세트 2개 = 피해 +275%·연사 +165% (호넷 스트라이크 + 건슬링어보다 빠름)", ok: r.kin > 1.15, detail: r.kin && r.kin.toFixed(3) });
    results.push({ name: "v2.27 U45 관통 최대 중첩 +1(치명타 확률 +30%까지)이 보스 처치를 빠르게 함", ok: r.punctMax > 1.01, detail: r.punctMax && r.punctMax.toFixed(4) });
    await pU.close();
  }
  // v2.28 Kullervo (wiki Wrathful Advance / Kullervo passive / Arcane Crepuscular / Attack Speed / Arcane Bellicose, read 2026-12-13):
  // the 1 adds +200% x strength final melee crit chance after mods (helminth 100%), the passive +75% heavy attack efficiency and
  // +100% wind-up speed; Crepuscular is a flat +3 to the final crit multiplier (was x3), Arcane Strike does not speed up the wind-up
  // (was +60%), Bellicose uses round(health / 250 x 6) (was per whole 250). Before v2.28 none of the Kullervo effects existed.
  {
    const mk = (S) => Buffer.from(JSON.stringify(S), "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    const open = async (S) => {
      const pg = await ctx.newPage(); pg.on("pageerror", (e) => errs.push(e.message));
      await pg.goto("file://" + HTML + "#s=" + mk(S));
      await pg.waitForFunction((w) => window.WF_APP && window.WF_APP.st.weapon && window.WF_APP.st.weapon.id === w, S.w);
      return pg;
    };
    const f = { rivmode: "none", frame: "kullervo", strength: "250", duration: "150", range: "150", efficiency: "45", energy: "712", health: "1205", armor: "725" };
    const read = (pg) => pg.evaluate(() => {
      const A = window.WF_APP, E = window.WFEngine, w = A.st.weapon, o = A.readOpts(); o.targets = E.targetsFor(o); A.st.results = { o };
      const ids = ["primed_pressure_point", "blood_rush", "organ_shatter", "killing_blow"].filter((id) => A.MOD_BY_ID[id]);
      const x0 = A.evalBuild(ids, null, null, o, null, null, w);
      const oc = Object.assign({}, o, { frameArcs: ["arcane_crepuscular"] }), xc = A.evalBuild(ids, null, null, oc, null, null, w);
      const FA = window.WF_FRAME_ARCANES;
      return { ccFlat: o.ext.ccFlat || 0, wind: o.ext.windAdd || 0, hae: o.ext.haeAdd || 0, exStr: o.exStr, cc: x0.cc, cd0: x0.cd, cdC: xc.cd,
        strikeWind: !!(FA.arcane_strike.eff && FA.arcane_strike.eff.wind), crepMul: FA.arcane_crepuscular.cdFinal || null };
    }).catch((e) => ({ err: e.message }));
    let pg = await open({ w: "syam", a: 1, f, ab: ["Wrathful Advance"], mb: [], s: [] });
    const k1 = await read(pg); await pg.close();
    pg = await open({ w: "syam", a: 1, f: Object.assign({}, f, { frame: "" }), ab: [], mb: [], s: [] });
    const k0 = await read(pg); await pg.close();
    pg = await open({ w: "syam", a: 1, f: Object.assign({}, f, { helminth: "Wrathful Advance", frame: "" }), ab: [], mb: [], s: [] });
    const kh = await read(pg); await pg.close();
    pg = await open({ w: "syam", a: 1, f: Object.assign({}, f, { fa0: "아케인 벨리코스" }), ab: [], mb: [], s: [] });
    const kb = await read(pg); await pg.close();
    results.push({ name: "v2.28 쿨레르보 1번: 근접 최종 치명타 확률 +200%×위력(위력 250% → +5.0, 강공에서도 두 배 아님), 헬민스 +100%×위력",
      ok: !k1.err && Math.abs(k1.ccFlat - 5) < 1e-9 && Math.abs(kh.ccFlat - 2.5) < 1e-9 && k0.ccFlat === 0 && Math.abs(k1.cc - k0.cc - 5) < 0.02, detail: JSON.stringify({ c1: k1.ccFlat, ch: kh.ccFlat, dcc: k1.cc - k0.cc }) });
    results.push({ name: "v2.28 쿨레르보 패시브: 근접 강공 준비 속도 +100%·강공 효율 +75% (쿨레르보를 고르지 않으면 없음)", ok: k1.wind === 1 && k1.hae === 0.75 && k0.wind === 0 && k0.hae === 0, detail: JSON.stringify([k1.wind, k1.hae, k0.wind, k0.hae]) });
    results.push({ name: "v2.28 아케인 크리퍼스큘러는 최종 치명타 배율 +3 (×3 아님)", ok: !k1.err && k1.crepMul === null && Math.abs(k1.cdC - k1.cd0 - 3) < 1e-6, detail: JSON.stringify([k1.cd0, k1.cdC]) });
    results.push({ name: "v2.28 아케인 스트라이크는 공격 속도만 (강공 준비 속도는 안 오름)", ok: k1.strikeWind === false });
    results.push({ name: "v2.28 아케인 벨리코스 = round(체력 ÷ 250 × 6)% (체력 1,205 → +29%, 이전 +24%)", ok: Math.abs(kb.exStr - k1.exStr - 0.29) < 1e-9, detail: (kb.exStr - k1.exStr).toFixed(3) });
    // v2.28 o.frCap (user 2026-12-13: a fire rate past what the player can handle is no gain): rate stops at the cap, frRaw keeps the modded value
    pg = await open({ w: "soma_prime", a: 0, f: { rivmode: "none" }, ab: [], mb: [], s: [] });
    const fc = await pg.evaluate(() => { const A = window.WF_APP, E = window.WFEngine, w = A.st.weapon, ids = ["speed_trigger", "vile_acceleration", "serration"].filter((i) => A.MOD_BY_ID[i]);
      const o = A.readOpts(); o.targets = E.targetsFor(o); A.st.results = { o };
      const x0 = A.evalBuild(ids, null, null, o, null, null, w), x1 = A.evalBuild(ids, null, null, Object.assign({}, o, { frCap: 10 }), null, null, w);
      return { r0: x0.rate, f0: x0.frRaw, r1: x1.rate, f1: x1.frRaw, s0: x0.score, s1: x1.score }; }).catch((e) => ({ err: e.message }));
    await pg.close();
    results.push({ name: "v2.28 연사 상한(o.frCap): 상한 위의 연사는 처치 속도에 안 들어가고 모드 연사(frRaw)는 그대로", ok: !fc.err && fc.f0 > 10 && fc.r1 <= 10 + 1e-9 && fc.r1 < fc.r0 && Math.abs(fc.f1 - fc.f0) < 1e-6 && fc.s1 < fc.s0, detail: JSON.stringify(fc) });
    // v2.29 handling range (user 2026-12-13: Boar Prime 15–20 shots/s on 32 rounds, Kuva Zarr ~5 clicks/s "already fast"):
    // a held-trigger magazine must last o.tMagMin s (else handOver, score x1e-3), semi-automatic fire stops at o.semiCap clicks/s,
    // an Incarnon Form's pool is its magazine
    pg = await open({ w: "soma_prime", a: 0, f: { rivmode: "none" }, ab: [], mb: [], s: [] });
    const hd = await pg.evaluate(() => { const A = window.WF_APP, E = window.WFEngine, w = A.st.weapon, ids = ["speed_trigger", "vile_acceleration", "serration"].filter((i) => A.MOD_BY_ID[i]);
      const o = A.readOpts(); o.targets = E.targetsFor(o); A.st.results = { o };
      const ev = (x, oo) => A.evalBuild(x, null, null, Object.assign({}, o, oo), null, null, w);
      const a = ev(ids, { tMagMin: 6 }), b = ev(ids, { tMagMin: 0 }), c = ev(["serration"], { tMagMin: 6 }), d = ev(ids, { tMagMin: 1.6 });
      return { def: o.tMagMin, semiDef: o.semiCap, tA: a.tMag, overA: a.handOver, overB: b.handOver, overC: c.handOver, overD: d.handOver, ratio: a.score / b.score }; }).catch((e) => ({ err: e.message }));
    await pg.close();
    results.push({ name: "v2.29 연사 범위: 계속 누르는 무기는 탄창이 tMagMin초(1.6 = 보어 프라임 32발 ÷ 20)보다 빨리 비면 추천 밖, 맨 무기는 항상 안 (v2.30부터 기본 끔)", ok: !hd.err && hd.def === 0 && hd.semiDef === 0 && hd.overA === true && hd.overB === false && hd.overC === false && hd.overD === false && hd.ratio < 0.01 && Math.abs(hd.tA - 200 / 37.5) < 0.05, detail: JSON.stringify(hd) });
    pg = await open({ w: "kuva_zarr", a: 0, f: { rivmode: "none" }, ab: [], mb: [], s: [] });
    const sc5 = await pg.evaluate(() => { const A = window.WF_APP, E = window.WFEngine, w = A.st.weapon, ids = ["speed_trigger", "vile_acceleration"].filter((i) => A.MOD_BY_ID[i]);
      const o = A.readOpts(); o.targets = E.targetsFor(o); A.st.results = { o };
      const a = A.evalBuild(ids, null, null, Object.assign({}, o, { semiCap: 5 }), null, null, w), b = A.evalBuild(ids, null, null, o, null, null, w);
      return { raw: a.frRaw, ra: a.rate, rb: b.rate, over: a.handOver, reload5: w.attacks[A.st.atk].reload }; }).catch((e) => ({ err: e.message }));
    await pg.close();
    results.push({ name: "v2.29 반자동 클릭 한계(semiCap 5, v2.30부터 기본 끔): 쿠바 자르 + 스피드 트리거 + 바일 = 5.43발/초 → 5에서 끊고 추천 밖으로는 안 뺌", ok: !sc5.err && Math.abs(sc5.raw - 2.17 * 2.5) < 0.01 && sc5.ra < sc5.rb && Math.abs(sc5.ra - 5 / (1 + sc5.reload5)) < 0.01 && sc5.over === false, detail: JSON.stringify(sc5) });
    // v2.40 picking an Incarnon gun starts from its whole shot (Laetum and Vectis started from the direct hit without the explosion)
    pg = await open({ w: "soma_prime", a: 0, f: { rivmode: "none" }, ab: [], mb: [], s: [] });
    const da = await pg.evaluate(() => ["laetum", "vectis_prime", "lex_prime"].map((id) => { const s = document.querySelector("#wsearch"); s.value = window.WF_WEAPONS.find((x) => x.id === id).en; s.dispatchEvent(new Event("input", { bubbles: true }));
      const b = document.querySelector(`#wlist [data-id="${id}"]`); if (b) b.click(); const A = window.WF_APP; return A.st.weapon.id === id ? A.st.weapon.attacks[A.st.atk].en : "?"; })).catch((e) => ({ err: e.message }));
    await pg.close();
    results.push({ name: "v2.40 인카논 총기는 직격 + 폭발을 합친 공격으로 시작 (레이텀, 벡티스 프라임)", ok: Array.isArray(da) && da[0] === "Incarnon Form+Auto Radial Attack" && da[1] === "Incarnon Form+Incarnon Form Embed AoE" && /^Incarnon Form/.test(da[2]), detail: JSON.stringify(da) });
    pg = await open({ w: "laetum", a: 1, f: { rivmode: "none" }, ab: [], mb: [], s: [] });
    const ip = await pg.evaluate(() => { const A = window.WF_APP, E = window.WFEngine, w = A.st.weapon; const o = A.readOpts(); o.targets = E.targetsFor(o); A.st.results = { o };
      const x = A.evalBuild([], null, null, o, null, null, w); return { mag: x.magS, t: x.tMag, fr: x.frRaw, atk: w.attacks[A.st.atk].en }; }).catch((e) => ({ err: e.message }));
    await pg.close();
    results.push({ name: "v2.29 인카논 형태는 충전량이 탄창 (레이텀 216발)", ok: !ip.err && ip.mag === 216 && Math.abs(ip.t - 216 / ip.fr) < 1e-6, detail: JSON.stringify(ip) });
    // v2.35 Shotgun Chipflip (Hotfix 45.0.4: 3 pellets on a non-weak point → +150% crit damage 5 s, on a weak point → +150% crit chance):
    // Boar Prime (8 pellets) without headshots gets +1.5 on the mod sum of crit damage and no crit chance; Tenet Arca Plasmor (1 projectile)
    // never lands 3 in one shot without multishot; not offered to rifles
    pg = await open({ w: "boar_prime", a: 0, f: { rivmode: "none" }, ab: [], mb: [], s: [] });
    const cf = await pg.evaluate(() => { const A = window.WF_APP, E = window.WFEngine; const W = (id) => window.WF_WEAPONS.find((x) => x.id === id);
      const run = (w, arc, patch) => { A.st.base = w; A.st.weapon = w; A.st.atk = 0; const o = Object.assign(A.readOpts(), { targets: null, aim: false, hs: 0 }, patch || {}); o.targets = E.targetsFor(o); A.st.results = { o }; return A.evalBuild([], null, arc, o, null, null, w); };
      const bp = W("boar_prime"), ap = W("tenet_arca_plasmor"), b0 = run(bp, null), b1 = run(bp, "shotgun_chipflip"), h1 = run(bp, "shotgun_chipflip", { hs: 1 }), a0 = run(ap, null), a1 = run(ap, "shotgun_chipflip");
      const def = window.WF_ARCANES.shotgun_chipflip, has = (w) => (!def.types || def.types.includes(w.type));   // same test as app.js typeOk
      return { cd: b1.cd - b0.cd, want: 1.5 * bp.attacks[0].cd, cc: b1.cc - b0.cc, hsCc: h1.cc / b0.cc, ap: a1.cd - a0.cd, sg: has(bp), rf: has(W("soma_prime")), man: !!def.manual }; }).catch((e) => ({ err: e.message }));
    await pg.close();
    results.push({ name: "v2.35 샷건 칩플립: 보어 프라임 몸통 명중이면 치명타 피해 +150%만, 약점이면 치명타 확률 ×2.5, 한 발짜리 플라즈모어는 멀티샷 없이는 안 켜짐, 샷건 전용 · 직접 고를 때만", ok: !cf.err && Math.abs(cf.cd - cf.want) < 0.02 && Math.abs(cf.cc) < 1e-6 && Math.abs(cf.hsCc - 2.5) < 0.01 && Math.abs(cf.ap) < 1e-6 && cf.sg === true && cf.rf === false && cf.man === true, detail: JSON.stringify(cf) });
    // v2.36 Corecracker (wiki): Strength multiplier 1.25x additive with Hornet Strike, Blood Gambit +150% x Strength capped at 400%,
    // Topaz shard crit additive with Pistol Gambit, Thermodynamic's Heat/Cold don't combine, Universal slot matches any polarity
    pg = await open({ w: "corecracker", a: 0, f: { rivmode: "none", frame: "brysko", strength: "200", statincl: true, sh0: "t_scc", tau0: true, fa0: "아케인 써모다이나믹" }, ab: ["Blood Gambit"], mb: [], s: [] });
    const br = await pg.evaluate(() => { const A = window.WF_APP, E = window.WFEngine, w = A.st.weapon; const run = (ids, patch) => { A.st.atk = 0; const o = Object.assign(A.readOpts(), { targets: null }, patch || {}); o.targets = E.targetsFor(o); A.st.results = { o }; return A.evalBuild(ids, null, null, o, null, null, w); };
      const x = run(["primed_pistol_gambit"]), h = run(["hornet_strike"]), h0 = run([]);
      const ex = w.exalted, plan = E.capacityPlan(w, ["primed_target_cracker"].map((i) => A.MOD_BY_ID[i]));
      return { cc: +x.cc.toFixed(3), wantCc: +(0.4 * (1 + 1.87 + 0.75)).toFixed(3), ms: +x.ms.toFixed(2), msCap: +window.WF_BUFFS.abilities["Blood Gambit"].fx({ str: 5 }, false, w).msAdd, mode: ex.mode + ex.k, lay: x.layout && Object.keys(x.layout.coef).join("+"), alt: w.attacks[1].parts.length, primer: w.attacks.some((q) => /primer/.test(q.en)), omni: plan.asg[0].how + plan.asg[0].cost, dps: h.score > h0.score }; }).catch((e) => ({ err: e.message }));
    await pg.close();
    results.push({ name: "v2.36 코어크래커: 위력 1.25배 합연산, 블러드 갬빗 +300%(위력 200%)·최대 400%, 토파즈는 피스톨 갬빗과 합연산, 써모다이나믹 화염·냉기 안 합쳐짐, 범용 극성 칸",
      ok: !br.err && br.cc === br.wantCc && br.ms === 4 && br.msCap === 4 && br.mode === "mult1.25" && /heat/.test(br.lay) && /cold/.test(br.lay) && !/blast/.test(br.lay) && br.alt === 2 && !br.primer && br.omni === "match7", detail: JSON.stringify(br) });
    // v2.28 frame calculator data: WFCD keeps unreleased 10-rank "/Expert/" copies under the plain names (Intensify +55%, Stretch
    // +82.5%); the wiki tables end at +30% / +45% (rank 5)
    const FM = {}; require("vm").runInNewContext(require("fs").readFileSync(path.resolve(__dirname, "..", "data", "frame_mods.js"), "utf8"), { self: FM, globalThis: FM });
    const fm = (en) => (FM.WF_FRAME_MODS || []).find((m) => m.en === en) || {};
    results.push({ name: "v2.28 워프레임 모드 데이터: 인텐시파이 +30%·스트레치 +45% (출시 안 된 10랭크 복사본 +55%·+82.5%가 아님), 프라임드 플로우 +185%는 유지",
      ok: fm("Intensify").stats && fm("Intensify").stats.str === 0.3 && fm("Stretch").stats.rng === 0.45 && fm("Primed Flow").stats.energy === 1.85 && fm("Intensify").drain === 11,
      detail: JSON.stringify([fm("Intensify").stats, fm("Stretch").stats, fm("Primed Flow").stats]) });
    // v2.37 the 5-rank "/Intermediate/" copies too: Sure Footed +90% (cost 11) — wiki rank 3 "+60% Chance to Resist Knockdown" (cost 9)
    results.push({ name: "v2.37 워프레임 모드 데이터: 슈어 풋티드 +60%(수용량 9), 스틸 파이버 +100% 유지",
      ok: /60%/.test((fm("Sure Footed").text || []).join()) && fm("Sure Footed").drain === 9 && fm("Steel Fiber").stats.ar === 1, detail: JSON.stringify([fm("Sure Footed").text, fm("Sure Footed").drain, fm("Steel Fiber").stats]) });
    // v2.40 Umbra set bonus (game data modSetValues): Vitality / Fiber +30% / +80% with 2 / 3 mods, Intensify +25% / +75%
    {
      const C = {}; C.window = C; C.globalThis = C; C.self = C; require("vm").createContext(C);
      for (const f of ["data/frame_mods.js", "src/framecalc.js"]) require("vm").runInContext(require("fs").readFileSync(path.resolve(__dirname, "..", f), "utf8"), C);
      const st = (...ids) => C.WF_FrameCalc._statsOf ? C.WF_FrameCalc._statsOf(ids.map((id) => C.WF_FRAME_MODS.find((m) => m.id === id)), {}) : {};
      const s3 = st("umbral_intensify", "umbral_vitality", "umbral_fiber"), s2 = st("umbral_vitality", "umbral_fiber");
      results.push({ name: "v2.40 움브랄 세트: 3개면 체력·방어력 +180%, 위력 +77% / 2개면 +130%", ok: Math.abs(s3.hp - 1.8) < 1e-9 && Math.abs(s3.ar - 1.8) < 1e-9 && Math.abs(s3.str - 1.77) < 1e-9 && Math.abs(s2.hp - 1.3) < 1e-9, detail: JSON.stringify([s3.hp, s3.ar, s3.str, s2.hp]) });
    }
    // v2.38 wiki Exilus Adapter "Exilus Mods" box: Sure Footed goes in the Exilus slot; Fortitude does not (not listed)
    results.push({ name: "v2.38 워프레임 모드 데이터: 슈어 풋티드·프레퍼레이션은 익실러스, 포티튜드는 일반 칸",
      ok: fm("Sure Footed").ex === true && fm("Preparation").ex === true && fm("Power Drift").ex === true && fm("Fortitude").ex === false, detail: JSON.stringify(["Sure Footed", "Preparation", "Power Drift", "Fortitude"].map((x) => fm(x).ex)) });
  }
  {
    // v2.31 aura capacity (wiki Polarity: "matching polarities will increase the bonus mod points by 100%", "non-matching polarities
    // reduce it by 20%"): Kullervo Prime has a Naramon aura slot — Corrosive Projection (Naramon, 7) gives 14, Steel Charge (Madurai,
    // 9) gives 7, Ready Steel (Vazarin, 7) gives 6. The frame calculator used to give a mismatched aura its full card value.
    const C = {}; C.window = C; C.globalThis = C; C.self = C; require("vm").createContext(C);
    for (const f of ["data/frame_mods.js", "src/framecalc.js"]) require("vm").runInContext(require("fs").readFileSync(path.resolve(__dirname, "..", f), "utf8"), C);
    const am = (en) => (C.WF_FRAME_MODS || []).find((m) => m.en === en);
    const cp = (en) => C.WF_FrameCalc && C.WF_FrameCalc._capacity ? C.WF_FrameCalc._capacity("Kullervo Prime", am(en), []).cap : null;
    const caps = [cp("Corrosive Projection"), cp("Steel Charge"), cp("Ready Steel")];
    results.push({ name: "v2.31 오라 용량: 극성이 맞으면 2배, 안 맞으면 20% 덜 (쿨레르보 프라임 나라몬 칸: 코로시브 74 · 스틸 차지 67 · 레디 스틸 66)", ok: caps[0] === 74 && caps[1] === 67 && caps[2] === 66, detail: JSON.stringify(caps) });
  }
  {
    // v2.33 frame calculator capacity without Umbra Forma: Xaku Prime (Vazarin, Vazarin, Madurai, Naramon aura) with Corrosive
    // Projection, Catalyzing Shields, Primed Flow, Umbral Intensify, Archon Continuity, Augur Reach, Blind Rage, Overextended, Stretch,
    // Cunning Drift = 73/74 with 3 Forma (Madurai + Naramon x2; Umbral Intensify full 16 in a neutral slot). Before: 69/74 (Umbra Forma).
    const C = {}; C.window = C; C.globalThis = C; C.self = C; require("vm").createContext(C);
    for (const f of ["data/frame_mods.js", "src/framecalc.js"]) require("vm").runInContext(require("fs").readFileSync(path.resolve(__dirname, "..", f), "utf8"), C);
    const am = (id) => (C.WF_FRAME_MODS || []).find((m) => m.id === id);
    const ms = ["catalyzing_shields", "primed_flow", "umbral_intensify", "archon_continuity", "augur_reach", "blind_rage", "overextended", "stretch", "cunning_drift"].map(am);
    const r = C.WF_FrameCalc && C.WF_FrameCalc._capacity ? C.WF_FrameCalc._capacity("Xaku Prime", am("corrosive_projection"), ms) : {};
    results.push({ name: "v2.33 워프레임 용량: 움브라 포르마 없음 (자쿠 프라임 73/74, 포르마 3)", ok: r.drain === 73 && r.cap === 74 && r.forma === 3, detail: JSON.stringify(r) });
  }
  {
    // v2.41 the game's log (EE.log) → my loadout. Made-up log in the format seen in the game (2026-12-25): "Context objects" lists each item, then
    // its 8 mods in REVERSE slot order, stance/aura, exilus; the arcane before or after the mods — or only after
    // the arch-gun, which has a primary arcane of its own; augments have a "Powersuits/…" path. Entering the ship lists no loadout.
    const U = "Upgrades/Mods/";
    const N = {}; require("vm").runInNewContext(require("fs").existsSync(path.resolve(__dirname, "..", "data", "names.js")) ? require("fs").readFileSync(path.resolve(__dirname, "..", "data", "names.js"), "utf8") : "self.WF_NAMES={m:{},a:{},w:{},f:{}}", { self: N, globalThis: N });
    const flat = (t) => t === "w" || t === "a" ? Object.assign({}, ...Object.values(N.WF_NAMES[t])) : N.WF_NAMES[t];
    const P = (t, en) => { const T = flat(t); return Object.keys(T).find((k) => T[k] === en) || "?" + en; };
    const m = (...l) => l.map((x) => P("m", x)), riv = U + "Randomized/LotusShotgunRandomModRare";
    const AUG = "Molecular Fission";   // any augment: only the path matters here
    const gun = [P("w", "Tenet Arca Plasmor"), "Upgrades/Skins/HolsterCustomizations/RifleUpperBack", P("a", "Primary Merciless"), ...m("Primed Ravage"), riv, ...m("Critical Deceleration", "Galvanized Savvy", "Primed Chilling Grasp", "Caustic Ruinate", "Shotgun Barrage", "Galvanized Hell", "Galvanized Acceleration")];
    const melee = [P("w", "Praedos"), ...m("Voltaic Strike", "Galvanized Elementalist", "Berserker Fury", "Blood Rush", "Galvanized Steel", "Primed Pressure Point"), U + "Melee/BrandNewMod", ...m("Weeping Wounds", "Sovereign Outcast", "Discipline's Merit")];
    const frame = [P("f", "Cyte-09"), ...m("Adaptation", AUG, "Transient Fortitude", "Umbral Intensify", "Natural Talent", "Narrow Minded", "Primed Flow", "Blind Rage", "Corrosive Projection", "Vigilante Pursuit"), P("a", "Arcane Fury")];
    const rest = ["Weapons/Tenno/Archwing/Primary/SomeArchGun/SomeArchGun", U + "Archwing/Rifle/SomeArchMod", P("a", "Primary Overcharge"), P("a", "Melee Influence"), "Types/Friendly/Pets/SomePetAgent", U + "Kubrow/SomePetMod", "Types/Items/MiscItems/Circuits"];
    // a real log (2026-12-25) went on with another player's operator, warframe and weapons inside the same block
    const other = ["Types/Friendly/Pets/OtherPet", P("f", "Wisp Prime"), ...m("Stretch", "Umbral Intensify"), P("w", "Kuva Zarr"), ...m("Serration", "Galvanized Chamber")];
    const old = [P("w", "Boar Prime"), ...m("Primed Ravage", "Galvanized Hell")];
    const block = (t, l) => `${t} Game [Info]: Server::LoadClient: Context objects:\n${t} Game [Info]: /Lotus/Levels/ClanDojo/DojoHall.level\n${l.map((x) => `${t} Game [Info]: /Lotus/${x}`).join("\r\n")}\n${t} Game [Info]: Level=/Lotus/Levels/Proc/Hub.lp\n`;
    const log = `0.084 Sys [Diag]: Current time: Fri Dec 25 10:12:27 2026 [UTC: Fri Dec 25 01:12:27 2026]\n3.1 Sys [Info]: Logged in PlayerNameXYZ (0123456789abcdef)\n${block("100.5", old)}${block("1000.5", ["Types/Friendly/Pets/PetAvatar", ...frame, ...gun, ...melee, ...rest, ...other])}1100.2 Script [Info]: PlayerNameXYZ /Lotus/Upgrades/Mods/Chat\n${block("1200.1", ["Types/Game/LotusGameRules"])}`;
    const pg = await ctx.newPage(); pg.on("pageerror", (e) => errs.push("log: " + e.message));
    // served over http like the real site: the Warframe calculator fetches data/guides/<id>.json, which browsers block on file:// pages
    const GD = path.resolve(__dirname, "..", "data", "guides"), rd = require("fs").readFileSync;
    const srv = require("http").createServer((q, a) => {
      const g = /^\/data\/guides\/([a-z0-9_]+\.json)$/.exec(q.url);
      try { const body = g ? rd(path.join(GD, g[1])) : q.url === "/" ? rd(HTML) : null; a.writeHead(body ? 200 : 404, { "Content-Type": g ? "application/json" : "text/html; charset=utf-8" }); a.end(body || ""); }
      catch (e) { a.writeHead(404); a.end(); }
    });
    await new Promise((ok) => srv.listen(0, "127.0.0.1", ok));
    await pg.goto(`http://127.0.0.1:${srv.address().port}/`); await pg.waitForFunction(() => window.WF_APP && window.WFEngine);
    const r = await pg.evaluate(async (text) => {
      const $ = (s) => document.querySelector(s), wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
      if (!$("#loglist") || !window.WF_EELOG) return null;
      const drop = (t) => { const d = new DataTransfer(); d.items.add(new File([t], "EE.log")); document.body.dispatchEvent(new DragEvent("drop", { dataTransfer: d, bubbles: true, cancelable: true })); };
      const until = async (f) => { for (let i = 0; i < 100 && !f(); i++) await wait(50); };
      const set = () => { const d = $("#sets .cset"); return { w: window.WF_APP.st.base.id, n: d.querySelector(".cnamein").value, m: [...d.querySelectorAll(".cm")].map((x) => x.value), x: d.querySelector(".cx").value, a: d.querySelector(".carc").value, rk: d.querySelector(".crk").value, rv: d.querySelector(".crv").value, riv: !d.querySelector(".crivbox").hidden, msg: d.querySelector(".cocrmsg").innerText }; };
      const row = (k) => [...document.querySelectorAll(".logrow")].find((x) => x.innerText.includes(k));
      const out = {};
      drop(text); await until(() => row("프레이도스")); await wait(50);
      out.gun = set(); out.rows = document.querySelectorAll(".logrow").length; out.times = [...document.querySelectorAll("#logpick option")].map((x) => x.textContent.slice(0, 5));
      out.other = ["위습", "쿠바 자르"].filter((k) => row(k));
      out.leak = document.documentElement.innerHTML.includes("PlayerNameXYZ") || JSON.stringify(Object.values(localStorage)).includes("PlayerNameXYZ");
      const k = $("#sets .crk"), v = $("#sets .crv"); k.value = "ms"; k.dispatchEvent(new Event("change")); v.value = "90"; v.dispatchEvent(new Event("input"));
      row("프레이도스").querySelector("[data-log]").click(); await wait(50); out.melee = set();
      row("플라즈모어").querySelector("[data-log]").click(); await wait(50); out.again = set();
      row("Cyte-09").querySelector('[data-log="buff"]').click(); out.buff = [$("#frame").value, $("#aura").value, $("#fa0").value];
      row("Cyte-09").querySelector('[data-log="calc"]').click(); await until(() => $(".fc-mine .fcmine-m")); out.calc = [location.hash, $(".fc-mine") ? [...document.querySelectorAll(".fc-mine .fcmine-m span")].map((x) => x.textContent) : []];
      drop("1.0 Game [Info]: Server::LoadClient: Context objects:\n1.0 Game [Info]: /Lotus/Types/Game/LotusGameRules\n"); await until(() => !row("Cyte-09")); out.none = $("#logmsg").innerText;
      return out;
    }, log);
    await pg.close(); srv.close();
    const g = r && r.gun, e = r && r.melee, J = (x) => JSON.stringify(x);
    results.push({ name: "v2.41 EE.log: 끌어다 놓으면 가장 최근 세팅의 주무기를 고르고, 거꾸로 적힌 모드를 1→8번 칸·익실러스·아케인에 채움",
      ok: !!r && g.w === "tenet_arca_plasmor" && g.n === "내 세팅" && J(g.m) === J(["갈바나이즈드 헬", "샷건 배러지", "코스틱 루이네이트", "프라임드 칠링 그래스프", "갈바나이즈드 새비", "크리티컬 디셀러레이션", "리벤 모드", "프라임드 래비지"]) && g.x === "갈바나이즈드 액셀러레이션" && g.a === "프라이머리 머시리스" && g.riv && r.rows === 3 && J(r.times) === J(["10:29", "10:14"]), detail: r ? J([g, r.rows, r.times]) : "기능 없음" });
    results.push({ name: "v2.44 EE.log: 같은 묶음 뒤에 이어지는 다른 플레이어의 워프레임·무기는 읽지 않음", ok: !!r && J(r.other) === "[]" && r.rows === 3, detail: r ? J([r.other, r.rows]) : "기능 없음" });
    results.push({ name: "v2.41 EE.log: 근접은 스탠스를 빼고 그 뒤를 익실러스로, 이름표에 없는 모드는 칸을 비우고 알림",
      ok: !!r && e.w === "praedos" && J(e.m) === J(["위핑 운즈", "", "프라임드 프레셔 포인트", "갈바나이즈드 스틸", "블러드 러쉬", "버서커 퓨리", "갈바나이즈드 엘리멘탈리스트", "볼택 스트라이크"]) && e.x === "디시플린즈 메리트" && e.a === "밀리 인플루언스" && !e.riv && /BrandNewMod/.test(e.msg), detail: r ? J(e) : "기능 없음" });
    results.push({ name: "v2.41 EE.log: 리벤 수치는 무기별로 기억했다가 다시 채우고, 로그 속 플레이어 이름은 화면·저장소에 남지 않음",
      ok: !!r && r.again.rk === "ms" && r.again.rv === "90" && !g.rv && !r.leak, detail: r ? J([r.again.rk, r.again.rv, r.leak]) : "기능 없음" });
    results.push({ name: "v2.41 EE.log: 워프레임·오라·아케인을 버프 칸과 워프레임 계산기에 채움 (Cyte-09), 세팅 없는 로그는 안내",
      ok: !!r && J(r.buff) === J(["cyte_09", "corrosive_projection", "아케인 퓨리"]) && r.calc[0] === "#frames/cyte09" && J(r.calc[1].slice(0, 4)) === J(["오라코로시브 프로젝션", "익실러스비질란티 퍼수트", "1블라인드 레이지", "2프라임드 플로우"]) && r.calc[1][8] === "7몰레큘러 피션" && /^Powersuits\//.test(P("m", AUG)) && /거점/.test(r.none), detail: r ? J([r.buff, r.calc, r.none]) : "기능 없음" });
    const have = new Set(Object.values(N.WF_NAMES.m)), haveW = new Set(Object.values(flat("w")));
    const cov = await p.evaluate(([M, W]) => { const a = new Set(M), b = new Set(W), w = window.WF_WEAPONS.filter((x) => !x.exalted); return [window.WF_MODS.filter((x) => a.has(x.en)).length / window.WF_MODS.length, w.filter((x) => b.has(x.en)).length / w.length]; }, [[...have], [...haveW]]);
    results.push({ name: "v2.41 이름표(data/names.js)가 계산기 모드·무기의 95% 이상을 담음", ok: cov[0] > 0.95 && cov[1] > 0.95, detail: cov.map((x) => (x * 100).toFixed(1) + "%").join(" / ") });
  }
  {
    // v2.42 Ocucor (wiki Ocucor / Sentient Surge, read 2026-12-25): up to 4 tendrils, each the full beam on one more enemy, gone when the
    // magazine empties; Sentient Surge = +60% crit and status chance per tendril (additive with mods, max +240%) and 20% of the magazine per
    // kill; beam ramp 20% -> 100% over 0.6 s. Checked against numbers worked out by hand. Before v2.42 none of it existed.
    const r = await p.evaluate(() => {
      const E = window.WFEngine, w = window.WF_WEAPONS.find((x) => x.id === "ocucor"), M = (en) => window.WF_MODS.find((x) => x.en === en), atk = w.attacks[0];
      const base = ["Galvanized Diffusion", "Galvanized Shot", "Primed Heated Charge", "Primed Target Cracker", "Frostbite", "Pistol Pestilence", "Lethal Torrent"];
      const ev = (l, p) => { const o = Object.assign(E.defaults(), { targets: null, level: 60, levelSteps: [0, 0, 0] }, p || {}); o.targets = E.targetsFor(o); return E.evaluate(w, atk, l.map(M), o); };
      const s1 = ev(base.concat("Sentient Surge")), s0 = ev(base.concat("Sentient Surge"), { kills: false }), n1 = ev(base), n0 = ev(base, { kills: false });
      const boss = ev(base.concat("Sentient Surge"), { scenario: "boss" }), t = (x) => x.tendril ? x.tendril.n : 0, K = (x) => Object.values(x.perF)[0].Keff;
      return { ramp: atk.beamRamp, t1: t(s1), K1: K(s1), cc: s1.cc, sc: s1.sc, cc0: s0.cc, K0: K(s0), tn: t(n1), Kn: K(n1), ccn: n1.cc, gain: s1.score / n1.score, off: s0.score / n0.score, bossCc: boss.cc, gaps: (w.gaps || []).length,
        avg: E.tendrilAvg ? [E.tendrilAvg(4, 0.5), E.tendrilAvg(4, 1), E.tendrilAvg(4, 10), E.tendrilAvg(4, 10, true), E.tendrilAvg(4, Infinity)] : null };
    }).catch((e) => ({ err: e.message }));
    results.push({ name: "v2.42 오큐코어 센티언트 서지: 힘줄 4개 유지, 치명타 확률 16% × (1 + 2.4) = 54.4%·상태이상 확률 24% × (1 + 0.6 + 0.6 + 0.8 + 2.4) = 129.6%, 한 번에 5명 (처치 없음·보스는 16%, 1명)",
      ok: !r.err && r.t1 === 4 && Math.abs(r.K1 - 5) < 1e-6 && Math.abs(r.cc - 0.544) < 1e-6 && Math.abs(r.sc - 1.296) < 1e-6 && Math.abs(r.cc0 - 0.16) < 1e-6 && Math.abs(r.K0 - 1) < 1e-6 && Math.abs(r.bossCc - 0.16) < 1e-6, detail: JSON.stringify(r) });
    results.push({ name: "v2.42 오큐코어: 서지가 없으면 재장전마다 힘줄이 사라져 평균 4개 미만(그래도 0은 아님), 처치가 없으면 서지는 효과 없음, 빔 예열 20% → 100% (0.6초)",
      ok: !r.err && r.tn > 0.3 && r.tn < 3.5 && Math.abs(r.Kn - 1 - r.tn) < 1e-6 && Math.abs(r.ccn - 0.16) < 1e-6 && r.gain > 1.3 && Math.abs(r.off - 1) < 1e-9 && JSON.stringify(r.ramp) === "[0.2,0.6]" && r.gaps === 0, detail: JSON.stringify([r.tn, r.gain, r.off, r.ramp]) });
    // Secondary Irradiate (wiki): the spread hit gets no Galvanized Shot and no headshot bonus
    const q = await p.evaluate(() => {
      const E = window.WFEngine, w = window.WF_WEAPONS.find((x) => x.id === "ocucor"), M = (en) => window.WF_MODS.find((x) => x.en === en);
      const ev = (l, p) => { const o = Object.assign(E.defaults(), { targets: null, level: 60, levelSteps: [0, 0, 0], arcane: "secondary_irradiate", killRamp: false }, p || {}); o.targets = E.targetsFor(o); return E.evaluate(w, w.attacks[0], l.map(M), o); };
      const a = ev(["Hornet Strike", "Primed Heated Charge"]), g = ev(["Hornet Strike", "Primed Heated Charge", "Galvanized Shot"]), h = ev(["Hornet Strike", "Primed Heated Charge"], { hs: 1 });
      return { a: a.irrG, g: g.irrG, h: h.irrG, nt: g.ntypes, dmgb: g.dmgb };
    }).catch((e) => ({ err: e.message }));
    results.push({ name: "v2.42 세컨더리 이레디에이트: 퍼지는 타격에는 갈바나이즈드 샷·헤드샷 보너스가 없음 (퍼짐 비율 = 전체 ÷ (1 + 0.4 × 3중첩 × 상태이상 종류 ÷ (1 + 피해 모드)))",
      ok: !q.err && q.a > 0 && Math.abs(q.g * (1 + 1.2 * q.nt / (1 + q.dmgb)) / q.a - 1) < 1e-6 && q.h < 0.6 * q.a, detail: JSON.stringify(q) });
    // Secondary Encumber (wiki): one extra status per instant, on one of the targets struck; it counts only while a target lives
    const n = await p.evaluate(() => {
      const E = window.WFEngine, w = window.WF_WEAPONS.find((x) => x.id === "ocucor"), M = (en) => window.WF_MODS.find((x) => x.en === en);
      const l = ["Hornet Strike", "Primed Heated Charge", "Galvanized Shot", "Sentient Surge", "Galvanized Diffusion", "Frostbite", "Pistol Pestilence", "Lethal Torrent"].map(M);
      const ev = (p) => { const o = Object.assign(E.defaults(), { targets: null, level: 60, levelSteps: [0, 0, 0], arcane: "secondary_encumber" }, p || {}); o.targets = E.targetsFor(o); return E.evaluate(w, w.attacks[0], l, o); };
      const a = ev(), s = ev({ kills: false }), none = ev({ arcane: null });
      return { p5: a.encP * 13 * 5, w5: 1 - Math.pow(1 - 0.24 * Math.min(1, a.sc), a.ms * 5), p1: s.encP * 13, w1: 1 - Math.pow(1 - 0.24 * Math.min(1, s.sc), s.ms), nt: a.ntypes, n0: none.ntypes, ttk: a.perF.grineer.ttk };
    }).catch((e) => ({ err: e.message }));
    results.push({ name: "v2.42 세컨더리 인컴버: 한 순간에 1개, 동시에 맞은 5명 중 한 명에게만 (위키 공식 1 − (1 − 24% × 상태이상 확률)^타격 수), 금방 죽는 적에게는 상태이상 종류가 3개도 안 늘어남",
      ok: !n.err && Math.abs(n.p5 - n.w5) < 1e-9 && Math.abs(n.p1 - n.w1) < 1e-9 && n.nt > n.n0 && n.nt - n.n0 < 3, detail: JSON.stringify(n) });
    // by hand: g(z) = z²/2 up to 1, then z − 1/2, tendrils due at kills 1, 3, 6, 10 — 0.5 kill: 0.125/0.5; 1 kill: 0.5/1; 10 kills:
    // (9.5 + 7.5 + 4.5 + 0.5)/10 = 2.2; every kill counting (1, 2, 3, 4): (9.5 + 8.5 + 7.5 + 6.5)/10 = 3.2
    results.push({ name: "v2.42 오큐코어 힘줄 평균 (손 계산): 한 탄창에 0.5명 0.25개 · 1명 0.5개 · 10명 2.2개(모든 처치를 세면 3.2개) · 탄창이 안 비면 4개",
      ok: !r.err && !!r.avg && [0.25, 0.5, 2.2, 3.2, 4].every((v, i) => Math.abs(r.avg[i] - v) < 1e-9), detail: JSON.stringify(r.avg) });
  }
  {
    // v2.43 Noctua (wiki Noctua, read 2026-12-25): 4 page fragments of the full damage on other enemies, none with any punch through; +50% status
    // chance on scanned enemies (additive); Galvanized Shot's kill bonus on a fixed 200 base; alt fire: infinite body punch through, no multishot
    const r = await p.evaluate(() => {
      const E = window.WFEngine, w = window.WF_WEAPONS.find((x) => x.id === "noctua"), M = (en) => window.WF_MODS.find((x) => x.en === en);
      const ev = (l, p, a) => { const o = Object.assign(E.defaults(), { targets: null, level: 60, levelSteps: [0, 0, 0], killRamp: false }, p || {}); o.targets = E.targetsFor(o); return E.evaluate(w, w.attacks[a || 0], l.map(M), o); };
      const K = (x) => Object.values(x.perF)[0].Keff, L = ["Hornet Strike", "Galvanized Diffusion", "Primed Target Cracker"], n = ev(L), s = ev(L.concat("Seeker")), g1 = ev(["Galvanized Shot"], { exStr: 1 }), g3 = ev(["Galvanized Shot"], { exStr: 3 });
      // the arsenal of a real Noctua (screenshot 2026-12-25, strength 268%, both Bond mods up, no kills, nothing scanned)
      const real = ev(["Galvanized Shot", "Galvanized Diffusion", "Primed Target Cracker", "Pistol Gambit", "Lethal Torrent", "Primed Heated Charge", "Frostbite", "Pistol Pestilence"], { exStr: 2.68, scanned: false, kills: false, elemOrder: ["heat", "cold", "tox"], ext: { frAdd: 0.6, cdFinalAdd: 1.2 } });
      const tome = window.WF_MODS.filter((m) => /Canticle|Invocation/.test(m.en));
      return { K: K(n), Ks: K(s), single: K(ev(L, { scenario: "single" })), sc: n.sc, sc0: ev(L, { scanned: false }).sc, g1: g1.gco / g1.ntypes, g3: g3.gco / g3.ntypes, alt: ev(["Galvanized Diffusion"], {}, 1).ms, altK: K(ev([], {}, 1)), norm: ev(["Galvanized Diffusion"]).ms,
        real: [real.cc, real.cd, real.sc, real.ms, real.frRaw], tome: tome.length, tomeW: tome.every((m) => (m.weapons || []).includes("Noctua")), lohk: ev(L.concat("Lohk Canticle")).frRaw / n.frRaw, gaps: (w.gaps || []).length };
    }).catch((e) => ({ err: e.message }));
    results.push({ name: "v2.43 녹투아: 맞힌 적 + 파편 4개 = 5명, 관통 모드(시커)를 끼우면 파편 없음, 적 한 명에게는 1명",
      ok: !r.err && Math.abs(r.K - 5) < 1e-6 && r.Ks < 1.5 && Math.abs(r.single - 1) < 1e-6 && r.gaps === 0, detail: JSON.stringify([r.err, r.K, r.Ks, r.single, r.gaps]) });
    results.push({ name: "v2.43 녹투아: 스캔 완료 적 상태이상 25% × (1 + 0.5) = 37.5%, 갈바나이즈드 샷 = 상태이상 종류마다 1.2 × 200 ÷ (250 × 위력), 알트는 멀티샷 1·몸통 관통",
      ok: !r.err && Math.abs(r.sc - 0.375) < 1e-9 && Math.abs(r.sc0 - 0.25) < 1e-9 && Math.abs(r.g1 - 0.96) < 1e-6 && Math.abs(r.g3 - 0.32) < 1e-6 && r.alt === 1 && r.norm > 2 && r.altK > 1, detail: JSON.stringify([r.sc, r.sc0, r.g1, r.g3, r.alt, r.norm, r.altK]) });
    results.push({ name: "v2.43 녹투아 게임 화면 대조: 치명타 66% · 5.4배, 상태이상 75%, 멀티샷 2.7, 연사 3.3 / 서책 모드 8개, 로크 캔티클 연사 +30%",
      ok: !r.err && [0.66, 5.4, 0.75, 2.7, 3.3].every((v, i) => Math.abs(r.real[i] - v) < 1e-6) && r.tome === 8 && r.tomeW && Math.abs(r.lohk - 1.3) < 1e-6, detail: JSON.stringify([r.real, r.tome, r.lohk]) });
  }
  {
    // v2.46 Bubonico / Coda Bubonico (wiki weapon pages, read 2026-12-30): Coda "uses Shotgun Mods"; Burst and Radial Attack Multishot 1
    // (not the 7 Auto pellets); Coda Auto spools 7 shots from 30%; battery emptied → 0.1 s delay + magazine refilled at 9 rounds/s
    const r = await p.evaluate(() => {
      const E = window.WFEngine, W = window.WF_WEAPONS, cb = W.find((x) => x.id === "coda_bubonico"), b = W.find((x) => x.id === "bubonico");
      const o = Object.assign(E.defaults(), { targets: null, level: 60, levelSteps: [0, 0, 0], killRamp: false }); o.targets = E.targetsFor(o);
      const auto = cb.attacks.find((a) => a.en === "Auto"), x = E.evaluate(cb, auto, [], o);
      const pel = [cb, b].flatMap((w) => w.attacks.flatMap((a) => [a].concat(a.parts || [])).filter((a) => /Burst|Radial/.test(a.en)).map((a) => a.pellets));
      const ox = Object.assign({}, o, { scenario: "single" }); ox.targets = E.targetsFor(ox);
      const plated = (w, at) => E.evaluate(w, at, [], Object.assign({}, ox, { arcane: "primary_plated_round" })).score / E.evaluate(w, at, [], ox).score;
      const bas = W.find((x) => x.id === "basmu"), brt = W.find((x) => x.id === "soma");
      return { cls: cb.cls, pel, rate: x.rate, combo: cb.attacks.some((a) => a.en === "Burst+Radial Attack"),
        pl: [plated(cb, auto), plated(bas, bas.attacks[0]), plated(brt, brt.attacks[0])], bat: [cb.batteryMag, bas.batteryMag, !!brt.batteryMag],
        dflt: [cb, b].map((w) => w.attacks[window.WF_APP.defaultAttack(w)].en) };
    }).catch((e) => ({ err: e.message }));
    // by hand: 36 rounds at 5.33/s, spool Σ(1/rate − 1) shot-times for rate 0.3 → 1.0 over 7 shots, reload 0.1 + 36 / 9 = 4.1 s
    const sx = [0, 1, 2, 3, 4, 5, 6].reduce((t, i) => t + 1 / (0.3 + 0.7 * i / 6) - 1, 0), want = 36 / ((36 + sx) / 5.33 + 4.1);
    results.push({ name: "v2.46 코다 뷰보니코: 샷건 모드, 점사·폭발 멀티샷 1(보조 사격이라 기본 선택은 자동 사격), 자동 사격 예열 7발(30%부터) + 다 비운 배터리 0.1초 + 36발 ÷ 9 (위키)",
      ok: !r.err && r.cls === "shotgun" && r.combo && r.pel.length >= 6 && r.pel.every((v) => v === 1) && Math.abs(r.rate - want) < 1e-6 && r.dflt.join() === "Auto,Auto",
      detail: JSON.stringify([r.err, r.cls, r.pel, r.rate && +r.rate.toFixed(4), +want.toFixed(4), r.dflt]) });
    results.push({ name: "v2.46 프라이머리 플레이티드 라운드는 배터리 무기(코다 뷰보니코 · 바스무)에서 효과 없음, 일반 탄창(소마)은 그대로 (위키: 비호환 BATTERY)",
      ok: !r.err && r.pl && Math.abs(r.pl[0] - 1) < 1e-9 && Math.abs(r.pl[1] - 1) < 1e-9 && r.pl[2] > 1.05 && r.bat[0] === true && r.bat[1] === true && r.bat[2] === false,
      detail: JSON.stringify([r.err, r.pl, r.bat]) });
  }
  {
    // v2.47 wiki Condition Overload (Mechanic): Coda Bassocyst Normal Attack "Multiplying 808 808 100%" — Galvanized Savvy multiplies with
    // Primed Point Blank; a hitscan-style shotgun (Boar) stays additive. By hand with 3 status types kept on the target:
    const r = await p.evaluate(() => {
      const E = window.WFEngine, M = (n) => window.WF_MODS.find((x) => x.en === n);
      const f = (id, multi) => { const w = window.WF_WEAPONS.find((x) => x.id === id), a = w.attacks.find((q) => q.en === "Normal Attack") || w.attacks[0];
        const ev = (l) => { const o = Object.assign(E.defaults(), { targets: null, level: 60, levelSteps: [0, 0, 0], killRamp: false, scenario: "single" }); o.targets = E.targetsFor(o); return E.evaluate(w, a, l.map(M), o); };
        const g = ev(["Primed Point Blank", "Galvanized Savvy"]); return { mul: !!a.gcoMul, gco: g.gco, nt: g.ntypes }; };
      return { b: f("coda_bassocyst"), c: f("boar"), p: f("tenet_arca_plasmor") };
    }).catch((e) => ({ err: e.message }));
    const per = (x) => x.gco / x.nt;   // per status type: 0.8 additive, 0.8 x (1 + 1.65) multiplying
    results.push({ name: "v2.47 갈바나이즈드 새비: 코다 바소시스트 · 테넷 아르카 플라즈모어는 피해 모드와 곱연산(0.8 × 2.65 = 2.12), 보어는 합연산(0.8) (위키)",
      ok: !r.err && r.b.mul && r.p.mul && !r.c.mul && Math.abs(per(r.b) - 2.12) < 1e-6 && Math.abs(per(r.p) - 2.12) < 1e-6 && Math.abs(per(r.c) - 0.8) < 1e-6, detail: JSON.stringify(r) });
  }
  {
    // v2.48 wiki Hate Incarnon Genesis: blade 130 (70% Slash) + explosion 130 Heat, "not affected by the damage increase on Evolution 2 … or melee
    // damage bonuses like Pressure Point"; "Direct hit damage is affected by Condition Overload, but not the explosions". Each part is evaluated alone.
    const r = await p.evaluate(() => {
      const E = window.WFEngine, A = window.WF_APP, M = (n) => window.WF_MODS.find((x) => x.en === n), w0 = window.WF_WEAPONS.find((x) => x.id === "hate"), at = w0.attacks.find((q) => q.en === "Normal Attack");
      const tiers = (w0.evos || []).length, parts = (at.parts || []).map((q) => [q.en, Object.values(q.dmg).reduce((x, y) => x + y, 0), !!q.noMd, !!q.single, !!q.aoe, !!q.noCO]);
      const ev = (part, l, arc, ex) => { const o = Object.assign(E.defaults(), { targets: null, level: 60, levelSteps: [0, 0, 0], killRamp: false, scenario: "crowd" }, ex || {}); o.targets = E.targetsFor(o);
        const a = part == null ? at : Object.assign({}, at, { parts: undefined }, at.parts[part]); return E.evaluate(w0, a, l.map(M), o); };
      const D = (part, l) => ev(part, l, null, { scenario: "single" }).score;
      const pp = [0, 1, 2].map((i) => D(i, ["Primed Pressure Point"]) / D(i, []));
      const co = [1, 2].map((i) => D(i, ["Condition Overload"]) / D(i, []));
      const K = [0, 1].map((i) => ev(i, []).K);
      const burn = (l) => ev(null, l.concat("Burning Hate"), null, { scenario: "boss" }).score / ev(null, l, null, { scenario: "boss" }).score;
      return { tiers, parts, pp, co, K, burn: [burn(["Molten Impact"]), burn(["Shocking Touch", "Molten Impact"])], other: A.candidateMods ? A.candidateMods(window.WF_WEAPONS.find((x) => x.id === "praedos"), window.WF_WEAPONS.find((x) => x.id === "praedos").attacks[0], { boss: false }).some((m) => m.id === "burning_hate") : null };
    }).catch((e) => ({ err: e.message }));
    results.push({ name: "v2.48 헤이트 인카논: 진화 4단계, 휘두르기 + 칼날(130, 적 1명) + 칼날 폭발(130 화염) — 칼날은 프레셔 포인트 안 받고 컨디션 오버로드는 직격만 (위키)",
      ok: !r.err && r.tiers >= 3 && r.parts.length === 3 && Math.abs(r.parts[1][1] - 130) < 1e-6 && Math.abs(r.parts[2][1] - 130) < 1e-6 && r.parts[1][2] && r.parts[2][2] && r.parts[1][3] && r.parts[2][4]
        && r.pp[0] > 1.5 && Math.abs(r.pp[1] - 1) < 1e-9 && Math.abs(r.pp[2] - 1) < 1e-9 && r.co[0] > 1.05 && Math.abs(r.co[1] - 1) < 1e-9 && r.K[0] > 1 && r.K[1] === 1, detail: JSON.stringify(r) });
    results.push({ name: "v2.48 버닝 헤이트: 헤이트에만 나오고, 섞이지 않은 화염이 있을 때만 상태이상 피해가 늘어남 (위키)",
      ok: !r.err && r.other === false && r.burn[0] > 1.1 && r.burn[1] < r.burn[0], detail: JSON.stringify([r.err, r.burn, r.other]) });
  }
  {
    // v2.49 wiki Module:Stances/data: Scythe / Tonfa / Nikana heavies force Bleed on every hit, Dual Swords none, Dagger on half. Wiki Melee Afflictions:
    // "Affliction Damage Hit" formula — hand count: hits at 0..9 s, 6 stacks each, Slash base 100, faction 1.5, status damage 1.8: a tick is
    // 100·1.5·0.35·1.5·1.8 = 141.75, six ticks from 1 s after the hit, 33,169.5 by 10 s; Slash + Toxin 60,840. Overguard blocks it, bosses too.
    const r = await p.evaluate(() => {
      const E = window.WFEngine, W = window.WF_WEAPONS, H = (id) => { const a = W.find((x) => x.id === id).attacks.find((q) => q.en === "Heavy Attack"); return (a.forced || []).includes("slash") ? (a.forcedP == null ? 1 : a.forcedP) : 0; };
      const B = { hp: 1e12, sh: 0, ar0: 0, og: 0, r: 1, D: 0, blast: 0, F: 0, dot: {}, pv: 0, ph: 0, pc: 0, pk: 0, pm: 0, pp: 0, cc: 0, cd: 1, corrMax: 10, dt: 0.02, tmax: 60, Tdur: 6, dotN: { slash: 6, tox: 6 }, sdv: 0 };
      const a1 = { e: 6, n: { slash: 50 }, m: { slash: 100 }, k: { slash: 0.35 }, g: 1.8, fac: 1.5 }, a2 = { e: 6, n: { slash: 50, tox: 50 }, m: { slash: 100, tox: 100 }, k: { slash: 0.35, tox: 0.95 }, g: 1, fac: 1 };
      const T = (af, ex) => E.ttk(Object.assign({}, B, { aff: af }, ex || {}), 10);
      const full = ["Primed Fever Strike", "Vicious Frost", "Shocking Touch", "Weeping Wounds", "Condition Overload", "Galvanized Steel", "Gladiator Vice", "Berserker Fury"].map((n) => window.WF_MODS.find((x) => x.en === n));
      const w = W.find((x) => x.id === "hate"), ev = (arc, sc, ww) => { const o = Object.assign(E.defaults(), { targets: null, level: 60, levelSteps: [0, 0, 0], scenario: sc, tier: "heavy", arcane: arc }); o.targets = E.targetsFor(o); return E.evaluate(ww || w, (ww || w).attacks[0], full, o).score; };   // a full build: without mods the Corpus heavy out-regenerates the hits and the ratio means nothing
      const burn = (now) => E.ttk(Object.assign({}, B, { sdv: 1.2, ph: 50, vNow: now, dot: { slash: 6 * 35 } }), 3.01);
      return { h: ["hate", "praedos", "nikana_prime", "dual_ichor", "okina_prime"].map(H), one: T(a1), two: T(a2), og: T(a1, { og: 1e9 }), hate: ev("melee_afflictions", "single") / ev(null, "single"), boss: ev("melee_afflictions", "boss") / ev(null, "boss"), other: ev("melee_afflictions", "single", W.find((x) => x.id === "praedos")) / ev(null, "single", W.find((x) => x.id === "praedos")), burn: [burn(1) > burn(0), burn(1), burn(0)] };
    }).catch((e) => ({ err: e.message }));
    results.push({ name: "v2.49 강공 확정 베기: 큰낫 · 통파 · 니카나 · 듀얼 대거는 매번, 듀얼 소드는 없음 (위키 스탠스 자료)", ok: !r.err && r.h.join() === "1,1,1,0,1", detail: JSON.stringify([r.err, r.h]) });
    results.push({ name: "v2.49 밀리 어플릭션즈: 손계산 33,169.5 · 60,840과 일치, 오버가드 · 보스 · 자료 없는 무기에는 효과 없음, 헤이트 중장갑은 빨라짐 (위키 공식)",
      ok: !r.err && Math.abs(r.one - 33169.5) < 1 && Math.abs(r.two - 60840) < 1 && r.og === 0 && r.hate > 1.05 && r.hate < 2 && Math.abs(r.boss - 1) < 1e-9 && Math.abs(r.other - 1) < 1e-9, detail: JSON.stringify(r) });
    results.push({ name: "v2.49 버닝 헤이트: 인플루언스로 번진 화염은 같이 번진 상태이상부터 적용 (위키)", ok: !r.err && r.burn[0], detail: JSON.stringify(r.burn) });
  }
  {
    // v2.50 projectiles per shot belong to the attack (wiki attack data Multishot), not to the weapon: the export's weapon multishot was copied to every
    // attack (v2.46 had fixed only Bubonico). Status evolutions are a total shared by the projectiles (Strun Prime +11.3% × 12 = +136% for its one-projectile form).
    // The two printed numbers are one bonus seen from each form — the form used to get both (147.3%).
    const r = await p.evaluate(() => {
      const A = window.WF_APP, W = window.WF_WEAPONS, w = (id) => W.find((x) => x.id === id), at = (id, en) => w(id).attacks.find((a) => a.en === en);
      const want = [["strun", "Incarnon Form", 1], ["strun_wraith", "Incarnon Form", 1], ["strun_prime", "Incarnon Form", 1], ["strun_prime", "Incarnon Form AoE", 1], ["boar_prime", "Incarnon Form", 1], ["ballistica_prime", "Incarnon Form", 1],
        ["felarx", "Incarnon Form", 1], ["soma_prime", "Incarnon Form", 8], ["boltor_prime", "Incarnon Form", 3], ["vasto_prime", "Incarnon Form", 6], ["lato_prime", "Incarnon Form", 2], ["kunai", "Incarnon Form", 2],
        ["strun_prime", "Normal Attack", 12], ["boar_prime", "Normal Attack", 8], ["felarx", "Normal Attack", 4], ["corinth_prime", "Air Burst Explosion", 1], ["corinth_prime", "Buckshot", 6], ["kuva_hek", "Alt-Fire", 28], ["kuva_hek", "Normal Attack", 7],
        ["kohm", "Fully Spooled", 12], ["kohm", "Single Pellet", 1], ["euphona_prime", "Buckshot", 10], ["kuva_zarr", "Barrage Mode", 10], ["fusilai", "Semi-Auto Mode", 3], ["phantasma_prime", "Plasma Bomb Explosion", 1], ["phantasma_prime", "Cluster Bombs Explosion", 5], ["tenet_quanta", "Cube Explosion", 1], ["artemis_bow_prime", "Concentrated Arrow Charged Headshot Explosion", 1]];
      const bad = want.filter(([id, en, n]) => (at(id, en) || {}).pellets !== n).map(([id, en, n]) => [id, en, (at(id, en) || {}).pellets, n]);
      // a combined shot counts what its trigger part fires; cluster bombs are separate parts there, one each
      const comb = [["strun_prime", 1], ["corinth_prime", 1]].filter(([id, n]) => { const c = w(id).attacks.find((a) => a.parts && !a.primer); return !c || c.pellets !== n || c.parts.some((q) => q.pellets !== n); }).map((x) => x[0]);
      const clu = ["kuva_bramma", "kuva_zarr", "zarr"].filter((id) => w(id).attacks[0].parts.some((q) => q.pellets !== 1));
      const hek = w("kuva_hek").attacks.find((a) => a.primer).primer.pellets;
      const sc = (id, perk, form) => { for (const t of w(id).evos) for (const k of t.perks) if (k.name === perk) return k.items.filter((i) => /^(baseSC|scFlat)$/.test(i.key) && (!i.form || i.form === form)).reduce((x, i) => x + i.v, 0); };
      const ev = [sc("strun_prime", "Elemental Balance", "normal"), sc("strun_prime", "Elemental Balance", "inc"), sc("vasto_prime", "Survivor's Edge", "normal"), sc("vasto_prime", "Survivor's Edge", "inc"), sc("kunai", "Survivor's Edge", "inc"), sc("boltor_prime", "Elemental Balance", "inc"), sc("felarx", "Brutal Edge", "normal"), sc("felarx", "Brutal Edge", "inc"), sc("boar_prime", "Elemental Balance", "inc"), sc("ballistica", "Elemental Balance", "inc")];
      const def = ["kohm", "kuva_kohm", "kohmak", "twin_kohmak"].filter((id) => w(id).attacks[A.defaultAttack(w(id))].en !== "Fully Spooled");
      return { bad, comb, clu, hek, ev, def };
    }).catch((e) => ({ err: e.message }));
    results.push({ name: "v2.50 한 번에 나가는 발사 수는 공격마다 따로: 스트런 · 보어 · 펠락스 인카논 1발, 소마 8발, 쿠바 헥 보조 28발, 콤은 완전 가속이 기본 (위키 공격 자료)",
      ok: !r.err && !r.bad.length && !r.comb.length && !r.clu.length && r.hek === 28 && !r.def.length, detail: JSON.stringify([r.err, r.bad, r.comb, r.clu, r.hek, r.def]) });
    results.push({ name: "v2.50 진화의 상태이상 보너스는 한 발의 탄들이 나눠 가짐: 스트런 프라임 11.3% / 136%, 바스토 10% / 1.67%, 펠락스 2.5% / 10% (위키)",
      ok: !r.err && [0.113, 1.36, 0.1, 0.0167, 0.06, 0.06, 0.025, 0.1, 0.96, 0.2].every((v, i) => Math.abs(r.ev[i] - v) < 1e-6), detail: JSON.stringify([r.err, r.ev]) });
  }
  {
    // v2.51 Tenet Detron falloff: the arsenal shows 18.2 - 30.8 m with Lethal Momentum (+40% projectile speed) = 13 - 22 m, not the wiki's 26 - 52 m.
    const r = await p.evaluate(() => {
      const E = window.WFEngine, w = window.WF_WEAPONS.find((x) => x.id === "tenet_detron"), m = window.WF_WEAPONS.find((x) => x.id === "mara_detron");
      const dps = (d) => { const o = Object.assign(E.defaults(), { targets: null, level: 60, levelSteps: [0, 0, 0], scenario: "boss", tier: "heavy", dist: d }); o.targets = E.targetsFor(o); return E.evaluate(w, w.attacks[0], [], o).score; };
      return { fo: w.attacks.map((a) => a.fo.slice(0, 2).join("-")), mult: w.attacks.map((a) => a.fo.slice(0, 2).map((x) => +(x * 1.4).toFixed(1)).join("-")), mara: m.attacks[0].fo.slice(0, 2).join("-"), far: dps(22) / dps(13), edge: dps(40) / dps(22) };
    }).catch((e) => ({ err: e.message }));
    results.push({ name: "v2.51 테넷 데트론 피해 감소 거리 13~22m: 리썰 모멘텀을 끼면 무기고 표시 18.2~30.8m와 같고, 22m부터는 더 줄지 않음 (게임 화면)",
      ok: !r.err && r.fo.every((x) => x === "13-22") && r.mult.every((x) => x === "18.2-30.8") && r.mara === "16-30" && r.far < 0.95 && Math.abs(r.edge - 1) < 1e-9, detail: JSON.stringify(r) });
  }
  let fail = 0;
  for (const r of results) { console.log((r.ok ? "PASS " : "FAIL ") + r.name + (r.detail ? "  (" + r.detail + ")" : "")); if (!r.ok) { fail++; note(r.name + "  (" + (r.detail || "") + ")"); } }
  if (errs.length) { console.log("PAGE ERRORS", errs); note("PAGE ERRORS " + errs.join(" | ")); fail++; }
  await b.close();
  console.log(fail ? `\n${fail} 실패` : "\n모두 통과");
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL 검사가 중간에 멈춤", e); note("검사가 중간에 멈춤: " + (e && e.stack || e)); process.exit(1); });
