// Brysko warframe capacity (2026-12-22, the app frame calculator); the hound is counted by hand in README
const C = {}; C.window = C; C.globalThis = C; C.self = C; require("vm").createContext(C); const fs = require("fs"), path = require("path");
for (const f of ["data/frame_mods.js", "src/framecalc.js"]) require("vm").runInContext(fs.readFileSync(path.resolve(__dirname, "../../..", f), "utf8"), C);
const am = (en) => C.WF_FRAME_MODS.find((m) => m.en === en) || (() => { throw new Error(en); })();
const run = (n, aura, mods) => console.log(n, JSON.stringify(C.WF_FrameCalc._capacity("Brysko", am(aura), mods.map(am))), mods.map((m) => am(m).ko + "/" + am(m).pol + am(m).drain).join(" · "));
const B = ["Blind Rage", "Intensify", "Primed Flow", "Equilibrium", "Primed Continuity", "Steel Fiber", "Archon Vitality", "Rapid Resilience", "Power Drift"];
console.log(JSON.stringify(C.WF_FRAME_POL.Brysko));
run("main", "Growing Power", B); run("vitality", "Growing Power", B.map((x) => x === "Archon Vitality" ? "Vitality" : x)); run("AI", "Growing Power", B.map((x) => x === "Intensify" ? "Archon Intensify" : x)); run("UI", "Growing Power", B.map((x) => x === "Intensify" ? "Umbral Intensify" : x));
