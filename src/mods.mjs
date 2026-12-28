// What each mod of a copied item is worth searching for, and why: its tier (and the best tier the item's
// level allows), how good the roll is, which prefix/suffix slots are free, and whether the mods form a set
// one of 9SKY's guide builds wants. Data: data/mod-tiers.json, unique-rolls.json, unique-bases.json
// (scripts/mod-tiers.mjs, from 9SKY's game data). Only the text the player copies is read.

let TIERS = {}, UROLLS = {}, UBASES = {}, GUIDES = [], PLAYER = null;
/**
 * tiers / uniques / bases: the data files; guides: [{ name, tags: Set, weapons: Set }] from the 9SKY guides;
 * player: the same profile for the build the player has picked ({ tags, weapons, names }), or null.
 */
export function setModData({ tiers, uniques, bases, guides, player } = {}) {
  if (player !== undefined) PLAYER = player?.names?.length ? player : null;
  if (tiers) TIERS = tiers;
  if (uniques) UROLLS = uniques;
  if (bases) UBASES = bases;
  if (guides) GUIDES = guides;
}

// The copy's item class → the mod pool's class.
const POOL = { Rings: "Ring", Amulets: "Amulet", Belts: "Belt", "Body Armours": "Body Armour", Helmets: "Helmet", Gloves: "Gloves", Boots: "Boots",
  "Tower Shields": "TowerShield", Shields: "TowerShield", Targes: "Targe", "Crest Shields": "CrestShield", Bucklers: "Buckler", Foci: "Focus", Quivers: "Quiver",
  Wands: "Wand", Staves: "Staff", Sceptres: "Sceptre", Bows: "Bow", Crossbows: "Crossbow", Quarterstaves: "Warstaff", Spears: "Spear", Flails: "Flail",
  "One Hand Maces": "One Hand Mace", "Two Hand Maces": "Two Hand Mace", "One Hand Swords": "One Hand Sword", "Two Hand Swords": "Two Hand Sword",
  "One Hand Axes": "One Hand Axe", "Two Hand Axes": "Two Hand Axe", Daggers: "Dagger", Claws: "Claw", Talismans: "Talisman", Traps: "TrapTool",
  Jewels: "Jewel", "Life Flasks": "LifeFlask", "Mana Flasks": "ManaFlask", Charms: "UtilityFlask" };
export const poolOf = (itemClass) => POOL[itemClass] ?? null;

// Same key as scripts/mod-tiers.mjs: numbers and ranges → "#", signs dropped.
export const keyOf = (t) => String(t).replace(/\((-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)\)/g, "#").replace(/(?<![\w#])[-+]?\d+(?:\.\d+)?/g, "#").replace(/[+-]#/g, "#").replace(/\s+/g, " ").trim();
const numsOf = (line) => (String(line).match(/(?<![\w.])[-+]?\d+(?:\.\d+)?/g) ?? []).map(Number);
const clean = (raw) => String(raw).replace(/ \((implicit|rune|added rune|crafted|enchant|fractured|desecrated|augmented)\)$/, "");
const tagOf = (raw) => (String(raw).match(/ \((implicit|rune|added rune|crafted|enchant|fractured|desecrated|augmented)\)$/) ?? [])[1] ?? null;

/**
 * One explicit mod line → { tier (1 = best), tiers, best (best tier the item level allows), rel (0 = that best),
 * roll (0–1 inside its tier), affix "p" | "s", family, tags } or null when the pool doesn't know it.
 * T numbers count from the top: T1 is the highest tier of the mod anywhere.
 */
/** The highest mod level an item of this level reaches in its class (ilvl 81 on a bow: 81, 80: 75): what its item level is worth. */
export function levelStep(itemClass, itemLevel) {
  let top = 0; for (const r of TIERS[poolOf(itemClass)] ?? []) for (const [lv] of r[4]) if (lv <= itemLevel && lv > top) top = lv;
  return top;
}
export function tierOf(itemClass, itemLevel, line) {
  const rows = TIERS[poolOf(itemClass)];
  if (!rows) return null;
  const key = String(line).split("\n").map(keyOf).join("\n"), vals = numsOf(line).map(Math.abs);
  const cands = rows.filter((r) => r[0] === key);
  if (!cands.length || !vals.length) return null;
  // The non-radius family first (radius jewels roll tiny numbers on their own key).
  let hit = null;
  for (const [, affix, family, tags, tiers] of cands) {
    let idx = tiers.findIndex(([, rg]) => rg.length && vals.every((v, i) => !rg[i] || (v >= Math.min(...rg[i].map(Math.abs)) && v <= Math.max(...rg[i].map(Math.abs)))));
    const inRange = idx >= 0;
    if (idx < 0) {
      // Out of every range (a desecrated / fractured or old roll): the nearest tier by the first number.
      let d = Infinity;
      tiers.forEach(([, rg], i) => { if (!rg[0]) return; const mid = (Math.abs(rg[0][0]) + Math.abs(rg[0][1])) / 2; const dd = Math.abs(mid - vals[0]); if (dd < d) { d = dd; idx = i; } });
    }
    if (idx < 0) continue;
    const top = tiers.length - 1;
    let bestIdx = -1;
    tiers.forEach(([lvl], i) => { if (lvl <= (itemLevel ?? 100)) bestIdx = i; });
    if (bestIdx < 0) bestIdx = idx;
    const rg = tiers[idx][1][0] ?? [vals[0], vals[0]];
    const lo = Math.min(Math.abs(rg[0]), Math.abs(rg[1])), hi = Math.max(Math.abs(rg[0]), Math.abs(rg[1]));
    const roll = hi === lo ? 1 : Math.max(0, Math.min(1, (vals[0] - lo) / (hi - lo)));
    hit = { tier: top - idx + 1, tiers: tiers.length, best: top - Math.max(idx, bestIdx) + 1, rel: Math.max(0, bestIdx - idx), roll, affix, family, tags, inRange };
    break;
  }
  return hit;
}

/*
 * Every explicit line of an item → its tier hit (tierOf), keyed by the line without its tag. Hybrid mods
 * ("26% more Spell Damage" + "+43 to maximum Mana", one prefix) are written over two lines: two
 * neighbouring lines that read as one hybrid mod with both numbers inside its ranges share one hit
 * ({ hybrid: [line1, line2] }), so they count as one affix and get the hybrid's tier.
 */
export function lineTiers(item) {
  const out = new Map();
  const lines = (item.mods ?? []).filter((raw) => { const tag = tagOf(raw); return !tag || /fractured|desecrated|crafted/.test(tag); }).map(clean);
  for (let i = 0; i < lines.length; i++) {
    if (i + 1 < lines.length) {
      const h = tierOf(item.itemClass, item.itemLevel, `${lines[i]}\n${lines[i + 1]}`);
      if (h?.inRange) { const hit = { ...h, hybrid: [lines[i], lines[i + 1]] }; out.set(lines[i], hit); out.set(lines[i + 1], hit); i++; continue; }
    }
    out.set(lines[i], tierOf(item.itemClass, item.itemLevel, lines[i]));
  }
  return out;
}

/** Prefixes / suffixes a magic or rare item has and how many are free (rares 3 + 3, magic 1 + 1). */
export function affixes(item, tiers = lineTiers(item)) {
  const max = /^Rare$/i.test(item.rarity) ? 3 : /^Magic$/i.test(item.rarity) ? 1 : 0;
  if (!max) return null;
  let p = 0, s = 0, unknown = 0;
  const seen = new Set();
  for (const [line, t] of tiers) {
    if (!t) { if (/\d/.test(line) && !/^(Place into|Right click)/.test(line)) unknown++; continue; }
    if (seen.has(t)) continue; // the second line of a hybrid
    seen.add(t);
    if (t.affix === "p") p++; else s++;
  }
  return { prefixes: p, suffixes: s, max, openP: Math.max(0, max - p), openS: Math.max(0, max - s), sure: !unknown };
}

/** A unique's roll of one line inside its range (0–1), the range, and whether it is fixed. */
/**
 * A unique's line that not every copy has (Loreweave's "You can apply an additional Curse"): the unique or the line is
 * unknown here, or the list holds a pool the item shows only a part of.
 */
export function uniqueVaries(name, line, all = []) {
  const rows = UROLLS[name]; if (!rows?.length) return true;
  const have = new Set(all.map(keyOf));
  return !rows.some((r) => r[0] === keyOf(line)) || rows.filter((r) => !have.has(r[0]) && !/Augment Sockets|^(Has|Grants Skill)/.test(r[0])).length >= 3;
}
export function uniqueRoll(name, line) {
  const rows = UROLLS[name];
  if (!rows) return null;
  let r = rows.find((x) => x[0] === keyOf(line)), v = numsOf(line)[0];
  // "10% increased X" copied off a "(-25-25)% reduced X" range (or the other way): same stat, sign flipped.
  if (!r && /\b(increased|reduced)\b/.test(line)) {
    const alt = /\bincreased\b/.test(line) ? line.replace(/\bincreased\b/, "reduced") : line.replace(/\breduced\b/, "increased");
    r = rows.find((x) => x[0] === keyOf(alt));
    if (r && v != null) v = -v;
  }
  if (!r || v == null || !r[1][0]) return null;
  const [a, b] = r[1][0], lo = Math.min(a, b), hi = Math.max(a, b);
  // lowerBetter: the range is written as "reduced …" / "less …", so a smaller number is the better roll.
  return { fixed: lo === hi, lo, hi, v, lowerBetter: /\b(reduced|less)\b/.test(r[0]), roll: hi === lo ? 1 : Math.max(0, Math.min(1, (v - lo) / (hi - lo))) };
}

/** What an Orb of Chance can turn this normal base into (the uniques on the same base). */
export const chanceTargets = (base) => UBASES[base] ?? [];

/*
 * Which 9SKY guide build a set of mods serves: a mod "fits" a build when its weapon / skill type /
 * damage type is one the build's skills have. A set = 2+ such specific mods fitting one build.
 * Generic lines (life, resistances, crit…) don't make a set, they fit everything.
 */
const WEAPON_RE = [[/\bbows?\b/, ["Bow"]], [/crossbows?/, ["Crossbow"]], [/\bmaces?\b|\bmaul/, ["One Hand Mace", "Two Hand Mace"]], [/spears?/, ["Spear"]], [/quarterstaff|quarterstaves/, ["Quarterstaff"]], [/\bswords?\b/, ["One Hand Sword", "Two Hand Sword"]], [/\baxes?\b/, ["One Hand Axe", "Two Hand Axe"]], [/daggers?/, ["Dagger"]], [/claws?/, ["Claw"]], [/flails?/, ["Flail"]], [/wands?/, ["Wand"]], [/\bstaff|\bstaves/, ["Staff"]], [/sceptres?/, ["Sceptre"]], [/talismans?/, ["Talisman"]]];
const NEED_RE = [[/melee/, "Melee"], [/projectile|\barrows?\b/, "Projectile"], [/\bspells?\b|cast speed/, "Spell"], [/area of effect/, "AoE"], [/duration/, "Duration"], [/minion|companion/, "Minion"], [/totem/, "Totem"], [/\btraps?\b/, "Trap"], [/grenade/, "Grenade"], [/warcr(y|ies)/, "Warcry"], [/\bcurses?\b/, "Curse"], [/\bmarks?\b/, "Mark"], [/herald/, "Herald"], [/\bslams?\b/, "Slam"], [/\bstrikes?\b/, "Strike"]];
const ELEM_RE = [[/\bfire\b|ignite|burning/, "Fire"], [/\bcold\b|freeze|chill/, "Cold"], [/lightning|shock|electrocut/, "Lightning"], [/\bchaos\b|poison|wither/, "Chaos"], [/physical|bleed/, "Physical"]];
/** A line without its verb "fire" ("chance to fire an additional Projectile" is not Fire damage). */
export const noVerbFire = (l) => l.replace(/\bto fire\b|\bfires?\b(?= (an?|\d+|additional|arrows?|projectiles?|bolts?)\b)/g, "");
const MARTIAL = /^(Bows|Crossbows|Quarterstaves|Spears|Flails|Talismans|Daggers|Claws|(One|Two) Hand (Maces|Swords|Axes))$/i;
/**
 * Damage an attack build uses whatever its skills convert it to: every attack hits with all the damage of its weapon,
 * so a weapon's own damage lines, "Adds … Damage to Attacks" and "Gain …% of Damage as Extra …" serve it. Judged by the
 * skill's element alone, a bear build with one Fire skill was told its Talisman's Physical Damage did nothing (23 Dec 2026).
 */
export function hitLine(line, P, itemClass = "") {
  const l = String(line).toLowerCase();
  if (/minion|companion|thorns|to spells|\btaken\b/.test(l)) return false;
  if (/damage as extra .*damage/.test(l)) return P.tags.has("Attack") || P.tags.has("Spell");
  if (!P.tags.has("Attack")) return false;
  const martial = MARTIAL.test(itemClass ?? "");
  if (/^adds .+ damage/.test(l)) return martial || /to attacks/.test(l) || /^(Rings|Gloves|Amulets|Quivers)$/i.test(itemClass ?? "");
  return (martial && /^\d+(\.\d+)?% increased physical damage$/.test(l.replace(/ \(\w+\)$/, ""))) || /elemental damage with attack/.test(l);
}
/** The gem table's weapon words ("Any Melee Martial Weapon", "Dual Daggers") → the weapons they mean. */
const MELEE = ["One Hand Mace", "Two Hand Mace", "Quarterstaff", "Spear", "One Hand Sword", "Two Hand Sword", "One Hand Axe", "Two Hand Axe", "Dagger", "Claw", "Flail"];
const ANY = { "Any Martial Weapon": [...MELEE, "Talisman", "Bow", "Crossbow"], "Any Melee Martial Weapon": [...MELEE, "Talisman"], "Any Melee Martial Weapon or Unarmed": [...MELEE, "Talisman"], "Any non-Talisman Martial Weapon": [...MELEE, "Bow", "Crossbow"], "Any non-Talisman Melee Martial Weapon": MELEE, "Dagger & Parrying Shield": ["Dagger"], "Dual Daggers": ["Dagger"], "Dual Swords": ["One Hand Sword"], "Any Shield": [], "Armoured Shield": [], Unarmed: [] };
export const weaponsOf = (list) => (list ?? []).flatMap((w) => ANY[w] ?? [w]);
/** "fit" / "miss" / null (generic line) for one mod and one build profile. */
export function fitOf(line, P, itemClass = "") {
  if (hitLine(clean(line), P, itemClass)) return "fit";
  const l = noVerbFire(clean(line).toLowerCase());
  if (/resist/.test(l)) return null; // "+20% Fire Resistance" is defence, not a fire build
  const wpn = WEAPON_RE.find(([re]) => re.test(l));
  const need = NEED_RE.filter(([re]) => re.test(l)).map(([, k]) => k);
  const elem = ELEM_RE.filter(([re]) => re.test(l)).map(([, k]) => k).concat(/elemental/.test(l) ? ["Fire", "Cold", "Lightning"] : []);
  if (!wpn && !need.length && !elem.length) return null;
  if (wpn && !wpn[1].some((w) => P.weapons.has(w))) return "miss";
  if (need.length && !need.some((k) => P.tags.has(k))) return "miss";
  if (elem.length && !elem.some((k) => P.tags.has(k))) return "miss";
  return "fit";
}
// A weapon / quiver item class → the weapon a build's skills must use for it to be worn at all.
export const WIELD = { Quivers: "Bow", Bows: "Bow", Crossbows: "Crossbow", Quarterstaves: "Quarterstaff", Spears: "Spear", Flails: "Flail", Wands: "Wand", Staves: "Staff",
  Sceptres: "Sceptre", Talismans: "Talisman", Daggers: "Dagger", Claws: "Claw", "One Hand Maces": "One Hand Mace", "Two Hand Maces": "Two Hand Mace",
  "One Hand Swords": "One Hand Sword", "Two Hand Swords": "Two Hand Sword", "One Hand Axes": "One Hand Axe", "Two Hand Axes": "Two Hand Axe" };
/** Whether a line serves the player's own build: the skill names it serves, or null (also null on a weapon or quiver the build doesn't wield). */
export function playerFit(line, itemClass) {
  if (!PLAYER || (WIELD[itemClass] && !PLAYER.weapons.has(WIELD[itemClass]))) return null;
  return fitOf(line, PLAYER, itemClass) === "fit" ? PLAYER.names : null;
}
/** Best guide set for the lines: { names: [guide…], fit: [line…] } when 2+ specific lines fit one build. */
export function guideSet(lines, itemClass = "") {
  // Most fitting lines first; on a tie the build with the narrowest weapon choice (a mace Sunder build
  // over a Cyclone build that takes any melee weapon), since its fit says more about the item.
  const hits = GUIDES.map((g) => ({ g, fit: lines.filter((l) => fitOf(l, g, itemClass) === "fit") })).filter((x) => x.fit.length >= 2)
    .sort((a, b) => b.fit.length - a.fit.length || (a.g.weapons.size || 99) - (b.g.weapons.size || 99));
  if (!hits.length) return null;
  const top = hits.filter((x) => x.fit.length === hits[0].fit.length).slice(0, 3);
  return { names: top.map((x) => x.g.name), fit: hits[0].fit };
}

/*
 * How many augment (rune) sockets an item can have: per item class, and a few uniques that allow more or
 * any. Table from Exiled Exchange 2 (parser/Parser.ts getMaxSockets, MIT, (c) 2020 Alexander Drozdov and contributors).
 */
const SOCKET_UNIQUES = { "Atziri's Splendour": 6, "Runeseeker's Call": 5, Greymake: 4, "Morior Invictus": 4, "The Bringer of Rain": 4, "Serle's Grit": 3, "Darkness Enthroned": 2, "Mahuxotl's Machination": 2, "Grasping Ring": 1, "Corona Amulet": 1, "Stalking Belt": 1 };
const SOCKETS_2 = /^(Body Armours|Two Hand (Axes|Maces|Swords)|Crossbows|Bows|Quarterstaves|Staves|Talismans|Traps)$/;
const SOCKETS_1 = /^(Helmets|Shields|Gloves|Boots|One Hand (Axes|Maces|Swords)|Claws|Daggers|Foci|Spears|Flails|Wands|Bucklers|Sceptres|Tower Shields|Targes|Crest Shields)$/;
export const maxSockets = (item) => SOCKET_UNIQUES[item.name] ?? SOCKET_UNIQUES[item.base] ?? (SOCKETS_2.test(item.itemClass ?? "") ? 2 : SOCKETS_1.test(item.itemClass ?? "") ? 1 : 0);
