// final body: Sure Footed in the exilus slot (wiki: Exilus mod, 9 Vazarin), Fortitude in a normal slot; Umbral Intensify goes in a slot without polarity
const C = {}; C.window = C; C.globalThis = C; C.self = C; require("vm").createContext(C); const fs = require("fs"), path = require("path");
for (const f of ["data/frame_mods.js", "src/framecalc.js"]) require("vm").runInContext(fs.readFileSync(path.resolve(__dirname, "../../..", f), "utf8"), C);
const am = (en) => Object.assign({}, C.WF_FRAME_MODS.find((m) => m.en === en) || (() => { throw new Error(en); })(), en === "Sure Footed" ? { ex: true } : {});
const run = (n, mods) => { const m = mods.map(am), s = (k) => Math.round(100 + 100 * m.reduce((a, x) => a + ((x.stats || {})[k] || 0), 0)); console.log(n.padEnd(34), JSON.stringify(C.WF_FrameCalc._capacity("Brysko", am("Growing Power"), m)), "str", s("str") + 25, "dur", s("dur"), "rng", s("rng"), "eff", s("eff")); };
const X = ["Blind Rage", "Narrow Minded", "Fleeting Expertise", "Primed Flow", "Equilibrium", "Fortitude", "Sure Footed"];
for (const i of ["Archon Intensify", "Intensify", "Umbral Intensify"]) for (const l of ["Adaptation", "Archon Vitality"]) run(i + " + " + l, [...X, i, l]);
