// body capacity for the range-dump builds (2026-12-22), app frame calculator
const C = {}; C.window = C; C.globalThis = C; C.self = C; require("vm").createContext(C); const fs = require("fs"), path = require("path");
for (const f of ["data/frame_mods.js", "src/framecalc.js"]) require("vm").runInContext(fs.readFileSync(path.resolve(__dirname, "../../..", f), "utf8"), C);
const am = (en) => C.WF_FRAME_MODS.find((m) => m.en === en) || (() => { throw new Error(en); })();
const run = (n, aura, mods) => console.log(n.padEnd(26), JSON.stringify(C.WF_FrameCalc._capacity("Brysko", am(aura), mods.map(am))));
console.log(JSON.stringify(C.WF_FRAME_POL.Brysko));
const X = ["Blind Rage", "Archon Intensify", "Narrow Minded", "Fleeting Expertise", "Primed Flow", "Equilibrium", "Archon Vitality"];
run("old (Persistence)", "Growing Power", ["Blind Rage", "Archon Intensify", "Primed Flow", "Equilibrium", "Primed Continuity", "Steel Fiber", "Archon Vitality", "Rapid Resilience", "Power Drift"]);
for (const l of ["Adaptation", "Rapid Resilience", "Steel Fiber"]) run("X + " + l, "Growing Power", [...X, l, "Power Drift"]);
run("X Vitality + Adaptation", "Growing Power", [...X.map((x) => x === "Archon Vitality" ? "Vitality" : x), "Adaptation", "Power Drift"]);
run("X Intensify + Adaptation", "Growing Power", [...X.map((x) => x === "Archon Intensify" ? "Intensify" : x), "Adaptation", "Power Drift"]);
