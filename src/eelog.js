/* The player's equipped loadout from the game's own log (%LOCALAPPDATA%\Warframe\EE.log).
 * On entering a hub (relay, Zariman, Fortuna, Höllvania, clan dojo …) the game writes one line per loaded object after
 * "Server::LoadClient: Context objects:" — the warframe, each weapon, then that item's mods and arcane. Returning to the ship writes the
 * same line with no loadout. Checked against known builds (2026-12-25, 8 items): the 8 mods come in REVERSE slot order; then the stance
 * (melee) or aura (warframe); then the exilus mod. Augments have a "Powersuits/…" path. The arcane comes before or after the mods, now and
 * then only after a later item (Ocucor's after the arch-gun, which holds a primary arcane of its own). Not in the log: riven stats, ranks, Incarnon
 * evolutions, valence, shards, arsenal stats. The log also holds player names: only the paths of these blocks are read, nothing else is kept. */
(function (root) {
  const LINE = /^([\d.]+) Game \[Info\]: \/Lotus\/(\S+)\s*$/;
  const ITEM = /^(Weapons|Powersuits|Types\/(Friendly|Sentinels|Vehicles|Game\/\w*Pet))\//;
  const MODPATH = /^Upgrades\/(Mods|CosmeticEnhancers|EmpoweredHeavyMelee)\//;
  const tail = (p) => p.split("/").pop();

  function blocks(text) {
    const out = [];
    for (let at = text.indexOf("Server::LoadClient: Context objects"); at >= 0; at = text.indexOf("Server::LoadClient: Context objects", at + 1)) {
      const end = text.indexOf("Game [Info]: Level=", at), lines = text.slice(at, end < 0 ? at + 400000 : end).split(/\r?\n/).slice(1), paths = [];
      let sec = null;
      for (const l of lines) {
        const g = LINE.exec(l);
        if (g) { paths.push(g[2]); sec = +g[1]; }
      }
      if (paths.some((p) => MODPATH.test(p))) out.push({ sec, paths });
    }
    return out;
  }
  const find = (T, p) => { for (const k in T) if (T[k][p]) return { slot: k, en: T[k][p] }; return null; };
  function sections(paths, N) {
    const out = [];
    let cur = null;
    for (const p of paths) {
      // v2.44: after the player's own objects a hub's block can go on with a squad member's (another operator, warframe, weapons) — a second
      // warframe is never the player's (seen in a real log, 2026-12-25)
      if (N.f[p] && out.some((x) => x.kind === "frame")) break;
      const stance = /\/MeleeTrees\//.test(p), w = find(N.w, p), a = find(N.a, p);
      if (N.f[p] || w) out.push(cur = { kind: w ? "weapon" : "frame", slot: w ? w.slot : "f", en: w ? w.en : N.f[p], path: p, mods: [], arcanes: [] });
      else if (!cur && !ITEM.test(p)) continue;
      else if (stance) cur && cur.mods.push({ en: N.m[p] || null, tail: tail(p), stance: true });
      else if (cur && N.m[p]) cur.mods.push({ en: N.m[p], tail: tail(p) });
      else if (ITEM.test(p)) out.push(cur = { kind: "other", en: null, path: p, mods: [], arcanes: [] });
      else if (/\/Randomized\//.test(p)) cur.mods.push({ en: null, tail: tail(p), riven: true });
      else if (a) cur.arcanes.push({ en: a.en, slot: a.slot, tail: tail(p) });
      else if (/^Upgrades\/CosmeticEnhancers\//.test(p)) cur.arcanes.push({ en: null, tail: tail(p) });
      else if (MODPATH.test(p)) cur.mods.push({ en: null, tail: tail(p) });
    }
    // an arcane listed late, under another item: back to the item of its slot (the arch-gun keeps the first primary arcane)
    for (const s of out) {
      let own = /Archwing/.test(s.path);
      s.arcanes = s.arcanes.filter((a) => {
        if (!a.slot || a.slot === "x" || a.slot === s.slot) return true;
        if (own && a.slot === "p") { own = false; return true; }
        const to = out.find((x) => x.slot === a.slot);
        if (!to || to.arcanes.filter((x) => x.slot === a.slot).length >= (a.slot === "f" ? 2 : 1)) return true;
        to.arcanes.push(a);
        return false;
      });
    }
    // unknown items count only when they carry weapon mods the page knows (a new or modular weapon) — not companions, amps, arch-guns
    return out.filter((s) => s.kind !== "other" ? s.mods.length || s.arcanes.length || s.kind === "weapon"
      : /^(Weapons|Powersuits)\//.test(s.path) && !/Sentinel|HackingDevice|Archwing/i.test(s.path) && s.mods.some((m) => m.en && !m.stance));
  }
  // log order → slots. isExilus(en): can this mod sit in the exilus slot; isAura(en): warframe aura
  function slots(s, isExilus, isAura) {
    const cut = s.mods.findIndex((m) => m.stance || (m.en && isAura && isAura(m.en)));
    let normal = cut < 0 ? s.mods.slice() : s.mods.slice(0, cut), ex = cut < 0 ? null : s.mods[cut + 1] || null;
    if (cut < 0 && normal.length) {
      const last = normal[normal.length - 1];
      if (normal.length > 8 || (last.en && isExilus(last.en))) { ex = last; normal = normal.slice(0, -1); }
    }
    return { mods: normal.slice(0, 8).reverse(), exilus: ex, mark: cut < 0 ? null : s.mods[cut] };
  }
  // newest first, repeats of the same loadout dropped
  function parse(text, N) {
    const t0 = /Current time: \w+ \w+ +\d+ (\d+):(\d+):(\d+)/.exec(text.slice(0, 20000));
    const seen = new Set(), loads = [];
    for (const b of blocks(text).reverse()) {
      const items = sections(b.paths, N);
      const key = JSON.stringify(items.map((s) => [s.path, s.mods.map((m) => m.tail), s.arcanes.map((a) => a.tail).sort()]));
      if (!items.length || seen.has(key)) continue;
      seen.add(key);
      const m = t0 ? Math.floor((+t0[1] * 3600 + +t0[2] * 60 + +t0[3] + b.sec) / 60) % 1440 : null;
      loads.push({ sec: b.sec, clock: m == null ? "" : `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`, items });
    }
    return loads;
  }
  root.WF_EELOG = { parse, slots };
})(typeof window !== "undefined" ? window : globalThis);
