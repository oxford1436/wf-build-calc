// Sancti Magistar heavy slam with the user's riven (Acri-critaata, in Primed Pressure Point's slot, 2026-12-17 Arsenal):
// every one-mod swap of the other seven slots, four conditions; dps = one slam's damage × slams per second vs the build as equipped.
const p = require("playwright"); const fs = require("fs"); const repo = process.env.WFREPO || "/home/claude/wf-build-calc";
const src = fs.readFileSync(__dirname + "/magistar_scan.js", "utf8");
const BUILD = JSON.parse(src.match(/const BUILD = (\[[^\]]*\]);/)[1]);
const F = eval("(" + src.match(/const F = (\{[\s\S]*?\});/)[1] + ")");
const VARS = [{ v: "kept", o: { killRamp: false } }, { v: "kept,noSlamCombo", o: { killRamp: false, slamNoCombo: true } }, { v: "from0" }, { v: "from0,noSlamCombo", o: { slamNoCombo: true } }];
const RIV = [["cc", 2.193], ["dmg", 1.907], ["cd", 1.107], ["sc", -0.793]], RSLOT = 1;
(async () => {
  const b = await p.chromium.launch(); const pg = await b.newPage();
  const S = { w: "sancti_magistar", a: 2, evo: { 2: 1, 3: 0, 4: 2 }, f: F, mb: ["nira_hatred", "nira_anguish", "tenacious_bond"], s: [] };
  const h = Buffer.from(JSON.stringify(S), "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  await pg.goto("file://" + repo + "/index.html#s=" + h); await pg.waitForFunction(() => window.WF_APP && window.WF_APP.st.weapon && (window.WF_APP.st.base || window.WF_APP.st.weapon).id === "sancti_magistar", null, { timeout: 120000 });
  await pg.waitForTimeout(1500);
  const r = await pg.evaluate(({ BUILD, VARS, RIV, RSLOT }) => {
    const A = window.WF_APP, E = window.WFEngine, st = A.st, MODS = window.WF_MODS;
    const ids = BUILD.map((n) => (MODS.find((m) => m.en === n) || { id: "?" + n }).id); ids[RSLOT] = "__riven";
    const byId = Object.fromEntries(MODS.map((m) => [m.id, m]));
    const clash = (a, b) => a && b && a !== b && ((a.group && b.group && a.group === b.group) || (a.excl && b.en && a.excl.includes(b.en)) || (b.excl && a.en && b.excl.includes(a.en)));
    const cands = A.candidateMods(st.weapon, st.weapon.attacks[st.atk], {}).filter((m) => !m.exilus);
    const opts = VARS.map((V) => { const o = Object.assign(A.readOpts(), V.o || {}); o.targets = E.targetsFor(o); return o; });
    const riv = A.effFromStats(RIV);
    const dps = (a, o) => { const x = A.evalBuild(a, null, "melee_exposure", o, riv, null, st.weapon); const fs = Object.keys(x.perF); return x.critf * Math.exp(fs.reduce((s, f) => s + Math.log(x.perF[f].perShot), 0) / fs.length) * x.rate; };
    const base = opts.map((o) => dps(ids, o)); const rows = [];
    for (let s = 0; s < ids.length; s++) { if (s === RSLOT) continue;
      const others = ids.filter((_, i) => i !== s).map((id) => byId[id]).filter(Boolean);
      // dropping the slot
      { const a = ids.slice(); a.splice(s, 1); rows.push({ out: ids[s], in: "(empty)", r: opts.map((o, i) => +(dps(a, o) / base[i]).toFixed(3)) }); }
      for (const c of cands) { if (ids.includes(c.id) || others.some((m) => clash(c, m))) continue;
        const a = ids.slice(); a[s] = c.id; let rr; try { rr = opts.map((o, i) => +(dps(a, o) / base[i]).toFixed(3)); } catch (e) { continue; }
        rows.push({ out: ids[s], in: c.id, r: rr }); } }
    return { n: cands.length, rows };
  }, { BUILD, VARS, RIV, RSLOT });
  r.rows.forEach((x) => { x.min = Math.min(...x.r); });
  r.rows.sort((a, b) => b.min - a.min);
  fs.writeFileSync(process.argv[2] || "swap_out.json", JSON.stringify(r, null, 1));
  console.log("cands", r.n); for (const x of r.rows.slice(0, 15)) console.log(x.out.padEnd(22), "->", x.in.padEnd(26), x.r.join(" / "), "min", x.min);
  console.log("-- drop each slot"); for (const x of r.rows.filter((x) => x.in === "(empty)")) console.log(x.out.padEnd(22), x.r.join(" / "));
  // best replacement per slot
  console.log("-- best per slot"); const seen = new Set(); for (const x of r.rows) { if (x.in === "(empty)" || seen.has(x.out)) continue; seen.add(x.out); console.log(x.out.padEnd(22), "->", x.in.padEnd(26), x.r.join(" / ")); }
  await b.close();
})();
