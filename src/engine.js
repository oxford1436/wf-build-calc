/* Warframe build optimizer — damage engine v2 (time-to-kill scoring).
 * Sources: wiki.warframe.com (Oct 2026). Key mechanics:
 *  - Elements combine in mod order (top-left → bottom-right); Violet-shard electricity combines like a mod
 *    (joins an electricity mod, else after the mods); innate elements + valence last, in H→C→E→T order.
 *    Ability elements (Electric Shield, Toxic Lash, Xata's Whisper, Nourish) never combine.
 *  - Status DoT tick = 0.5*MBD*(1+matching elemental mod)*(1+status dmg)*crit*faction; Slash 0.35*MBD ignores armor.
 *  - Electricity DoT hits all enemies within 3m; Gas cloud 3m (+0.3m/stack, max 6m).
 *  - Blast: 0.3*MBD per proc on the target after 1.5s.
 *  - Viral x2 then +25%/stack to x4.25 (health only); Corrosive 20%+6%/stack (max 80%); Heat -50% armor.
 *  - Cold: flat +0.1 crit damage first stack, +0.05/stack, +0.5 at 9 stacks, +1.0 while frozen at 10 (wiki Cold Damage).
 *  - Armor DR = 0.9*sqrt(A/2700), A capped at 2700; Steel Path: health/shields x2.5, armor unchanged.
 *  - Enemy level scaling (wiki, community-measured): f1 below +70 levels, f2 above +80, smoothstep between.
 *  - Heavy attacks: combo multiplier floor(combo/20)+1; crit-chance mods doubled; melee swings assume 12x combo.
 *  - Galvanized Aptitude/Savvy/Shot & Condition Overload: +X% direct damage per status type on target.
 *  - Shields (v2.40): Toxin (hits and DoT) goes straight to health; everything else, Slash DoT included, hits the shields first
 *    (Slash only ignores armor). Corpus shield gate: the hit that breaks the shields passes 5% of its leftover to health.
 */
(function (root) {
  "use strict";
  const PRIM = ["heat", "cold", "elec", "tox"];
  const COMBO = {
    "heat|cold": "blast", "cold|heat": "blast", "heat|tox": "gas", "tox|heat": "gas",
    "heat|elec": "rad", "elec|heat": "rad", "cold|elec": "mag", "elec|cold": "mag",
    "cold|tox": "viral", "tox|cold": "viral", "elec|tox": "corr", "tox|elec": "corr",
  };
  const PHYS = ["impact", "punct", "slash"];
  const FACTIONS = {
    grineer: { weak: ["impact", "corr"], label: "그리니어", hp: "grineer" },
    corpus: { weak: ["punct", "mag"], label: "코퍼스", hp: "corpus" },
    infested: { weak: ["slash", "heat"], label: "인페스티드", hp: "infested" },
    corrupted: { weak: ["punct", "viral"], res: ["rad"], label: "커럽티드", hp: "corrupted" },
    murmur: { weak: ["elec", "rad"], res: ["viral"], label: "머머(속삭임)", hp: "murmur" },
  };
  // v2.40 resistances (wiki Damage/Orokin: +50% Puncture, Viral, −50% Radiation; Damage/The_Murmur: +50% Electricity, Radiation, −50%
  // Viral; the Grineer, Corpus and Infested pages list none) — before, only the +50% side was counted
  const facMul = (f, T) => f.weak.includes(T) ? 1.5 : f.res && f.res.includes(T) ? 0.5 : 1;
  const GATE_PASS = 0.05;   // Corpus shield gate, see ttk
  const DOT_TYPES = ["heat", "tox", "elec", "gas", "slash"];
  // elements Melee Influence spreads (wiki: "melee elemental status effects"; physical procs spread nothing)
  const SPREAD_EL = ["heat", "cold", "elec", "tox", "blast", "rad", "gas", "mag", "viral", "corr"];
  const DOT_DELAY = { heat: 1, tox: 1, slash: 1 };     // seconds before the first tick (wiki "Damage over Time")
  const PROC_WIN = { blast: 1.5, corr: 8, rad: 12, impact: 6 };
  const ARMOR_CAP = 2700;
  // crowd geometry: enemies lined up behind the one you shoot ~ Poisson(2); a humanoid body uses ~0.6 m of punch through
  // (wiki "Punch Through": 0.6 m passes a humanoid, 1.0 m a quadruped). Re-aiming to the next target takes ~0.2 s.
  const LINE_MEAN = 2, BODY_PT = 0.6, BODY_W = 0.6, T_ACQ = 0.2;
  const RESUPPLY_CD = 0.35;   // v2.34 wiki "Resupply": "Resupply has a 0.35 second cooldown between casts"
  // Enemies lined up behind the target (punch-through extra hits). Was a flat LINE_MEAN = 2 with no basis; v1.91 (user 2026-11-07:
  // "how often are enemies lined up in a row in game?") derives it from the crowd model itself: a bullet past the target meets the
  // enemies whose centre lies within half a body width of its line, so the mean is density × body width (BODY_W) × the mean depth
  // of the crowd behind a target (8R / 3π for a uniform disc of radius R holding the crowd) — 12 enemies at 6 per 7.9 m radius
  // → about 0.17. o.lineMean overrides it (corridor fights, sensitivity checks).
  // Spread → share of shots that land on an enemy (v1.92). Wiki Accuracy: spread is "an angle in degrees from the reticle",
  // "Base Accuracy = 100 / Avg Spread" with Avg = (Min + Max) / 2; accuracy-lowering mods add spread (Heavy Caliber "+2.97 spread"
  // at rank 10, flat, added after accuracy mods: "5.0 × (1 − 40%) + 2.97"; Vicious Spread +60% of the cone). Not on the wiki and
  // assumed here: shots spread evenly over the disc of that radius, an enemy is a 0.6 m × 1.8 m body (BODY_W), distances 2–20 m
  // like the rest of the model. Only the CHANGE a mod makes is applied (hit share with the mod / without), so weapons without such
  // mods are unchanged.
  const stripHit = (a, r) => { if (r <= a) return 1; const u = a / r; return (2 / Math.PI) * (Math.asin(u) + u * Math.sqrt(1 - u * u)); };
  function hitShare(deg) {
    const t = Math.tan(Math.max(0, deg) * Math.PI / 180); let s = 0, n = 0;
    for (let d = 2; d <= 20.0001; d += 0.5) { const r = d * t; s += r <= 1e-9 ? 1 : stripHit(BODY_W / 2, r) * stripHit(0.9, r); n++; }
    return s / n;
  }
  function lineHits(cap, mean) {     // expected extra enemies hit = E[min(n, cap)], n ~ Poisson(mean)
    const mu = mean != null ? mean : LINE_MEAN;
    let p = Math.exp(-mu), e = 0;
    for (let n = 1; n < 30; n++) { p *= mu / n; e += p * Math.min(n, cap); }
    return e;
  }

  /* ---------- enemy scaling ---------- */
  // wiki renders the f2 coefficients as "2455", "3055", "3655": these are 24√5/5, 30√5/5, 36√5/5
  // (the pre-Update 36 formula used the same 24√5/5 ≈ 10.73 with exponent 0.5)
  const R5 = Math.sqrt(5) / 5;
  const HP_SCALE = {
    grineer: [0.015, 2.12, 24 * R5, 0.72], corpus: [0.015, 2.12, 30 * R5, 0.55], infested: [0.0225, 2.12, 36 * R5, 0.72],
    corrupted: [0.015, 2.1, 24 * R5, 0.685], murmur: [0.015, 2, 24 * R5, 0.5],
  };
  const SH_SCALE = [0.02, 1.76, 2.0, 0.76];
  const AR_SCALE = [0.005, 1.75, 0.4, 0.75];
  function blend(d, c) {
    const f1 = 1 + c[0] * Math.pow(Math.max(0, d), c[1]);
    const f2 = 1 + c[2] * Math.pow(Math.max(0, d), c[3]);
    if (d <= 70) return f1;
    if (d >= 80) return f2;
    const t = (d - 70) / 10, s = 3 * t * t - 2 * t * t * t;
    return f1 * (1 - s) + f2 * s;
  }
  // archetypes: [base level, health, armor, shields]
  const UNITS = {
    grineer: { light: { ko: "랜서", lv: 1, hp: 100, ar: 100, sh: 0 }, heavy: { ko: "헤비 거너", lv: 8, hp: 300, ar: 500, sh: 0 } },
    corpus: { light: { ko: "크루맨", lv: 1, hp: 60, ar: 0, sh: 150 }, heavy: { ko: "테크", lv: 15, hp: 350, ar: 0, sh: 250 } },
    infested: { light: { ko: "차저", lv: 1, hp: 80, ar: 0, sh: 0 }, heavy: { ko: "에인션트", lv: 1, hp: 400, ar: 0, sh: 0 } },
    corrupted: { light: { ko: "커럽티드 랜서", lv: 1, hp: 60, ar: 200, sh: 0 }, heavy: { ko: "커럽티드 헤비 거너", lv: 8, hp: 300, ar: 500, sh: 0 } },
    murmur: { light: { ko: "머머 경보병(추정)", lv: 1, hp: 150, ar: 0, sh: 0 }, heavy: { ko: "머머 중보병(추정)", lv: 1, hp: 800, ar: 0, sh: 0 } },
  };
  // Eximus overguard (wiki "Enemy Level Scaling", community-measured): base 12 × multiplier, smoothstep 45–50
  function overguardAt(level) {
    const d = Math.max(0, level - 1);
    const f1 = 1 + 0.0015 * Math.pow(d, 4), f2 = 1 + 260 * Math.pow(d, 0.9);
    if (d < 45) return 12 * f1;
    if (d > 50) return 12 * f2;
    const t = (d - 45) / 5, s = 3 * t * t - 2 * t * t * t;
    return 12 * (f1 * (1 - s) + f2 * s);
  }
  function enemyStats(faction, tier, level, steel) {
    const u = UNITS[faction][tier === "boss" ? "heavy" : tier];
    const d = Math.max(0, level - u.lv);
    let hp = u.hp * blend(d, HP_SCALE[FACTIONS[faction].hp]);
    let sh = u.sh * blend(d, SH_SCALE);
    let ar = u.ar > 0 ? Math.min(ARMOR_CAP, Math.max(200, u.ar * blend(d, AR_SCALE))) : 0;
    if (steel) { hp *= 2.5; sh *= 2.5; }
    if (tier === "boss") { hp *= 10; sh *= 10; }
    return { hp, sh, ar, ko: u.ko, level };
  }

  /* ---------- mods aggregation ---------- */
  const NUM_KEYS = ["dmg", "heavy", "ms", "cc", "ccHeavyNoDouble", "cd", "sc", "sd", "dur", "fr", "frneg", "lock", "mag", "reload", "wind",
    "ic", "hae", "ccc", "br", "ww", "co", "gco", "radius", "pt", "cdFlat", "ccFlat", "hsMult", "msLock", "hm", "ib", "welt",
    "ammoMax", "ammoEff", "ammoConv", "throwSpd", "projSpd", "volatile", "blastR", "firstShot", "evoPst", "wpcc",
    "scFlat", "nc", "cdFew", "evoMult", "cdBase", "ccBase", "baseAdd", "napalm", "hata", "burstDmg", "burstCap", "finalBurstMs", "spreadAdd", "spreadPct", "slamDmg", "oaDmg", "oaMax", "oaDur", "punctMax", "surge", "surgeMag", "sdv"];
  // taum (Update 45 Sensate mods): Tau as a mod element — it doesn't pair with Heat/Cold/Electricity/Toxin (patch notes "Tau Damage
  // Expansion"), so it rides the standalone-element path; with an Impact/Puncture/Slash stat it becomes Bind/Marrow/Rend (elementLayouts)
  const EXTRA = ["radm", "magm", "gasm", "blastm", "viralm", "corrm", "heatx", "coldx", "elecx", "toxx", "voidx", "taum"];
  // Update 45 combined Tau types (patch notes: Bind = Tau + Impact, Marrow = Tau + Puncture, Rend = Tau + Slash; their statuses pull,
  // redirect damage taken and drop orbs — nothing that kills faster, and no faction weakness among Grineer/Corpus/Infested/Orokin)
  const TAU_COMBO = { impact: "bind", punct: "marrow", slash: "rend" };
  function newAgg() {
    const a = { elem: { heat: 0, cold: 0, elec: 0, tox: 0 }, phys: { impact: 0, punct: 0, slash: 0 }, extra: {}, ips: {} };
    for (const k of EXTRA) a.extra[k] = 0;
    for (const k of NUM_KEYS) a[k] = 0;
    return a;
  }
  function applyEff(a, eff, f) {
    const sc = f == null ? 1 : f;
    for (const k in eff) {
      const v = typeof eff[k] === "number" ? eff[k] * sc : eff[k];
      if (k === "tenno" || k === "bane") { a[k] = a[k] || {}; for (const t in v) a[k][t] = (a[k][t] || 0) + v[t] * sc; continue; }
      if (k in a.elem) a.elem[k] += v;
      else if (k in a.phys) { a.phys[k] += v; if (v) a.ips[k] = true; }
      else if (k in a.extra) a.extra[k] += v;
      else if (k in a) a[k] += v;
    }
  }
  function condActive(when, o) {
    switch (when) {
      case "kill": return o.kills;
      case "aim": return o.aim;
      case "headshot": return o.hs > 0 && o.aim;
      case "hs": return o.hs > 0;
      case "cast": return o.casting;
      case "energy": return o.energy;
      case "always": return true;
      case "crowd": return o.scenario === "crowd";
      case "armor450": return (o.armor || 0) > 450;
      case "energy700": return (o.maxEnergy || 0) > 700;
      case "sprint12": return (o.sprint || 1) >= 1.2;
      default: return false;
    }
  }
  // On-kill stacks (Galvanized mods, Merciless …; wiki: each kill adds one stack up to `stk`) in a crowd fight start at 0
  // for every pack (user's choice 2026-11-02): with N kills in the pack, the k-th kill lands with min(k, stk) stacks, so
  // the effect runs at the average of min(k, stk)/stk over the pack. Bosses: no kill stacks. o.killRamp === false = full.
  function rampFrac(stk, n) {
    const N = Math.max(1, Math.round(n || 12)); let s = 0;
    for (let k = 0; k < N; k++) s += Math.min(k, stk);
    return s / (N * stk);
  }
  function condScale(c, o) {
    if (!condActive(c.when, o)) return 0;
    if (c.when === "kill" && c.stk > 1 && o.scenario === "crowd" && o.killRamp !== false) return rampFrac(c.stk, o.crowdN);
    return 1;
  }
  function aggregate(mods, o, riven) {
    const a = newAgg();
    a.frBow = 0;
    // set bonuses: Sacrificial Steel + Sacrificial Pressure → each x1.25 (wiki)
    const setCount = {};
    for (const m of mods) if (m && m.set) setCount[m.set] = (setCount[m.set] || 0) + 1;
    // Vigilante (primary): 5% per set mod (max 30% at 6) chance to raise a crit by one tier;
    // Gladiator (melee): +10% crit chance per combo multiplier per set mod, in the Blood Rush bucket. Warframe pieces: o.frameSet.
    const fs = o.frameSet || {};
    a.vigil = Math.min(0.3, 0.05 * ((setCount.vigilante || 0) + (fs.vigilante || 0)));
    a.glad = 0.1 * Math.min(6, (setCount.gladiator || 0) + (fs.gladiator || 0));
    for (const m of mods) {
      if (!m) continue;
      const sm = m.set && m.setMul && setCount[m.set] >= 2 ? m.setMul : 1;
      if (m.eff && sm !== 1) { const e = {}; for (const k in m.eff) e[k] = typeof m.eff[k] === "number" ? m.eff[k] * sm : m.eff[k]; applyEff(a, e); }
      else if (m.eff) applyEff(a, m.eff);
      if (m.bow2 && m.eff && m.eff.fr) a.frBow += m.eff.fr;   // "(x2 for Bows)" fire-rate mods
      if (m.id === "__riven" && m.eff && m.eff.fr) a.frBow += m.eff.fr;
      if (m.cond) for (const c of m.cond) { const f = condScale(c, o); if (f > 0) applyEff(a, c.eff, f); }
    }
    if (riven) applyEff(a, riven);
    return a;
  }

  /* ---------- element layouts ---------- */
  function pairings(present) {
    const out = [];
    if (present.length <= 1) out.push({ pairs: [], singles: present.slice() });
    else if (present.length === 2) out.push({ pairs: [[present[0], present[1]]], singles: [] });
    else if (present.length === 3) for (const s of present) out.push({ pairs: [present.filter((p) => p !== s)], singles: [s] });
    else {
      const [a, b, c, d] = present;
      out.push({ pairs: [[a, b], [c, d]], singles: [] }, { pairs: [[a, c], [b, d]], singles: [] }, { pairs: [[a, d], [b, c]], singles: [] });
    }
    return out;
  }
  // Game rule (wiki "Elemental Damage"): elements combine pairwise in order of first appearance,
  // mod slots read top-left → bottom-right. Then come elements granted like a mod from outside the slots
  // (Violet Archon shard electricity — "combines with mods"), then innate elements; when a Kuva/Tenet/Coda
  // valence adds a second innate element, the two go in Heat → Cold → Electricity → Toxin order.
  // order: fixed first-appearance order of the mod elements (comparison sets, as typed); null = try every arrangement.
  // tail: [[type, value]] shard elements that join a mod of the same element, otherwise come after the mods and the valence.
  function elementLayouts(atk, a, val, Btot, base0, order, tail) {
    const present = PRIM.filter((p) => a.elem[p] > 0);
    let structs;
    if (order && order.length) {
      const seq = order.filter((p, i) => present.includes(p) && order.indexOf(p) === i).concat(present.filter((p) => !order.includes(p)));
      const pairs = []; for (let i = 0; i + 1 < seq.length; i += 2) pairs.push([seq[i], seq[i + 1]]);
      structs = [{ pairs, singles: seq.length % 2 ? [seq[seq.length - 1]] : [] }];
    } else structs = pairings(present);
    const res = [];
    for (const pr of structs) {
      const coef = {}, mp = {}, partner = {};
      const singles = pr.singles.slice();
      const physSum = PHYS.reduce((s, t) => s + (atk.dmg[t] || 0), 0);
      // v2.21: conditional "+X Base Damage" of an Incarnon evolution (a.baseAdd — Boar "On Reload From Empty: Increase Base Damage by
      // +14", Strun/Braton etc.) is base damage like the unconditional "+X" (applyEvos scales every damage type by it), so the
      // weapon's own damage types grow with it too. Before, it only entered Btot — the elements and status ticks grew, the
      // Impact/Puncture/Slash of the shot did not (Boar Prime + Reified Bane: physical coefficients summed to 0.78, not 1).
      const addK = base0 > 0 ? (base0 + (a.baseAdd || 0)) / base0 : 1;
      for (const t in atk.dmg) {
        const v = atk.dmg[t] * addK / Btot;
        if (!v || PRIM.includes(t)) continue;
        // v2.18: a negative physical riven stat can take a pure-physical part to nothing (Laetum's direct hit is all Impact; a riven
        // with −118.8% Impact, the negative arca.live players look for on it). With no elemental mod that part has no damage at
        // all; the floor keeps it a part that deals (next to) nothing instead of a missing result that crashed the search.
        coef[t] = (coef[t] || 0) + v * (PHYS.includes(t) ? Math.max(1e-9, 1 + a.phys[t]) : 1);
        // Madurai Phoenix Talons: +30% of total base damage as physical, split by the weapon's physical weights, after physical mods
        if (a.phoenix && PHYS.includes(t) && physSum > 0) coef[t] += a.phoenix * (base0 / Btot) * (atk.dmg[t] / physSum);
      }
      for (const pair of pr.pairs) {
        const t = COMBO[pair[0] + "|" + pair[1]];
        mp[pair[0]] = t; mp[pair[1]] = t;
        coef[t] = (coef[t] || 0) + a.elem[pair[0]] + a.elem[pair[1]];
      }
      for (const s of pr.singles) { mp[s] = s; coef[s] = (coef[s] || 0) + a.elem[s]; }
      // innate + Valence elements first, Archon shard elements last (in-game arsenal 2026-11-03, Kuva Ogris on Cyte-09: Malignant
      // Force toxin + Heat valence = Gas, the Violet shard's Electricity stays Electricity; with no elemental mod the shard joins the
      // valence: Heat valence + shard Electricity = Radiation, arsenal 2026-10)
      const appended = [];
      const inn = [];
      for (const p of PRIM) if (atk.dmg[p]) inn.push([p, atk.dmg[p] / Btot, "innate"]);
      if (val && val.type && val.pct > 0) {
        const vx = (base0 * val.pct) / Btot, same = inn.find((e) => e[0] === val.type);
        if (same) same[1] += vx; else inn.push([val.type, vx, "val"]);
      }
      inn.sort((x, y) => (PRIM.includes(x[0]) ? PRIM.indexOf(x[0]) : 9) - (PRIM.includes(y[0]) ? PRIM.indexOf(y[0]) : 9));
      appended.push(...inn);
      for (const [p, x] of tail || []) if (x > 0) appended.push([p, x, "shard"]);
      for (const [p, x, src] of appended) {
        if (!PRIM.includes(p)) { coef[p] = (coef[p] || 0) + x; continue; }
        if (mp[p]) { coef[mp[p]] = (coef[mp[p]] || 0) + x; continue; }
        if (singles.length) {
          const s = singles.shift();
          const t = COMBO[s + "|" + p];
          coef[t] = (coef[t] || 0) + (coef[s] || 0) + x;
          delete coef[s];
          mp[s] = t; mp[p] = t;
          partner[s] = { src, type: p };
        } else { mp[p] = p; singles.push(p); coef[p] = (coef[p] || 0) + x; }
      }
      for (const t in a.extra) {
        if (a.extra[t] <= 0) continue;
        const tt = t.slice(0, -1) === "voi" ? "void" : t.slice(0, -1);
        coef[tt] = (coef[tt] || 0) + a.extra[t];
      }
      // Update 45 Bind/Marrow/Rend: "You will need to equip both an IPS Mod and a Tau Damage Mod together to create the new combined
      // damage type. However, a weapon must have base physical damage" (patch notes). In game (arca.live 191817533, 191826788,
      // 191836330, 2026-12-10): a riven's Impact/Puncture/Slash stat — negative too — counts as the IPS mod; the type has to be in the
      // weapon's base and still above 0 after mods; the whole remaining physical value joins Tau (Vastilok-type arsenal: Bind 271.9 =
      // Tau 270 + the 1.9 Impact a −98.7% riven left; the Impact line is gone). Parts without that physical (blast radii) keep plain
      // Tau (arca.live 191823763). Which type wins when several qualify isn't documented — the biggest one here.
      if ((coef.tau || 0) > 0) {
        let tb = null;
        for (const t of PHYS) if (a.ips[t] && (atk.dmg[t] || 0) > 0 && (coef[t] || 0) > 1e-6 && (!tb || coef[t] > coef[tb])) tb = t;
        if (tb) { const c = TAU_COMBO[tb]; coef[c] = (coef[c] || 0) + coef.tau + coef[tb]; delete coef.tau; delete coef[tb]; }
      }
      res.push({ coef, mp, pairs: pr.pairs, singles: pr.singles, partner });
    }
    return res;
  }

  // Combo multiplier of a heavy attack in steady state (wiki Melee Combo). A heavy attack spends (1 − efficiency) of the
  // counter; spent Initial Combo refills at 40 points/s, so heavy attacks closer together than that come back before it
  // is full. Hits between heavy attacks add combo at the combo count chance (a riven negative lowers it).
  // Returns the average multiplier (it can be fractional when the number of counted hits varies throw to throw).
  function comboMult(ic, hae, K, hitsBetween, period, ccc) {
    const e = Math.min(0.9, Math.max(0, hae || 0));
    const p = Math.max(0, 1 + (ccc || 0));
    const refill = period > 0 ? 40 * period : 1e9;
    const n = Math.max(0, K + (hitsBetween || 0)), g = n * p;
    const base = (c) => { const kept = c * e; return kept >= ic ? kept : Math.min(ic, kept + refill); };
    let c = ic + g;
    for (let i = 0; i < 80; i++) c = base(c) + g;
    if (p >= 1 || n <= 0) return comboTier(c);
    const b = base(c), N = Math.max(1, Math.round(n)), q = g / N;
    if (q >= 1) return comboTier(b + g);
    let M = 0, pk = Math.pow(1 - q, N);
    for (let k = 0; k <= N; k++) {
      M += pk * comboTier(b + k);
      pk = q >= 1 ? 0 : pk * ((N - k) / (k + 1)) * (q / (1 - q));
    }
    return Math.round(M * 100) / 100;
  }
  function comboTier(c) { return Math.min(12, Math.floor(c / 20) + 1); }
  // Swing builds: average combo multiplier over a continuous fight of W seconds. The counter starts at Initial Combo and
  // rises g points/s (hits/s × enemies per swing × stance points per hit × combo count chance) until 12x at 220.
  // W = 0 → the old assumption (always 12x, combo already built).
  function comboAvg(c0, g, W) {
    if (!(W > 0)) return 12;
    if (!(g > 0)) return comboTier(c0);
    let t = 0, sum = 0, c = c0;
    while (t < W - 1e-9) {
      const tier = comboTier(c);
      if (tier >= 12) { sum += 12 * (W - t); break; }
      const next = (Math.floor(c / 20) + 1) * 20, dt = Math.min(W - t, (next - c) / g);
      sum += tier * dt; t += dt; c = next;
    }
    return sum / W;
  }

  function defaults() {
    return {
      scenario: "crowd", tier: "light", factions: ["grineer", "corpus", "infested"], metric: "geo",
      level: 150, steel: true, crowdN: 12, density: 6 / (Math.PI * 7.9 * 7.9), hits: null,
      kills: true, hs: 0, aim: false, casting: false, energy: false,
      ext: {}, val: null, arcane: null, mercy: false, throwOverhead: 0.5, comboHits: 0, meleeCombo: 220, comboWindow: 120, comboPts: 1.5, og: false, frameArcs: [], armor: 0,
      targets: null, dt: 0.2, tmax: 60,
      // v2.29 handling range, off by default since v2.30 (user 2026-12-13 20:49: "일단 연사의 상한은 없애줘" — testing the first
      // recommendations in game first). tMagMin 1.6 = Boar Prime 32 rounds / 20 shots/s; semiCap 5 = Kuva Zarr clicks/s.
      tMagMin: 0, semiCap: 0,
    };
  }
  function targetsAt(o, level) {
    const out = {};
    for (const f of o.factions) {
      if (o.scenario === "boss") out[f] = { main: enemyStats(f, "boss", level, o.steel) };
      else if (o.scenario === "crowd") {
        out[f] = { main: enemyStats(f, "light", level, o.steel), heavy: enemyStats(f, "heavy", level, o.steel) };
        // one Eximus in the pack (user's choice 2026-11-02): a light unit carrying Overguard (wiki "Overguard": Magnetic boosts
        // damage to it like shields, Viral does not; crowd control ignored, Cold up to 4 stacks)
        if (o.eximus !== false) out[f].ex = Object.assign(enemyStats(f, "light", level, o.steel), { og: overguardAt(level) });
      }
      else { out[f] = { main: enemyStats(f, "heavy", level, o.steel) }; if (o.og) out[f].main.og = overguardAt(level); }
    }
    return out;
  }
  // score = geometric mean of kill speed at three levels: the chosen one, +100 and +250 (150 → 150 / 250 / 400 "endurance").
  // Overkill is rewarded only through the higher levels (a build that still one-shots at 400 ranks above one that doesn't),
  // and attack speed through kills per second at every level.
  const LEVEL_STEPS = [0, 100, 250];
  function levelsOf(o) { return (o.levelSteps || LEVEL_STEPS).map((d) => o.level + d); }
  function targetsFor(o) { const L = levelsOf(o); return { lo: targetsAt(o, L[0]), hi: targetsAt(o, L[1]), top: targetsAt(o, L[2]), levels: L }; }

  /* ---------- time-to-kill simulation ---------- */
  // p: {hp, sh, ar0, strip, r, D, blast, dot:{T:X}, Tdur, pv, ph, pc, pk, cc, cd, corrMax, dt, tmax, firstShot}
  let WIN = new Float64Array(128);
  function ttk(p, until) {
    let hp = p.hp, sh = p.sh, og = p.og || 0, t = 0, dealt = 0, magT = -1, magDps = 0;
    const sh0 = p.sh || 0, tf = p.tf || 0, nI = p.nI || 1;   // tf: Toxin share of the hit's damage; nI: damage instances per trigger pull
    // v2.20: the step is never longer than one fire interval. Status stacks are read once per step, so at the old fixed 0.2 s a
    // 22 shots/s weapon landed 4.4 shots on the stack state of the step's start — in a fight of a few shots that froze Viral,
    // Corrosive and Heat for most of it and made kill speed jump with the step boundary (independent review 2026-11-17, Laetum
    // 1200%: Elemental Excess +8.4% at 0.2 s, +3.8% at 0.02 s). Floor 0.02 s keeps the cost bounded.
    const r = p.r, dt = r > 0 ? Math.max(Math.min(0.02, p.dt), Math.min(p.dt, 1 / r)) : p.dt, Td = Math.max(0.5, p.Tdur);
    // v2.40 speed: a ring buffer instead of array push/shift, and one state object that is refilled only while it can still change
    const winN = Math.max(1, Math.round(1 / dt)); let winSum = 0, winLen = 0, winI = 0;
    if (WIN.length < winN) WIN = new Float64Array(winN * 2);
    const win = WIN;
    const addWin = (x) => { winSum += x; if (winLen < winN) win[winLen++] = x; else { winSum -= win[winI]; win[winI] = x; winI = winI + 1 === winN ? 0 : winI + 1; } };
    const stepsMax = until ? Math.ceil(until / dt) - 1 : Math.ceil(p.tmax / dt);
    // stack-based multipliers after `shots` trigger pulls have landed their status procs
    // v1.83 stacks run out (wiki, each status page): Viral "for 6 seconds", Corrosive "for 8 seconds", Magnetic 6 s, Cold
    // "lasts 6 seconds", Puncture "lasts 10 seconds" — "with each stack having its own duration". So only the shots of the
    // last T x status duration still count: about r x T shots (at least the latest one). Before v1.83 the stacks never ran
    // out, so negative status duration (riven) and long fights kept full stacks. p.Tdur = 6 s x status duration.
    const dS = (p.Tdur != null ? p.Tdur : 6) / 6;
    const L6 = Math.max(1, r * 6 * dS), L8 = Math.max(1, r * 8 * dS), L10 = Math.max(1, r * 10 * dS);
    const AF = p.aff && !(p.og > 0) ? p.aff : null;
    if (AF) { const up = (q) => q > 0 ? q + AF.e * (1 - Math.exp(-q)) : q; p = Object.assign({}, p, { pv: up(p.pv), pc: up(p.pc), pk: up(p.pk), pm: up(p.pm), pp: up(p.pp), blast: p.blast + (AF.bD || 0) }); }
    const F = { nm: 0, magM: 1, extraM: 1, vm: 1, ar: 1, critf: 1 };
    // nothing in the state moves after this many shots: every status that matters here is at its cap or its window is full, and the
    // heat strip is at its 50% and certain (e^−25)
    let satN = 1;
    const need = (q, L, top) => { if (q > 0) satN = Math.max(satN, Math.min(L, top / q * (1 + 1e-9))); };
    need(p.pv, L6, 10); need(p.pk, L6, 10); if (!p.aoeOnly) need(p.pp, L10, 5 + (p.punctMax || 0));
    if (p.sh > 0 || p.og > 0) need(p.pm, L6, 10);
    if (p.ar0 > 0) { need(p.pc, L8, p.corrMax); if (p.ph > 0) satN = Math.max(satN, 25 / p.ph, 1 + 2 * r + 1e-6); }
    let satOg = -1;
    const stacks = (shots) => {
      const ogOn = og > 0 ? 1 : 0;
      if (satOg === ogOn) return F;
      satOg = shots >= satN || !(r > 0) ? ogOn : -1;
      const l6 = shots < L6 ? shots : L6, l8 = shots < L8 ? shots : L8, l10 = shots < L10 ? shots : L10;
      // v2.19 o.stCap: targets that take only a few stacks of each status (wiki Acolytes: "can only receive up to 4 stacks of any
      // Status Effect") — a check for boss choices, off by default (the generic boss takes the full 10)
      const cap = p.stCap > 0 ? p.stCap : 10;
      const nv = Math.min(cap, p.pv * l6), nc = Math.min(p.corrMax, cap > 9 ? p.corrMax : cap, p.pc * l8), nk = Math.min(og > 0 ? 4 : 10, cap, p.pk * l6);
      const nm = Math.min(cap, (p.pm || 0) * l6);
      const magM = nm <= 0 ? 1 : nm < 1 ? 1 + nm : 2 + 0.25 * (nm - 1);      // Magnetic: shields and overguard take more
      const extraM = (1 + (p.coldVuln || 0) * nk) * (p.frozenM && nk >= 10 ? p.frozenM : 1);
      const vm = nv <= 0 ? 1 : nv < 1 ? 1 + nv : 2 + 0.25 * (nv - 1);
      const hf = 1 - Math.exp(-p.ph * shots);
      // wiki "Heat": "Every 0.5 seconds after the initial proc, the enemy will have 15%, 30%, 40%, 50% of its armor stripped"
      const tH = r > 0 ? Math.max(0, (shots - 1) / r) : 0;
      const heatStrip = tH < 0.5 ? 0 : tH < 1 ? 0.15 : tH < 1.5 ? 0.3 : tH < 2 ? 0.4 : 0.5;
      const cs = nc <= 0 ? 0 : nc >= 1 ? 0.2 + 0.06 * nc : 0.26 * nc;
      let A = p.ar0 * (1 - heatStrip * hf) * (1 - cs) * (1 - p.strip);
      A = Math.min(A, ARMOR_CAP);
      const ar = A > 0 ? 1 - 0.9 * Math.sqrt(A / ARMOR_CAP) : 1;
      // Cold (wiki): +0.1 crit multiplier on the first stack, +0.05 per stack to +0.5 at 9, +1.0 while frozen at 10.
      // Puncture (wiki): +5% weapon crit chance per stack, +25% at 5, added after mods. Neither applies to area damage.
      const cdb = p.aoeOnly || nk <= 0 ? 0 : nk < 1 ? 0.1 * nk : nk >= 10 ? 1.0 : Math.min(0.5, 0.1 + 0.05 * (nk - 1));
      // Update 45: Piercing Caliber / Breach Loader / Bore / Auger Strike "Increase max stacks of Puncture Status by +1" (6 → +30%)
      const pMax = 5 + (p.punctMax || 0);
      const ccp = p.aoeOnly ? 0 : Math.min(0.05 * pMax, 0.05 * Math.min(pMax, (p.pp || 0) * l10));
      const ccT = p.cc + ccp;
      // Devouring Attrition (p.nc): non-critical hits get 1 + chance x bonus on average
      const critf = 1 + ccT * (p.cd + cdb - 1) + (p.nc ? Math.max(0, 1 - ccT) * p.nc : 0);
      F.nm = nm; F.magM = magM; F.extraM = extraM; F.vm = vm; F.ar = ar; F.critf = critf;
      return F;
    };
    // one chunk of damage through overguard → shields → health (tx: Toxin, bypasses shields; sl: Slash DoT, ignores armor only).
    // v2.40 Slash: wiki Update 27.2 "Slash Status now does not bypass Shields and instead deals damage over time to Shields. Slash Status
    // still bypasses Armor." — before, it went straight to health.
    // v2.40 Corpus shield gate (p.gate): Update 27.2 "5% of the damage dealt when hitting the shield gate will target enemy Health", "Any
    // Headshots or shots to Weakspots completely bypass Corpus enemy Shield Gating", Toxin "remains as-is (bypassing Shields)"; the wiki's
    // body-part page still says weak points "completely bypass their Shield Gating". Counted per damage instance: hit = the part of S that
    // comes from gn hits of equal size — the one that breaks the shields passes GATE_PASS of its leftover, the ones after it land in full.
    const land = (S, tx, sl, f, hit, gn) => {
      if (og > 0) {
        // overguard first: no armor, no Viral; Magnetic and Void boost it
        const raw = (S + tx + sl) * f.magM * (p.ogM || 1);
        if (raw < og) { og -= raw; addWin(raw); return 0; }
        const keep = 1 - og / Math.max(1e-9, raw); og = 0; S *= keep; tx *= keep; sl *= keep; hit *= keep;
      }
      if (sh > 0) {
        const raw = (S + sl) * f.magM;
        if (raw < sh) { sh -= raw; S = 0; sl = 0; }
        else {
          const dotRaw = raw - hit * f.magM;
          let pass = (raw - sh) / raw;
          if (p.gate > 0 && hit > 0 && dotRaw < sh) {
            const hr = hit * f.magM, left = sh - dotRaw, one = hr / Math.max(1, gn), used = Math.min(hr, Math.ceil(left / one - 1e-9) * one);
            pass = (hr - used + (used - left) * (1 - p.gate)) / raw;
          }
          S *= pass; sl *= pass; sh = 0;
        }
        if (sh <= 0 && f.nm > 0 && magT < 0) { magT = t; magDps = Math.min(0.3, 0.03 * f.nm) * sh0 / 6; }
      }
      const dmgH = S * f.vm * f.ar + tx * f.vm * f.ar + sl * f.vm;
      hp -= dmgH; dealt += dmgH;
      addWin(dmgH);
      return dmgH;
    };
    // the first trigger pull lands before its own status procs (wiki "Viral Damage": attacks deal their initial damage
    // before they apply status, and multishot hits of the same shot don't benefit from each other's procs)
    if (p.D > 0) {
      const f0 = stacks(0);
      const d0 = (p.D0 != null ? p.D0 : p.D) * f0.critf * f0.extraM;
      land(d0 * (1 - tf), d0 * tf, 0, f0, d0 * (1 - tf), nI);
      if (!until && hp <= 0) return 0;
    }
    // v2.48 Burning Hate (wiki): "Heat afflicted enemies that are damaged by the Hate will become more vulnerable to Status Damage … persists
    // even after the Heat status proc expires"; "It does not enhance status effects already on the enemy beforehand, nor any procs inflicted on
    // the same swing that the vulnerability is applied"; "multiplicative with Melee Elementalist and Faction Damage Bonus". Swing j puts Heat on,
    // swing j + 1 makes the enemy vulnerable, swing j + 2 is the first whose procs take it: the procs of swing k carry it with
    // P(k) = 1 − e^(−ph(k − 2)), k ≥ 3 (ph = pure Heat procs per swing). vSum = Σ P up to swing x, so a window of swings averages it.
    // v2.49 p.vNow (enemies that only take the Melee Influence spread): "Heat status that has been spread through Melee Influence applies the status
    // damage vulnerability, both to the spread status procs and any future status procs" (wiki Burning Hate) — no wait, k ≥ 1.
    const vOn = p.sdv > 0 && p.ph > 0, eV = vOn ? Math.exp(-p.ph) : 0, vLag = p.vNow ? 0 : 2;
    const vSum = (x) => { const m = x - vLag; return m <= 0 ? 0 : m - eV * (1 - Math.pow(eV, m)) / (1 - eV); };
    const dots = [];
    for (const T in p.dot) {
      // procs whose ticks are running now: applied between t − delay − span and t − delay (span = number of 1 s ticks)
      const n = p.dotN && p.dotN[T] != null ? p.dotN[T] : Td;
      if (!(n > 0) || !p.dot[T]) continue;
      dots.push({ D: DOT_DELAY[T] || 0, n, per: p.dot[T] / n, k: T === "tox" ? 1 : T === "slash" ? 2 : 0, fixed: p.field && T === "napalm", heat: T === "heat" && p.ph > 0 });
    }
    // v2.49 Melee Afflictions: hit x adds e stacks of every damaging status the enemy has (present with P = 1 − e^(−n·x)), each worth the
    // affliction tick; they run out one by one (Heat stays while it is refreshed), Gas keeps its 10 strongest. AF.grow: the added stacks
    // count in the next average ("These bonuses exponentially scale", wiki) — off by default (lower bound).
    const afL = [], afS = {}, afTy = AF ? Object.keys(AF.n) : [], afAvg = AF ? Object.assign({}, AF.m) : null;
    const afHit = (x, at) => {
      let sum = 0; for (const T of afTy) sum += (1 - Math.exp(-AF.n[T] * x)) * afAvg[T];
      const V = vOn && x >= 3 ? 1 + p.sdv * (1 - Math.exp(-p.ph * (x - 2))) : 1;
      for (const T of afTy) {
        const c = AF.e * (1 - Math.exp(-AF.n[T] * x)), n = p.dotN && p.dotN[T] != null ? p.dotN[T] : Td, D = DOT_DELAY[T] || 0;
        const st = afS[T] || (afS[T] = { c: 0, d: 0, k: T === "tox" ? 1 : T === "slash" ? 2 : 0 });
        const tick = sum * AF.fac * AF.k[T] * AF.fac * AF.g * V;
        afL.push({ s: st, on: at + D, off: T === "heat" && r * AF.n[T] * n > 3 ? Infinity : at + D + n, c, d: c * tick, live: 0, gas: T === "gas" });
        if (AF.grow) { const nat = AF.n[T] * Math.min(x, r * n), ad = st.ad || 0, sm = (st.sm || 0) + c * sum * AF.fac * AF.g; st.ad = ad + c; st.sm = sm; afAvg[T] = (nat * AF.m[T] + sm) / (nat + st.ad); }
      }
    };
    let afN = 0;
    if (AF) { afHit(1, 0); afN = 1; }
    for (let i = 0; i <= stepsMax; i++) {
      const shots = 1 + r * t;
      const f = stacks(shots);
      // v1.87 (Simulacrum 2026-11-07, Kuva Zarr vs 20 Nox): shots land whole, at k/r after the first — the k-th shot's damage in
      // the step it lands, not smeared over the time before it (smearing put a 2-shot kill's second shot at 0.02 s instead of
      // 1/r = 0.2 s, and made the blast alone look like it kills a bystander within one fire interval)
      const kA = Math.floor(t * r + 1e-9), kB = Math.floor((t + dt) * r + 1e-9), nShot = Math.max(0, kB - kA);
      const shotDmg = nShot * (p.D * f.critf + (t >= 1.5 ? p.blast * f.critf * (vOn && shots > vLag ? 1 + p.sdv * (1 - Math.exp(-p.ph * (shots - vLag))) : 1) : 0) + (p.F || 0));
      let shieldable = 0;
      let toxRate = 0, slashRate = 0;
      for (let d = 0; d < dots.length; d++) {
        const q = dots[d], n = q.n, te = t - q.D;
        let act = te < 0 ? 0 : r * Math.min(te, n) + (te < n ? 1 : 0);
        if (q.fixed) act = 6 * r;
        // v1.67 wiki "Heat": a new proc "refreshes the duration of all currently active heat stacks on the target", ramping
        // "indefinitely (scaling up linearly)" while it stays refreshed. Heat procs land at λ = r x ph per second (napalm
        // procs included — they are heat stacks too); the chain holds through one gap with probability 1 − e^(−λ·n)
        // (Poisson gaps), so every proc since the start stays active with probability (1 − e^(−λn))^(λ·te). A broken chain
        // is counted as the old per-stack expiry (conservative: no restart of the ramp).
        if (q.heat && te > n) {
          const lam = r * p.ph, all = r * te + 1;
          const hold = Math.pow(1 - Math.exp(-lam * n), lam * te);
          act += (all - act) * hold;
        }
        let v = q.per * act * f.critf;
        if (vOn && act > 0) { const x = 1 + r * te; v *= 1 + p.sdv * Math.min(1, Math.max(0, vSum(x) - vSum(x - act)) / act); }
        if (q.k === 1) toxRate += v; else if (q.k === 2) slashRate += v; else shieldable += v;
      }
      if (AF) {
        for (const q of afL) {
          if (q.live === 0 && t >= q.on - 1e-9) { q.live = 1; q.s.c += q.c; q.s.d += q.d; }
          else if (q.live === 1 && t >= q.off - 1e-9) { q.live = 2; q.s.c -= q.c; q.s.d -= q.d; }
        }
        for (const T in afS) {
          const q = afS[T]; if (!(q.c > 1e-9)) continue;
          const v = q.d * (T === "gas" && q.c > 10 ? 10 / q.c : 1) * f.critf;
          if (q.k === 1) toxRate += v; else if (q.k === 2) slashRate += v; else shieldable += v;
        }
        for (let j = 0; j < nShot && afN < 400; j++) { afN++; afHit(afN, (kA + j + 1) / r); }
      }
      // Nightwatch Napalm Heat stacks (see perShot): each rocket's blazes tick right away and then every second for 6 s; every
      // tick adds stacks that never run out while new ones keep coming, and each stack ticks from 1 s after its proc.
      // U = blaze ticks landed by t − 1 (first rocket at 0, then r rockets per second). o.napField (defense/interception): the
      // rockets keep landing on the same ground, so an enemy walking in meets the blazes of the last 6 s at once — 6r ticks a second.
      if (p.napH > 0 && t >= 1) {
        const te = t - 1;
        const U = p.field ? 6 * r * te : Math.min(6, Math.floor(te) + 1) + r * (te <= 5 ? te + te * te / 2 : 6 * (te - 5) + 17.5);
        shieldable += p.napH * U * f.critf;
      }
      // Magnetic (wiki): stripping the shields triggers an Electricity proc of 3% of max shields per Magnetic stack (max 30%)
      if (magT >= 0 && t < magT + 6) shieldable += magDps;
      const shotT = tf > 0 ? nShot * p.D * f.critf * tf : 0;
      const dmgH = land((shieldable * dt + shotDmg - shotT) * f.extraM, (toxRate * dt + shotT) * f.extraM, slashRate * dt * f.extraM, f, (shotDmg - shotT) * f.extraM, nShot * nI);
      if (!until && hp <= 0) {
        const need = 1 - Math.min(1, -hp / Math.max(1e-9, dmgH));
        // killed by a shot: at the time of the shot that crossed (whole shots); by damage over time: inside the step
        return nShot > 0 && shotDmg >= shieldable * dt ? (kA + Math.max(1, Math.ceil(need * nShot - 1e-9))) / r : t + dt * need;
      }
      t += dt;
    }
    if (until) return dealt;
    const lastRate = winLen ? Math.max(1e-9, winSum / (winLen * dt)) : 1;   // v1.87: rate over the last second (discrete shots leave empty steps)
    return p.tmax + hp / Math.max(1e-6, lastRate);
  }

  // element concept chosen by the player, e.g. ["viral","slash"]. Distance 0 = every listed type is a real part of the
  // damage (elements ≥ 10% of the damage, physical ≥ 5% of the damage or of the status procs); with o.conceptOnly, no
  // other element over 10%. Partial builds get partial credit (one of two components of a combined element = half way),
  // so the beam search can walk towards the concept instead of hitting a wall.
  const PHYS_T = ["impact", "punct", "slash"];
  const COMP = { blast: ["heat", "cold"], gas: ["heat", "tox"], rad: ["heat", "elec"], viral: ["cold", "tox"], corr: ["elec", "tox"], mag: ["cold", "elec"] };
  function conceptDist(share, procs, o) {
    const c = o.concept;
    if (!c || !c.length) return 0;
    let ptot = 0; for (const k in procs) ptot += procs[k];
    const has = (b) => (share[b] || 0) >= 0.05 || Object.keys(COMP).some((x) => (share[x] || 0) >= 0.05 && COMP[x].includes(b));
    let d = 0;
    const purePhys = c.every((T) => PHYS_T.includes(T));
    for (const T of c) {
      if (purePhys) {
        // a physical-only concept: that type has to lead the physical damage
        const mx = Math.max(...PHYS_T.filter((x) => !c.includes(x)).map((x) => share[x] || 0));
        if ((share[T] || 0) < mx) d += Math.min(1, (mx - (share[T] || 0)) / Math.max(0.01, mx));
      } else if (PHYS_T.includes(T)) { if (Math.max(share[T] || 0, ptot > 0 ? (procs[T] || 0) / ptot : 0) < 0.05) d += 1; }
      else if ((share[T] || 0) < 0.1) d += COMP[T] ? 1 - 0.5 * COMP[T].filter(has).length / 2 : 1;
    }
    if (o.conceptOnly) {
      const parts = new Set(c.flatMap((T) => COMP[T] || []));
      // other elements: a leftover component of a wanted combined element counts less (it is on the way there)
      for (const k in share) if (!PHYS_T.includes(k) && !c.includes(k) && k !== "void" && k !== "true" && share[k] >= 0.1) d += parts.has(k) ? 0.3 : 1;
    }
    return d;
  }

  // does the first attack alone (its hit and its own status procs, no damage over time) kill the enemy?
  function oneHit(p) { return ttk(Object.assign({}, p, { r: 0, dot: {}, napH: 0, blast: 0, F: 0 }), p.dt) >= p.hp - 1e-6; }

  // average number of tendrils over a magazine that lasts K kills. Wiki: "Direct kills with tendrils will not generate an additional
  // tendril" — with t tendrils only one kill in 1 + t is the primary beam's, so tendril 1..4 comes at kill 1, 3, 6, 10 (all = true:
  // every kill counts, 1, 2, 3, 4 — the other end: "Status kills will generate a tendril regardless of if they originated from the
  // primary beam or a tendril"). The damage already on the enemies outlasts the reload, so a magazine starts anywhere between two
  // kills (even phase): the tendril due at kill k has been up for g(K − k + 1) kills of it, g(z) = z²/2 up to 1, then z − 1/2.
  function tendrilAvg(n, K, all) {
    if (!isFinite(K) || K > 1e5) return n;
    if (!(K > 0)) return 0;
    let sum = 0;
    for (let t = 1; t <= n; t++) { const z = K - (all ? t : t * (t + 1) / 2) + 1; if (z > 0) sum += z < 1 ? z * z / 2 : z - 0.5; }
    return sum / K;
  }

  /* ---------- evaluation ---------- */
  // Element arrangement: o.elemOrder fixes it (slot order as typed). Otherwise every possible arrangement is a
  // candidate; o.layoutTTK picks the one with the best time-to-kill score (exact), else steady-state damage (fast).
  function evaluate(weapon, atk, mods, o, riven) {
    // v2.25 Dual Toxocyst Frenzy (convert.py FRENZY, wiki Dual_Toxocyst): on headshot, fire rate × 2.5 after the fire rate mods and
    // +100% Toxin that behaves like an elemental mod (combines with the mods' elements). Headshot-only → only with o.frenzy (the buff
    // kept up the whole time); off by default like every headshot effect.
    if (weapon.frenzy && o.frenzy && !o._frenzyOn) {
      const ex = o.ext || {}, el = Object.assign({}, ex.elem || {});
      el.toxmod = (el.toxmod || 0) + weapon.frenzy.tox;
      o = Object.assign({}, o, { _frenzyOn: true, ext: Object.assign({}, ex, { elem: el, frMult: (ex.frMult || 1) * weapon.frenzy.frMult }) });
    }
    // v2.42 Ocucor tendrils (convert.py TENDRIL, wiki Ocucor): each kill of the primary beam (or of a status) adds a homing tendril, up to 4;
    // each strikes one more enemy with the full beam. "Tendrils disappear upon reloading or emptying the magazine" — no timer, so what
    // counts is how many kills one magazine lasts. Sentient Surge gives 20% of the magazine back per kill (and +60% crit / status chance
    // per tendril). Fixed point from a cold start (0 tendrils): pack time → kills per second → how long the magazine lasts → average
    // tendrils over the kills of that magazine → pack time … A magazine that never runs dry keeps all 4.
    if (atk.tendril && o._td == null) {
      const crowd = o.scenario === "crowd", on = o.kills && o.scenario !== "boss", run = (td, quick) => evaluate(weapon, atk, mods, Object.assign({}, o, { _td: td }, quick ? { layoutTTK: false, _encT: 0, _encOff: true } : {}), riven);
      if (!on) return run({ f: 0, mag: 1 });
      if (!crowd) return run({ f: 1, mag: 1 });          // one target among others: the tendrils are up (bonus only — on the main target they are cosmetic)
      const N = Math.max(1, Math.round(o.crowdN || 12));
      // the steps use the quick element arrangement, only the last evaluation compares every arrangement (4x fewer evaluations, same result)
      let td = { f: 0, mag: 1 }, r = run(td, true);
      for (let i = 0; i < 12 && r; i++) {
        const xs = []; for (const f of o.factions || []) { const x = r.perF && r.perF[f]; if (!x) continue; for (const y of [x, x.hi, x.top]) if (y && isFinite(y.clear) && y.clear > 0) xs.push(y.clear); }
        if (!xs.length || !(r.tdM > 0)) break;
        const R = N / (xs.reduce((q, v) => q + v, 0) / xs.length);                 // kills per second while firing
        const net = r.tdFr - R * r.tdFill * r.tdM, t = net > 1e-9 ? r.tdM / net : Infinity;   // shots/s used − shots/s refilled
        const nx = { f: tendrilAvg(atk.tendril.n, R * t, o.tendrilAll) / atk.tendril.n, mag: Math.min(1e4, t * r.tdFr / r.tdM) };
        const same = Math.abs(nx.f - td.f) < 0.01 && Math.abs(nx.mag - td.mag) < 0.02 * td.mag;
        td = nx; if (same || (td.f === 1 && td.mag >= 1e4)) break;      // the magazine never runs dry: more tendrils only kill faster, so it stays so
        r = run(td, true);
      }
      r = run(td);
      if (r) r.tendril = { n: td.f * atk.tendril.n, mag: td.mag };
      return r;
    }
    // v2.12 Primary Debilitate (game data Arcanes.json: "On hitting an enemy with 10 stacks of a combined Status Effect,
    // inflicting the same Status Effect again has a 100% chance to inflict one of the base Status Effects"): only the hits
    // that find 10 stacks on the target count. Pass 1 without it gives each target's time to kill; the k-th hit carries
    // (k − 1) shots' worth of that combined status (Poisson, stacks expire after 6 s — Corrosive 8 s — × status duration);
    // the share u is averaged over the main target of every faction and level, then pass 2 uses it. Before: the target was
    // assumed to be hit for 6 seconds, so a target that dies in a few shots still got the full bonus.
    // Update 45 Tau status vulnerability: pass 1 without it gives the Tau procs per shot and each target's time to kill; the j-th shot
    // on a target meets E[min(10, Poisson(λ·min(j − 1, 8 s × status duration × fire rate)))] stacks (each stack its own 8 s), i.e. a
    // status chance × (1 + 0.1 × stacks). Averaged over the shots a target lives, over factions and levels (as Debilitate, v2.12);
    // Tau procs grow with it too (λ × G, three fixed-point steps). A target that dies in one or two shots gets almost nothing.
    if (o._tauG == null) {
      const r0 = evaluate(weapon, atk, mods, Object.assign({}, o, { _tauG: 1 }), riven);
      const lam0 = r0 ? r0.tauLam || 0 : 0;
      if (!(lam0 > 0)) return r0;
      const rate = r0.rate || 1, win = 8 * (r0.dur || 1) * rate;
      const eMin10 = (m) => { if (!(m > 0)) return 0; let pmf = Math.exp(-m), cdf = 0, s = 0; for (let k = 0; k < 10; k++) { s += k * pmf; cdf += pmf; pmf *= m / (k + 1); } return s + 10 * Math.max(0, 1 - cdf); };
      const gOf = (t, lam) => {
        const n = isFinite(t) ? 1 + Math.round(Math.max(0, t) * rate) : 400, nn = Math.min(n, 400);
        let sum = 0; for (let j = 1; j <= nn; j++) sum += 1 + 0.1 * eMin10(lam * Math.min(j - 1, win));
        if (n > nn) sum += (n - nn) * (1 + 0.1 * eMin10(lam * Math.min(nn, win)));
        return sum / n;
      };
      const ts = []; for (const f of o.factions || []) { const x = r0.perF && r0.perF[f]; if (!x) continue; for (const y of [x, x.hi, x.top]) if (y && y.ttk != null) ts.push(y.ttk); }
      let G = 1;
      for (let it = 0; it < 3 && ts.length; it++) G = ts.reduce((q, t) => q + gOf(t, lam0 * G), 0) / ts.length;
      const r = evaluate(weapon, atk, mods, Object.assign({}, o, { _tauG: G }), riven);
      if (r) r.tauG = G;
      return r;
    }
    const arcD = o.arcane ? (root.WF_ARCANES || {})[o.arcane] : null;
    // v2.42 Secondary Encumber: its random statuses only count for as long as a target lives (before: as if every target were hit for the
    // whole 6 s a status lasts). Pass 1 without them (_encOff, cheap: 13 more status types make a pass 4x slower) gives the mean time to
    // kill over factions and levels, pass 2 uses it — a little too long, so the arcane is not undersold.
    if (arcD && arcD.encumber && o._encT == null) {
      const life = (x) => { const ts = []; for (const f of o.factions || []) { const y0 = x && x.perF && x.perF[f]; if (y0) for (const y of [y0, y0.hi, y0.top]) if (y && y.ttk != null) ts.push(Math.min(60, y.ttk)); } return ts.length ? ts.reduce((q, t) => q + t, 0) / ts.length : 0; };
      const T = life(evaluate(weapon, atk, mods, Object.assign({}, o, { _encT: 0, _encOff: true, layoutTTK: false }), riven));
      return evaluate(weapon, atk, mods, Object.assign({}, o, { _encT: T }), riven);
    }
    if (arcD && arcD.debilitate && o._debilU == null) {
      const r0 = evaluate(weapon, atk, mods, Object.assign({}, o, { _debilU: 0 }), riven);
      const lam = r0 && r0.debilLam || 0, win = r0 && r0.debilWin || 0, rate = r0 && r0.rate || 1;
      const tail = (m) => { let pmf = Math.exp(-m), cdf = pmf; for (let k = 1; k < 10; k++) { pmf *= m / k; cdf += pmf; } return Math.max(0, 1 - cdf); };
      const uOf = (t) => {
        const n = isFinite(t) ? 1 + Math.round(Math.max(0, t) * rate) : 400, nn = Math.min(n, 400);
        let sum = 0; for (let j = 1; j <= nn; j++) sum += tail(lam * Math.min(j - 1, win));
        if (n > nn) sum += (n - nn) * tail(lam * Math.min(nn, win));
        return sum / n;
      };
      const us = [];
      if (lam > 0) for (const f of o.factions || []) { const x = r0.perF && r0.perF[f]; if (!x) continue; for (const y of [x, x.hi, x.top]) if (y && y.ttk != null) us.push(uOf(y.ttk)); }
      const U = us.length ? us.reduce((q, v) => q + v, 0) / us.length : 0;
      const r = evaluate(weapon, atk, mods, Object.assign({}, o, { _debilU: U }), riven);
      if (r) r.debilU = U;
      return r;
    }
    // v1.96 Plated Round in a crowd with kill stacks from 0: the partial bonus depends on how long the pack takes — fixed point
    // on the pack firing time (mean 12-enemy clear over factions and levels), three passes at most
    const arcP = o.arcane ? (root.WF_ARCANES || {})[o.arcane] : null;
    if (arcP && arcP.plated && o._platedT == null && o.scenario === "crowd" && o.killRamp !== false && (atk.mag || (atk.parts && atk.parts[0].mag))) {
      const packT = (r) => { const xs = []; for (const f of o.factions || []) { const x = r.perF && r.perF[f]; if (!x) continue; for (const y of [x, x.hi, x.top]) if (y && isFinite(y.clear) && y.clear > 0) xs.push(y.clear); } return xs.length ? xs.reduce((q, v) => q + v, 0) / xs.length : null; };
      let r = evaluate(weapon, atk, mods, Object.assign({}, o, { _platedT: 1e6, killRamp: o.killRamp }), riven), T = packT(r);
      for (let i = 0; i < 3 && T != null; i++) {
        const r2 = evaluate(weapon, atk, mods, Object.assign({}, o, { _platedT: T }), riven), T2 = packT(r2);
        r = r2; if (T2 == null || Math.abs(T2 - T) < 0.02 * T) { T = T2; break; } T = T2;
      }
      if (r) r.platedT = T;
      return r;
    }
    if (o.layoutTTK && o.layoutIdx === undefined && !(o.elemOrder && o.elemOrder.length)) {
      let best = evaluate1(weapon, atk, mods, Object.assign({}, o, { layoutIdx: 0 }), riven);
      for (let i = 1; i < (best.nLayouts || 1); i++) {
        const r = evaluate1(weapon, atk, mods, Object.assign({}, o, { layoutIdx: i }), riven);
        const d = r.conceptD || 0, dB = best.conceptD || 0;
        if (d < dB - 1e-9 || (Math.abs(d - dB) < 1e-9 && r.score > best.score)) best = r;
      }
      return best;
    }
    return evaluate1(weapon, atk, mods, o, riven);
  }
  // Tennokai (melee swing): every few hits a heavy attack that keeps the combo — modeled as a time-shared second part
  function tennoOf(mods, o) {
    let t = null;
    for (const m of mods) {
      if (!m) continue;
      const add = (x) => { if (!x) return; t = t || {}; for (const k in x) t[k] = (t[k] || 0) + x[k]; };
      if (m.eff && m.eff.tenno) add(m.eff.tenno);
      if (m.cond) for (const c of m.cond) if (c.eff.tenno && condActive(c.when, o)) add(c.eff.tenno);
    }
    if (!t || !t.on) return null;
    const kH = o.tennoPerHit && o.scenario === "crowd" ? 2 : 1;   // melee swing hits K = 2 in a crowd
    t.f = t.every ? kH / t.every : 1 - Math.pow(1 - Math.min(1, 0.15 * (t.freq || 1)), kH);   // 15%/hit: destructoid.com Tennokai guide
    return t;
  }
  function evaluate1(weapon, atk, mods, o, riven) {
    let parts = atk.parts ? atk.parts : [atk];
    // v1.88 beam-end AoE (Glaxion Vandal, Ignis, Lizzie, Catabolyst, Embolist — convert.py BEAM_AOE): the wiki pages don't say whether
    // the enemy the beam strikes also takes the blotch; default counts it, o.noBeamAoe drops it (the app checks the pick both ways)
    if (o.noBeamAoe && parts.some((p) => p.beamAoe)) parts = parts.filter((p) => !p.beamAoe);
    let weights = parts.map(() => 1);
    const tn = atk.kind === "melee" && !o._noTenno ? tennoOf(mods, Object.assign({}, o, { kills: o.scenario === "boss" ? false : o.kills })) : null;
    // v1.80 o.noPool: swings and Tennokai heavies as two separate kill streams sharing the time (kill rate = time-weighted mix),
    // instead of one averaged hit — averaging lets a 12x Tennokai's damage "one-shot" enemies on every swing. The truth lies
    // between the two; the app withholds the pick when they disagree.
    if (tn && o.noPool && !o._tennoOnly) {
      const rS = evaluate1(weapon, atk, mods, Object.assign({}, o, { _noTenno: true }), riven);
      const rT = evaluate1(weapon, atk, mods, Object.assign({}, o, { _tennoOnly: true }), riven);
      const q = tn.f / (1 + tn.f), mix = (x, y) => (1 - q) * x + q * y, perF = {};
      for (const f of o.factions) {
        const S = rS.perF[f], T = rT.perF[f];
        const lo = mix(S.kpsLo, T.kpsLo), hi = mix(S.hi.kps, T.hi.kps), top = mix(S.top.kps, T.top.kps);
        perF[f] = Object.assign({}, S, { kps: Math.cbrt(lo * hi * top), kpsLo: lo, hi: Object.assign({}, S.hi, { kps: hi }), top: Object.assign({}, S.top, { kps: top }) });
      }
      const vals = o.factions.map((f) => perF[f].kps);
      let score = o.metric === "min" ? Math.min(...vals) : Math.exp(vals.reduce((s, x) => s + Math.log(Math.max(x, 1e-9)), 0) / vals.length);
      if (rS.conceptD > 0 && o.conceptPenalty !== false) score *= Math.pow(0.01, rS.conceptD);
      return Object.assign({}, rS, { score, perF, tenno: tn });
    }
    if (tn) {
      const heavyAtk = (weapon.attacks || []).find((x) => x.en === "Heavy Attack") || atk;
      const tp = Object.assign({}, heavyAtk, { kind: "tennokai", name: atk.name, tenno: tn, swingFr: atk.fr });
      // v2.07: a swing made of parts (Exalted Blade swing + energy wave) keeps them all, Tennokai shares the time with the whole swing
      const sw = atk.parts ? atk.parts : [atk];
      if (o._tennoOnly) { parts = [tp]; weights = [1]; }
      else { parts = sw.concat([tp]); weights = sw.map(() => 1 / (1 + tn.f)).concat([tn.f / (1 + tn.f)]); }
    }
    // Volatile Quick Return with a detonation build: the first contact also sets off a bounce explosion
    // (50% damage, no combo multiplier, no guaranteed procs) before the heavy-attack detonation in the same throw
    if (atk.kind === "glaive" && /Recall/.test(atk.en) && mods.some((m) => m && m.eff && m.eff.volatile)) {
      const bn = (weapon.attacks || []).find((x) => x.kind === "glaive" && /Bounce/.test(x.en) && /Charged/.test(x.en) === /Charged/.test(atk.en));
      if (bn) { parts = parts.concat([Object.assign({}, bn, { bounceOnly: true, name: atk.name })]); weights = weights.concat([1]); }
    }
    // v1.95 primer statuses on the target (Cedo): the alt-fire glaive thrown every 1/primerRate s puts its own status types on the
    // enemy — the direct hit's procs (status chance) and, for each glaive, the explosion's "two separate guaranteed procs" (wiki
    // Cedo: first by normal status weighting of the explosion's elements, second "an even chance" of Heat/Cold/Electricity/Toxin).
    // They count toward per-status-type bonuses of the main fire (Cedo's own +60%, Galvanized Savvy). Bounce explosions (up to 11)
    // are not counted — the wiki doesn't say each bounce explodes on the same target (lower bound).
    // Independent review (2026-11-07): the same procs also feed status-triggered arcanes (Primary Frostbite/Blight: "On Cold/Toxin
    // Status Effect") — the direct hit on one enemy, the explosion on every enemy in its 6 m — and the explosion's procs count in
    // the time-to-kill status effects (heat armor strip, cold, viral, corrosive) like the direct hit's already did.
    let oP = o, primX = null;
    if (atk.primer && atk.primerAoe) {
      const k0 = atk.primerRate || 0.25, add = {}, addD = {}, addX = {};
      const pr = perShot(weapon, atk.primer, mods, o, riven, atk), px = perShot(weapon, atk.primerAoe, mods, o, riven, atk);
      for (const t in (pr && pr.procs) || {}) addD[t] = k0 * pr.procs[t];
      for (const t in (px && px.procs) || {}) addX[t] = k0 * px.procs[t];
      for (const t of new Set(Object.keys(addD).concat(Object.keys(addX)))) add[t] = (addD[t] || 0) + (addX[t] || 0);
      oP = Object.assign({}, o, { _procAdd: add, _procArc: { d: addD, x: addX, r: atk.primerAoe.radius || 0 } });
      primX = addX;
    }
    let res = parts.map((p) => perShot(weapon, p, mods, oP, riven, atk));
    // v2.48 a melee swing that also throws blades (Hate Incarnon): the three hits are one attack on the same enemies, so each hit's
    // Electricity procs can start the same Melee Influence buff (wiki Melee Influence: "Melee projectiles that deal Electricity damage … can
    // trigger Melee Influence", naming Hate Incarnon Genesis) and each hit's statuses count for the others' Condition Overload. Before, every
    // part saw only its own. Second pass with the pooled trigger rate and the other parts' status procs.
    if (atk.parts && parts.some((p) => p.noMd) && res.every(Boolean)) {
      const pe = res.map((r, i) => { const q = 1 - Math.pow(0.8, (r.procs && r.procs.elec) || 0); return weights[i] * r.rate * (1 - Math.pow(1 - q, r.K)); });
      const lam = pe.reduce((x, y) => x + y, 0), inflU = 18 * lam / (1 + 18 * lam);
      res = parts.map((p, i) => {
        const oth = {}; res.forEach((r, j) => { if (j === i || (p.kind === "tennokai") !== (parts[j].kind === "tennokai")) return; const hitS = 1 + inflU * (r.K - 1); for (const k in r.procs) oth[k] = (oth[k] || 0) + r.procs[k] * r.rate * hitS; });
        return perShot(weapon, p, mods, Object.assign({}, oP, { _inflU: inflU, _procPool: oth }), riven, atk);
      });
    }
    const main = res[0];
    const kx = mods.find((m) => m && m.killExplode) ? mods.find((m) => m && m.killExplode).killExplode : null;
    const targets = o.targets || targetsFor(o);
    const kills = o.scenario === "boss" ? false : o.kills;
    const perF = {};
    for (const f of o.factions) {
      // sum per-shot params across parts (same trigger)
      const acc = { irrX: 0, irrX0: 0, irrF: 0, irrF0: 0, irrLam: 0, kf: 0, D: 0, D0: 0, DT: 0, nI: 0, Dnon: 0, DnonT: 0, pbN: 0, blast: 0, F: 0, dot: {}, napH: 0, pv: 0, ph: 0, pc: 0, pk: 0, pm: 0, pp: 0, dotNon: {}, pvN: 0, phN: 0, pcN: 0, pkN: 0 };
      res.forEach((r, ri) => {
        const x = r.perF[f];
        // v1.84 (second review 2026-11-06): the time-to-kill applies the main part's crit (the swing's) to everything pooled; a
        // Tennokai heavy has its own (Galvanized Steel x2 on heavies, Dreamer's Wrath …) — its share is rescaled to its own
        // average crit multiplier (Dual Ichor: Tennokai damage was 14.6% low)
        const cr = parts[ri].kind === "tennokai" && r.critf > 0 && main.critf > 0 ? r.critf / main.critf : 1;
        const wgt = weights[ri] * cr, wN = weights[ri];
        // Secondary Irradiate (v1.99): split the spread out of D — irrX = the extra it adds now, irrF = the extra at full uptime
        if (x.irrG > 0) { const dB = x.D / x.irrM, d0 = (x.D0 != null ? x.D0 : x.D) / x.irrM; acc.irrX += (x.D - dB) * wgt; acc.irrX0 += ((x.D0 != null ? x.D0 : x.D) - d0) * wgt; acc.irrF += dB * x.irrG * wgt; acc.irrF0 += d0 * x.irrG * wgt; }
        acc.irrLam += ((r.procs && r.procs.rad) || 0) * wN;
        acc.D += x.D * wgt; acc.D0 += (x.D0 != null ? x.D0 : x.D) * wgt; acc.DT += x.DT * wgt; acc.nI += x.nI * wN; acc.Dnon += (x.Dnon || 0) * wgt; acc.DnonT += (x.DnonT || 0) * wgt; acc.pbN += (x.pbN || 0) * wN; acc.kf = Math.max(acc.kf, x.kf || 0); acc.blast += x.blast * wgt; acc.F += (x.F || 0) * wN; acc.napH += (x.napH || 0) * wgt;
        for (const T in x.dot) acc.dot[T] = (acc.dot[T] || 0) + x.dot[T] * wgt;
        for (const T in x.dotNon) acc.dotNon[T] = (acc.dotNon[T] || 0) + x.dotNon[T] * wgt;
        acc.pv += x.pv * wN; acc.ph += x.ph * wN; acc.pc += x.pc * wN; acc.pk += x.pk * wN; acc.pm += (x.pm || 0) * wN; acc.pp += (x.pp || 0) * wN;
        acc.pvN += x.pvN * wN; acc.phN += x.phN * wN; acc.pcN += x.pcN * wN; acc.pkN += x.pkN * wN;
      });
      // explosion parts of a combined shot (direct hit + blast): the enemies around the target only take the blast
      const aoe = { D: 0, DT: 0, nI: 0, blast: 0, F: 0, dot: {}, napH: 0, pv: 0, ph: 0, pc: 0, pk: 0, pm: 0 };
      let Kaoe = 0;
      if (res.length > 1) res.forEach((r, ri) => {
        // v2.07 Exalted Blade waves: the enemies in the wave's strip take the wave only, at r.waveAoe of the target's wave hit
        if ((parts[ri].kind !== "radial" && !parts[ri].wave && !parts[ri].aoe) || r.K <= 1) return;
        const x = r.perF[f], sW = parts[ri].wave ? r.waveAoe || 0 : 1, wgt = weights[ri] * sW;
        Kaoe = Math.max(Kaoe, r.K);
        aoe.D += x.D * wgt; aoe.DT += x.DT * wgt; aoe.nI += x.nI * weights[ri]; aoe.blast += x.blast * wgt; aoe.F += (x.F || 0) * wgt; aoe.napH += (x.napH || 0) * wgt;
        for (const T in x.dot) aoe.dot[T] = (aoe.dot[T] || 0) + x.dot[T] * wgt;
        aoe.pv += x.pv * wgt; aoe.ph += x.ph * wgt; aoe.pc += x.pc * wgt; aoe.pk += x.pk * wgt; aoe.pm += (x.pm || 0) * wgt;
      });
      aoe.tf = aoe.D > 0 ? aoe.DT / aoe.D : 0;
      if (atk.primer) {
        const pr = perShot(weapon, atk.primer, mods, o, riven, atk).perF[f];
        const k = (atk.primerRate || 0.25) / Math.max(0.05, main.rate);
        acc.pv += pr.pv * k; acc.ph += pr.ph * k; acc.pc += pr.pc * k; acc.pk += pr.pk * k;
        if (primX) { const m = 1 / Math.max(0.05, main.rate); acc.pv += (primX.viral || 0) * m; acc.ph += (primX.heat || 0) * m; acc.pc += (primX.corr || 0) * m; acc.pk += (primX.cold || 0) * m; }
      }
      // o.shieldGate = false: no Corpus shield gate (its rule is from Update 27.2 and isn't repeated on the wiki's Shield page — the app checks the pick both ways)
      const base = { gate: f === "corpus" && o.shieldGate !== false ? (1 - GATE_PASS) * (1 - Math.min(1, Math.max(o.hs || 0, o.ext.weakFrac || 0))) : 0, field: !!o.napField, strip: o.ext.armorStrip || 0, r: main.rate, cc: main.cc, cd: main.cd, nc: main.nc || 0, corrMax: 10 + (o.ext.corrMax || 0), punctMax: main.punctMax || 0, stCap: o.stCap || 0, dt: o.dt, tmax: o.tmax, Tdur: main.Tdur, dotN: main.dotN,
        ogM: main.ogM || 1, frozenM: main.frozenM || 0, coldVuln: main.coldVuln || 0, sdv: main.sdv || 0 };
      const hitP = { D: acc.D, D0: acc.D0, tf: acc.D > 0 ? acc.DT / acc.D : 0, nI: acc.nI, blast: acc.blast, F: acc.F, dot: acc.dot, napH: acc.napH, pv: acc.pv, ph: acc.ph, pc: acc.pc, pk: acc.pk, pm: acc.pm, pp: acc.pp, aoeOnly: main && parts.every((q) => q.kind === "radial") };
      // v2.49 Melee Afflictions (wiki): "Enemies affected by Status Effects gain 6 additional stacks when they're knocked down or flung by melee
      // attacks"; bug list: "Lifted procs add 12 stacks instead of 6" (o.afflBug = false: 6). atk.knock = [Lifted, Knockdown / Ragdoll] per hit
      // (wiki Module:Stances). Each added stack: "Affliction Damage Hit = (sum of the average Modded Base Damage of each damaging status) ×
      // (1 + Faction)", tick = that × the type's multiplier × (1 + Faction) × (1 + Status Damage) × (1 + element, Toxin and Electricity only).
      // Bosses can't be knocked down; overguard blocks it (ttk).
      if (o.arcane === "melee_afflictions" && o.scenario !== "boss") {
        const af = { e: 0, n: {}, m: {}, k: {}, g: 1, fac: 1, grow: !!o.afflGrow };
        res.forEach((r, ri) => {
          const x = r.perF[f].aff, kn = parts[ri].knock, w = weights[ri], cr = parts[ri].kind === "tennokai" && r.critf > 0 && main.critf > 0 ? r.critf / main.critf : 1;
          if (kn) af.e += w * (kn[0] * (o.afflBug === false ? 6 : 12) + kn[1] * 6);
          if (!x) return; af.g = x.g; af.fac = x.fac;
          for (const T in x.n) { af.n[T] = (af.n[T] || 0) + w * x.n[T]; af.m[T] = (af.m[T] || 0) + w * cr * x.m[T]; if (af.k[T] == null) af.k[T] = x.k[T]; }
        });
        for (const T in af.n) af.m[T] /= af.n[T];
        if (af.e > 0) {
          const pb = (main.procs && main.procs.blast) || 0;
          if (pb > 0) {      // Blast stacks are added too: 0.3 × Affliction Damage × (1 + Faction) × (1 + Status Damage) each
            let sum = 0; for (const T in af.n) sum += (1 - Math.exp(-2 * af.n[T])) * af.m[T];
            af.b = af.e * (1 - Math.exp(-pb)); af.bD = af.b * 0.3 * sum * af.fac * af.fac * af.g;
          }
          hitP.aff = af;
        }
      }
      const nonP = { D: acc.Dnon, blast: 0, dot: acc.dotNon, pv: acc.pvN, ph: acc.phN, pc: acc.pcN, pk: acc.pkN };
      const hasNon = acc.Dnon > 0 || acc.pbN > 0 || Object.keys(acc.dotNon).some((T) => acc.dotNon[T] > 0);
      const period = 1 / Math.max(0.05, main.rate);
      // o.tAcq (v1.86): the re-aim time has no source (T_ACQ = 0.2 s is a guess) — the app checks the pick at both ends
      const tAcq = isMeleeKind(atk.kind) ? 0 : (o.tAcq != null ? o.tAcq : T_ACQ);
      const solve = (tgs) => {
        const tg = tgs.main;
        const shc = 1 - (o.ext.shieldCut || 0);
        // v1.99 Secondary Irradiate per target (game data: "On hitting enemies afflicted by 10 stacks of Radiation: Deal 180% of
        // the hit damage to enemies within 7m"): the k-th hit on a target carries (k − 1) shots' worth of Radiation procs
        // (Poisson, stacks last 12 s × status duration), and only the hits that find 10 stacks spread. Shots on the target =
        // until it dies without the spread (the spread goes to the others, not to it). Before: every hit spread at the
        // 12-second steady state, so a target that dies in one or two shots (Catchmoon at Lv150–400) still spread every time.
        const irrFit = (p) => {
          if (!(acc.irrF > 0)) return p;
          const pb = Object.assign({}, p, { D: p.D - acc.irrX, D0: p.D0 - acc.irrX0 });
          const t0 = ttk(pb), lam = acc.irrLam, win = 12 * (main.dur || 1) * main.rate;
          const n = isFinite(t0) ? 1 + Math.round(Math.max(0, t0) / period) : 400;
          const tl = (m) => { let pmf = Math.exp(-m), cdf = pmf; for (let k = 1; k < 10; k++) { pmf *= m / k; cdf += pmf; } return Math.max(0, 1 - cdf); };
          let sum = 0; const nn = Math.min(n, 400);
          for (let j = 1; j <= nn; j++) sum += tl(lam * Math.min(j - 1, win));
          if (n > nn) sum += (n - nn) * tl(lam * Math.min(nn, win));
          const u = lam > 0 ? sum / n : 0;
          return Object.assign({}, pb, { D: pb.D + u * acc.irrF, D0: pb.D0 + u * acc.irrF0 });
        };
        const pMain = irrFit(Object.assign({}, base, hitP, { hp: tg.hp, sh: tg.sh * shc, ar0: tg.ar, og: tg.og || 0 }));
        const tHit = ttk(pMain);
        let tHeavy = tHit, pHeavy = pMain;
        if (tgs.heavy) { pHeavy = irrFit(Object.assign({}, base, hitP, { hp: tgs.heavy.hp, sh: tgs.heavy.sh * shc, ar0: tgs.heavy.ar })); tHeavy = ttk(pHeavy); }
        const tEx = tgs.ex ? ttk(irrFit(Object.assign({}, base, hitP, { hp: tgs.ex.hp, sh: tgs.ex.sh * shc, ar0: tgs.ex.ar, og: tgs.ex.og }))) : 0;
        let tNon = Infinity, tNonH = Infinity;
        // what the enemies the shot doesn't strike keep taking while one is being hit (Melee Influence spread, Blast 10-stack
        // detonations); Melee Influence (wiki): "Hits that one-hit-kill enemies cannot trigger nor benefit" — of the hits a target
        // takes, only the ones before the killing blow spread (none when it dies to the first)
        const pblM = (main.procs && main.procs.blast) || 0, unitB = pblM > 0 && acc.blast > 0 ? acc.blast / pblM : 0;
        const tail10 = (m) => { let pmf = Math.exp(-m), cdf = pmf; for (let k = 1; k < 10; k++) { pmf *= m / k; cdf += pmf; } return Math.max(0, 1 - cdf); };
        const n5c = Math.min(main.N - 1, (o.density || 0) * Math.PI * 25);
        // v1.84 (independent review 2026-11-06): which hits kill outright is decided hit by hit, not by the average hit.
        // ① crit tier: at 176% crit chance 24% of hits are tier 1 and 76% tier 2 — the average (1 + cc(cd − 1)) can one-shot
        //    while the tier-1 hits don't, and those keep spreading. The share of hits before the kill is averaged over the two tiers.
        // ② swings pooled with Tennokai heavies: the pooled average hit carries the 12x Tennokai damage (about 10x a swing), so it
        //    one-shot everything and Melee Influence never spread — while the swings themselves (most of the hits) don't kill and
        //    do spread. Each part (swing, Tennokai) now gets its own lethality, weighted by its share of the spread it carries.
        // ③ (second review) a target's hits come whole: a kill after 1.1 hit periods took 2 more hits, 2 of 3 spread — the
        //    continuous t·r/(1 + t·r) gave 0.52 and made a stronger hit look worse (scaling all damage x2 lowered the score)
        const nlOf = (t) => { const n = Math.min(1e6, Math.ceil(Math.max(0, t * main.rate) - 1e-9)); return n / (1 + n); };
        const nlTier = (pT, tAvg) => {
          const cc = pT ? pT.cc || 0 : 0, lo = Math.floor(cc), fr = cc - lo;
          if (!pT || fr < 1e-6 || !(pT.cd > 1)) return nlOf(tAvg);
          return (1 - fr) * nlOf(ttk(Object.assign({}, pT, { cc: lo }))) + fr * nlOf(ttk(Object.assign({}, pT, { cc: lo + 1 })));
        };
        const pooledT = res.length > 1 && parts.some((q) => q.kind === "tennokai");
        const nlParts = (tgx, shcx) => {
          let num = 0, den = 0, numW = 0, denW = 0;
          res.forEach((r, ri) => {
            const x = r.perF[f], wgt = weights[ri];
            const pI = Object.assign({}, base, { cc: r.cc != null ? r.cc : base.cc, cd: r.cd != null ? r.cd : base.cd, nc: r.nc != null ? r.nc : base.nc, D: x.D, D0: x.D0 != null ? x.D0 : x.D, tf: x.D > 0 ? x.DT / x.D : 0, nI: x.nI, blast: x.blast, F: x.F || 0, dot: x.dot, napH: x.napH || 0, pv: x.pv, ph: x.ph, pc: x.pc, pk: x.pk, pm: x.pm || 0, pp: x.pp || 0,
              hp: tgx.hp, sh: tgx.sh * shcx, ar0: tgx.ar, og: tgx.og || 0 });
            const nlI = nlTier(pI, ttk(pI)), carry = wgt * ((x.Dnon || 0) + (x.pbN || 0) * 1e3);
            num += carry * nlI; den += carry; numW += wgt * nlI; denW += wgt;
          });
          return den > 0 ? num / den : numW / Math.max(1e-12, denW);
        };
        const nonOf = (tKill, extraD, pT, tgx) => {
          const nl = pooledT && tgx ? nlParts(tgx, shc) : nlTier(pT, tKill), sc_ = (x) => x * nl;
          // Blast stacks spread by Melee Influence: fuse damage on each enemy, and the 10-stack detonations of its neighbours
          const lamN = acc.pbN * nl * main.rate;
          const detN = lamN > 0 ? (lamN / 10) * tail10(1.5 * lamN) : 0;
          const Dn = (hasNon ? nonP.D * nl : 0) + extraD + (detN > 0 ? detN * n5c * unitB * 100 / Math.max(0.05, main.rate) : 0);
          return { vNow: 1, D: Dn, tf: hasNon && Dn > 0 ? acc.DnonT * nl / Dn : 0, blast: unitB * acc.pbN * nl, dot: hasNon ? Object.fromEntries(Object.entries(nonP.dot).map(([T, v]) => [T, sc_(v)])) : {},
            pv: hasNon ? sc_(nonP.pv) : 0, ph: hasNon ? sc_(nonP.ph) : 0, pc: hasNon ? sc_(nonP.pc) : 0, pk: hasNon ? sc_(nonP.pk) : 0 };
        };
        let kps, clear, Keff = main.K, ammoK = 1;
        // combined shot with punch through: enemies behind the first one take the direct hit only — the blast goes off on
        // the first enemy (wiki, Burston Prime Incarnon radial attack)
        if (res.length > 1 && parts[0].kind === "gun" && parts.some((p) => p.kind === "radial") && main.K > 1) {
          const d0 = res[0].perF[f], w0 = weights[0];
          const dirP = Object.assign({}, base, { D: d0.D * w0, tf: d0.D > 0 ? d0.DT / d0.D : 0, nI: d0.nI * w0, blast: d0.blast * w0, F: (d0.F || 0) * w0, dot: Object.fromEntries(Object.entries(d0.dot).map(([T, v]) => [T, v * w0])),
            pv: d0.pv * w0, ph: d0.ph * w0, pc: d0.pc * w0, pk: d0.pk * w0, pm: (d0.pm || 0) * w0, hp: tg.hp, sh: tg.sh * shc, ar0: tg.ar });
          Keff = 1 + (main.K - 1) * Math.min(1, Math.max(tHit, period) / Math.max(ttk(dirP), period));
        }
        // chains / ricochets: from every enemy the shot hits directly, the j-th jump lands on another enemy at f^j of the damage
        // (statuses roll as usual). A bystander counts as killed in the same engagement in the share of the time it needs at
        // that damage (the same rule as blast bystanders below); every jump needs another enemy in the pack.
        if (main.chain && o.scenario === "crowd") {
          const ch = main.chain;
          let add = 0;
          for (let j = 1; j <= ch.n; j++) {
            const fj = ch.flat ? ch.f : Math.pow(ch.f, j);   // "flat": every jump at f of the main beam (Kuva Nukor, Tenet Cycron)
            let tj = tHit;
            if (fj < 0.999) {
              const q = Object.assign({}, pMain, { D: pMain.D * fj, blast: (pMain.blast || 0) * fj, F: (pMain.F || 0) * fj, napH: (pMain.napH || 0) * fj,
                dot: Object.fromEntries(Object.entries(pMain.dot || {}).map(([T, v]) => [T, v * fj])) });
              tj = ttk(q);
            }
            add += (ch.p == null ? 1 : ch.p) * Math.min(1, Math.max(tHit, period) / Math.max(tj, period));
          }
          Keff = Math.min(main.N, Keff * (1 + add));
        }
        if (main.tendN > 0 && o.scenario === "crowd") Keff = Math.min(main.N, Keff + main.tendN);   // v2.42 Ocucor: each tendril strikes one more enemy with the full beam
        // Blast status (wiki "Blast Damage"): an enemy that dies with Blast stacks — or from a killing blow that procs Blast —
        // explodes for up to 300% of the hit's base damage in 5 m. Each kill then takes a share of its neighbours with it.
        // Wiki "Blast Damage": "Upon reaching 10 blast stacks OR when an enemy afflicted with any amount of blast stacks dies, all
        // current stacks instantly detonate in a single 5m AoE explosion. The explosion deals 300% base damage per stack (10x of
        // single target damage) in a single damage instance. The detonating enemy only receives the single target damage";
        // "The 5m AoE damage has no falloff"; crit multipliers apply ("summing up the total damage from each individual blast
        // stack"). Stacks alive at death = procs of the last 1.5 s fuse, at most 10. Faction damage twice: in the per-proc unit.
        const pbl = ((main.procs && main.procs.blast) || 0) + (hitP.aff && hitP.aff.b || 0);
        let aoeBl = 0;
        if (o.scenario === "crowd" && pbl > 0 && acc.blast > 0) {
          const unit = (acc.blast + (hitP.aff && hitP.aff.bD || 0)) / pbl;
          const shots = 1 + tHit * main.rate;
          // The Blast procs of the killing shot itself go off too: "Killing blows that inflict at least 1 Blast proc will still activate the full
          // 5 meter, 300% damage explosion, even if the enemy had no blast stacks on them before" (wiki Blast Damage, read 2026-12-25; v2.18 had
          // it as an unconfirmed reading). o.blastKillShot = false keeps the old lower bound: only procs from earlier shots count.
          const ks = o.blastKillShot === false ? 0 : 1;
          // v2.45: "killing blows" = one hit. When a single trigger pull kills, the pellets landing after the lethal one strike a corpse, so only
          // the procs of the pellets up to it are there at death: kf = the smallest share k/P of the shot that already kills (P = projectiles per
          // pull; a beam is one tick). Before, all of them counted and Blast builds of multi-pellet one-shot weapons looked too strong (Laetum
          // 1200% + Blast: crowd x1.40, now x1.14). o.blastPellet = false: the old reading.
          let kf = 1;
          if (ks && !(tHit > 1e-9) && o.blastPellet !== false) {
            const P = Math.ceil((res[0].perF[f].nI || 1) - 1e-9);
            for (let k = 1; k < P; k++) {
              const u = k / P, q = Object.assign({}, pMain, { D: pMain.D * u, D0: pMain.D0 != null ? pMain.D0 * u : pMain.D0, nI: Math.max(1, (pMain.nI || 1) * u), tmax: 1e-6 });
              if (!(ttk(q) > 1e-9)) { kf = u; break; }
            }
          }
          const pblK = pbl * kf;
          const onDeath = 1 - Math.exp(-pblK * Math.max(ks, tHit * main.rate));
          const nSt = Math.max(ks || 1e-9, Math.min(10, pblK * Math.min(shots - (ks ? 0 : 1), 1.5 * main.rate)));
          const dealt = ttk(Object.assign({}, base, { D: unit * 10 * nSt, blast: 0, F: 0, dot: {}, pv: 0, ph: 0, pc: 0, pk: 0, pm: 0, r: 0, hp: tg.hp, sh: tg.sh * shc, ar0: tg.ar }), o.dt);
          const n5 = Math.min(main.N - 1, (o.density || 0) * Math.PI * 25);
          Keff = Math.min(main.N, Keff * (1 + onDeath * n5 * Math.min(1, dealt / Math.max(1, tg.hp))));
          // 10-stack detonations: an enemy taking λ Blast procs a second reaches 10 inside one 1.5 s fuse with the Poisson
          // chance P(X ≥ 10 | 1.5λ) and then goes off every 10 procs; each one hits the others within 5 m. Every enemy the
          // shot strikes (direct hits and chain jumps — each rolls its own status) is such a source.
          const lam = pbl * main.rate, m = lam * Math.min(1.5, Math.max(0, tHit));   // v1.80: a struck enemy only builds stacks while it lives (one-shot = none)
          let pmf = Math.exp(-m), cdf = pmf; for (let k = 1; k < 10; k++) { pmf *= m / k; cdf += pmf; }
          const det = (lam / 10) * Math.max(0, 1 - cdf);
          const chainN = main.chain ? main.chain.n * (main.chain.p == null ? 1 : main.chain.p) : 0;
          const sources = Math.min(main.N, main.K * (1 + chainN) + (main.tendN || 0));
          const near = Math.min(1, n5 / Math.max(1, main.N - 1));
          aoeBl = sources * det * near * unit * 10 * 10 / Math.max(0.05, main.rate);     // 10 stacks x 300% each, per shot, onto each enemy not struck
        }
        if (o.scenario === "crowd" && main.N > main.K && (hasNon || aoeBl > 0)) {
          const q = nonOf(tHit, aoeBl, pMain, tg);
          if (q.D > 0 || q.blast > 0 || Object.keys(q.dot).length) tNon = ttk(Object.assign({}, base, q, { hp: tg.hp, sh: tg.sh, ar0: tg.ar }));
          // engaging the heavy first: its many non-lethal hits keep spreading / detonating onto the pack the whole time
          if (tgs.heavy) { const qh = nonOf(tHeavy, aoeBl, pHeavy, tgs.heavy); if (qh.D > 0 || qh.blast > 0 || Object.keys(qh.dot).length) tNonH = ttk(Object.assign({}, base, qh, { hp: tg.hp, sh: tg.sh, ar0: tg.ar })); }
        }
        if (o.scenario === "crowd") {
          // bystanders in the blast die together with the target when the blast alone kills them about as fast
          if (Kaoe > 1) {
            const tA = ttk(Object.assign({}, base, aoe, { hp: tg.hp, sh: tg.sh * shc, ar0: tg.ar }));
            Keff = Math.max(Keff, 1 + (Kaoe - 1) * Math.min(1, Math.max(tHit, period) / Math.max(tA, period)));
          }
          // one engagement = keep firing until that target (and the ones lined up behind it) will die, then re-aim (guns).
          // The heavy mixed in is one of the engagements. Past one-shot kills more fire rate stops paying off.
          // (the first shot goes off as soon as the crosshair is on it, so a one-shot kill costs only the re-aim time,
          // unless the weapon's own fire interval is longer than that)
          // v1.87: the next target's first shot comes max(fire interval, re-aim) after the shot that killed (t, whole shots since
          // v1.87) — before: max(interval, re-aim + t), which let a 2-shot kill at 5 shots/s with no re-aim count as one interval
          const eng = (t) => t + Math.max(period, tAcq);
          const nL = main.N - (tgs.heavy ? 1 : 0) - (tgs.ex ? 1 : 0);
          const extra = (tgs.heavy ? eng(tHeavy) : 0) + (tgs.ex ? eng(tEx) : 0);   // the heavy and the Eximus are engagements of their own
          const sweep = (nL / Keff) * eng(tHit) + extra;
          const spread = isFinite(tNon) && tNon < 40 ? Math.max(tHit, tNon) + extra : Infinity;
          let lights = Math.min(sweep, spread);
          clear = lights;
          if (kx) {
            // kill explosions (Acid Shells: 450 + 45% max health in 10 m). Hotfix 44.1.3: enemies killed by the explosion don't
            // explode again, so each kill only takes that share of health off the enemies around it (no chain through the pack)
            const n10 = Math.min(main.N - 1, (o.density || 0) * Math.PI * kx.r * kx.r);
            const frac = Math.min(1, kx.pct + kx.flat / Math.max(1, tg.hp));
            const k2 = Math.min(main.N, Keff * (1 + n10 * frac));
            lights = Math.min(lights, (nL / k2) * eng(tHit) + extra);
            // the heavy mixed in also takes the explosions of the enemies killed near it
            let tExp = Infinity;
            if (tgs.heavy) {
              const fh = Math.min(1, kx.pct + kx.flat / Math.max(1, tgs.heavy.hp));
              const nearRate = (k2 / period) * n10 / Math.max(1, main.N - 1);
              tExp = tHit + Math.ceil(1 / fh) / Math.max(1e-6, nearRate);
            }
            clear = tgs.heavy ? Math.min(lights, (nL / k2) * eng(tHit) + eng(Math.min(tHeavy, tExp)) + (tgs.ex ? eng(tEx) : 0)) : lights;
          }
          if (acc.kf > 0 && main.kfR) {
            const nF = Math.min(main.N - 1, (o.density || 0) * Math.PI * main.kfR * main.kfR);
            const dealtF = ttk(Object.assign({}, base, { D: acc.kf, tf: 1, blast: 0, F: 0, dot: {}, pv: 0, ph: 0, pc: 0, pk: 0, pm: 0, r: 0, cc: 0, nc: 0, hp: tg.hp, sh: tg.sh * shc, ar0: tg.ar }), o.dt);
            const fracF = Math.min(1, dealtF / Math.max(1, tg.hp));
            const k3 = Math.min(main.N, Keff * (1 + nF * fracF));
            clear = Math.min(clear, (nL / k3) * eng(tHit) + extra);
          }
          // heavy first: while it is being hit the pack takes the spread; whatever is left of the pack is swept afterwards
          if (tgs.heavy && isFinite(tNonH) && tNonH < 40) {
            const left = tNonH > 1e-9 ? Math.max(0, 1 - tHeavy / tNonH) : 0;
            clear = Math.min(clear, eng(tHeavy) + (tgs.ex ? eng(tEx) : 0) + (lights - extra) * left);
          }
          // v2.06 an attack that strikes Keff enemies at once (blast radius, glaive explosion, swing, punch through) strikes the
          // pack around the heavy / the Eximus too while it is being worked on: those (Keff − 1) enemies take the same hits and
          // die with it when they need no longer than it does (the bystander rule above). Before, the heavy and the Eximus were
          // separate engagements and the lights were swept again afterwards — an explosion that covers the whole pack (Xoris
          // 9 m + Volatile Quick Return 3 m = 12 enemies) counted 0.8 extra throws on top of the heavy's, so the +3 m scored
          // −22% while every read Xoris/Glaive Prime build runs it (batch 15).
          if (tgs.heavy || tgs.ex) {
            const anchor = tgs.heavy ? tHeavy : tEx;
            const others = Math.max(0, Math.min(main.N - 1, Keff - 1)), share = others / Math.max(1, main.N - 1);
            const with_ = (t) => Math.min(1, Math.max(anchor, period) / Math.max(t, period));
            const lightsLeft = nL * (1 - share * with_(tHit));
            const exLeft = tgs.heavy && tgs.ex ? 1 - share * with_(tEx) : 0;
            const clr2 = eng(anchor) + exLeft * eng(tEx) + (lightsLeft / Keff) * eng(tHit);
            if (!o.noAoeAnchor) clear = Math.min(clear, clr2);
          }
          kps = main.N / Math.max(period, clear);
          // ammo in a long fight (players: "탄약이 부족해서 탄창·탄약 효율을 챙긴다"): rounds a wave costs vs rounds its kills drop.
          // Wiki "Ammo": solo, "Chance to drop Primary or Secondary Ammo" 45% per kill (taken as 22.5% each — the page gives
          // one chance for the pair), "Eximus are guaranteed to drop either a Primary or Secondary Ammo, each having the same
          // chance"; a pickup gives the weapon's AmmoPickup (wiki weapon data). Steady state: when a wave costs more than it
          // drops, the kill rate falls to what the drops can pay for (the starting reserve only delays that).
          ammoK = 1;
          if (o.ammoLimit !== false && main.ammo && main.ammo.pickup > 0 && !main.ammo.resupply && !main.inc) {
            const perShotR = main.ammo.use / Math.max(1e-6, main.rate);
            const shotsAt = (t) => 1 + Math.max(0, t) * main.rate;
            const lightShots = Math.min((nL / Keff) * shotsAt(tHit), Math.max(1, lights - extra) * main.rate);
            const shots = lightShots + (tgs.heavy ? shotsAt(tHeavy) : 0) + (tgs.ex ? shotsAt(tEx) : 0);
            const nEx = tgs.ex ? 1 : 0;
            const income = main.ammo.pickup * (1 + (main.ammo.conv || 0)) * ((main.N - nEx) * 0.225 + nEx * 0.5);
            const cost = shots * perShotR;
            if (cost > income) { ammoK = income / cost; kps *= ammoK; }
          }
        } else { clear = Math.max(period, tHit); kps = 1 / clear; }
        return { ttk: tHit, ttkHeavy: tHeavy, ttkEx: tgs.ex ? tEx : null, ttkNon: tNon, kps, clear, ammoK, target: tg, targetHeavy: tgs.heavy || null, Keff,
          one: o._fast ? null : oneHit(pMain), oneHeavy: o._fast ? null : tgs.heavy ? oneHit(pHeavy) : oneHit(pMain) };
      };
      // the hardest enemy of the scenario at any level (crowd: the heavy mixed in; single: heavy with overguard if set; boss)
      const hardAt = (lv) => {
        const tier = o.scenario === "boss" ? "boss" : "heavy";
        const tg = enemyStats(f, tier, lv, o.steel);
        const shc = 1 - (o.ext.shieldCut || 0);
        return Object.assign({}, base, hitP, { hp: tg.hp, sh: tg.sh * shc, ar0: tg.ar, og: o.og ? overguardAt(lv) : 0 });
      };
      const lo = solve(targets.lo[f]), hi = solve(targets.hi[f]), top = targets.top ? solve(targets.top[f]) : hi;
      // highest level where the first attack alone still kills that enemy (its own procs land after its damage)
      let oneLv = 0;
      if (!o._fast && oneHit(hardAt(1))) {   // o._fast (search): only the score is read
        let a = 1, b = 9999;
        if (oneHit(hardAt(b))) oneLv = b;
        else { while (b - a > 1) { const m = (a + b) >> 1; if (oneHit(hardAt(m))) a = m; else b = m; } oneLv = a; }
      }
      const disp = res.reduce((s, r) => { const x = r.perF[f]; s.direct += x.dispDirect; s.dot += x.dispDot; s.blast += x.dispBlast; for (const T in x.dispDotBy) s.dotBy[T] = (s.dotBy[T] || 0) + x.dispDotBy[T]; return s; }, { direct: 0, dot: 0, blast: 0, dotBy: {} });
      perF[f] = Object.assign({}, lo, { hi, top, oneLv, period, kps: Math.cbrt(lo.kps * hi.kps * top.kps), kpsLo: lo.kps, direct: disp.direct, dot: disp.dot, blast: disp.blast, dotBy: disp.dotBy, perShot: disp.direct + disp.dot + disp.blast });
    }
    const vals = o.factions.map((f) => perF[f].kps);
    let score = o.metric === "min" ? Math.min(...vals) : Math.exp(vals.reduce((s, x) => s + Math.log(Math.max(x, 1e-9)), 0) / vals.length);
    if (main.conceptD > 0 && o.conceptPenalty !== false) score *= Math.pow(0.01, main.conceptD);   // outside the element concept: ranks below builds inside it
    // v2.29 o.tMagMin: a build whose magazine empties faster than the player can handle ranks below every playable one
    // (o.handPenalty: false keeps the plain score and only flags it — analysis scripts filter on handOver themselves)
    if (main.handOver && o.handPenalty !== false) score *= 1e-3;
    return Object.assign({}, main, { score, perF, kills, tenno: tn, parts: res.map((x, i) => ({ kind: parts[i].kind, radius: parts[i].radius || 0, share: x.share, bounce: !!parts[i].bounceOnly })) });
  }

  // distance falloff [start, end, reduction]: crowd = enemies spread 2–20 m (area-weighted), single target at 15 m
  function distFall(fo, o) {
    if (!fo) return 1;
    const [s0, e0, red] = fo;
    const at = (d) => d <= s0 ? 1 : d >= e0 ? 1 - red : 1 - red * (d - s0) / Math.max(1e-6, e0 - s0);
    if (o.scenario !== "crowd") return at(o.dist || 15);
    let num = 0, den = 0;
    for (let d = 2.25; d < 20; d += 0.5) { num += at(d) * d; den += d; }
    return num / den;
  }
  // minimum arming distance (wiki Acceltra "will not explode if they make contact with objects or enemies within that range",
  // Tonkor 7.5 m): share of shots whose target is far enough to explode — crowd = the same 2–20 m area-weighted spread as
  // distFall, single target at o.dist (15 m). The direct hit still lands; only the explosion part is scaled.
  function armFrac(arm, o) {
    if (!arm) return 1;
    if (o.scenario !== "crowd") return (o.dist || 15) >= arm ? 1 : 0;
    let num = 0, den = 0;
    for (let d = 2.25; d < 20; d += 0.5) { num += (d >= arm ? 1 : 0) * d; den += d; }
    return num / den;
  }
  // Secondary Enervate: +10% crit chance per hit, resets after 6 big crits — average crit chance over one cycle
  function enervateCC(cc0) {
    let cc = cc0, big = 0, sum = 0, n = 0;
    while (big < 6 && n < 400) { sum += cc; n++; big += Math.max(0, Math.min(1, cc - 1)); cc += 0.1; }
    return sum / Math.max(1, n);
  }
  // share of the hits of one Enervate cycle that are not critical (the first hits of every cycle, while the chance is below 100%)
  function enervateNonCrit(cc0) {
    let cc = cc0, big = 0, sum = 0, n = 0;
    while (big < 6 && n < 400) { sum += Math.max(0, 1 - cc); n++; big += Math.max(0, Math.min(1, cc - 1)); cc += 0.1; }
    return sum / Math.max(1, n);
  }
  // Overwhelming Attrition (wiki Laetum): one stack per qualifying hit (up to max), "When the buff times out, one stack is lost and
  // the buff duration resets" — time-average of the stacks while firing, qualifying hits arriving at lam per second.
  // States 0..max; from a middle state the next event is a hit (chance p = 1 − e^(−lam·dur), then one more stack) or the timeout
  // (one stack fewer); at max a hit only restarts the timer, so the stack is lost when a gap of dur seconds turns up.
  function attritionStacks(lam, max, dur) {
    if (!(lam > 0) || !(max > 0)) return 0;
    const x = lam * dur; if (x > 30) return max;
    const p = 1 - Math.exp(-x), hold = p / lam, top = (Math.exp(x) - 1) / lam;
    // embedded chain: 0 → 1; s → s + 1 (p) / s − 1 (1 − p); max → max − 1. Unnormalised stationary weights by detailed balance:
    const pi = [1 - p]; pi[1] = 1; for (let k = 2; k < max; k++) pi[k] = pi[k - 1] * p / (1 - p + 1e-12);
    pi[max] = max > 1 ? pi[max - 1] * p : 1;
    if (max === 1) { pi[0] = 1; pi[1] = 1; }
    let tw = 0, sw = 0;
    for (let k = 0; k <= max; k++) { const t = k === 0 ? 1 / lam : k === max ? top : hold; tw += pi[k] * t; sw += pi[k] * t * k; }
    return tw > 0 ? sw / tw : 0;
  }
  const isMeleeKind = (k) => k === "melee" || k === "heavy" || k === "glaive" || k === "tennokai";
  // uptime of an on-trigger buff: chance at least one trigger happened within the last t seconds
  const uptime = (lambda, t) => 1 - Math.exp(-Math.max(0, lambda) * t);
  function typeOk(def, weapon) {
    if (def.types && !def.types.includes(weapon.type)) return false;
    if (def.notTypes && def.notTypes.includes(weapon.type)) return false;
    return true;
  }

  // per-shot parameters for one attack part (before enemy state), using the best element layout by steady-state damage
  function perShot(weapon, atk, mods, o, riven, parentAtk) {
    const kills = o.scenario === "boss" ? false : o.kills;
    const oo = Object.assign({}, o, { kills });
    const a = aggregate(mods, oo, riven);
    // Incarnon evolution perks that act like a mod (fire rate, reload, direct damage per status type…) ride on the attack
    if (atk.evoEff) applyEff(a, atk.evoEff);
    // conditional perks whose condition the calculator can check (armor, max energy, channeled ability, kills, crowd …);
    // "on punch-through hit" needs punch through and more than one enemy in line
    if (atk.evoCond) for (const c of atk.evoCond) {
      const on = c.when === "ptHit" ? o.scenario === "crowd" && (a.pt + (atk.pt || 0)) > 0 : condActive(c.when, oo);
      if (on) applyEff(a, c.eff);
    }
    // Devouring/Devastating Attrition (wiki Laetum/Felarx): "50% chance to deal +2000% damage on non-critical hits" —
    // v1.61 switched it off for bosses citing "Bosses ignore this perk." — that sentence is not on the wiki Laetum or Felarx page
    // (read 2026-11-17, v2.18). Off stays the cautious default (a non-crit build that really is ignored would be useless on a
    // boss); o.ncBoss = true applies it, and the app shows both.
    if (o.scenario === "boss" && !o.ncBoss) a.nc = 0;
    a.pt += atk.pt || 0;                 // innate punch through of the attack (wiki), e.g. Phenmor Incarnon Form 3 m
    const sp = atk.evoSp || {};          // perks that read the weapon's own final stats (Prelude of Might, Wiseman's Regard …)
    const ext = o.ext || {};
    // ability elements (Electric Shield, Toxic Lash, Xata's Whisper, Nourish) stay separate — they never combine.
    // "*mod" keys (Violet shard electricity) behave like an elemental mod: added to a mod of that element, else after the mods.
    const tail = [], abilEl = {};
    if (ext.elem) for (const k in ext.elem) {
      if (k.endsWith("mod")) { const p = k.slice(0, -3); if (a.elem[p] > 0 && !ext.shardLast) a.elem[p] += ext.elem[k]; else tail.push([p, ext.elem[k]]); }
      else if (k in a.extra) { a.extra[k] += ext.elem[k]; const tt = k.slice(0, -1) === "voi" ? "void" : k.slice(0, -1); abilEl[tt] = (abilEl[tt] || 0) + ext.elem[k]; }
    }
    const arc = o.arcane ? (root.WF_ARCANES || {})[o.arcane] : null;
    if (arc) {
      if (arc.eff) applyEff(a, arc.eff);
      if (arc.cond) for (const c of arc.cond) { const f = condScale(c, oo); if (f > 0) applyEff(a, c.eff, f); }
    }
    const chainA = atk.chain && !(atk.chain.noPt && a.pt > 0) ? atk.chain : null;   // v2.43 Noctua: any punch through stops the page fragments
    if (atk.scanSc && o.scanned !== false) a.sc += atk.scanSc;                       // v2.43 Noctua: +50% status chance on scanned enemies, additive with mods
    const tdF = atk.tendril ? (o._td ? o._td.f : 0) * atk.tendril.n : 0;      // v2.42 active Ocucor tendrils (average)
    if (tdF > 0 && a.surge > 0) { a.cc += a.surge * tdF; a.sc += a.surge * tdF; }
    if (arc && arc.energyMs) a.ms += Math.min(3.5, arc.energyMs * (o.maxEnergy || 300) / 100);
    if (arc && arc.bulwark) a.dmg += Math.min(5, Math.max(0, ((o.armor || 0) - 1000) * 0.01));
    // Melee Retaliation: +30% melee damage per 200 current shields (max 2,800 → +420%). No shield input → assume full.
    if (arc && arc.retaliation) a.dmg += 0.3 * Math.floor(Math.min(2800, o.shield > 0 ? o.shield : 2800) / 200);
    if (o.mercy && weapon.mercyBuff) { a.dmg += 1; a.ms += 1; }
    if (weapon.type === "Bow" && a.frBow) a.fr += a.frBow;
    // exalted weapons (wiki ability pages): Ability Strength multiplies the base damage ("base"), or adds an innate
    // damage bonus (Regulators: +150% x Strength), or a multiplier additive with Serration (Neutralizer/Lizzie: 1.25x x Strength)
    let exS = 1, exChain = 1;
    const ex = weapon.exalted;
    if (ex) {
      const S = o.exStr || 1;
      if (ex.mode === "base") {
        exS = S;
        // v2.43 Noctua (wiki): Galvanized Shot's kill bonus is worked out on a fixed base damage, not on the Ability Strength one
        if (atk.gcoBase) a.gco *= atk.gcoBase / Math.max(1, Object.values(atk.dmg).reduce((x, y) => x + y, 0) * S);
      }
      else if (ex.mode === "bonus") a.dmg += (ex.k || 1.5) * S;
      else if (ex.mode === "mult") a.dmg += (ex.k || 1.25) * S - 1;
      if (ex.chain) exChain = 1 + ex.chain;                  // Peacemaker: +150% once a 20-shot chain is going (sustained fire)
      if (ex.passive) { a.dmg += ex.passive.dmg || 0; a.fr += ex.passive.fr || 0; }   // Excalibur passive
    }
    // sniper scope while aiming: bonus of the highest zoom level, additive with the matching mods (wiki weapon data)
    if (o.aim && weapon.zoom) {
      const z = weapon.zoom;
      a.cd += z.cd || 0; a.ccFlat += z.ccFlat || 0; a.dmg += z.dmg || 0;
      if (z.hs) a.hsMult += (atk.hsMult || 2) * z.hs;
    }
    if (ext.reloadAdd) a.reload += ext.reloadAdd;
    if (ext.phoenix) a.phoenix = ext.phoenix;
    // magazine-based mods: Clip Delegation (+X per trigger pull landed in the last magazine, capped) and
    // Repeater Clip (fire rate for 9 s after a reload while aiming: full uptime if the magazine empties within it)
    // Ammo Efficiency: that share of shots uses no ammo (cap 75%, Hotfix 44.1.3: "only 1 in 4 shots will consume ammo"),
    // so a magazine lasts 1/(1 - eff) times as many shots and the weapon reloads that much less often
    // Perigale "Gale Force" (wiki Perigale): "Landing 4 headshots in a burst or a headshot kill grants the "Gale Force" buff,
    // granting Infinite Ammo. The buff lasts 4 seconds and can be refreshed on subsequent chained headshots"; "Multishot …
    // and Punch Through hitting multiple heads all count as separate headshot hits". Only with real headshots (o.hs, not
    // Sonar weak points). Triggers = bursts with ≥4 headshot hits (binomial, hits = burst shots × multishot, each a headshot
    // with chance o.hs); headshot kills are left out (lower bound). Share of shots fired under the buff ≈ 1 − e^(−rate × 4 s);
    // those shots use no ammo (no magazine, no reserve), so reloads come 1/(1 − g) times less often.
    let galeG = 0;
    if (weapon.galeForce && !isMeleeKind(atk.kind) && (o.hs || 0) > 0) {
      const gf = weapon.galeForce, p = Math.min(1, o.hs), bn = atk.burst ? atk.burst[0] : 1;
      const hitsB = bn * (atk.pellets || 1) * Math.max(0, 1 + a.ms + (ext.msAdd || 0));
      const atLeast = (n) => { let q = 0, c = 1; for (let k = 0; k <= n; k++) { if (k >= gf.hits) q += c * Math.pow(p, k) * Math.pow(1 - p, n - k); c = c * (n - k) / (k + 1); } return q; };
      const nf = Math.floor(hitsB), w = hitsB - nf, pB = (1 - w) * atLeast(nf) + w * atLeast(nf + 1);
      const bursts = (atk.fr || 1) * Math.max(0.05, 1 + a.fr + a.frneg + (ext.frAdd || 0)) / bn;
      galeG = Math.min(0.99, 1 - Math.exp(-bursts * pB * gf.dur));
    }
    // v2.11 Magnus Prime / Akmagnus Prime "Chamber Cascade" (wiki): "Landing a successful hit (including from Multishot) or
    // inflicting Status damage … has a 4% chance to grant the "Chamber Cascade" buff, granting Infinite Ammo for 4 seconds and can
    // be refreshed on subsequent shots". Triggers = hits/s (shots × pellets × multishot) × 4%; status-damage triggers left out
    // (lower bound). Share of shots under the buff ≈ 1 − e^(−rate × 4 s), like Gale Force; those shots use no ammo.
    if (weapon.chamberCascade && !isMeleeKind(atk.kind)) {
      const cc0 = weapon.chamberCascade;
      const hitsS = (atk.fr || 1) * Math.max(0.05, 1 + a.fr + a.frneg + (ext.frAdd || 0)) * (atk.pellets || 1) * Math.max(0, 1 + a.ms + (ext.msAdd || 0));
      const g2 = 1 - Math.exp(-hitsS * cc0.p * cc0.dur);
      galeG = Math.min(0.99, 1 - (1 - galeG) * (1 - g2));
    }
    // v2.35 Shotgun Chipflip (src/mods.js): the share of time each 5 s buff is up. Pellets per shot = pellets × multishot (whole number:
    // the two neighbours, weighted); each lands on a weak point with chance o.hs. A shot with ≥ 3 body hits starts/refreshes the crit
    // damage buff, ≥ 3 weak point hits the crit chance buff. Both add to the mod bonuses.
    if (arc && arc.chip && !isMeleeKind(atk.kind)) {
      const cf = arc.chip, pel = ((parentAtk || atk).pellets || atk.pellets || 1) * Math.max(0, 1 + a.ms + (ext.msAdd || 0)), hsP = Math.min(1, Math.max(0, o.hs || 0));
      const atLeast = (n, q) => { if (q >= 1) return n >= cf.n ? 1 : 0; let r = 0, c = 1; for (let k = 0; k <= n; k++) { if (k >= cf.n) r += c * Math.pow(q, k) * Math.pow(1 - q, n - k); c = c * (n - k) / (k + 1); } return r; };
      const lo = Math.floor(pel + 1e-9), w = pel - lo, chance = (q) => q > 0 ? (1 - w) * atLeast(lo, q) + w * atLeast(lo + 1, q) : 0;
      const shots = (atk.fr || 1) * Math.max(0.05, 1 + a.fr + a.frneg + (ext.frAdd || 0)) * cf.t;   // shots fired within one buff duration
      const up = (p) => p >= 1 ? 1 : 1 - Math.pow(1 - p, Math.max(1, shots));
      a.cd += cf.cd * up(chance(1 - hsP)); a.cc += cf.cc * up(chance(hsP));
    }
    // v2.10 innate Ammo Efficiency (wiki AX-52 "When hip-firing, the weapon has +75% ammo efficiency"; Velox "innate 20% Ammo
    // Efficiency"), added to the modded stat before the 75% cap
    if (weapon.ammoEffInnate && !isMeleeKind(atk.kind) && !(weapon.ammoEffInnate.hip && o.aim)) a.ammoEff = (a.ammoEff || 0) + weapon.ammoEffInnate.eff;
    // v1.96: a magazine of n rounds holds n / AmmoCost shots (wiki weapon data AmmoCost; Tenet Glaxion "Consumes 0.5 ammo per tick
    // of damage" → 90 rounds = 180 ticks; Primary Plated Round: "Double the amount shown for most continuous weapons, which consume
    // ammo differently"; Quanta cube 10, Kohm full spool 4 per shot). AmmoCost 0 (Regulators, Cedo glaive …) never empties.
    const ammoCostM = atk.ammoCost != null ? atk.ammoCost : atk.parts && atk.parts[0] && atk.parts[0].ammoCost != null ? atk.parts[0].ammoCost : 1;
    const magShots = (n) => (ammoCostM > 0 ? n / ammoCostM : 1e9) / (1 - Math.min(0.75, Math.max(0, a.ammoEff || 0))) / (1 - galeG);
    // v2.02: modded magazine capacity is a whole number — wiki Primed Magazine Warp: "For any non-integer magazine values the
    // magazine size is simply rounded to the nearest whole number" (Braton 45 x 1.55 = 69.75 -> 70). Matters for 1-round magazines:
    // Kuva Tonkor + Primed Magazine Warp 1.55 -> 2 (arsenal screenshot shows 2), + Magnetic Capacity alone 1.4 -> 1 (no extra round).
    const magCap = (base) => Math.max(1, Math.round(base * (1 + a.mag)));
    for (const m of mods) {
      if (!m || !atk.mag) continue;
      const magN = Math.max(1, magShots(magCap(atk.mag)));
      if (m.clipDeleg) { const stk = Math.min(m.clipDeleg.max, Math.floor(magN)); a.sc += m.clipDeleg.per * stk; a.ms += m.clipDeleg.per * stk; }
      if (m.reloadBuff && (!m.reloadBuff.aim || o.aim)) {
        const frB = (atk.fr || 1) * Math.max(0.05, 1 + a.fr + m.reloadBuff.fr);
        a.fr += m.reloadBuff.fr * Math.min(1, m.reloadBuff.t / (magN / frB));
      }
    }
    const kind = atk.kind;
    const tenno = kind === "tennokai" ? atk.tenno : null;
    const isMelee = kind === "melee" || kind === "heavy" || kind === "glaive" || kind === "tennokai";
    const isHeavy = kind === "heavy" || kind === "glaive" || kind === "tennokai";
    // Primary Compression (aiming): blast radius x0.2, +100% damage per metre lost (wiki "Primary Compression").
    // v2.01: "On projectile weapons, the damage bonus is multiplicative to other damage bonus sources (e.g. Serration)"; the
    // wiki effectiveness table lists Tonkor / Kuva Tonkor, Ogris / Kuva Ogris and Zarr cannon "Multiplies", hitscan ones such as
    // Braton / Burston Incarnon "Adds", and Zarr / Kuva Bramma bomblets "Doesn't work". So: a projectile shot (explosive parts
    // carry ptLock) multiplies every part of that shot (the direct hit too — "the weapon's damage"), otherwise it adds; cluster
    // bomblets keep their radius and get nothing. Before v2.01 it was always added beside Serration (e.g. Kuva Tonkor: 1 + 1.65 +
    // 5.6 instead of 2.65 × 6.6).
    let radiusMul = 1, compM = 1;
    if (arc && arc.compression && o.aim && !atk.cluster) {
      const grp = parentAtk && parentAtk.parts ? parentAtk.parts : [atk];
      const R = atk.radius || (grp.find((p) => p.radius && !p.cluster) || {}).radius || 0;
      if (R > 0) {
        const lost = R * 0.8;
        if (grp.some((p) => p.ptLock) || atk.ptLock) compM = 1 + lost; else a.dmg += lost;
        a.ammoEff += 0.055 * lost;
        if (atk.radius) radiusMul = 0.2;
      }
    }
    const base0 = Object.values(atk.dmg).reduce((s, x) => s + x, 0) * (o.evoHeavyScale && atk.evoScaleAlt ? atk.evoScaleAlt : 1);
    const vpct = o.val && o.val.type ? o.val.pct : 0;
    const Btot = (base0 + (a.baseAdd || 0)) * (1 + vpct) * compM;

    const rho = o.density;
    // atk.fsLock: Firestorm doesn't reach this explosion (wiki Trumna "Explosion range cannot be increased with Firestorm")
    const radius = ((atk.radius || 0) * (kind === "glaive" ? 1 : 1 + (atk.fsLock ? 0 : a.blastR)) + (kind === "glaive" ? a.radius : 0)) * radiusMul;
    let N, K, n3, n5, waveAoe = 0;
    if (o.scenario === "crowd") {
      N = o.crowdN;
      const lineMu = o.lineMean != null ? o.lineMean : (rho > 0 ? rho * BODY_W * 8 * Math.sqrt(N / (Math.PI * rho)) / (3 * Math.PI) : 0);
      const key = (parentAtk || atk).name;
      if (o.hits && o.hits[key] && !(atk.single || atk.aoe)) K = o.hits[key];
      else if (atk.single) K = 1;   // v2.48 a melee projectile (Hate Incarnon blade) sticks in the first enemy it meets
      // v2.07 Exalted Blade energy waves (wiki Exalted Blade, docs/mechanics/gaps_melee.json): "Normal, slide, and aerial attacks
      // will emit a 3 meter-wide energy wave in the direction of aim. Energy waves have the same base damage as the attacks that
      // release them"; "The energy waves and Exalted Blade itself are considered separate entities and will both deal damage
      // separately"; "Energy waves will punch through and hit enemies … up to their maximum range"; "Wave damage falls off linearly
      // with distance from 100% to 0% between 0 and 70m"; "Energy waves lose 20% of their damage each time they hit an enemy".
      // The wave strikes the swung-at target (falloff at 2 m, in convert.py) and the enemies whose centre lies in its 3 m strip
      // (+ a body width) behind it — the same crowd geometry as punch through (v1.91), density × width × mean depth 8R/3π.
      // Those extras take 0.8^k of it (k-th enemy past the target) at the falloff of the mean depth (waveAoe, relative to the
      // target's hit). "lose 40% of their damage per second" (30 m/s) is read as the same falloff told in time (40%/s × 70/30 s
      // ≈ 93% at 70 m), not a second loss.
      else if (atk.wave && rho > 0) {
        const R = Math.sqrt(N / (Math.PI * rho)), depth = 8 * R / (3 * Math.PI), mu = rho * (atk.wave.w + BODY_W) * depth;
        let pk = Math.exp(-mu), cdf = pk, sum = 0, en = 0;
        for (let k = 1; k < 30; k++) { const ge = 1 - cdf; sum += Math.pow(1 - atk.wave.loss, k) * ge; en += ge; pk *= mu / k; cdf += pk; }
        const fT = Math.max(0, 1 - atk.wave.d0 / atk.wave.end), fB = Math.max(0, 1 - (atk.wave.d0 + depth) / atk.wave.end);
        K = Math.min(N, 1 + en);
        waveAoe = en > 0 && fT > 0 ? (sum / en) * (fB / fT) : 0;
      }
      else if (radius > 0) K = Math.max(1, Math.min(N, rho * Math.PI * radius * radius));
      else if (atk.punch) K = Math.min(N, 1 + lineHits(Infinity, lineMu));
      // punch-through: the enemies lined up behind the target (Poisson, mean 2) that the punch-through distance can pass
      // (0.6 m per body) — 3 m already reaches almost all of them, so more distance adds little. Explosive projectiles burst on first contact
      // and can't use it (wiki "Punch Through": the stat is locked for projectile AoE weapons)
      else if (!isMeleeKind(kind) && a.pt > 0 && !atk.ptLock && !(parentAtk && parentAtk.ptLock)) K = Math.min(N, 1 + lineHits(a.pt / BODY_PT, lineMu));
      else if (kind === "melee") K = Math.min(N, 2);
      else K = 1;
      n3 = Math.min(N, 1 + rho * Math.PI * 9);
      n5 = Math.min(N - 1, rho * Math.PI * 25);
    } else { N = 1; K = 1; n3 = 1; n5 = 0; }
    const dur = Math.max(0.05, 1 + a.dur + (ext.durAdd || 0));

    // warframe arcanes that buff the weapon (uptime from how often their trigger fires, using pre-buff numbers)
    let cdFinal = 1, cdFinalAdd = 0;
    const FA = root.WF_FRAME_ARCANES || {};
    for (const id of o.frameArcs || []) {
      const def = FA[id]; if (!def || def.kind !== "weapon") continue;
      const slotOk = def.slot === "any" || def.slot === weapon.slot || (def.slot === "gun" && weapon.slot !== "melee");
      if (!slotOk || !typeOk(def, weapon)) continue;
      let up = 1;
      if (def.trig) {
        const fr0 = (atk.fr || 1) * Math.max(0.05, 1 + a.fr), ms0e = (atk.pellets || 1) * Math.max(1, 1 + a.ms);
        const hits = (isMelee ? fr0 * 1.5 : fr0) * (isMelee ? 1 : ms0e);
        const cc0 = Math.min(1, (atk.cc || 0) * (1 + a.cc * (isHeavy ? 2 : 1)) + a.ccFlat + (ext.ccFlat || 0));   // v2.28: flat crit chance from abilities (Wrathful Advance) also triggers on-crit arcanes
        const lam = def.trig === "crit" ? hits * cc0 * def.p : def.trig === "hit" ? hits * def.p
          : def.trig === "hs" ? hits * Math.max(o.hs || 0, (ext.weakFrac || 0)) * def.p
          : def.trig === "reload" ? (atk.mag ? fr0 / Math.max(1, magShots(magCap(atk.mag))) : 0) * def.p : 0;
        up = uptime(lam, def.t);
      }
      for (const k in def.eff || {}) a[k] = (a[k] || 0) + def.eff[k] * up;
      if (def.cdFinal) cdFinal *= def.cdFinal;
      // v2.28 Arcane Crepuscular: wiki "Critical damage multiplier is a flat bonus to final critical damage, following the formula:
      // 1 + (tier * (critical multiplier - 1 + bonus))" (Skana 1.5x -> 4.5x yellow crits) — a flat +3 after every multiplier, like
      // Tenacious Bond, not x3 (the old cdFinal: 3)
      if (def.cdFinalAdd) cdFinalAdd += def.cdFinalAdd;
    }

    let tdM = 0, tdFr = 0, rate, M = 1, frRaw = null, magS = null, tMag = null, frHand = null;
    // combo built by swinging (shared by normal swings and Tennokai heavies)
    const swingTier = (fr) => {
      if (!(o.comboWindow > 0)) return comboTier(o.meleeCombo);
      const hps = (fr || 1) * Math.max(0.2, 1 + a.fr + (ext.asAdd || 0)) * 1.5;
      const Ks = o.scenario === "crowd" ? Math.min(o.crowdN, 2) : 1;
      return comboAvg(a.ic + (ext.icAdd || 0), hps * Ks * (o.comboPts || 1.5) * Math.max(0, 1 + (a.ccc || 0)), o.comboWindow);
    };
    if (isHeavy) {
      // wind-up (and glaive charged throws) only speed up with Heavy Attack Wind Up Speed, not attack speed (wiki "Attack Speed");
      // attack speed only shortens the heavy swing animation after the wind-up
      // v2.22 heavy slams: wiki Melee "Wind Up" — "Heavy Slams do not have any wind up"; "Heavy Slams" — "All melee weapons use the same
      // multiplier and animation for their Heavy Slams". So a slam's cycle does not depend on the weapon class wind-up or on Wind Up
      // Speed mods. The 1 s (jump + fall + landing) is this model's own figure — the wiki gives no time for a slam.
      const tw = atk.slam ? 1 : (atk.windup || 1) / Math.max(0.2, 1 + a.wind + (ext.windAdd || 0));
      let over = 0.3 / Math.max(0.2, 1 + a.fr + (ext.asAdd || 0));
      if (kind === "glaive") {
        // the glaive has to fly out and come back before the next throw: travel time at its projectile speed
        const d = o.scenario === "crowd" ? 13.4 : (o.dist || 15);
        over = atk.throwSpeed ? 0.15 + (2 * d) / (atk.throwSpeed * (1 + a.throwSpd)) : o.throwOverhead;
      }
      rate = 1 / (tw + over);
      // o._tennoOnly (no-pooling bound): a Tennokai takes one swing period, as in the pooled model
      if (kind === "tennokai" && o._tennoOnly) rate = (atk.swingFr || 1) * Math.max(0.2, 1 + a.fr + (ext.asAdd || 0)) * 1.5;
      // glaive: the thrown glaive's own hits build combo (explosion-only hits don't — wiki), a heavy-attack
      // detonation spends it; Volatile bounce explosions get no combo multiplier and spend nothing
      // v2.22: a standing heavy attack's own hits add no combo — wiki Melee "Wind Up": "connecting with a Heavy Attack does not add to the
      // combo counter". A slam does — wiki Melee "Slam Attack": "Melee combo is gained for each enemy struck by the slam's area of effect.
      // A variation, the Heavy Slam attack, additionally benefits from the Heavy Attack combo multiplier and applies the Lifted status,
      // but consumes melee combo." (o.slamNoCombo: the other reading of that sentence — the heavy slam gains none either)
      const gain = kind === "glaive" ? (o.scenario === "crowd" ? Math.min(3, K) : 1) : atk.slam ? (o.slamNoCombo ? 0 : K) : 0;
      M = kind === "tennokai" ? swingTier(atk.swingFr) : atk.bounceOnly ? 1 : comboMult(a.ic + (ext.icAdd || 0), a.hae + (ext.haeAdd || 0), gain, o.comboHits, 1 / rate, a.ccc);   // haeAdd (v2.28): Kullervo's passive +75% Heavy Attack Efficiency
    } else if (kind === "melee") {
      rate = (atk.fr || 1) * Math.max(0.2, 1 + a.fr + (ext.asAdd || 0)) * 1.5;
    } else {
      let fr = (a.lock > 0 && atk.semi ? atk.fr : atk.fr * Math.max(0.05, 1 + a.fr + a.frneg + (ext.frAdd || 0))) * (ext.frMult || 1);   // frMult: Frenzy, after the mods
      // burst weapons (atk.burst = [shots, delay, arsenal bursts/s]; atk.fr is already shots/s): positive fire rate scales
      // "both the speed of the burst as well as the time between bursts", but "Burst Delay is not affected by net negative
      // Fire Rate bonuses" (wiki Fire Rate)
      if (atk.burst && !(a.lock > 0 && atk.semi)) {
        const f = Math.max(0.05, 1 + a.fr + a.frneg + (ext.frAdd || 0));
        if (f < 1) { const [bn, bd, b0] = atk.burst; fr = bn / (1 / (b0 * f) + bn * bd); }
      }
      // Semi-auto: the game's Accessibility option "Fire Manual Trigger Weapons Continuously" fires semi-automatic weapons for as
      // long as the trigger is held (overframe news 11, wiki Trigger_Type), so the modded fire rate counts in full. o.semiCap (shots
      // per second) caps it for someone clicking by hand.
      frRaw = fr;   // v2.29: the modded fire rate before any cap (semi clicks, frCap)
      if (atk.semi && o.semiCap > 0) fr = Math.min(fr, o.semiCap);
      // v2.28 o.frCap: the fastest fire rate the player can handle (user 2026-12-13: Boar Prime 15–20 is right, past 20 — e.g. Wisp's
      // reservoirs — "the magazine empties so fast it is hard to play"). Fire rate above it counts for nothing; frRaw keeps the
      // modded value so a search can drop builds over the cap (docs/community/u45/recheck.js job.frCap).
      if (o.frCap > 0) fr = Math.min(fr, o.frCap);
      // spool-down while the trigger is held (Phenmor Incarnon Form: 100% → 60% over 51 shots, reset on release):
      // short bursts, so the average rate over one 51-shot burst
      if (atk.spoolDown) { const to = atk.spoolDown[1]; fr *= (1 - to) / Math.log(1 / to); }
      let mag = Math.max(1, magShots(magCap(atk.mag || 30)));   // shots between reloads
      if (atk.tendril && atk.mag) { tdM = mag; tdFr = fr; if (o._td) mag *= o._td.mag; }      // v2.42 Sentient Surge refills
      // v2.29 handling range (user 2026-12-13: "무기별로 적절하면서 강력한 연사 범위를 계산해서, 세팅에 적용"), two limits from the
      // user's own examples:
      //  - held trigger (automatic, beam, Incarnon Form): how quickly one magazine empties — Boar Prime (32 rounds) is right at 15–20
      //    shots/s and past 20 "the magazine fires off so fast it is hard to play". A magazine must last at least o.tMagMin s
      //    (1.6 = 32 / 20; comfortable 1.6–2.13 s = 32 / 20 … 32 / 15); a build that empties it faster is not playable (handOver).
      //  - semi-automatic (a click per shot): Kuva Zarr at about 5 shots/s (video 2026-11-07: 0.20 s apart in the magazine) "already
      //    feels fast" → o.semiCap (default 5) above; clicks past it count for nothing.
      // Only magazines of 3+ rounds (single-shot weapons reload every shot anyway); charged shots are paced by the charge. The bare
      // weapon (no fire rate mods, with the always-on companion/Frenzy buffs) is never over the limit.
      // An Incarnon Form's pool (charges, untouched by mods — see best.inc) is its magazine: the form ends when it runs dry.
      const incPool = !atk.mag && atk.inc && atk.incAmmo >= 3 ? atk.incAmmo / (atk.ammoCost != null ? atk.ammoCost : 1) : 0;
      if ((atk.mag && atk.mag >= 3 && !(atk.charge > 0)) || incPool) {
        magS = incPool || mag; tMag = magS / Math.max(1e-6, frRaw);
        if (o.tMagMin > 0 && !atk.semi) frHand = Math.max(magS / o.tMagMin, (atk.fr || 1) * (1 + (ext.frAdd || 0)) * (ext.frMult || 1));
      }
      let reload = (atk.reload || 2) * (atk.byRound ? Math.max(0.1, magCap(atk.mag || 30) / (atk.mag || 30)) : 1) / Math.max(0.1, 1 + a.reload);
      // v2.46 regenerating battery (wiki Bubonico / Coda Bubonico: "regenerates 9 ammo per second", "If the magazine is completely
      // emptied, the reload delay is shortened to 0.1 seconds", "This delay is affected by Reload Speed"): firing to empty, a reload is
      // the short delay (reload speed) + the modded magazine refilled at the fixed rate
      if (atk.battery) reload = atk.battery[0] / Math.max(0.1, 1 + a.reload) + magCap(atk.mag || 30) / atk.battery[1];
      // Cyte-09 Resupply (wiki): casting instantly reloads the held firearm → a reload costs only the cast
      if (ext.reloadCast != null) reload = Math.min(reload, ext.reloadCast);
      // spool-up (Gorgon, Soma, Cestra …: wiki "Spool" shots, starting near 60% fire rate): ~0.28 x shots of extra time per magazine
      // beam damage ramp (wiki, e.g. Amprex 30% → 100% over 0.6 s, decays after 0.8 s without firing): moving between targets
      // keeps the trigger held, so it ramps once per magazine — the linear ramp costs (1 − start) × T / 2 of full-damage time
      // v2.46 atk.spoolStart (Coda Bubonico: "starts at 30% of the listed value, and increases by 11.67% per shot" over 7 shots):
      // the exact extra time of a linear ramp, Σ (1 / rate_i − 1) shot-times
      const spoolX = (n, s) => { let t = 0; for (let i = 0; i < n; i++) t += 1 / (s + (1 - s) * i / Math.max(1, n - 1)) - 1; return t; };
      const spoolT = (atk.spool && atk.mag ? (atk.spoolStart != null ? spoolX(atk.spool, atk.spoolStart) : 0.277 * atk.spool) / fr : 0) + (atk.beamRamp && atk.mag ? (1 - atk.beamRamp[0]) * atk.beamRamp[1] / 2 : 0);
      rate = atk.mag ? mag / (mag / fr + spoolT + reload) : fr;
      // v2.34 Resupply cooldown — wiki "Resupply" notes (read 2026-12-20): "Resupply has a 0.35 second cooldown between casts".
      // Reloading by casting, one magazine + one cast can never take less than 0.35 s: a 1–2 round launcher (Kuva Tonkor: magazine 1,
      // fire rate 7+ with mods) would otherwise fire faster than the ability can be recast.
      // Charged shots — wiki Fire Rate "Fire Rate and Charge Time": "Charge Time = Base Charge Time / (1 + Mod Bonus)" (bows get the
      // "x2 for Bows" bonus already in a.fr), "charge time cannot go above 10 times the base charge time"; time per shot:
      // bows and Epitaph "1 / (Modded Charge Time + Modded Reload Time)", Lanka "1 / Modded Charge Time" (plus its magazine reload),
      // other charge weapons "1 / (Modded Charge Time + 1 / Modded Fire Rate)" (plus the magazine reload).
      if (atk.charge > 0 && !(a.lock > 0 && atk.semi)) {
        const ct = atk.charge / Math.max(0.1, 1 + a.fr + a.frneg + (ext.frAdd || 0));
        if (weapon.type === "Bow" || weapon.en === "Epitaph") rate = 1 / (ct + reload);
        else if (/^Lanka$/.test(weapon.en)) rate = mag / (mag * ct + reload);
        else rate = atk.mag ? mag / (mag * (ct + 1 / fr) + reload) : 1 / (ct + 1 / fr);
      }
      // (v2.34 Resupply cooldown, see above — applied after the charged-shot rate too, so bows/Lanka reloaded by casting keep it)
      if (atk.mag && ext.reloadCast != null && reload === ext.reloadCast) rate = Math.min(rate, mag / Math.max(1e-6, RESUPPLY_CD));
    }
    // Burst-per-magazine evolutions (burst attacks only; nb = full bursts in one modded magazine):
    // Reaver's Rapture (wiki Burston Incarnon Genesis): "On Full Burst Hit: +20% Damage, resets on Reload", "Caps at 5x for +100%
    // damage, additive with base damage mods such as Serration", "activates even if the first hit of a burst kills the target",
    // "cannot be stacked in Incarnon form" → burst k (k = 0, 1, …) of a magazine has min(k, cap) stacks; average over the magazine.
    // Forceful Finality: "+5 Base Multishot on final magazine burst", "added before mods, and is thus multiplied by multishot
    // bonuses". The magazine is whole rounds (arsenal: 45 × (1 − 0.432) = 25.56 shows 26) and a magazine that isn't a multiple of
    // the burst ends in a short burst — wiki Burston Prime tips: "you might be reduced to only 1 or 2 rounds in your last shot"
    // (independent review 2026-11-07). Per round: the final burst's rounds get 1 + 5 base multishot, so 1 + 5 × last / magazine;
    // Reaver's stacks are weighted by the rounds of each burst (the short last burst fires with min(full bursts, cap) stacks).
    let burstAdd = 0, finalMs = 0;
    if (atk.burst && atk.mag && (a.burstDmg > 0 || a.finalBurstMs > 0)) {
      const bn = Math.max(1, atk.burst[0]), m = magCap(atk.mag);
      const nb = Math.floor(m / bn + 1e-9), rem = m - nb * bn;
      if (a.burstDmg > 0) { const cap = Math.max(1, a.burstCap || 1); let s = 0; for (let k = 0; k < nb; k++) s += bn * Math.min(k, cap); s += rem * Math.min(nb, cap); burstAdd = a.burstDmg * s / m; }
      if (a.finalBurstMs > 0) finalMs = a.finalBurstMs * (rem || Math.min(bn, m)) / m;
    }
    let dmgb = (atk.noMd ? 0 : a.dmg) + burstAdd + (isHeavy ? a.heavy : 0) + (ext.dmgAdd || 0) + (tenno && o.tennoAdd ? tenno.dmg || 0 : 0) + (a.firstShot && atk.mag ? a.firstShot / Math.max(1, magShots(magCap(atk.mag))) : 0);
    const msLock = a.msLock > 0 || !!atk.msLock;
    // atk.noMs: a radial part the wiki says multishot doesn't multiply (one blast per trigger pull)
    // accuracy-lowering mods: fewer of the shots reach the enemy (see hitShare); the flat spread goes on the max deviation (wiki
    // examples), o.spreadFlatBoth also puts it on the min (not stated on the wiki)
    let accF = 1;
    const spr = atk.spread || (parentAtk && parentAtk.spread);
    if (spr && (a.spreadAdd > 0 || a.spreadPct > 0) && !isMeleeKind(kind)) {
      const lo = spr[0] * (1 + a.spreadPct) + (o.spreadFlatBoth ? a.spreadAdd : 0), hi = spr[1] * (1 + a.spreadPct) + a.spreadAdd;
      accF = hitShare((lo + hi) / 2) / Math.max(1e-9, hitShare((spr[0] + spr[1]) / 2));
    }
    // continuous (beam) weapons: wiki Multishot "an enemy can only receive one proc per interval, rather than an amount equal to multishot"
    const isBeam = !!(atk.beamRamp || atk.beamAoe || (parentAtk && (parentAtk.beamRamp || (parentAtk.parts || []).some((q) => q.beamAoe))));
    const ms0 = (atk.noMs ? 1 : ((atk.pellets || 1) + finalMs) * (msLock ? 1 : Math.max(0, 1 + a.ms + (ext.msAdd || 0)))) * accF;
    const tierNow = isHeavy ? M : (isMelee ? swingTier(atk.fr) : 1);
    // Hata-Satya (wiki): "Each hit increases Critical Chance by 1.2%", "additive with similar mods", capped at +500%,
    // multishot and punch-through hits count, "Bonus ends as soon as the reload animation begins" (switching to the Incarnon
    // Form counts as a reload). Average over one magazine of hits (linear ramp 0 → min(cap, 1.2% × hits)).
    let hataAdd = 0;
    if (a.hata > 0 && !isMelee) {
      const shots = atk.inc ? (atk.incAmmo || 0) : (atk.mag ? magShots(magCap(atk.mag)) : 0);
      const H = Math.max(0, shots) * ms0, Hc = 5 / a.hata;
      hataAdd = H <= 0 ? 0 : H <= Hc ? a.hata * H / 2 : 5 - 5 * Hc / (2 * H);
    }
    // Melee Animosity (game data: "On Melee Hit: Gain 42% Critical Chance on your next Heavy Attack, up to 420%"; wiki: "additive to mods
    // like True Steel", one stack per melee input, normal attacks only, used up by the heavy). v2.40: stacks = the swings made since the
    // last heavy — between two Tennokai heavies, or o.comboHits before a plain one (0 = heavy attacks only, no stacks). Before: a fixed 1.5
    // stacks for every heavy. Whether heavies double it like crit mods isn't stated: not doubled.
    const animo = o.arcane === "melee_animosity" && isHeavy ? 0.42 * Math.min(10, tenno ? 1 / Math.max(1e-6, tenno.f) : o.comboHits || 0) : 0;
    const ccMod = animo + (isHeavy ? 2 * a.cc : a.cc) + a.ccHeavyNoDouble + (ext.ccAdd || 0) + hataAdd;
    const scMul = 1 + a.sc + a.ww * Math.max(0, tierNow - 1) + (ext.scAdd || 0) + (tenno ? tenno.sc || 0 : 0) + (isHeavy ? ext.heavySc || 0 : 0);
    // High Ground / Decisive Stature: base crit chance + a share of the current status chance
    const hgAdd = sp.highground ? Math.min(sp.highground.cap, sp.highground.v * Math.max(0, (atk.sc || 0) * scMul + a.scFlat)) : 0;
    let ccBase = ((atk.cc || 0) + a.ccBase + hgAdd) * (1 + ccMod + (a.br + (isMelee ? a.glad : 0)) * Math.max(0, tierNow - 1)) + a.ccFlat + (ext.ccFlat || 0);
    ccBase = Math.max(0, ccBase);
    const ccPreArc = ccBase;
    if (arc && arc.enervate) ccBase = enervateCC(ccBase);
    // Vigilante set: a crit has a chance to go one tier higher = same average as that much more crit chance on crits
    if (a.vigil && weapon.slot === "primary") ccBase += a.vigil * Math.min(1, ccBase);
    const preludeAdd = sp.prelude && ccBase < sp.prelude.below ? sp.prelude.v : 0;   // Prelude of Might: low crit chance → higher base crit multiplier
    const cdBase = (((atk.cd || 1.5) + a.cdBase + preludeAdd) * (1 + a.cd + (ext.cdAdd || 0) + (tenno ? tenno.cd || 0 : 0)) + a.cdFlat) * (ext.cdMult && !isMelee ? ext.cdMult : 1) * cdFinal + (ext.cdFinalAdd || 0) + cdFinalAdd;   // Tenacious Bond: flat, after every multiplier
    // v2.23: Tenacious Bond is not gun-only. Wiki: "If the Companion's Critical Chance is over 50% then you gain +1.2x Final Critical Damage
    // Multiplier" (only note: "Does not affect Amp damage"); the user's Sancti Magistar Arsenal (2026-11-28) shows 8.4x with / 3.4x without the
    // three Tauforged Violet shards = 2.2 × (1 + 2.25) + 1.2 and 2.2 + 1.2.
    // Wiseman's Regard: base status chance + a share of the current crit chance; "added after mods" evolution bonuses (scFlat)
    const wiseAdd = sp.wise ? Math.min(sp.wise.cap, sp.wise.v * ccBase) : 0;
    const sc = Math.max(0, ((atk.sc || 0) + wiseAdd) * scMul + a.scFlat);
    const sd = a.sd + (isHeavy ? ext.heavySd || 0 : 0);
    const influence = o.arcane === "melee_influence" && isMelee;
    const dupD = o.arcane === "melee_duplicate" ? 1 : o.arcane === "melee_duplicate1" ? 0.4 : 0;
    let hsFrac = o.hs || 0, hsM = (atk.hsMult || 2) + a.hsMult;
    if (ext.weakFrac) { hsFrac = Math.max(hsFrac, ext.weakFrac); hsM = Math.max(hsM, ext.weakMult || 1); }
    const hsm = hsFrac > 0 ? (1 - hsFrac) + hsFrac * hsM : 1;
    // riven "weak point critical chance" (Update 44.1 splice): extra crit chance on weak point hits only
    if (a.wpcc > 0 && hsFrac > 0) ccBase += (atk.cc || 0) * a.wpcc * Math.min(1, hsFrac);
    // Gotva Prime (wiki): "Status Effects have a 15% chance to set the next shot's Critical Chance to 300%", rolled "separately
    // for each bullet", and the set value "ignores all other modifiers". The wiki doesn't say whether one roll boosts every
    // pellet of the next shot, so the lower bound is used: the boosted share of bullets = 15% × status chance (≤ 100%).
    // Average crit damage is linear in crit chance (1 + cc × (cd − 1)), so blending the chance is exact for the average.
    if (weapon.procCrit && !isMelee) {
      const f = Math.min(1, weapon.procCrit.p * Math.min(1, sc));
      ccBase = (1 - f) * ccBase + f * weapon.procCrit.cc;
    }
    // v2.18 Overwhelming Attrition (wiki Laetum, Evolution V): "On Hit that is neither Critical nor applies a Status Effect: +400%
    // damage for 10 seconds. Stacks up to 3 times.", "Damage bonus is additive to base damage bonuses such as Hornet Strike.",
    // "When the buff times out, one stack is lost and the buff duration resets." Every bullet rolls on its own (Update 31.6 fixed
    // "If any projectile in the multishot group was a critical hit or status effect, the entire thing became invalid"); status
    // damage ticks don't count (Hotfix 31.5.7). A hit qualifies with (1 − crit chance) × (1 − status chance), both capped at 0;
    // with Secondary Enervate the first hits of every cycle are below 100% crit chance, so the non-crit share is the cycle average.
    // The buff outlasts a pack (10 s a stack), so the stacks are the average while firing, not rebuilt from zero for each pack.
    let oaStk = 0;
    if (a.oaDmg > 0 && !isMelee) {
      const ncShare = arc && arc.enervate ? enervateNonCrit(ccPreArc) : Math.max(0, 1 - ccBase);
      const q = ncShare * Math.max(0, 1 - Math.min(1, sc));
      const nParts = parentAtk && parentAtk.parts ? parentAtk.parts.length : 1;
      oaStk = o.oaStacks != null ? o.oaStacks : attritionStacks(rate * Math.max(1, ms0) * nParts * q, a.oaMax || 3, a.oaDur || 10);
      dmgb += a.oaDmg * oaStk;
    }
    const facAll = 1 + (ext.faction || 0);
    // sniper combo (scoped): x1.5 at SniperComboMin hits, +0.5 each time the count triples; hits = shots x multishot.
    // Averaged over 20 s of continuous fighting (the counter carries over between targets while you keep hitting).
    let sniperM = 1;
    if (o.aim && weapon.sniperCombo) {
      const mn = weapon.sniperCombo[0], hps = rate * ms0, n = 40;
      let s = 0;
      for (let i = 0; i < n; i++) { const c = hps * 20 * (i + 0.5) / n; s += c < mn ? 1 : 1.5 + 0.5 * Math.floor(Math.log(c / mn) / Math.log(3) + 1e-9); }
      sniperM = s / n;
    }
    // v2.08: Incarnon "Multishot consumes ammo … and does +X% Damage" (Braton Munitions Grit, Torid Plentiful Mayhem, Despair
    // Stalker's Vendetta) — wiki notes: "Damage bonus only applies to shots generated by multishot" (Braton, Despair; Torid "only
    // applies to projectiles generated by multishot"), "multiplicative to other damage buffs". Of n projectiles per shot the first
    // is the original, so the average is 1 + X (n − 1) / n (before v2.08 every projectile got 1 + X). Torid Incarnon Form is the
    // exception: "In the Incarnon form, instead of increasing the damage of additional projectiles created by multishot, all
    // multishot bonuses are increased by 60%" — kept as a plain ×(1 + X) there.
    const evoAll = weapon.en && /^Torid/.test(weapon.en) && (atk.inc || (parentAtk && parentAtk.inc));
    const nProj = atk.noMs ? 1 : ((atk.pellets || 1) + finalMs) * (msLock ? 1 : Math.max(0, 1 + a.ms + (ext.msAdd || 0)));
    const evoM = a.evoMult ? 1 + a.evoMult * (evoAll ? 1 : Math.max(0, nProj - 1) / Math.max(1e-9, nProj)) : 1;
    const fin = (ext.final || 1) * (tenno && !o.tennoAdd ? 1 + (tenno.dmg || 0) : 1) * exChain * sniperM * evoM * (atk.slam ? 1 + (a.slamDmg || 0) + (ext.slamAdd || 0) : 1);   // slamAdd (v2.22): Nira's set — wiki Seismic Wave "Nira's Set bonus is additive to Seismic Wave. Slam damage bonus is multiplicative to base damage (e.g., Pressure Point, Arcane Fury)"; wiki Melee "Slam Damage": sources are Seismic Wave, the Nira set (+150% per mod) and the spliced riven trait (a.slamDmg). evoMult: Incarnon "unique multiplier" perks; slamDmg (v2.04): Seismic Wave — its own multiplier on slams (wiki Arca Titron: Slam Capacitor "is multiplicative to Seismic Wave and the Nira's Set bonus, and additive to base damage (e.g. Pressure Point …)"; wiki Jat Kusar: Slam Radial Damage "can only be increased with Seismic Wave")
    // falloff: distance (bullets/pellets) and blast edge (enemies around the centre of an explosion)
    let fallM = distFall(atk.fo, o) * armFrac(atk.arm, o);
    if (atk.rfo && o.scenario === "crowd" && K > 1) fallM *= (1 + (K - 1) * (1 - atk.rfo * 2 / 3)) / K;
    // Primary Plated Round (wiki): "Max Damage Bonus = 15·√(5·Magazine Size)" on a full reload, "Partial Damage Bonus = (Magazine
    // Size − Leftover Ammunition) / Magazine Size · 15·√(5·Magazine Size)", lasts 10 s; "The Ideal Fire Rate … how quickly a weapon
    // must fire for a 10s bonus to last for its entire next magazine". Continuous fire (o.killRamp false, single targets): every
    // reload is from empty and the bonus covers min(1, 10 s / time to fire the magazine) of the shots (the reload itself is no
    // firing time — v1.96 review). Crowd with kill stacks from 0 (user's choice 2026-11-02, Merciless etc. restart each pack): the
    // same assumption for Plated — the pack starts after a reload of what the last pack used (o._platedT = pack firing time from
    // evaluate()), so the bonus is the partial one: rounds used / magazine, for min(1, 10 s / pack time) of the pack
    let platedB = 0;
    // v2.46 wiki Primary Plated Round: "Cannot activate off of weapons with battery magazines such as Flux Rifle, Bubonico" (tag BATTERY)
    if (arc && arc.plated && atk.mag && !weapon.batteryMag) {
      const magN = magCap(atk.mag), frM = Math.max(0.05, (atk.fr || 1) * Math.max(0.05, 1 + a.fr + a.frneg + (ext.frAdd || 0)) * (ext.frMult || 1));
      const fireT = magShots(magN) / frM, full = 0.335 * Math.sqrt(magN);
      if (o._platedT != null) { const T = Math.max(0.05, o._platedT); platedB = full * Math.min(1, T / fireT) * Math.min(1, 10 / T); }
      else platedB = full * Math.min(1, 10 / fireT);
    }

    const allLayouts = elementLayouts(atk, a, o.val, Btot, base0, o.elemOrder, tail);
    const layouts = o.layoutIdx !== undefined && allLayouts[o.layoutIdx] ? [allLayouts[o.layoutIdx]] : allLayouts;
    let best = null;
    for (const L of layouts) {
      const coef = L.coef;
      let total = 0; for (const k in coef) total += coef[k];
      if (total <= 0) continue;
      const share = {}; for (const k in coef) share[k] = coef[k] / total;
      const bonus = { heat: 0, tox: 0, elec: 0, gas: 0, slash: 0 };
      for (const T of ["heat", "tox", "elec"]) if (L.mp[T] === T && a.elem[T] > 0) bonus[T] = a.elem[T];
      // v2.00 (wiki Sancti Castanas): "Guaranteed Electricity proc scales with Electricity mods regardless if they combine with
      // other elements as Corrosive, Radiation, or Magnetic" — once Electricity combines, every Electricity proc left is the
      // guaranteed one, so the Electricity mod bonus applies to all of them
      if (weapon.forcedScale && atk.forced) for (const T of weapon.forcedScale) if (atk.forced.includes(T) && a.elem[T] > 0) bonus[T] = a.elem[T];
      bonus.gas = Math.max(0, a.extra.gasm || 0);   // gas ticks grow only with standalone Gas mods (wiki), not heat + toxin
      for (const [p, x] of tail) if (L.mp[p] === p && bonus[p] !== undefined) bonus[p] += x;
      // arcane proc stacks (frostbite/blight/flare/voltage)
      let fArc = 1, ms = ms0, cd = cdBase, dmgArc = 0, procs;
      for (let it = 0; it < 3; it++) {
        ms = ms0; cd = cdBase; dmgArc = 0;
        if (arc && arc.procStack) {
          const ps = arc.procStack;
          if (ps.ms && !msLock && !atk.noMs) ms += (atk.pellets || 1) * ps.ms * fArc;
          if (ps.cd) cd += (atk.cd || 1.5) * ps.cd * fArc;
          if (ps.dmg) dmgArc = ps.dmg * fArc;
        }
        procs = {};
        // Update 45 Tau status (patch notes: "10% more likely to receive a Status Effect per stack … capping the Status Chance Multiplier
        // at 100%"; wikiwiki: multiplies the final status chance, 8 s per stack): o._tauG = average multiplier over the shots a target
        // takes (evaluate, second pass). Forced procs below are not status-chance rolls, so they stay as they are.
        for (const k in share) procs[k] = sc * (o._tauG || 1) * ms * share[k];
        // Cedo glaive explosion (wiki): "applies two separate guaranteed procs. The number of procs cannot be increased with status
        // chance bonuses" — one by normal status weighting, one "an even chance" of Heat/Cold/Electricity/Toxin, per glaive
        if (atk.explProcs) {
          procs = {};
          for (const k in share) procs[k] = ms * share[k];
          if (atk.explProcs >= 2) for (const t of ["heat", "cold", "elec", "tox"]) procs[t] = (procs[t] || 0) + 0.25 * ms;
        }
        if (a.hm > 0) procs.slash = (procs.slash || 0) + a.hm * Math.min(1, ccBase) * ms;
        if (a.ib > 0 && procs.impact) procs.slash = (procs.slash || 0) + procs.impact * Math.min(1, a.ib * (rate < 2.5 ? 2 : 1));
        if (a.welt > 0 && procs.impact) procs.mag = (procs.mag || 0) + procs.impact * Math.min(1, a.welt * (rate < 2.5 ? 2 : 1));
        if (arc && arc.procStack) {
          // stacks expire all at once after `win` s without a proc (wiki: Cascadia Flare, Primary Frostbite/Blight,
          // Conjunction Voltage), so they keep growing while procs land at least every `win` s. With random gaps a run
          // lasts e^(rr*win) - 1 procs before it resets; nf = time-average stacks over a run (ramp to the cap, then held).
          const ps = arc.procStack;
          const per = (procs[ps.type] || 0) + (atk.forced && atk.forced.includes(ps.type) ? (isBeam ? 1 : ms) : 0);
          const pq = o._procArc, nX = pq ? (o.scenario === "crowd" && pq.r > 0 ? Math.min(N, 1 + rho * Math.PI * pq.r * pq.r) : 1) : 0;
          const rr = per * rate * K + (pq ? (pq.d[ps.type] || 0) + (pq.x[ps.type] || 0) * nX : 0), run = Math.expm1(Math.min(50, rr * ps.win));
          const nbar = run >= ps.max ? ps.max - ps.max * ps.max / (2 * run) : run / 2;
          const nf = Math.max(0, Math.min(1, nbar / ps.max));
          if (Math.abs(nf - fArc) < 1e-6) break;
          fArc = nf;
        } else break;
      }
      let cc = ccBase;
      if (arc && arc.doughty) cd += 10 * Math.min(1, sc) * (share.punct || 0);   // +1.0x per 10% Puncture status chance
      const dupf = 1 + dupD * (cc < 1 ? cc : cc < 2 ? 2 - cc : 0);
      if (dupf !== 1) for (const k in procs) procs[k] *= dupf;
      // v2.40 guaranteed procs come with every projectile. Wiki "Status Effect": "Average Number of Procs Per Shot = Multishot × (Number of
      // Forced Procs + Status Chance per Projectile)" — before, one per trigger pull whatever the pellets and multishot
      const nForced = (isBeam ? 1 : ms) * dupf * (atk.forcedP != null ? atk.forcedP : 1);   // forcedP (v2.49): share of the heavy attack's damage that carries the forced status
      if (atk.forced) for (const f of atk.forced) procs[f] = (procs[f] || 0) + nForced;
      // v1.97 Hemorrhage / Welt (game data: "Impact Status Effects have 35% chance to apply a Slash Status Effect (x2 when Fire
      // Rate is below 2.5)") — a forced Impact proc is an Impact status effect too (Lex Incarnon "guarantees Impact procs"); the
      // conversion above ran before the forced procs were added, so they never rolled for Slash/Magnetic
      if (atk.forced && atk.forced.includes("impact")) {
        if (a.ib > 0) procs.slash = (procs.slash || 0) + nForced * Math.min(1, a.ib * (rate < 2.5 ? 2 : 1));
        if (a.welt > 0) procs.mag = (procs.mag || 0) + nForced * Math.min(1, a.welt * (rate < 2.5 ? 2 : 1));
      }
      // Cyte-09 Resupply (wiki "Resupply", "Extra Hit"): every hit — each multishot instance — also lands an Extra Hit of the
      // chosen element that forces that element's status ("Main and extra hit have their own independent status procs")
      const xhitP = ext.xhit > 0 && ext.xhitElem ? ms : 0;
      if (xhitP) procs[ext.xhitElem] = (procs[ext.xhitElem] || 0) + xhitP;
      // v2.42 wiki Secondary Encumber (read 2026-12-25): "Encumber will only apply a max of 1 additional status effect per instant of time",
      // "The average Encumber chance per shot can be calculated by: 1 - (1 - 24% × min(statusChance, 1)) ^ pelletCount", "Hitting multiple
      // targets at the same time will only allow up to one proc for only one of the affected targets per instant" — explosions, beam chains
      // (Kuva Nukor) and multibeams (Ocucor) included. Before: 24% of every status effect on every target.
      let encP = 0;
      if (arc && arc.encumber && !o._encOff) {
        const types = ["impact", "punct", "slash", "heat", "cold", "elec", "tox", "blast", "rad", "gas", "mag", "viral", "corr"];
        const ch = o.scenario === "crowd" && chainA ? 1 + chainA.n * (chainA.p == null ? 1 : chainA.p) : 1;
        const tg = Math.max(1, o.scenario === "crowd" ? Math.min(N, K * ch + tdF) : 1), q = arc.encumber * (atk.forced && atk.forced.length ? 1 : Math.min(1, sc));
        encP = (1 - Math.pow(1 - q, Math.max(1, ms) * tg)) / tg / types.length;
        for (const t of types) procs[t] = (procs[t] || 0) + encP;
      }
      if (arc && arc.punctCold) procs.cold = (procs.cold || 0) + arc.punctCold * (procs.punct || 0);
      // Primary Debilitate: once a combined element sits at 10 stacks, a new proc of it adds one of its base statuses — as a
      // separate instance, so faction damage multiplies those DoTs once more (ProGameTalk 2025-12: "applies as a separate damage
      // instance, letting Faction Damage Bonuses multiply each DoT component individually")
      let debil = null;
      if (arc && arc.debilitate) {
        const cmb = Object.keys(COMP).filter((T) => (procs[T] || 0) > 0).sort((x, y) => procs[y] - procs[x])[0];
        if (cmb) {
          // v2.12: share of the target's hits that find 10 stacks already there — evaluate() works it out per target from the
          // shots it lives (o._debilU, Poisson like v1.99 Irradiate). Fallback (no pass yet): the old 6-second steady state.
          const up = o._debilU != null ? o._debilU : Math.min(1, procs[cmb] * rate * K * 6 / 10);
          // v2.09: it fires on a proc of that combined status, not on every hit — game data (Arcanes.json): "inflicting the same
          // Status Effect again has a 100% chance to inflict one of the base Status Effects"; ProGameTalk (2025-12): "only triggers
          // once per damage instance" → min(procs of the combined type, damage instances) per shot (was ms per shot)
          debil = { comps: COMP[cmb], n: arc.debilitate * Math.min(ms, procs[cmb]) * up,
            lam: procs[cmb], win: (cmb === "corr" ? 8 : 6) * dur * rate };   // stacks per shot on the target, stack life in shots
          for (const c of COMP[cmb]) procs[c] = (procs[c] || 0) + debil.n / 2;
        }
      }
      const procSum = Object.values(procs).reduce((x, y) => x + y, 0);
      // Melee Influence (wiki): a melee Electricity proc has a "20% chance to grant a timed buff" (rank 5: 18 s, 20 m) that
      // "cannot have its duration refreshed" — so after it ends it waits for the next trigger: uptime = 18λ / (1 + 18λ)
      // with λ = triggers per second while it is off (renewal average).
      let u = 0;
      if (influence) {
        const pe = procs.elec || 0;
        const ph = 1 - Math.pow(0.8, pe);
        const pdet = 1 - Math.pow(1 - ph, K);
        const lam = rate * pdet;
        u = o._inflU != null ? o._inflU : 18 * lam / (1 + 18 * lam);
      }
      const spreadHit = 1 + u * (K - 1);
      const spreadNon = u * K;
      // steady-state status-type count for CO/galvanized (uses spread-inclusive rates)
      let ntypes = 0, ntPrimer = 0;
      const pAdd = o._procAdd || {}, pPool = o._procPool || {};
      for (const k of new Set(Object.keys(procs).concat(Object.keys(pAdd), Object.keys(pPool)))) {
        const r = (procs[k] || 0) * rate * spreadHit + (pAdd[k] || 0) + (pPool[k] || 0); if (r <= 0) continue;
        if (encP > 0 && !(pAdd[k] > 0)) {      // v2.42 Encumber's random statuses build up over the target's life: their mean over it
          const win = (PROC_WIN[k] || 6) * dur, x = encP * rate * Math.min(win, o._encT || 0), ex = x > 1e-9 ? 1 - (1 - Math.exp(-x)) / x : 0;
          ntypes += 1 - Math.exp(-Math.max(0, (procs[k] || 0) - encP) * rate * spreadHit * win) * (1 - ex);
          continue;
        }
        ntypes += 1 - Math.exp(-r * (PROC_WIN[k] || 6) * dur);
        if (pAdd[k] > 0) ntPrimer += 1 - Math.exp(-pAdd[k] * (PROC_WIN[k] || 6) * dur);
      }
      // statuses other sources keep on the target (abilities, teammates) also count for Condition Overload / Galvanized
      if (ext.statusExtra) ntypes = Math.min(14, ntypes + ext.statusExtra);
      // v2.05 Galariak Prime (wiki Galariak Prime, docs/mechanics/gaps_melee.json): "Gains a flat +10% Critical Chance bonus per
      // unique Status Effect type on the target hit. | Valid status effects are Impact, Puncture, Slash, Heat, Cold, Electricity,
      // Toxin, Radiation, Gas, Magnetic, Viral, Corrosive, Void, and Tau." — flat (added after mods, like Puncture's), counted
      // from the same steady-state types as Condition Overload but without Blast (not in the list); the first hit on a fresh
      // enemy only sees nt0 types (first0 below). Duplicate's chance curve (dupf above) still uses the crit chance without it.
      let ccTyF = 1;
      if (atk.ccType > 0) {
        let ntC = 0;
        for (const k of new Set(Object.keys(procs).concat(Object.keys(pAdd)))) {
          if (k === "blast") continue;
          const r = (procs[k] || 0) * rate * spreadHit + (pAdd[k] || 0); if (r <= 0) continue;
          ntC += 1 - Math.exp(-r * (PROC_WIN[k] || 6) * dur);
        }
        if (ext.statusExtra) ntC = Math.min(14, ntC + ext.statusExtra);
        const c0 = cc + atk.ccType * Math.min(14, (ext.statusExtra || 0)), cF = cc + atk.ccType * Math.min(14, ntC);
        ccTyF = (1 + c0 * (cd - 1)) / Math.max(1e-9, 1 + cF * (cd - 1));
        cc = cF;
      }
      // head portion (o.hs = real headshots): weak-point multiplier and doubled crit multiplier; ttk later multiplies by the body crit factor
      const hsReal = Math.min(1, o.hs || 0), hsBase = (atk.hsMult || 2) + a.hsMult;
      const ccH = cc + (atk.cc || 0) * (ext.wpcc || 0) + (ext.hsCcFlat || 0);   // Covenant: weak-point crit chance cap is higher
      const critBody = 1 + cc * (cd - 1), critHead = 1 + ccH * (2 * cd - 1);
      // Sonar-type weak spots (ext.weakFrac) are not heads: keep whichever of the two models gives more
      const hsmC = hsReal > 0 ? Math.max(hsm, ((1 - hsReal) * critBody + hsReal * hsBase * critHead) / critBody) : hsm;
      const hsDot = hsReal > 0 ? (1 - hsReal) + hsReal * hsBase : 1;
      // melee sneak attack on an unaware enemy: +700% (rank 30) added beside the crit term — Dmg x (1 + 7 + tier x (CD-1))
      const stealthM = ext.stealth && isMelee ? (critBody + ext.stealth) / critBody : 1;
      // Spiteful Defilement: +100% crit damage (flat) on targets with fewer than 3 status types
      if (a.cdFew) cd += a.cdFew * Math.max(0, Math.min(1, 3 - ntypes));
      // Galvanized Shot/Aptitude/Diffusion stacks need kills and boost direct hits only, not explosions (wiki)
      // Incarnon "+X% Direct Damage per Status Type" (no kill needed) counts the same way
      const pst = (a.evoPst || 0) + (atk.pst || 0);   // atk.pst: Cedo's innate +60% per status type (primary fire, additive)
      // v2.47 wiki "Condition Overload (Mechanic)": on some projectile attacks the bonus is "Multiplying" — it "additively stacks with only
      // CO-like damage bonuses AND multiplicatively stacks with other damage bonuses (e.g. Serration …)": (1 + D)(1 + g) = 1 + D + g(1 + D)
      const gcoS = atk.gcoMul ? 1 + dmgb + dmgArc + platedB : 1;
      const gco = kind === "radial" ? 0 : ((kills ? a.gco * ntypes : 0) + pst * ntypes) * gcoS;
      const co = isMelee && !atk.noCO ? a.co * ntypes : 0;
      // v1.80: the first hit on a fresh enemy finds no statuses of its own yet (only ones other sources keep: ext.statusExtra)
      // first hit on a fresh enemy: the glaive's statuses are already on it at their long-run average (default) — o.noPrimerFirst
      // drops them (the wiki doesn't say; the app checks the pick both ways)
      const nt0 = Math.min(14, (ext.statusExtra || 0) + (o.noPrimerFirst ? 0 : ntPrimer)), gco0 = kind === "radial" ? 0 : ((kills ? a.gco * nt0 : 0) + pst * nt0) * gcoS, co0 = isMelee && !atk.noCO ? a.co * nt0 : 0;
      const first0 = ccTyF * (1 + dmgb + dmgArc + platedB + gco0 + co0) / Math.max(1e-9, 1 + dmgb + dmgArc + platedB + gco + co);
      const mbd = Btot * exS * (1 + dmgb + dmgArc + platedB) * fallM;
      // on-kill damage fields of the weapon itself (wiki Incarnon notes; convert.py KILL_FIELD): Dual Ichor "Fields do 350 Toxin
      // damage (increased to 440 by EVO2) and last for 7 seconds", "4m range", "affected by faction damage bonuses", melee damage
      // buffs (Pressure Point, the Incarnon Form's +100%) and "all elemental damage buffs"; "0% Critical Chance", "not affected by
      // Condition Overload". How often it ticks isn't on the wiki: o.fieldHigh = every second for the whole 7 s (as Furax's
      // "50 Heat damage every second for 7 seconds"), otherwise the 440 once — the app checks the pick holds at both ends.
      let kfTot = 0;
      if (atk.killField && o.scenario === "crowd" && isMelee) {
        const kf = atk.killField, elemSum = Object.values(a.elem || {}).reduce((q, v) => q + Math.max(0, v), 0);
        const ticks = kf.every ? kf.dur / kf.every : (o.fieldHigh ? kf.dur : 1);
        kfTot = kf.dmg * (1 + dmgb + dmgArc) * (1 + elemSum) * ticks;
      }
      let directMult = Btot * exS * (1 + dmgb + dmgArc + platedB + gco + co) * fallM;
      // Secondary Irradiate (wiki): only direct hits spread, and elemental mods are 33% less effective on the spread hits.
      // irrM = the multiplier at the steady-state uptime (stacks over the 12 s Radiation lifetime); irrG = the gain at full uptime.
      // v1.99: evaluate() rescales it per target by the hits that land while the target already has 10 stacks
      // (game data: "On hitting enemies afflicted by 10 stacks of Radiation") — a target that dies first never triggers it.
      let irrM = 1, irrG = 0;
      if (arc && arc.irradiate && o.scenario === "crowd" && kind !== "radial") {
        const radSt = (procs.rad || 0) * rate * 12 * dur, upR = Math.min(1, radSt / 10);
        const n7 = Math.min(N - 1, rho * Math.PI * 49);
        let modEl = 0; for (const p of PRIM) modEl += Math.max(0, a.elem[p]); for (const t in a.extra) modEl += Math.max(0, a.extra[t]);
        const spreadEff = total > 0 ? Math.max(0, (total - 0.33 * modEl) / total) : 1;
        // v2.42 (wiki Secondary Irradiate notes, read 2026-12-25): "Galvanized Shot does not work on the spread hit", "Cannot benefit from
        // headshot or weakpoint multipliers, even if the original hit did" — both are taken out of the spread again (before: the spread
        // was 180% of the whole hit, 2.3x too much with three Galvanized Shot stacks on four status types). "Spread hits require line of
        // sight to damage enemies": o.irrLos = the share of the enemies within 7 m that are not hidden behind another one (default all).
        const dm = 1 + dmgb + dmgArc + platedB + pst * ntypes + co;
        irrG = arc.irradiate * spreadEff * n7 / Math.max(1, K) * (dm / (dm + (kills ? a.gco * ntypes * gcoS : 0))) / hsmC * (o.irrLos == null ? 1 : o.irrLos);
        irrM = 1 + irrG * upR;
        directMult *= irrM;
      }
      // DoT ticks (wiki "Damage over Time"): heat, toxin and slash tick once a second starting 1 s after the proc
      // (⌊duration − 1⌋ + 1 ticks, none if the status lasts under 1 s); electricity and gas tick right away
      const Tdur = 6 * dur;
      const ticksOf = (T) => DOT_DELAY[T] ? (Tdur >= 1 - 1e-9 ? Math.floor(Tdur - 1 + 1e-9) + 1 : 0) : Math.max(1, Math.ceil(Tdur - 1e-9));
      const dotN = Object.fromEntries(DOT_TYPES.map((T) => [T, ticksOf(T)]));
      if (a.napalm > 0) dotN.napalm = 6;
      const gasSt = Math.min(10, (procs.gas || 0) * rate * spreadHit * 6 * dur);
      const rg = Math.min(6, 3 + 0.3 * Math.max(0, gasSt - 1));
      const ng = o.scenario === "crowd" ? Math.min(N, 1 + rho * Math.PI * rg * rg) : 1;
      // separate damage instances one enemy takes per trigger pull: every projectile / pellet and its Extra Hits are their own
      // (used by the Corpus shield gate); a beam merges its multishot into one tick
      // Melee Duplicate strikes a second time (dupf = 1 + its chance); Melee Influence adds the spread of the other enemies struck
      const nI = (isBeam ? 1 : ms) * dupf * (1 + (ext.xata ? 1 : 0) + (ext.xhit > 0 ? 1 : 0)) + u * (K - 1);
      const perF = {};
      let scoreSS = 0;
      for (const fname of o.factions) {
        const fac_ = FACTIONS[fname];
        const fac = facAll + (a.bane && a.bane[fname] ? a.bane[fname] : 0);   // Roar-type buffs + faction damage mods (additive)
        let vuln = 0; for (const k in share) vuln += share[k] * facMul(fac_, k);
        let D = directMult * total * ms * vuln * hsmC * fin * fac * M * dupf * stealthM;
        // Melee Influence spread damage (wiki): while the buff is up, "affected enemies are also dealt damage equal to that
        // element's damage from the original attack", after quantization "including effects such as Condition Overload and
        // critical multipliers" — one instance per element the hit procs ("Proccing multiple elements at the same time will
        // show the sum of the spread damage"; "A hit that procs Slash will do nothing"), and "Faction Damage Bonuses apply
        // twice to Melee Influence damage and three times to the status procs it causes". Dsp = what one enemy in the 20 m
        // takes from one struck enemy, before the crit factor ttk applies. P(element T procs) from the hit's status chance:
        // ⌊sc⌋ sure procs plus one more at the remainder, each picking T by its share.
        // v2.40 the Toxin part of the hit goes past shields (wiki Toxin Damage: "It ignores enemy and player Shields, but not
        // Overguard"; Shield: "Shields absorb every Damage but Toxin") — before, only its damage over time did
        let DT = D * (share.tox || 0) * facMul(fac_, "tox") / Math.max(1e-9, vuln), DspT = 0;
        let Dsp = 0;
        if (influence && u > 0) {
          const n0 = Math.floor(sc + 1e-9), f0 = sc - n0;
          for (const T of SPREAD_EL) {
            const w = share[T] || 0; if (w <= 0) continue;
            const dq = (1 - Math.pow(1 - w, n0) * (1 - f0 * w)) * w * facMul(fac_, T);
            Dsp += dq; if (T === "tox") DspT += dq;
          }
          const dk = D / Math.max(1e-9, vuln) * fac;
          Dsp *= dk; DspT *= dk;
        }
        // the Blast statuses a hit procs spread too: each enemy within 20 m gets a Blast stack (same base damage) per swing
        // with the chance that the hit procs Blast — they fuse (30% each) and go off together at 10 stacks like any other
        let pbN = 0;
        if (influence && u > 0 && (share.blast || 0) > 0) {
          const n0 = Math.floor(sc + 1e-9), f0 = sc - n0, w = share.blast;
          pbN = (1 - Math.pow(1 - w, n0) * (1 - f0 * w)) * spreadNon;
        }
        // Xata's Whisper (wiki): extra Void hit = 26% x strength of the hit, faction and weak-point multipliers applied again;
        // Void has no faction weakness, so the element vulnerability of the hit is taken back out
        const xata = ext.xata || 0;
        if (xata) D *= 1 + xata * fac * hsmC / Math.max(0.25, vuln);
        // Resupply Extra Hit (wiki "Extra Hit"): "Weapon Hit Damage × Extra Hit Percentage × (1 + Faction Damage Bonuses)" as the
        // chosen element — the Weapon Hit Damage is the hit before the enemy's own resistances ("can be tested on an unarmored
        // enemy with no relevant resistances"), so the hit's own element vulnerability comes out and the chosen element's weakness
        // (x1.5) goes in. Wiki Resupply (read 2026-11-18): "Faction elemental weaknesses affect the extra instance's base damage.
        // A Murmur enemy with electric weakness will take : Base damage of extra instance x 0.5 x 1.5 x other DoT multipliers" —
        // the forced status takes the weakness once (the x1.5 in `per` below). An earlier note here quoted the sentence as "do not
        // calculate inside …", which is not what the page says now. Napalm ticks don't trigger it.
        if (ext.xhit > 0 && ext.xhitElem === "tox") DT += D * ext.xhit * fac * facMul(fac_, "tox") / Math.max(0.25, vuln);
        if (ext.xhit > 0) D *= 1 + ext.xhit * fac * (ext.xhitElem ? facMul(fac_, ext.xhitElem) : 1) / Math.max(0.25, vuln);
        if (Dsp > 0) { D += u * (K - 1) * Dsp; DT += u * (K - 1) * DspT; }      // the other enemies struck by the same swing spread to this one too
        const dot = {}, dotNon = {};
        // v2.21 — status effects made by an Extra Hit (Resupply's forced one per projectile). Wiki "Extra Hit" notes: "Damage over
        // Time status effects created by an Extra Hit will use the Extra Hit Damage as Modded Base Damage in their damage
        // calculations. This allows Elemental Bonuses to contribute to the Modded Base Damage of a status effect when they normally
        // would not."; "The Damage over Time formula applies Faction Damage Bonuses again, allowing status effects created by an
        // Extra Hit to 'triple-dip'"; "… will use the matching Elemental Bonuses of the weapon that triggered the hit … This also
        // works if the mod is part of a combined element, such as having both an Infected Clip and Cryo Rounds … However, an already
        // combined Elemental Bonus such as Nourish does not count as a matching Elemental Bonus for a Toxin status effect, though it
        // will still contribute to the Extra Hit's damage"; "Status Damage modded on the weapon affects the damage of status effects
        // created by Extra Hit effects". Example there: 100 base, Infected Clip → Extra Hit 100 × 1.9 × 0.3 = 57, Toxin tick
        // 57 × 1.9 × 0.5 = 54.15 (an ordinary Toxin proc: 95). With "Extra Hit Damage = Weapon Hit Damage × Extra Hit Percentage ×
        // (1 + Faction Damage Bonuses)" and "Weapon Hit Damage = Base Damage × [1 + Elemental Bonuses + …] × (1 + Damage Bonuses) ×
        // (1 + Faction Damage Bonuses) × Additional Multipliers", one forced proc is worth, against an ordinary proc of that type:
        //   xhit × total (the bracket = this layout's coefficients) × the direct-hit damage bonuses the hit carries (Galvanized
        //   status mods, Condition Overload: the hit's own damage is the base — o.xhitNoDirect leaves them out) × faction once more
        //   × (1 + the matching bonus, combined or not) / (1 + the bonus an ordinary proc gets).
        // Before v2.21 only "xhit" was applied: on a weapon with +585% elemental damage the forced Electricity/Heat/Toxin/Gas procs
        // of Resupply came out about 8 times too small (Boar Prime on Cyte-09, the community's Electricity + status damage builds).
        // The Kuva valence bonus is not counted as a matching bonus (not on the wiki).
        const xDir = (1 + dmgb + dmgArc + platedB + gco + co) / Math.max(1e-9, 1 + dmgb + dmgArc + platedB);
        const xBase = xhitP ? ext.xhit * (o.xhitOld ? 1 : total * (o.xhitNoDirect ? 1 : xDir) * fac) : 0;
        const xMatch = (T) => T === "gas" || T === "slash" ? bonus[T] : Math.max(0, a.elem[T] || 0) + tail.reduce((q, [tp, tx]) => q + (tp === T ? Math.max(0, tx) : 0), 0);   // tail = shard elements that did not join a mod of their type
        for (const T of DOT_TYPES) {
          const p = procs[T] || 0; if (p <= 0) continue;
          if (!dotN[T]) continue;
          let per = dotN[T] * hsDot * (T === "slash" ? 0.35 : 0.5) * mbd * (1 + bonus[T]) * (1 + sd + (T === "tox" ? (ext.sdTox || 0) : 0)) * facMul(fac_, T) * fin * fac * fac * (o.noComboStatus ? 1 : M);   // o.noComboStatus: app checks the pick without the combo multiplier on status (not on the wiki)
          if (xata) per *= 1 + xata * fac;      // every tick is a damage instance → its own Xata hit
          if (T === "elec") per *= n3;
          if (T === "gas") per *= ng;
          const dShare = debil && debil.comps.includes(T) && p > 0 ? (debil.n / 2) / p : 0;
          // a forced Resupply proc takes the Extra Hit's damage as its base (wiki), not the weapon hit's (v2.21: see xBase above)
          const pEff = xhitP && T === ext.xhitElem ? p - xhitP + xhitP * xBase * (o.xhitOld ? 1 : (1 + xMatch(T)) / (1 + bonus[T])) : p;
          dot[T] = pEff * per * spreadHit * (1 + dShare * (fac - 1));
          if (T !== "slash" && spreadNon > 0) dotNon[T] = p * per * spreadNon * fac;   // spread procs: faction damage x3 (wiki)
        }
        // Nightwatch Napalm (wiki): each rocket instance (multishot included) leaves a blaze of a fixed 150 Heat per tick,
        // 6 ticks with the first right away, raised only by base damage mods/arcanes, faction damage and the Kuva valence
        // bonus; it can't crit (the crit factor ttk applies is taken back out).
        let napPh = 0, napH = 0, napHdisp = 0;
        if (a.napalm > 0 && kind === "radial") {
          const tick = a.napalm * (1 + dmgb + dmgArc + platedB) * (1 + vpct), hw = facMul(fac_, "heat");
          const critF = Math.max(1, 1 + Math.min(1, cc) * (cd - 1));
          dot.napalm = tick * 6 * ms0 * fac * hw / critF;
          // wiki "Nightwatch Napalm": "Napalm ticks each have a fixed 68% chance to proc Heat status, though this Heat status uniquely
          // lasts for only 3 seconds" and "Heat status damage is affected by Heat mods" — the Heat mods count even when heat is
          // combined away (not the Valence bonus); status damage mods and faction damage (twice, as a DoT) apply too. A 3 s Heat
          // ticks at 1, 2 and 3 s (wiki "Damage over Time"); stacks refreshing each other is left out (conservative).
          // Wiki "Heat": a proc "adds a stack and refreshes the duration of all currently active heat stacks" and Heat ramps
          // "indefinitely (scaling up linearly)" while it keeps being refreshed — the blazes keep proccing every second while the
          // rockets keep landing, so every stack since the first stays active (ttk adds them up: napH = one stack's tick x the
          // procs of one tick of a rocket's blazes). The display value keeps the old 3-tick count per proc.
          const hTick = 0.5 * tick * (1 + Math.max(0, a.elem.heat || 0)) * (1 + sd) * hw * fac * fac / critF;
          napH = hTick * 0.68 * ms0;
          napHdisp = 0.68 * 6 * ms0 * 3 * hTick;
          // the same Heat procs strip armor (wiki "Heat": "reduces their armor by up to 50%", 15/30/40/50% over 2 s, regained over 6 s
          // after the proc ends). Only the tick that lands right away is counted per rocket (conservative): 68% per multishot instance.
          napPh = 0.68 * ms0;
        }
        // wiki Blast Damage: "Blast Proc Damage = 0.3 × Modded Base Damage × (1 + Faction Damage Bonuses) × (1 + Status Damage
        // Bonuses)", Modded Base Damage itself × (1 + Faction) — "Faction Damage Bonuses apply twice to Blast procs" (like DoTs)
        // v2.21: a forced Blast proc of an Extra Hit takes the Extra Hit's damage as its Modded Base Damage too (before: counted as a full ordinary proc)
        const blastP = (procs.blast || 0) - (xhitP && ext.xhitElem === "blast" && !o.xhitOld ? xhitP * (1 - xBase) : 0);
        const blast = blastP * 0.3 * mbd * (1 + sd) * fin * fac * fac * (o.noComboStatus ? 1 : M) * (xata ? 1 + xata * fac : 1);
        // v2.49 Melee Afflictions: per DoT type the procs of this hit, their summed Modded Base Damage (wiki: base × damage × faction once ×
        // status damage × other multipliers) and what one tick makes of it (see affOf)
        let aff = null;
        if (o.arcane === "melee_afflictions" && isMelee) {
          aff = { n: {}, m: {}, k: {}, g: 1 + sd, fac };
          for (const T of DOT_TYPES) {
            const p = procs[T] || 0; if (p <= 0 || !dotN[T] || T === "napalm") continue;
            aff.n[T] = p; aff.m[T] = p * hsDot * mbd * (1 + sd) * fin * fac * M;
            aff.k[T] = (T === "slash" ? 0.35 : 0.5) * (T === "tox" || T === "elec" ? 1 + bonus[T] : 1) * facMul(fac_, T) * (T === "elec" ? n3 : T === "gas" ? ng : 1);
          }
        }
        const vm0 = 4.25, dsum = Object.values(dot).reduce((s, x) => s + x, 0) + napHdisp;
        const dispDirect = D * vm0, dispDot = dsum * vm0, dispBlast = blast * vm0;
        const dispDotBy = {}; for (const T in dot) dispDotBy[T] = dot[T] * vm0;
        if (napHdisp > 0) dispDotBy.napalmHeat = napHdisp * vm0;
        perF[fname] = {
          D, D0: D * first0, DT, nI, irrM, irrG, Dnon: Dsp * spreadNon, DnonT: DspT * spreadNon, pbN, kf: kfTot * fac, blast, dot, dotNon, napH, F: arc && arc.flatPerProc ? arc.flatPerProc * procSum * fin * fac : 0,
          pv: (procs.viral || 0) * spreadHit, ph: ((procs.heat || 0) + napPh) * spreadHit, pc: (procs.corr || 0) * spreadHit, pk: (procs.cold || 0) * spreadHit, pm: (procs.mag || 0) * spreadHit,
          pp: kind === "radial" ? 0 : (procs.punct || 0) * spreadHit,
          aff,
          pvN: (procs.viral || 0) * spreadNon, phN: (procs.heat || 0) * spreadNon, pcN: (procs.corr || 0) * spreadNon, pkN: (procs.cold || 0) * spreadNon,
          dispDirect, dispDot, dispBlast, dispDotBy,
        };
        scoreSS += Math.log(Math.max(1e-9, dispDirect + dispDot + dispBlast));
      }
      // the element concept is about the mods: elements an ability adds on top (Nourish viral, Electric Shield …) are left out
      let shareC = share;
      if (o.concept && o.concept.length && Object.keys(abilEl).length) {
        const cc2 = {}; let tc = 0;
        for (const k in coef) { const v = Math.max(0, coef[k] - (abilEl[k] || 0)); if (v > 0) { cc2[k] = v; tc += v; } }
        if (tc > 0) { shareC = {}; for (const k in cc2) shareC[k] = cc2[k] / tc; }
      }
      const cD = conceptDist(shareC, procs, o);
      scoreSS -= 50 * cD;      // a layout that breaks the element concept is used only when no layout keeps it
      if (!best || scoreSS > best.scoreSS) {
        best = { irrG, encP, tdM, tdFr, tdFill: a.surgeMag || 0, tendN: tdF, punctMax: a.punctMax || 0, sdv: a.sdv || 0, tauLam: procs.tau || 0, debilLam: debil ? debil.lam : 0, debilWin: debil ? debil.win : 0, conceptOk: cD === 0, conceptD: cD, nLayouts: allLayouts.length, scoreSS, exS, exChain, sniperM, evoM, vigil: a.vigil, glad: a.glad, perF, layout: L, share, procs, waveAoe, cc, cd, critf: 1 + cc * (cd - 1) + (a.nc ? Math.max(0, 1 - cc) * a.nc : 0), sc, ms, rate, frRaw, magS, tMag, frHand, handOver: frHand != null && frRaw > frHand * 1.0005, accF, M, tierNow, K, N, u, ntypes, gco, co, nc: a.nc || 0, dmgb: dmgb + dmgArc + platedB, sd, dur, total, Btot, mbd, Tdur, dotN, fArc, hsFrac, hsM,
          fallM, ogM: (arc && arc.ogMult ? arc.ogMult : 1) * (1 + 0.5 * (share.void || 0)), frozenM: arc && arc.frozenMult && isMelee ? arc.frozenMult : 0, coldVuln: arc && arc.coldVuln ? arc.coldVuln : 0 };
      }
    }
    // chaining / ricocheting shots (wiki Incarnon notes via convert.py CHAIN): hits that jump on from every enemy struck
    if (best && chainA && o.scenario === "crowd" && N > 1) best.chain = chainA;
    if (best && atk.killField) best.kfR = atk.killField.r;
    // ammo: seconds of continuous fire from a full load, and ammo packs needed per minute
    // Incarnon Form: its own pool (charges), untouched by mods and ammo efficiency; the form ends when it runs out
    const incOf = atk.inc || (atk.parts && atk.parts[0].inc);
    if (best && incOf) {
      const rounds = atk.incAmmo || (atk.parts && atk.parts[0].incAmmo) || 0;
      const cost = atk.ammoCost != null ? atk.ammoCost : atk.parts && atk.parts[0].ammoCost != null ? atk.parts[0].ammoCost : 1;
      // v2.08: "Multishot consumes ammo directly from Capacity" (the evoMult perks) — wiki Braton note "In the case of Incarnon
      // Form, it pulls directly from its magazine", Torid "it pools directly from its magazine": every projectile spends a round,
      // so the form's pool lasts 1 / n as long (shown only; the kill speed assumes the form stays up)
      const drainN = a.evoMult > 0 ? Math.max(1, best.ms / Math.max(1e-9, best.accF || 1)) : 1;
      best.inc = { rounds, sec: rounds ? rounds / Math.max(1e-6, rate * cost * drainN) : null, drainN };
    } else if (best && weapon.ammoMax && !isMelee) {
      const magN = atk.mag ? magCap(atk.mag) : 0, maxA = weapon.ammoMax * (1 + a.ammoMax);
      const cost = atk.ammoCost != null ? atk.ammoCost : atk.parts && atk.parts[0].ammoCost != null ? atk.parts[0].ammoCost : 1;
      const use = rate * cost * (1 - Math.min(0.75, a.ammoEff)) * (1 - galeG);      // all sources together cap at 75% (Hotfix 44.1.3); Gale Force shots are free
      best.ammo = { sustain: (magN + maxA) / Math.max(1e-6, use), use, mag: magN, max: maxA, pickup: weapon.ammoPickup || 0,
        packsPerMin: weapon.ammoPickup ? use * 60 / weapon.ammoPickup : null, conv: a.ammoConv };
      // Cyte-09 Resupply refills the magazine on every cast, so the reserve never runs dry (players use it as infinite ammo)
      if (ext.reloadCast != null) Object.assign(best.ammo, { sustain: Infinity, packsPerMin: null, resupply: true });
    }
    return best;
  }

  /* ---------- mod capacity (wiki "Polarity", "Stance") ---------- */
  // Orokin Catalyst assumed: capacity = 2 x max rank (60, or 80 for rank-40 Kuva/Tenet/Coda); melee: matching maxed stance +10.
  // A matching polarity halves a mod's drain (rounded up), a different polarity adds 25% (rounded up); one forma re-polarizes one slot.
  function modDP(m) {
    if (!m) return null;
    if (m.id === "__riven") return { d: 18, p: "*", id: m.id };          // rank-8 riven; its polarity is assumed to match a slot
    return { d: m.drain != null ? m.drain : 10, p: m.pol && m.pol !== "universal" ? m.pol : "", id: m.id };
  }
  const halfD = (d) => Math.ceil(d / 2), badD = (d) => Math.round(d * 1.25);   // in game: 9 in a wrong slot → 11 (11.25 rounded), matched 15 → 8
  // asg: where each mod lands — slot polarity and drain there (how: match | forma | neutral | bad), for the arsenal-style cards
  function slotCost(normal, slotPols, k) {
    const free = {}; let neutral = 0;
    for (const p of slotPols) { if (p) free[p] = (free[p] || 0) + 1; else neutral++; }
    let cost = 0; const left = [], wild = [], formaPols = [], asg = [];
    const put = (m, slot, c, how) => { cost += c; asg.push({ id: m.id, pol: m.p, slot, cost: c, how }); };
    for (const m of normal.slice().sort((x, y) => y.d - x.d)) {
      if (m.p === "*") { wild.push(m); continue; }
      if (m.p && free[m.p] > 0) { free[m.p]--; put(m, m.p, halfD(m.d), "match"); } else left.push(m);
    }
    for (const m of wild) {
      const pk = Object.keys(free).find((p) => free[p] > 0);
      if (pk) { free[pk]--; put(m, pk, halfD(m.d), "match"); } else left.push(m);
    }
    left.sort((x, y) => y.d - x.d);
    // v2.36 innate Universal slot (Corecracker "Any"): wiki Polarity "Any - O (Any polarity except Umbra)" — matches the most expensive
    // mod that has no slot of its own; it used to count as a mismatched slot (one Forma too many)
    while (free.omni > 0) { const i = left.findIndex((m) => m.p && m.p !== "umbra"); if (i < 0) break; const m = left.splice(i, 1)[0]; free.omni--; put(m, "omni", halfD(m.d), "match"); }
    const badList = []; for (const p in free) for (let i = 0; i < free[p]; i++) badList.push(p);
    const badSlots = badList.length;
    // forma the slots under the biggest leftover mods: re-polarize mismatched slots first, then empty ones
    const fm = left.filter((m) => m.p), rest = left.filter((m) => !m.p);
    const kk = Math.min(k, fm.length, badSlots + neutral);
    for (let i = 0; i < kk; i++) { put(fm[i], fm[i].p, halfD(fm[i].d), "forma"); formaPols.push(fm[i].p === "*" ? "riven" : fm[i].p); }
    let neutLeft = neutral - Math.max(0, kk - badSlots), badLeft = Math.max(0, badSlots - kk);
    const badRemain = badList.slice(Math.min(kk, badSlots));
    const place = fm.slice(kk).concat(rest).sort((x, y) => y.d - x.d);
    for (const m of place) {
      if (neutLeft > 0) { neutLeft--; put(m, "", m.d, "neutral"); }
      else if (badLeft > 0) { badLeft--; put(m, badRemain.shift() || "", badD(m.d), "bad"); }
      else return { cost: Infinity, used: kk, formaPols, asg };
    }
    return { cost, used: kk, formaPols, asg };
  }
  // fewest forma that make the build fit (formaMax = limit; null = up to every slot)
  function capacityPlan(weapon, mods, formaMax) {
    const cap = 2 * (weapon.rank || 30) + (weapon.slot === "melee" && !weapon.pseudo ? 10 : 0);
    const normal = [], exi = [];
    for (const m of mods) { const x = modDP(m); if (x) (m.exilus ? exi : normal).push(x); }
    const slotPols = (weapon.pol || []).slice(0, 8);
    while (slotPols.length < 8) slotPols.push("");
    const xp = weapon.xpol || "";
    let xOpts = [{ cost: 0, f: 0 }];
    if (exi.length) {
      const m = exi[0], a = (slot, cost, how) => ({ id: m.id, pol: m.p, slot, cost, how });
      xOpts = m.p && (m.p === xp || m.p === "*") ? [{ cost: halfD(m.d), f: 0, asg: a(xp, halfD(m.d), "match") }]
        : [{ cost: xp ? badD(m.d) : m.d, f: 0, asg: a(xp, xp ? badD(m.d) : m.d, xp ? "bad" : "neutral") }, { cost: halfD(m.d), f: 1, pol: m.p, asg: a(m.p, halfD(m.d), "forma") }];
    }
    const fmax = Math.min(9, formaMax == null ? 9 : formaMax);
    let best = null;
    for (let f = 0; f <= fmax; f++) {
      for (const xo of xOpts) {
        if (xo.f > f) continue;
        const r = slotCost(normal, slotPols, f - xo.f);
        const tot = r.cost + xo.cost;
        const plan = { drain: tot, cap, forma: r.used + xo.f, formaPols: r.formaPols.concat(xo.pol ? ["exilus:" + xo.pol] : []), asg: r.asg.concat(xo.asg ? [xo.asg] : []) };
        if (tot <= cap) return Object.assign(plan, { fits: true });
        if (!best || tot < best.drain) best = plan;
      }
    }
    return Object.assign(best || { drain: Infinity, cap, forma: 0, formaPols: [], asg: [] }, { fits: false });
  }

  /* ---------- optimizer (beam + 1-swap) ---------- */
  // two mods that can't be equipped together: variants of one mod (group) or the game's "Incompatible Mods" list (wiki
  // Module:Mods/data, e.g. Critical Delay ↔ Point Strike, Comet/Ripper/Serrated Rounds)
  function clash(a, b) {
    if (!a || !b || a === b) return false;
    if (a.group && b.group && a.group === b.group) return true;
    return !!((a.excl && b.en && a.excl.includes(b.en)) || (b.excl && a.en && b.excl.includes(a.en)));
  }
  function conflicts(mod, chosen) {
    for (const m of chosen) {
      if (m.id === mod.id) return true;
      if (clash(mod, m)) return true;
    }
    return false;
  }
  // 8 normal slots + 1 exilus slot (exilus-only utility mods)
  function fits(c, mods, slots) {
    if (conflicts(c, mods)) return false;
    const nx = mods.filter((m) => m && m.exilus).length;
    return c.exilus ? nx < 1 : mods.length - nx < slots;
  }
  // v2.40 speed: the hill climbs from several starts meet the same mod sets again and again — one score per set and condition
  // (oo._memo is set by optimize for one weapon, attack, valence and arcane; every element arrangement is tried, so the order of the
  // mods doesn't matter unless the slot order is fixed)
  function scorer(weapon, atk, oo) {
    const memo = oo.elemOrder && oo.elemOrder.length ? null : oo._memo;
    if (!memo) return (mods) => evaluate(weapon, atk, mods, oo).score;
    return (mods) => {
      const key = mods.map((m) => m.id).sort().join(",");
      let v = memo.get(key);
      if (v === undefined) { v = evaluate(weapon, atk, mods, oo).score; memo.set(key, v); }
      return v;
    };
  }
  function beamSearch(weapon, atk, cands, oo, slots, beamW, locked, nLocal) {
    const ev = scorer(weapon, atk, oo);
    const capOk = (mods) => oo.noCapacity || capacityPlan(weapon, mods, oo.formaMax).fits;
    const steps = slots + (cands.some((c) => c.exilus) ? 1 : 0);
    let beam = [{ mods: locked.slice(), score: ev(locked) }];
    for (let step = locked.length; step < steps; step++) {
      const next = [], seen = new Set();
      for (const b of beam) for (const c of cands) {
        if (!fits(c, b.mods, slots)) continue;
        const mods = b.mods.concat([c]);
        const key = mods.map((m) => m.id).sort().join(",");
        if (seen.has(key)) continue;
        seen.add(key);
        if (!capOk(mods)) continue;
        next.push({ mods, score: ev(mods) });
      }
      if (!next.length) break;
      next.sort((x, y) => y.score - x.score);
      beam = next.slice(0, beamW);
    }
    return beam.slice(0, nLocal).map((b) => localImprove(weapon, atk, cands, oo, slots, locked, b));
  }
  // one-swap hill climb: replace any unlocked mod with any candidate while the score improves
  function localImprove(weapon, atk, cands, oo, slots, locked, b) {
    const ev = scorer(weapon, atk, oo);
    const capOk = (mods) => oo.noCapacity || capacityPlan(weapon, mods, oo.formaMax).fits;
    let improved = true, guard = 0;
    while (improved && guard++ < 12) {
      improved = false;
      for (let i = 0; i < b.mods.length; i++) {
        if (locked.includes(b.mods[i])) continue;
        const rest = b.mods.slice(0, i).concat(b.mods.slice(i + 1));
        for (const c of cands) {
          if (!fits(c, rest, slots) || !capOk(rest.concat([c]))) continue;
          const s = ev(rest.concat([c]));
          if (s > b.score * 1.0000001) { b.mods = rest.concat([c]); b.score = s; improved = true; }
        }
      }
    }
    return b;
  }

  // v2.40 the search in independent pieces, so the page can spread them over the computer's cores: ① one beam search per (valence,
  // arcane) pair — a narrow screening one when there are more than three pairs — ② full searches for the best pairs, ③ the rest
  // (optimize with cfg.done = the finished pieces). optimize alone runs the same pieces one after the other: same result.
  const pieceKey = (t) => t.kind + "|" + JSON.stringify(t.val || null) + "|" + t.arcane;
  function searchPieces(o, cfg) {
    const valOpts = cfg.valOptions && cfg.valOptions.length ? cfg.valOptions : [o.val];
    const arcOpts = cfg.arcOptions && cfg.arcOptions.length ? cfg.arcOptions : [o.arcane];
    const kind = valOpts.length * arcOpts.length <= 3 ? "full" : "screen", out = [];
    for (const val of valOpts) for (const arcane of arcOpts) out.push({ kind, val, arcane });
    return out;
  }
  // the best pairs of the screening (plus the best of each distinct valence among the top) that get a full search
  function fullPieces(screen) {
    const chosen = [], seenV = new Set();
    for (const sc of screen.slice().sort((x, y) => y.score - x.score)) {
      const vk = sc.val ? sc.val.type : "-";
      if (chosen.length < 3 || (!seenV.has(vk) && chosen.length < 5)) { chosen.push({ kind: "full", val: sc.val, arcane: sc.arcane }); seenV.add(vk); }
      if (chosen.length >= 5) break;
    }
    return chosen;
  }
  function runPiece(weapon, atk, cands, o, cfg, t) {
    const oo = Object.assign({}, o, { val: t.val, arcane: t.arcane }, t.kind === "full" ? { layoutTTK: true } : {});   // full searches: exact element arrangement
    oo.targets = o.targets || targetsFor(oo); oo._fast = true; oo._memo = t.memo || new Map();
    return t.kind === "full" ? beamSearch(weapon, atk, cands, oo, cfg.slots || 8, cfg.beam || 100, cfg.locked || [], 8) : beamSearch(weapon, atk, cands, oo, cfg.slots || 8, 6, cfg.locked || [], 1);
  }
  function optimize(weapon, atk, cands, o, cfg, progress) {
    const slots = cfg.slots || 8, beamW = cfg.beam || 100, locked = cfg.locked || [];
    const arcOpts = cfg.arcOptions && cfg.arcOptions.length ? cfg.arcOptions : [o.arcane];
    const memos = new Map(), memoOf = (tag, val, arcane) => { const k = tag + JSON.stringify(val) + "|" + arcane; if (!memos.has(k)) memos.set(k, new Map()); return memos.get(k); };
    const mk = (val, arcane) => { const oo = Object.assign({}, o, { val, arcane }); oo.targets = o.targets || targetsFor(oo); oo._memo = memoOf("s", val, arcane); oo._fast = true; return oo; };
    const mkX = (val, arcane) => Object.assign(mk(val, arcane), { layoutTTK: true, _memo: memoOf("x", val, arcane) });   // full searches: exact element arrangement
    const results = [];
    const push = (list, val, arcane) => { for (const b of list) results.push({ mods: b.mods, score: b.score, val, arcane }); };
    const piece = (t) => (cfg.done && cfg.done[pieceKey(t)]) || runPiece(weapon, atk, cands, o, cfg, Object.assign({ memo: memoOf(t.kind === "full" ? "x" : "s", t.val, t.arcane) }, t));
    const first = searchPieces(o, cfg), screenOnly = first[0].kind === "screen", screen = [];
    first.forEach((t, i) => {
      const r = piece(t);
      push(r, t.val, t.arcane); screen.push({ val: t.val, arcane: t.arcane, score: r[0].score });
      if (progress) progress((screenOnly ? 0.6 : 1) * (i + 1) / first.length);
    });
    if (screenOnly) fullPieces(screen).forEach((t, i, all) => { push(piece(t), t.val, t.arcane); if (progress) progress(0.6 + 0.4 * (i + 1) / all.length); });
    // v1.67 dominant-mod restart: one mod that is huge on its own (Semi-Shotgun Cannonade +240%) pulls every partial
    // build of the beam toward itself, and the beam never sees the sets without it. Search once more without the best
    // set's most important mod (the one whose removal costs the most) under the same valence/arcane.
    if (results.length && !cfg.noRestart) {
      const top = results.slice().sort((x, y) => y.score - x.score)[0], oo = mkX(top.val, top.arcane);
      let key = null, drop = 0;
      top.mods.forEach((m, i) => {
        if (!m || locked.includes(m)) return;
        const d = top.score - evaluate(weapon, atk, top.mods.filter((_, j) => j !== i), oo).score;
        if (d > drop) { drop = d; key = m; }
      });
      if (key) push(beamSearch(weapon, atk, cands.filter((c) => c.id !== key.id), oo, slots, beamW, locked, 4), top.val, top.arcane);
    }
    // v1.67 cross-arcane check: each arcane is searched on its own, and a mod set can be the best one under arcane A
    // while A's own beam never reaches it (Corinth Prime: the Blaze/Seeking Force set found under Plated Round scored
    // 2.42 with Merciless, but the Merciless beam stopped at 2.14 — a 7% worse recommendation). Re-score the leading
    // mod sets with every arcane option, then hill-climb the best few under the arcane they now carry.
    if (arcOpts.length > 1 && results.length) {
      const seenK = new Set(), lead = [];
      for (const r of results.slice().sort((x, y) => y.score - x.score)) {
        const k = r.mods.map((m) => m.id).sort().join(",") + "|" + JSON.stringify(r.val);
        if (seenK.has(k)) continue; seenK.add(k); lead.push(r); if (lead.length >= 6) break;
      }
      const xs = [];
      for (const r of lead) for (const arcane of arcOpts) {
        if (arcane === r.arcane) continue;
        xs.push({ mods: r.mods.slice(), score: evaluate(weapon, atk, r.mods, mkX(r.val, arcane)).score, val: r.val, arcane });
      }
      const best0 = Math.max(...results.map((r) => r.score));
      xs.sort((x, y) => y.score - x.score);
      for (const x of xs.slice(0, 3)) {
        if (x.score < best0 * 0.97) break;
        results.push(x);
        const b = localImprove(weapon, atk, cands, mkX(x.val, x.arcane), slots, locked, { mods: x.mods.slice(), score: x.score });
        results.push({ mods: b.mods, score: b.score, val: x.val, arcane: x.arcane });
      }
    }
    // community builds read in full from their source (docs/community/builds, kind "read"): scored under the same
    // conditions and allowed to win, so the one recommendation is the best of the search and of what players run.
    // Only the valences/arcanes the search itself may use (the user's settings); riven only when the user's riven is in.
    if (cfg.seeds && cfg.seeds.length) {
      const hasRiv = locked.some((m) => m && m.id === "__riven");
      const lead = results.slice().sort((x, y) => y.score - x.score).slice(0, 5);
      const vals = [], arcs = [];
      for (const r of lead) { if (!vals.some((v) => JSON.stringify(v) === JSON.stringify(r.val))) vals.push(r.val); if (!arcs.includes(r.arcane)) arcs.push(r.arcane); }
      for (const s of cfg.seeds) {
        const mods = (s.mods || []).filter(Boolean);
        if (mods.some((m) => m.id === "__riven") !== hasRiv) continue;
        if (mods.filter((m) => !m.exilus).length > slots || mods.filter((m) => m.exilus).length > 1) continue;
        let bad = false; for (let i = 0; i < mods.length && !bad; i++) for (let j = i + 1; j < mods.length; j++) if (clash(mods[i], mods[j])) { bad = true; break; }
        if (bad) continue;
        const sArcs = arcs.slice(); if (s.arcane !== undefined && arcOpts.includes(s.arcane) && !sArcs.includes(s.arcane)) sArcs.push(s.arcane);
        for (const val of vals) for (const arcane of sArcs) {
          results.push({ mods, score: evaluate(weapon, atk, mods, mkX(val, arcane)).score, val, arcane, community: s.name || true });
        }
      }
    }
    const uniq = new Map();
    for (const r of results) {
      const key = r.mods.map((m) => m.id).sort().join(",") + "|" + (r.val ? r.val.type + r.val.pct : "") + "|" + r.arcane;
      const prev = uniq.get(key);
      if (!prev || prev.score < r.score) uniq.set(key, prev && prev.community && !r.community ? Object.assign({}, r, { community: prev.community }) : r);
      else if (r.community && !prev.community) prev.community = r.community;   // same build found by the search and run by players
    }
    const out = Array.from(uniq.values()).sort((x, y) => y.score - x.score);
    // screening results were scored with the fast arrangement pick: re-score the leaders exactly;
    // an exilus mod that adds nothing to kill speed is dropped (the page suggests one for convenience/ammo instead)
    for (const r of out.slice(0, 40)) {
      const oo = mkX(r.val, r.arcane);
      r.score = evaluate(weapon, atk, r.mods, oo).score;
      const xi = r.mods.findIndex((m) => m && m.exilus);
      if (xi >= 0) {
        const without = r.mods.filter((_, i) => i !== xi), s0 = evaluate(weapon, atk, without, oo).score;
        if (s0 >= r.score / 1.002) { r.mods = without; r.score = s0; }
      }
    }
    out.sort((x, y) => y.score - x.score);
    // near ties (within 2% of the best, user's choice 2026-11-02): put first the build that holds up best when the fight
    // differs — stacks held the whole time / starting from zero, and each faction on its own
    if (out.length > 1 && o.robustTie !== false) {
      const band = out.filter((r) => r.score >= out[0].score * 0.98).slice(0, 8);
      const alts = [];
      if (o.scenario === "crowd") alts.push({ killRamp: false }, { kills: false });
      if ((o.factions || []).length > 1) for (const f of o.factions) alts.push({ factions: [f] });
      if (band.length > 1 && alts.length) {
        const sc = band.map((r) => alts.map((p) => {
          const oo = Object.assign({}, o, p, { val: r.val, arcane: r.arcane, layoutTTK: true }); oo.targets = targetsFor(oo);
          return evaluate(weapon, atk, r.mods, oo).score;
        }));
        const best = alts.map((_, j) => Math.max(...sc.map((row) => row[j])));
        band.forEach((r, i) => { r.robust = Math.exp(sc[i].reduce((t, v, j) => t + Math.log(Math.max(1e-9, v / best[j])), 0) / alts.length); });
        // a build players actually run wins a near tie (robustness within 1%) over one only the search found (2026-11-03)
        band.sort((x, y) => (!!x.community !== !!y.community && Math.abs(y.robust - x.robust) < 0.01 ? (y.community ? 1 : -1) : 0) || (y.robust - x.robust) || (y.score - x.score));
        out.splice(0, band.length, ...band);
      }
    }
    return out;
  }

  root.WFEngine = { tendrilAvg, clash, evaluate, optimize, searchPieces, fullPieces, runPiece, pieceKey, defaults, targetsFor, levelsOf, conceptDist, enemyStats, FACTIONS, UNITS, PRIM, COMBO, aggregate, comboMult, comboAvg, ttk, capacityPlan };
})(typeof self !== "undefined" ? self : globalThis);
