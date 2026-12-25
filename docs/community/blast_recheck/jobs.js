// Conditions = the ones recorded for each page (u45/v235/*.json, brysko/gen24.py) with the confirmed Blast rule (blastKillShot on = engine default).
const HEAVY = 'single+{"tier":"heavy"}', KEEP = 'crowd+{"killRamp":false}', H10 = 'single+{"hpMult":10}', OG = 'single+{"tier":"heavy","og":true}', OFF = 'crowd+{"blastKillShot":false}';
const LAE = { w: "laetum", a: 3, evo: { 2: 1, 3: 0, 4: 1, 5: 2 }, weights: { crowd: 1, boss: 1, [H10]: 1 }, extra: [OFF, KEEP, HEAVY], arcane: "secondary_enervate", random: 9,
  riv: [["cd", 1.039], ["viralm", 1.083], ["ms", 1.439], ["impact", -1.042]],
  seeds: [{ n: "지금", mods: ["Galvanized Diffusion", "Anemic Agility", "Lethal Torrent", "Riven", "Pistol Pestilence", "Primed Target Cracker", "Primed Convulsion", "Primed Heated Charge"] },
    { n: "폭발(11-17)", mods: ["Riven", "Primed Heated Charge", "Frostbite", "Pistol Pestilence", "Jolt", "Lethal Torrent", "Galvanized Diffusion", "Primed Target Cracker"] }] };
const PLA = { w: "tenet_arca_plasmor", a: 0, f: { valtype: "tox", valpct: "49.5" }, val: { type: "tox", pct: 0.495 }, weights: { crowd: 2, [H10]: 1, [HEAVY]: 1, [OG]: 1 }, extra: [OFF, KEEP, "boss"], arcane: "primary_merciless", random: 9,
  riv: [["fr", 0.955], ["ms", 1.436], ["ammoeff", 0.543]],
  seeds: [{ n: "지금(코스틱)", mods: ["Riven", "Galvanized Hell", "Shotgun Barrage", "Caustic Ruinate", "Primed Chilling Grasp", "Galvanized Savvy", "Critical Deceleration", "Primed Ravage"] },
    { n: "폭발+블라이트", arcane: "primary_blight", mods: ["Riven", "Galvanized Hell", "Shotgun Barrage", "Scattering Inferno", "Primed Chilling Grasp", "Galvanized Savvy", "Critical Deceleration", "Primed Ravage"] }] };
const TOX = { w: "dual_toxocyst", a: 1, evo: { 2: 1, 3: 2, 4: 0 }, weights: { crowd: 1, [KEEP]: 1, single: 1, boss: 1 }, extra: [OFF, HEAVY], arcane: "secondary_enervate", random: 9, riv: ["viralm", "fr", "dmg"], rivFree: true,
  seeds: [{ n: "지금", mods: ["Riven", "Galvanized Shot", "Galvanized Diffusion", "Merciless Gunfight", "Primed Convulsion", "Primed Target Cracker", "Lethal Torrent", "Hornet Strike"] },
    { n: "폭발", riv: ["cd", "ms", "fr"], mods: ["Riven", "Galvanized Shot", "Galvanized Diffusion", "Frostbite", "Primed Convulsion", "Primed Target Cracker", "Lethal Torrent", "Primed Heated Charge"] }] };
// Corecracker: final conditions of brysko/gen24.py (Topaz 4, Velocity, Strength 268, two Tenacious Bonds, Infinite Ammo while spamming)
const BF = { frame: "brysko", helminth: "Nourish", strength: "268", duration: "155", range: "100", efficiency: "45", energy: "650", armor: "1425", health: "1550", shield: "0", statincl: true, fa0: "아케인 벨로시티", sh0: "t_scc", tau0: true, sh1: "t_scc", tau1: true, sh2: "t_scc", tau2: true, sh3: "t_scc", tau3: true };
const A8 = ["Primed Target Cracker", "Primed Heated Charge", "Galvanized Shot", "Caustic Fortuity", "Galvanized Diffusion", "Primed Pistol Gambit", "Primed Fulmination", "Magnetic Might"], B8 = ["Primed Target Cracker", "Primed Heated Charge", "Lethal Torrent", "Caustic Fortuity", "Primed Quickdraw", "Galvanized Diffusion", "Primed Slip Magazine", "Primed Pistol Gambit"];
const COR = { w: "corecracker", f: BF, ab: ["Blood Gambit"], extAdd: { cdFinalAdd: 1.2 }, needElem: "heat", arcane: "cascadia_flare", random: 9 };
const q = (a, n, x) => 'crowd@' + a + (n === 1 && !x ? "" : "+" + JSON.stringify(Object.assign(n === 1 ? {} : { hpMult: n }, x || {})));
const CA = Object.assign({}, COR, { a: 0, reload: 1e-6, frB: 0.731, weights: { [q(1, 1)]: 1, [q(1, 4)]: 1, [q(1, 16)]: 1, 'single@1+{"hpMult":4}': 1 }, extra: [q(1, 1, { blastKillShot: false }), q(1, 4, { blastKillShot: false }), q(1, 16, { blastKillShot: false })],
  seeds: [{ n: "지금 A", mods: A8 }, { n: "폭발 A", mods: ["Primed Target Cracker", "Primed Heated Charge", "Galvanized Shot", "Ice Storm", "Galvanized Diffusion", "Primed Pistol Gambit", "Primed Fulmination", "Frostbite"] }] });
const CB = Object.assign({}, COR, { a: 0, weights: { "boss@0": 1, 'single@0+{"hpMult":4}': 1, [q(0, 4)]: 1 }, extra: [q(0, 4, { blastKillShot: false })],
  seeds: [{ n: "지금 B", mods: B8 }, { n: "폭발 B", mods: ["Primed Target Cracker", "Primed Heated Charge", "Lethal Torrent", "Frostbite", "Primed Quickdraw", "Galvanized Diffusion", "Primed Slip Magazine", "Primed Pistol Gambit"] }] });
module.exports = { laetum: LAE, plasmor: PLA, toxo: TOX, coreA: CA, coreB: CB };
