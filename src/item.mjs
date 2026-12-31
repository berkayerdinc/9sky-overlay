import { uniqueRoll, playerFit, keyOf, hitLine, noVerbFire, weaponsOf, WIELD } from "./mods.mjs";

// PoE2 item text (what the game puts on the clipboard on Ctrl+C) → parts, and an item → verdict
// for the active build stage. No game memory is read: only text the player copies.

/** Stat keys the build guides use: one regex each, the first number is the value. */
export const STATS = {
  chaosSpellLevels: /\+(\d+) to Level of all Chaos Spell Skills/i,
  spellLevels: /\+(\d+) to Level of all Spell Skills/i,
  chaosLevels: /\+(\d+) to Level of all Chaos Skills/i,
  moreSpellDamage: /(\d+)% more Spell Damage$/im,
  spellDamage: /(\d+)% increased Spell Damage$/im,
  chaosDamage: /(\d+)% increased Chaos Damage/i,
  fireSpellLevels: /\+(\d+) to Level of all Fire Spell Skills/i,
  coldSpellLevels: /\+(\d+) to Level of all Cold Spell Skills/i,
  lightningSpellLevels: /\+(\d+) to Level of all Lightning Spell Skills/i,
  physSpellLevels: /\+(\d+) to Level of all Physical Spell Skills/i,
  minionLevels: /\+(\d+) to Level of all Minion Skills/i,
  attackLevels: /\+(\d+) to Level of all (?:Attack|Melee) Skills/i,
  projectileLevels: /\+(\d+) to Level of all Projectile Skills/i,
  fireDamage: /(\d+)% increased Fire Damage$/im,
  coldDamage: /(\d+)% increased Cold Damage$/im,
  lightningDamage: /(\d+)% increased Lightning Damage$/im,
  attackAdds: /Adds \d+ to (\d+) (?:Physical|Fire|Cold|Lightning|Chaos) Damage to Attacks/i,
  attackSpeed: /(\d+)% increased Attack Speed$/im,
  critChance: /(\d+)% increased Critical Hit Chance$/im,
  critDamage: /(\d+)% increased Critical Damage Bonus$/im,
  castSpeed: /(\d+)% increased Cast Speed$/im,
  critSpell: /(\d+)% increased Critical Hit Chance for Spells/i,
  esFlat: /\+(\d+) to maximum Energy Shield/i,
  esInc: /(\d+)% increased (?:maximum )?Energy Shield$/im,
  life: /\+(\d+) to maximum Life/i,
  mana: /\+(\d+) to maximum Mana/i,
  manaRegen: /(\d+)% increased Mana Regeneration Rate/i,
  manaOnKill: /Recover (\d+)% of maximum Mana on Kill/i,
  spirit: /\+(\d+) to Spirit/i,
  movementSpeed: /(\d+)% increased Movement Speed$/im, // not "… when on Low Life": 40% boots read as 50%
  intelligence: /\+(\d+) to Intelligence/i,
  strength: /\+(\d+) to Strength/i,
  dexterity: /\+(\d+) to Dexterity/i,
  allRes: /\+(\d+)% to all Elemental Resistances/i,
  fireRes: /\+(\d+)% to Fire Resistance/i,
  coldRes: /\+(\d+)% to Cold Resistance/i,
  lightningRes: /\+(\d+)% to Lightning Resistance/i,
  chaosRes: /\+(\d+)% to Chaos Resistance/i,
  decay: /(\d+)% increased (?:Magnitude of )?Decay/i,
  witheredMagnitude: /(\d+)% increased Withered Magnitude/i,
  skillDuration: /(\d+)% increased Skill Effect Duration/i,
  focusEs: /(\d+)% increased Energy Shield from Equipped Focus/i,
  rarity: /(\d+)% increased Rarity of Items found/i,
  charmDuration: /(\d+)% increased (?:Charm )?(?:Effect )?Duration/i,
  chargesUsed: /(\d+)% reduced (?:Flask |Charm )?Charges (?:per Use|used)/i,
  recovery: /(\d+)% increased (?:Amount )?Recover(?:y|ed)/i,
};
/** Turkish labels for the overlay. */
export const STAT_TR = {
  chaosSpellLevels: "+Chaos Spell seviyesi", spellLevels: "+tüm Spell seviyesi", chaosLevels: "+tüm Chaos beceri seviyesi",
  moreSpellDamage: "more Spell Damage", spellDamage: "artmış Spell Damage", chaosDamage: "artmış Chaos Damage", castSpeed: "Cast Speed",
  critSpell: "Spell kritik şansı", esFlat: "+Energy Shield", esInc: "% Energy Shield", es: "toplam Energy Shield", life: "+Life", mana: "+Mana",
  manaRegen: "Mana yenilenmesi", manaOnKill: "Kill'de Mana", spirit: "+Spirit", movementSpeed: "hareket hızı", intelligence: "+Intelligence",
  res: "elemental direnç (toplam)", allRes: "tüm elemental direnç", fireRes: "Fire direnci", coldRes: "Cold direnci", lightningRes: "Lightning direnci", chaosRes: "Chaos direnci",
  decay: "artmış Decay", witheredMagnitude: "Withered Magnitude", skillDuration: "Skill Duration", focusEs: "Focus'tan ES", rarity: "Rarity",
  dps: "DPS", attackAdds: "saldırılara eklenen hasar", fireSpellLevels: "+Fire Spell seviyesi", coldSpellLevels: "+Cold Spell seviyesi", lightningSpellLevels: "+Lightning Spell seviyesi", physSpellLevels: "+Physical Spell seviyesi",
  minionLevels: "+Minion seviyesi", attackLevels: "+Attack / Melee beceri seviyesi", projectileLevels: "+Projectile beceri seviyesi", fireDamage: "artmış Fire Damage", coldDamage: "artmış Cold Damage", lightningDamage: "artmış Lightning Damage",
  attackSpeed: "Attack Speed", critChance: "kritik şansı", critDamage: "kritik hasarı", strength: "+Strength", dexterity: "+Dexterity",
  charmDuration: "süre", chargesUsed: "azalmış şarj kullanımı", recovery: "Recovery",
};
/** English labels (lang "en"). */
export const STAT_EN = {
  chaosSpellLevels: "+Level of Chaos Spells", spellLevels: "+Level of all Spells", chaosLevels: "+Level of all Chaos Skills",
  moreSpellDamage: "more Spell Damage", spellDamage: "increased Spell Damage", chaosDamage: "increased Chaos Damage", castSpeed: "Cast Speed",
  critSpell: "Spell Critical Hit Chance", esFlat: "+Energy Shield", esInc: "% Energy Shield", es: "total Energy Shield", life: "+Life", mana: "+Mana",
  manaRegen: "Mana Regeneration", manaOnKill: "Mana on Kill", spirit: "+Spirit", movementSpeed: "Movement Speed", intelligence: "+Intelligence",
  res: "elemental resistance (total)", allRes: "all elemental resistances", fireRes: "Fire Resistance", coldRes: "Cold Resistance", lightningRes: "Lightning Resistance", chaosRes: "Chaos Resistance",
  decay: "increased Decay", witheredMagnitude: "Withered Magnitude", skillDuration: "Skill Duration", focusEs: "ES from Focus", rarity: "Rarity",
  dps: "DPS", attackAdds: "added Damage to Attacks", fireSpellLevels: "+Level of Fire Spells", coldSpellLevels: "+Level of Cold Spells", lightningSpellLevels: "+Level of Lightning Spells", physSpellLevels: "+Level of Physical Spells",
  minionLevels: "+Level of Minion Skills", attackLevels: "+Level of Attack / Melee Skills", projectileLevels: "+Level of Projectile Skills", fireDamage: "increased Fire Damage", coldDamage: "increased Cold Damage", lightningDamage: "increased Lightning Damage",
  attackSpeed: "Attack Speed", critChance: "Critical Hit Chance", critDamage: "Critical Damage", strength: "+Strength", dexterity: "+Dexterity",
  charmDuration: "duration", chargesUsed: "reduced charges used", recovery: "Recovery",
};
// Slot labels the build files carry (Turkish: built-in guides and importer.mjs) → English.
const SLOT_EN = { Asa: "Wand", "Chiming Staff (Set 2)": "Chiming Staff (Set 2)", "Gövde zırhı": "Body Armour", Gövde: "Body", Kask: "Helmet", Eldiven: "Gloves", Bot: "Boots", Yüzük: "Ring", "Yüzük 1": "Ring 1", "Yüzük 2": "Ring 2", Kolye: "Amulet", Kemer: "Belt", Silah: "Weapon", "Sol el": "Off-hand", "2. set silah": "Weapon (set 2)", "2. set sol el": "Off-hand (set 2)" };
// lang "en" → English text, else Turkish.
const say = (lang) => (tr, en) => (lang === "en" ? en : tr);

/** 1.0 writes keywords in brackets: "[Chaos] Damage", "[Fire|Fire] Resistance" → the plain words. */
export const plainMods = (s) => String(s).replace(/\[([^\]|]+)\|([^\]]+)\]/g, "$2").replace(/\[([^\]]+)\]/g, "$1");
// Two-element resistance mods ("+12% to Fire and Cold Resistances") count for each element.
const DUAL_RES = /\+(\d+)% to (Fire|Cold|Lightning) and (Fire|Cold|Lightning|Chaos) Resistances/i;

/**
 * The detailed copy (Ctrl+Alt+C) → the plain one: "{ Implicit Modifier … }" header lines become a
 * "(implicit)" / "(rune)" / … tag on the lines under them, rolls lose their ranges ("71(65-74)%" → "71%").
 */
function plainCopy(text) {
  const out = [];
  let kind = null;
  for (let line of String(text).replace(/\r/g, "").split("\n")) {
    if (/^-{4,}$/.test(line.trim())) { kind = null; out.push(line); continue; }
    const h = line.trim().match(/^\{\s*(.+?)\s*\}$/);
    if (h) { const t = h[1]; kind = /Implicit/i.test(t) ? "implicit" : /Rune|Augment/i.test(t) ? "rune" : /Fractured/i.test(t) ? "fractured" : /Desecrated/i.test(t) ? "desecrated" : /Crafted/i.test(t) ? "crafted" : /Corruption|Enchant/i.test(t) ? "enchant" : null; continue; }
    line = line.replace(/(\d+(?:\.\d+)?)\((?:-?\d+(?:\.\d+)?)(?:-(?:\d+(?:\.\d+)?))?\)/g, "$1").replace(/ — Unscalable Value$/, "");
    if (kind && line.trim() && !/\((implicit|rune|crafted|enchant|fractured|desecrated)\)$/.test(line)) line += ` (${kind})`;
    out.push(line);
  }
  return out.join("\n");
}

/** A copied item that carries no mark yet: sections between dashes and a "Name: value" line, in any game language. */
export const markable = (t) => !t.endsWith("\u200b") && /\n-{4,}\r?\n/.test(t) && /^\S[^\n]{0,40}: /m.test(t);

export function parseItem(text) {
  if (!/^Item Class:/m.test(text)) return null;
  text = plainCopy(plainMods(text));
  // Lines that aren't the item: the warning on gear the character can't use yet (it sits where the name
  // would be) and the player's own price note.
  text = text.replace(/^You cannot use this item\..*\r?\n(?:-{4,}\r?\n)?/m, "");
  const note = (text.match(/^Note: (.+)$/m) ?? [])[1] ?? null;
  text = text.replace(/^Note: .+\r?\n?/m, "").replace(/\n-{4,}\n(?=-{4,}|\s*$)/g, "\n");
  const blocks = text.replace(/\r/g, "").split(/\n-{4,}\n/).map((b) => b.split("\n").map((l) => l.trim()).filter(Boolean));
  const head = blocks[0] ?? [];
  const itemClass = (head.find((l) => l.startsWith("Item Class:")) ?? "").slice(11).trim();
  const rarity = (head.find((l) => l.startsWith("Rarity:")) ?? "Rarity: Normal").slice(7).trim();
  const names = head.filter((l) => !/^(Item Class|Rarity):/.test(l));
  const named = /^(Rare|Unique)$/i.test(rarity);
  // An unidentified rare or unique shows only its base type (one name line, no name).
  const unidM = text.match(/^Unidentified(?: \(Tier (\d+)\))?$/m), unid = !!unidM;
  const oneLine = named && names.length < 2;
  const name = oneLine ? "" : names[0] ?? "";
  const base = oneLine ? names[0] ?? "" : named ? names[1] ?? "" : name;
  const all = blocks.slice(1).flat();
  const num = (re) => { const l = all.find((x) => re.test(x)); return l ? Number(l.match(re)[1]) : null; };
  // A block of properties ("Energy Shield: 157"), by its colon: a unique's own line can start with the same words
  // ("Energy Shield Recharge is not interrupted…") and took all its modifiers with it (Prayers for Rain, 27 Dec 2026).
  const PROP = /^(Requires\b|(Item Level|Quality( \([^)]*\))?|Energy Shield|Armour|Evasion Rating|Physical Damage|Sockets|Spirit|Stack Size|Level|Requirements):)/;
  const mods = blocks.slice(1).filter((b) => !b.some((l) => PROP.test(l))).flat();
  const stats = {};
  for (const [k, re] of Object.entries(STATS)) {
    let total = 0, hit = false;
    for (const l of mods) { const m = !/^Bonded:/.test(l) && l.replace(/ \([a-z ]+\)$/, "").match(re); if (m) { total += Number(m[1]); hit = true; } } // "(rune)", "(implicit)" end no line; a Bonded line works for some classes only
    if (hit) stats[k] = total;
  }
  const es = num(/^Energy Shield: (\d+)/);
  if (es != null) stats.es = es; else if (stats.esFlat) stats.es = stats.esFlat;
  let dual = 0;
  for (const l of mods) { const m = l.match(DUAL_RES); if (m) { dual += Number(m[1]) * (m[3].toLowerCase() === "chaos" ? 1 : 2); if (m[3].toLowerCase() === "chaos") stats.chaosRes = (stats.chaosRes ?? 0) + Number(m[1]); } }
  stats.res = (stats.allRes ?? 0) * 3 + (stats.fireRes ?? 0) + (stats.coldRes ?? 0) + (stats.lightningRes ?? 0) + dual;
  if (!stats.res) delete stats.res;
  // A weapon's DPS as the game shows it, all damage types together: what a guide's weapon is compared by.
  const aps = num(/^Attacks per Second: (\d+(?:\.\d+)?)/);
  if (aps) { const hit = all.filter((l) => /^(Physical|Elemental|Fire|Cold|Lightning|Chaos) Damage: /.test(l)).flatMap((l) => [...l.matchAll(/(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)/g)]).reduce((a, m) => a + (Number(m[1]) + Number(m[2])) / 2, 0); if (hit) stats.dps = Math.round(hit * aps); }
  return {
    itemClass, rarity, name, base, named,
    level: num(/Requires:.*?Level (\d+)/) ?? num(/^Level:? (\d+)/) ?? null,
    itemLevel: num(/^Item Level: (\d+)/),
    gemLevel: /Gem/.test(itemClass) ? num(/^Level: (\d+)/) ?? num(/\(Level (\d+)\)/) : null,
    corrupted: all.includes("Corrupted"),
    unidentified: unid, unidTier: unidM?.[1] ? Number(unidM[1]) : null, note,
    stats, mods, text,
  };
}

/** Score of an item against a rule: Σ weight × min(value / target, 1.5). */
function score(item, rule) {
  let s = 0;
  const hits = [], miss = [];
  for (const w of rule.want ?? []) {
    const v = item.stats[w.stat] ?? 0;
    if (v > 0) { s += (w.weight ?? 1) * Math.min(v / (w.target ?? v), 1.5); hits.push({ stat: w.stat, value: v, target: w.target ?? null }); }
    else miss.push({ stat: w.stat, target: w.target ?? null, weight: w.weight ?? 1 });
  }
  return { s: Math.round(s * 10) / 10, hits, miss };
}

const inRange = (x, lvl) => (x.from ?? 1) <= lvl && lvl <= (x.to ?? 100);

/**
 * Verdict for an item at the player's level: { tone: "take" | "ok" | "skip" | "info", title, lines[] }.
 * pinned: the slot's item the player marked as equipped (for "better / worse").
 */
// Runes and Soul Cores are the class "Augment" since 1.0. The game writes "Rarity: Currency" on all of these, which holds when a class is renamed.
export const EXCHANGE = /Currency|Stackable|Augment|Rune|Soul Core|Omen|Essence|Catalyst|Fragment|Idol|Splinter|Distilled|Liquid|Talisman Core|Uncut/i;
export const isMoney = (item) => /^Currency$/i.test(item.rarity ?? "") || EXCHANGE.test(item.itemClass ?? "");

/**
 * What a player can do with an item, as a direction, not a verdict ("sell it" is never certain:
 * the item may be worth money, or another build may want it). price in divines, others = names of
 * other builds that use the item. Returns lines, most useful first.
 */
export function guidance(item, v, price, others = [], lang = "tr") {
  const out = [], t = say(lang);
  const money = isMoney(item);
  const who = `${others.slice(0, 3).join(", ")}${others.length > 3 ? ` +${others.length - 3}` : ""}`;
  if (others.length) out.push(t(`Başka build'ler kullanıyor (${who}): başka bir karakter için stash'te saklamaya değer.`, `Other builds use it (${who}): worth keeping in your stash for another character.`));
  if (money && !v.uncut) out.push(t("Currency ve malzemeler para gibidir: satıcıya verme, stash'te biriktir; trade'de alışverişte kullanılır.", "Currency and materials are money: don't vendor them, stack them in your stash; they pay for trades."));
  if (!v.uncut && (v.tone === "take" || v.tone === "ok")) return out;
  if (v.uncut) { if (price?.value >= 0.5) out.push(t("Değerli bir taş: harcamadan önce satmayı düşün.", "A valuable gem: think about selling it before you use it.")); return out; }
  if (money) { if (price?.value != null) out.push(t(`Tanesi ≈ ${price.text}.`, `≈ ${price.text} each.`)); return out; }
  if (!price) out.push(t("Fiyat aranıyor: karar vermeden önce bekle.", "Looking up the price: wait before you decide."));
  else if (price.potential && price.value == null) out.push(t("Satıcıya vermeden önce aşağıdaki potansiyele bak.", "Before you vendor it, look at its potential below."));
  else if (price.look) out.push(price.look.weak ? t("Fiyat gelene kadar: üst seviye mod'u yok, büyük bir değer bekleme. Yine de fiyatı görmeden satıcıya verme.", "Until the price comes: it has no top-tier mod, so don't expect much. Still wait for the price before you vendor it.") : t(`Fiyat gelene kadar sakla, satıcıya verme. Güçlü yanları: ${price.look.strong.join(", ")}.`, `Keep it until the price comes, don't vendor it. What it has going for it: ${price.look.strong.join(", ")}.`));
  else if (price.error || price.value == null) out.push(item.rarity === "Normal" && !money ? t("Sıradan taban: yerin daralırsa satıcıya verebilirsin; yüksek seviyeli tabanlar crafting'de işe yarar.", "Plain base: vendor it if you run out of space; high-level bases are useful for crafting.") : t("Fiyatı belirsiz: satıcıya vermeden önce Markette ara ile trade'e bak.", "Price unclear: check trade with Search market before you vendor it."));
  else if (price.potential && price.value != null && price.sure) out.push(t(`Piyasa değeri ≈ ${price.text}; aşağıdaki potansiyele de bak, satıcıya verme.`, `Market value ≈ ${price.text}; look at its potential below too, don't vendor it.`));
  else if (!price.sure) {
    // An unsure price never says "vendor it": the item may be worth far more than its base or a few listings show.
    const why = price.basis === "base" ? t("aramaya uygun mod'u yok, yalnızca aynı türdeki eşyaların fiyatı bulundu", "no mod worth searching, only items of the same kind were priced")
      : price.basis === "similar" ? t("birebir aynısı az, benzer roll'lu eşyalara göre", "few exact matches, based on items with similar rolls")
      : price.basis === "near" ? t("rollarının çoğu yakın ilanlara göre", "based on listings with most rolls close")
      : price.basis === "name" ? t("rolları karşılaştırılamadı, bütün kopyalarına göre", "rolls couldn't be compared, based on every copy")
      : price.missing ? t(`${price.missing} mod aramaya girmedi`, `${price.missing} mod${price.missing > 1 ? "s" : ""} weren't searched`.replace(/^1 mod weren't/, "1 mod wasn't")) : t("az ilan var", "few listings");
    out.push(price.potential ? t(`Fiyat kesin değil (${why}; ≈ ${price.text}) ve potansiyeli var: satıcıya vermeden önce aşağıya bak.`, `Price is uncertain (${why}; ≈ ${price.text}) and it has potential: look below before you vendor it.`) : t(`Fiyat kesin değil (${why}; ≈ ${price.text}): satıcıya vermeden önce Markette ara ile mod'larına bak.`, `Price is uncertain (${why}; ≈ ${price.text}): check its mods with Search market before you vendor it.`));
  } else {
    const low = price.exaltPerDiv ? 5 / price.exaltPerDiv : 0.03;
    if (price.value >= 1) out.push(t(`Değerli (≈ ${price.text}): satıcıya verme; trade'de satabilir ya da saklayabilirsin.`, `Valuable (≈ ${price.text}): don't vendor it; sell it on trade or keep it.`));
    else if (price.value >= low) out.push(t(`Biraz değeri var (≈ ${price.text}): trade'de satılır; uğraşmak istemezsen sakla.`, `Worth a little (≈ ${price.text}): it sells on trade; keep it if you don't want the hassle.`));
    else out.push(t(`Piyasa değeri düşük (≈ ${price.text}): ${others.length ? "saklamayacaksan " : ""}yerin daralırsa satıcıya verebilirsin.`, `Low market value (≈ ${price.text}): ${others.length ? "if you won't keep it, " : ""}vendor it when you run out of space.`));
  }
  return out;
}

/* ---------- jewels: judged by their mods, not by a slot ----------
 * A build has no "jewel slot" rule, so jewels used to read "this build doesn't use this type" even
 * on builds full of jewel sockets. Each mod is matched against the build's current skills (their gem
 * tags and weapons, data/gem-tags.json): a mod for another weapon or damage type doesn't fit, life /
 * defences / crit / rarity fit every build.
 */
let GEM_TAGS = {};
/** gems: data/gems.json, for which gems are made from a spirit gem (a persistent buff; the tag alone also sits on some skills). */
let SPIRIT = new Set();
export const setGemTags = (t, gems = null) => { GEM_TAGS = t ?? {}; if (gems) SPIRIT = new Set(Object.values(gems).filter((g) => g.k === "spirit" && GEM_TAGS[g.n]?.[0]?.includes("Persistent")).map((g) => g.n)); };
/** Which uncut gem makes it, whatever a guide calls it. */
export const gemKind = (gem, said = "skill") => (said === "support" ? said : SPIRIT.has(gem) ? "spirit" : said);
const WEAPON_RE = [[/\bbows?\b/, ["Bow"]], [/crossbows?/, ["Crossbow"]], [/\bmaces?\b|\bmaul/, ["One Hand Mace", "Two Hand Mace"]], [/spears?/, ["Spear"]], [/quarterstaff|quarterstaves/, ["Quarterstaff"]], [/\bswords?\b/, ["One Hand Sword", "Two Hand Sword"]], [/\baxes?\b/, ["One Hand Axe", "Two Hand Axe"]], [/daggers?/, ["Dagger"]], [/claws?/, ["Claw"]], [/flails?/, ["Flail"]], [/wands?/, ["Wand"]], [/\bstaff|\bstaves/, ["Staff"]], [/sceptres?/, ["Sceptre"]], [/talismans?/, ["Talisman"]]];
const NEED_RE = [[/melee/, "Melee"], [/projectile/, "Projectile"], [/\bspells?\b|cast speed/, "Spell"], [/\battacks?\b/, "Attack"], [/area of effect/, "AoE"], [/duration/, "Duration"], [/minion|companion/, "Minion"], [/totem/, "Totem"], [/\btraps?\b/, "Trap"], [/grenade/, "Grenade"], [/warcr(y|ies)/, "Warcry"], [/\bcurses?\b/, "Curse"], [/\bmarks?\b/, "Mark"], [/herald/, "Herald"], [/\bslams?\b/, "Slam"], [/\bstrikes?\b/, "Strike"], [/channel/, "Channelling"]];
const ELEM_RE = [[/\bfire\b|ignite|burning/, "Fire"], [/\bcold\b|freeze|chill/, "Cold"], [/lightning|shock|electrocut/, "Lightning"], [/\bchaos\b|poison|wither/, "Chaos"], [/physical|bleed/, "Physical"]];
const ANY_RE = /\blife\b|energy shield|\bmana\b|evasion|armour|resist|critical|rarity|movement speed|strength|dexterity|intelligence|attributes|\bspirit\b|stun threshold|ailment threshold|block|deflect|charm|flask|^\+?\d+%? increased damage$|global damage/;
/** The worn-item slot an item goes in: the build's own rule for its class, else by class (uniques, items with no target). */
const CLASS_SLOT = [[/^Helmets$/i, "helmet"], [/^Body Armours$/i, "body"], [/^Gloves$/i, "gloves"], [/^Boots$/i, "boots"], [/^Belts$/i, "belt"], [/^Amulets$/i, "amulet"], [/^Rings$/i, "ring"], [/^(Foci|Shields|Bucklers|Quivers|Tower Shields|Targes|Crest Shields)$/i, "offhand"], [/Wands|Staves|Sceptres|Bows|Crossbows|Quarterstaves|Spears|Flails|Talismans|Daggers|Claws|Maces|Swords|Axes/i, "weapon"], [/Charms/i, "charm"], [/Flasks/i, "flask"]];
function slotOf(build, item) {
  const rule = (build?.slots ?? []).find((r) => r.classes.some((c) => c.toLowerCase() === String(item.itemClass).toLowerCase()));
  return rule?.slot ?? CLASS_SLOT.find(([re]) => re.test(item.itemClass ?? ""))?.[1] ?? null;
}
/*
 * The two hands of each weapon set. Path of Exile 2 lets a character hold a weapon in each hand, in two sets (three for a
 * Master at Arms): a second copied sword used to be saved over the first one, and every weapon landed in set I.
 */
const HANDS = ["weapon", "offhand", "weapon2", "offhand2", "weapon3", "offhand3"], setNo = (slot) => String(slot).match(/[23]$/)?.[0] ?? "1", lc = (x) => String(x ?? "").toLowerCase();
/** The hands the build plans this item for at this level: a unique by its name, anything else by its class. */
export function handsFor(build, item, lvl) {
  const cls = lc(item?.itemClass), gear = (build?.gear ?? []).filter((g) => HANDS.includes(g.slot)), out = new Set();
  if (/^Unique$/i.test(item?.rarity ?? "")) {
    const mine = gear.filter((g) => lc(g.name) === lc(item.name)), now = mine.filter((g) => inRange(g, lvl));
    for (const g of now.length ? now : mine) out.add(g.slot);
  }
  if (!out.size) {
    for (const r of build?.slots ?? []) if (HANDS.includes(r.slot) && (r.stages ?? []).some((s) => inRange(s, lvl) && (s.classes ?? r.classes).some((c) => lc(c) === cls))) out.add(r.slot);
    // A hand the guide fills with a unique of the same class: a rare one holds its place until it drops.
    for (const g of gear) if (inRange(g, lvl) && lc(g.cls) === cls) out.add(g.slot);
  }
  return HANDS.filter((h) => out.has(h));
}
/** Weapons that go in either hand of a set. */
const ONE_HAND = /^(One Hand (Swords|Axes|Maces)|Daggers|Claws|Flails|Sceptres)$/i, partner = (h) => (h.startsWith("offhand") ? h.replace("offhand", "weapon") : h.replace("weapon", "offhand"));
/**
 * Every hand the player may really hold it in: the planned ones and, for a one-handed weapon, the other hand of those sets.
 * A guide that plans a sceptre and a shield still meets players with two sceptres while they level (a tester, 30 Dec 2026:
 * the second was always taken for the main hand).
 */
export function handsMay(build, item, lvl, slot) {
  const c = handsFor(build, item, lvl), out = new Set(c.length ? c : HANDS.includes(slot) ? [slot] : []);
  if (ONE_HAND.test(item?.itemClass ?? "")) for (const h of [...out]) out.add(partner(h));
  return HANDS.filter((h) => out.has(h));
}
/** An off-hand (shield, focus, quiver) is copied while a one-handed weapon holds its place: that weapon is in the main hand then. → [from, to] */
export function makeRoom(item, pinned, slot) {
  const P = pinned ?? {}, to = String(slot).startsWith("offhand") ? partner(slot) : null;
  return to && !P[to] && P[slot] && ONE_HAND.test(P[slot].itemClass ?? "") && /^(Foci|Shields|Bucklers|Quivers|Tower Shields|Targes|Crest Shields)$/i.test(item?.itemClass ?? "") ? [slot, to] : null;
}
/**
 * The hand a weapon is saved to, from the slot it was judged for: the same copy keeps its hand, then an empty hand (of the
 * judged set; of any set for a unique the guide names there and while the player introduces what they wear), then the hand
 * that holds the weakest item. Everything that isn't held keeps its slot.
 */
export function wearAt(build, item, lvl, pinned, slot, capture = false) {
  if (!HANDS.includes(slot)) return slot;
  const P = pinned ?? {}, may = handsMay(build, item, lvl, slot), again = may.find((h) => P[h]?.text && P[h].text === item.text);
  if (again) return again;
  let c = handsFor(build, item, lvl);
  // Telling what is worn: a second one-handed weapon is the other hand's, also when the build plans one.
  if (capture && may.length > c.length) { const free = (c.length ? c : [slot]).find((h) => !P[h]) ?? may.find((h) => !P[h]); if (free) return free; c = may; }
  if (!c.length) return slot;
  const near = c.filter((h) => setNo(h) === setNo(slot)), home = near.length ? near : c.filter((h) => setNo(h) === setNo(c[0])), all = [...home, ...c.filter((h) => !home.includes(h))];
  const uq = /^Unique$/i.test(item.rarity ?? ""), pool = uq || capture ? all : home, free = pool.find((h) => !P[h]);
  if (free) return free;
  const worth = (h) => (lc(P[h].name) === lc(item.name) ? 1e6 : 0) + (P[h].score ?? P[h].q ?? 0);
  return pool.reduce((a, h) => (worth(h) < worth(a) ? h : a));
}
export function buildProfile(build, lvl) {
  const gems = (build.gems ?? []).filter((g) => inRange(g, lvl) && !g.spirit);
  const tags = new Set(), weapons = new Set(), names = [];
  for (const g of gems) { const t = GEM_TAGS[g.skill]; if (!t) continue; names.push(g.skill); t[0].forEach((x) => tags.add(x)); weaponsOf(t[1]).forEach((x) => weapons.add(x));
    // An attack without an element of its own hits with Physical damage, whatever the build's other skills do.
    if (t[0].includes("Attack") && !t[0].some((x) => /^(Buff|Persistent|Fire|Cold|Lightning|Chaos)$/.test(x))) tags.add("Physical"); }
  // Minions the gem table has no entry for (Spectres, Companions, Djinn commands).
  if (tags.has("Command") || tags.has("Companion") || (build.gems ?? []).some((g) => inRange(g, lvl) && /Spectre|^Companion:/.test(g.skill))) tags.add("Minion");
  return { tags, weapons, names: [...new Set(names)].slice(0, 3) };
}
const CORE_RE = /maximum life|energy shield|evasion|armour|resist|critical|movement speed|\bspirit\b|block|deflect/;
/** Stats every build can use a little: none of them alone makes an item one to wear. */
const FILLER = /^(mana|manaRegen|manaOnKill|intelligence|strength|dexterity|rarity)$/;
function jewelFit(item, build, lvl, t, label) {
  const P = buildProfile(build, lvl);
  if (!P.names.length) return null;
  const lines = [], fit = [], miss = [], core = [], arm = WIELD[item.itemClass] && !/^Quivers$/i.test(item.itemClass);
  for (const raw of item.mods ?? []) {
    const m = String(raw).replace(/ \((implicit|rune|crafted|enchant|fractured|desecrated|augmented)\)$/, "");
    if (!/\d/.test(m) || /^Place into|Right click|^Bonded:|^Grants Skill:/i.test(m)) continue;
    const l = noVerbFire(m.toLowerCase()), hits = hitLine(m, P, item.itemClass);
    const wpn = WEAPON_RE.find(([re]) => re.test(l));
    const need = NEED_RE.filter(([re]) => re.test(l)).map(([, k]) => k);
    // Resistances are defence ("+35% to Cold Resistance"), not a damage type the build must deal.
    const elem = hits || (/resist/.test(l) && !/penetrat|enem/.test(l)) ? [] : ELEM_RE.filter(([re]) => re.test(l)).map(([, k]) => k).concat(/elemental/.test(l) ? ["Fire", "Cold", "Lightning"] : []);
    let ok = true, why = "";
    if (wpn && !wpn[1].some((w) => P.weapons.has(w))) { ok = false; why = t("build bu silahı kullanmıyor", "the build doesn't use this weapon"); }
    else if (need.length && !need.some((k) => P.tags.has(k))) { ok = false; why = t(`build'de ${need.join("/")} beceri yok`, `no ${need.join("/")} skill in the build`); }
    else if (elem.length && !elem.some((k) => P.tags.has(k))) { ok = false; why = t(`build ${elem.join("/")} hasarı yapmıyor`, `the build deals no ${elem.join("/")} damage`); }
    const any = ANY_RE.test(l);
    if (ok && (wpn || need.length || elem.length || any || hits)) { fit.push(m); lines.push(`✓ ${m}`); if (wpn || need.length || elem.length || hits || (arm ? /critical/ : CORE_RE).test(l)) core.push(...(/all (elemental )?resist/.test(l) ? [m, m] : [m])); }
    else if (!ok) { miss.push(m); lines.push(`✗ ${m} (${why})`); }
    else lines.push(`· ${m}`);
  }
  // Gear is worn for what it does: mana, one attribute, rarity or stun threshold fit every build and make no item an upgrade by
  // themselves, and life or resistances don't make a weapon one (24 Dec 2026: "Wear it" on such gear in all 25 ascendancies).
  const tone = !fit.length && !miss.length ? "info" : fit.length >= 2 && !miss.length && (!label || core.length >= 2) ? "take" : fit.length && fit.length >= miss.length ? "ok" : "skip";
  lines.push(label ? t(`Build'in becerileri: ${P.names.join(", ")}. Mod'lara göre değerlendirildi (build'de bu slot için hedef yok).`, `Build skills: ${P.names.join(", ")}. Judged by its mods (the build sets no target for this slot).`) : t(`Build'in becerileri: ${P.names.join(", ")}. Jewel'ı ağaçtaki bir jewel yuvasına takarsın.`, `Build skills: ${P.names.join(", ")}. Jewels go into a jewel socket on the tree.`));
  if (tone === "info") return { tone, title: item.name || item.base, sub: item.base, lines, rarity: item.rarity, name: item.name, base: item.base, itemClass: item.itemClass };
  const word = { take: t("UYGUN", "GOOD FIT"), ok: t("KISMEN UYGUN", "PARTLY FITS"), skip: t("BU BUILD İÇİN ZAYIF", "WEAK FOR THIS BUILD") }[tone];
  return { tone, fitN: core.length, title: `${label ?? t("Jewel", "Jewel")}: ${word} · ${fit.length}/${fit.length + miss.length}`, sub: item.name && item.base ? `${item.name} · ${item.base}` : item.base, lines, rarity: item.rarity, name: item.name, base: item.base, itemClass: item.itemClass };
}

/*
 * How well a unique is rolled (0–100): each line's place in its own range (lower is better on "reduced"
 * ranges), fixed lines left out. Lines the build uses, and life / resistances / energy shield / spirit /
 * movement speed / mana, count twice: two copies are compared on what the player gets from them.
 */
const VALUED = /maximum life|resist|energy shield|spirit|movement speed|maximum mana/i;
export function uniqueQuality(item) {
  if (!/^Unique$/i.test(item?.rarity ?? "") || !item.name) return null;
  const lines = [];
  for (const raw of item.mods ?? []) {
    if (/\((implicit|rune|added rune|enchant|desecrated)\)$/.test(raw)) continue;
    const line = String(raw).replace(/ \((crafted|fractured|augmented)\)$/, "");
    const r = uniqueRoll(item.name, line);
    if (!r || r.fixed) continue;
    const q = r.lowerBetter ? 1 - r.roll : r.roll, w = playerFit(line, item.itemClass) || VALUED.test(line) ? 2 : 1;
    lines.push({ line, key: keyOf(line), q, w, v: r.v, lowerBetter: r.lowerBetter });
  }
  if (!lines.length) return null;
  const pct = Math.round((lines.reduce((a, x) => a + x.q * x.w, 0) / lines.reduce((a, x) => a + x.w, 0)) * 100);
  return { pct, lines };
}
/** "maximum Life +18": the line's stat with the difference between two copies (positive = this copy is better). */
const statDiff = (key, d) => { const n = Math.round(Math.abs(d) * 10) / 10; return `${key.replace(/^#%? (to )?/, "").replace(/ #%?/g, "").trim()} ${d >= 0 ? "+" : "−"}${n}${/#%/.test(key) ? "%" : ""}`; };
/** This unique against the same unique worn now: better / weaker / no different, with the lines that differ most. */
function compareUnique(item, q, pinned, lang) {
  const t = say(lang);
  const worn = Object.values(pinned ?? {}).find((p) => p?.name?.toLowerCase() === item.name.toLowerCase() && p.text);
  if (!worn || !q) return null;
  const wq = uniqueQuality(parseItem(worn.text));
  if (!wq) return null;
  if (worn.text.trim() === String(item.text ?? "").trim()) return t(`Şu an taktığın kopya bu (roll %${q.pct}).`, `This is the copy you wear (rolls ${q.pct}%).`);
  const diffs = q.lines.map((x) => { const y = wq.lines.find((z) => z.key === x.key); if (!y) return null; const d = (x.v - y.v) * (x.lowerBetter ? -1 : 1); return { x, d, rel: Math.abs(x.q - y.q) * x.w }; }).filter((x) => x && x.d !== 0).sort((a, b) => b.rel - a.rel).slice(0, 3);
  const what = diffs.length ? ` ${t("Fark:", "Difference:")} ${diffs.map((x) => statDiff(x.x.key, x.d)).join(", ")}` : "";
  const gap = q.pct - wq.pct;
  if (gap >= 3) return `✓ ${t(`Taktığından daha iyi roll'lu (%${q.pct}, taktığın %${wq.pct}): bunu tak.`, `Better rolled than what you wear (${q.pct}%, yours ${wq.pct}%): wear this one.`)}${what}`;
  if (gap <= -3) return `✗ ${t(`Taktığından daha zayıf roll'lu (%${q.pct}, taktığın %${wq.pct}): satabilirsin.`, `Weaker rolled than what you wear (${q.pct}%, yours ${wq.pct}%): you can sell it.`)}${what}`;
  return t(`Taktığından farksız (roll %${q.pct}, taktığın %${wq.pct}).`, `No different from what you wear (rolls ${q.pct}%, yours ${wq.pct}%).`);
}

/** A guide's reason without what the card already says ("level 7 uncut skill → Frost Bomb: …"). */
const bareWhy = (why, gem) => {
  let s = String(why ?? "").trim(); const g = gem.toLowerCase(), i = s.toLowerCase().indexOf(`→ ${g}`);
  if (i >= 0) s = s.slice(i + 2);
  while (s.toLowerCase().startsWith(g) && /^\s*[:(.,]|^$/.test(s.slice(g.length))) s = s.slice(g.length).replace(/^[\s:.,]+/, "").replace(/^\(([^()]*)\)\.?$/, "$1.").trim();
  return s;
};
/**
 * An uncut gem: one job for it. A gem the build needs now and this level suits ("cut"), else raising a gem the player has
 * ("up"; support gems can't be raised: "none"). The level stands in the item's name: "Uncut Skill Gem (Level 18)".
 */
function judgeUncut(item, kindName, build, lvl, done, t) {
  const kind = kindName.toLowerCase(), lv = item.gemLevel ?? item.level ?? (Number(/\(\D*(\d+)\)\s*$/.exec(item.name)?.[1]) || null);
  const owned = (g) => Object.keys(done ?? {}).some((k) => done[k] && (k === `${g}|*` || k.endsWith(`|${g}`)));
  const seen = new Set(), picks = (build.gemPicks ?? []).filter((p) => gemKind(p.gem, p.kind) === kind && (lv == null || p.tier <= lv) && inRange(p, lvl) && !owned(p.gem) && !seen.has(p.gem) && seen.add(p.gem));
  const now = (build.gems ?? []).filter((g) => inRange(g, lvl)), spirit = { has: (n) => gemKind(n, (build.gemPicks ?? []).find((p) => p.gem === n && p.kind !== "support")?.kind) === "spirit" };
  const main = kind === "spirit" ? now.find((g) => spirit.has(g.skill)) : now.filter((g) => !spirit.has(g.skill)).sort((a, b) => (b.supports?.length ?? 0) - (a.supports?.length ?? 0))[0];
  // A gem that asks for a much lower level: a cheaper uncut does the same. Only the main gem is always worth it.
  const fits = picks.filter((p) => kind === "support" || p.gem === main?.skill || lv == null || p.tier > lv - 4), lines = [];
  for (const p of fits) { const w = bareWhy(p.why, p.gem); lines.push(`→ ${p.gem}${w ? `: ${w}` : ""}`); }
  const low = picks.filter((p) => !fits.includes(p) && p.gem !== main?.skill);
  if (kind !== "support" && !fits.length) lines.push(!lv ? t("Yeni bir gem yapar ya da elindekinin seviyesini yükseltir.", "It makes a new gem or raises one you have.")
    : main ? t(`→ ${main.skill} daha düşük seviyedeyse bununla ${lv}. seviyeye çıkar.`, `→ If your ${main.skill} is below level ${lv}, raise it with this.`)
      : t(`→ Kullandığın bir gem'i ${lv}. seviyeye çıkar.`, `→ Raise a gem you use to level ${lv}.`));
  // No support advice in the guide for this one: the supports the build's gems still miss.
  const miss = kind === "support" && !fits.length ? [...new Set(now.flatMap((g) => (g.supports ?? []).filter((x) => !done?.[`${g.skill}|${x}`])))] : [];
  if (miss.length) lines.push(t(`→ Eksik support'larından birini yap: ${miss.slice(0, 4).join(", ")}${miss.length > 4 ? ` +${miss.length - 4}` : ""}.`, `→ Make one of the supports you miss: ${miss.slice(0, 4).join(", ")}${miss.length > 4 ? ` +${miss.length - 4}` : ""}.`));
  else if (kind === "support" && !fits.length) lines.push(build.gemPicks?.length ? t("Build'in şu an bundan yeni bir support gem istemiyor.", "Your build doesn't need a new support gem from this now.") : t("Yeni bir support gem yapar.", "It makes a new support gem."));
  if (low.length) lines.push(t(`Daha düşük seviyeli bir taş yeter: ${low.slice(0, 3).map((p) => p.gem).join(", ")}.`, `A lower level uncut gem is enough for: ${low.slice(0, 3).map((p) => p.gem).join(", ")}.`));
  return { tone: fits.length ? "take" : "info", title: `Uncut ${kindName} Gem${lv ? t(` (seviye ${lv})`, ` (level ${lv})`) : ""}`, lines: lines.slice(0, 5), uncut: { act: fits.length ? "cut" : miss.length ? "miss" : kind === "support" ? "none" : "up", gem: fits[0]?.gem ?? null, level: lv, kind } };
}

/** at: score the item for this slot (a worn weapon keeps the hand it was saved to). */
export function judge(item, build, lvl, pinned = {}, lang = "tr", done = {}, at = null) {
  const v = judgeItem(item, build, lvl, pinned, lang, done, at);
  // Whatever the guide plans, the player can say "I'm wearing this": boots with no target at this level and a sceptre where the
  // guide has a shield had no slot, so no button and "Unknown" on the Roadmap (two players, 23 Dec 2026).
  if (v && !v.slot && item && !/^Unique$/i.test(item.rarity)) {
    const s = slotOf(build, item);
    if (s && s !== "charm" && s !== "flask") Object.assign(v, { slot: s === "weapon" && /^Sceptres$/i.test(item.itemClass) && (pinned?.weapon ? !/^Sceptres$/i.test(pinned.weapon.itemClass ?? "") : (build?.slots ?? []).some((r) => r.slot === "offhand")) ? "offhand" : s, score: v.score ?? null, worn: pinned?.[s]?.name ?? null });
  }
  if (v && item && v.slot && !v.uncut && !/^Unique$/i.test(item.rarity)) { hands(v, item, build, lvl, pinned ?? {}, lang); against(v, item, build, lvl, pinned ?? {}, lang); }
  if (v && item && v.slot) { v.text = item.text; if (HAND.test(v.slot)) { const h = handsMay(build, item, lvl, v.slot); if (h.length > 1) v.hands = h; } }
  if (v && item && /^(take|ok)$/.test(v.tone)) { const l = runesFor(v, item, build, lvl, lang); if (l) v.lines.push(l); }
  return v;
}
/** The runes the guide puts in this slot now, as many as the item has sockets for. null: no sockets, or none planned. */
function runesFor(v, item, build, lvl, lang) {
  const n = (String(item.text ?? "").match(/^Sockets: (.+)$/m)?.[1].match(/S/g) ?? []).length;
  if (!n) return null;
  const u = /^Unique$/i.test(item.rarity) ? (build?.uniques ?? []).find((x) => same(x.name, item.name)) : null;
  const at = u ?? (/^Unique$/i.test(item.rarity) ? null : (build?.slots ?? []).find((r) => r.slot === v.slot)?.stages?.find((s) => inRange(s, lvl)));
  const names = (at?.runes ?? []).slice(0, n); if (!names.length) return null;
  const list = [...new Set(names)].map((r) => { const c = names.filter((x) => x === r).length; return c > 1 ? `${r} ×${c}` : r; }).join(", ");
  const full = (item.mods ?? []).some((l) => /\(rune\)$/.test(l));
  return say(lang)(full ? `Yuvalarında rune var. Rehberin bu slottaki rune'ları: ${list}.` : `Yuvaları boş: rehber buraya şunları takıyor: ${list}.`, full ? `It has runes in it. Your guide's runes for this slot: ${list}.` : `Empty sockets: your guide puts these in: ${list}.`);
}
const TWO_HANDS = /^(Staves|Quarterstaves|Two Hand (Maces|Swords|Axes)|Bows|Crossbows|Talismans)$/i, HAND = /^(weapon|offhand)/;
const WORDS = { ok: ["İŞE YARAR", "USEFUL"], skip: ["BU BUILD İÇİN ZAYIF", "WEAK FOR THIS BUILD"] };
const lower = (v, tone, lang) => { v.tone = tone; v.title = String(v.title ?? "").replace(/: [^:·]+ ·/, `: ${WORDS[tone][lang === "en" ? 1 : 0]} ·`); };
/**
 * A weapon the guide doesn't hold at this level can have good mods and still be the wrong thing to wear: a two-handed staff takes the
 * Sceptre out of a minion build's hand, its Spirit goes and so do the skeletons (a player, 24 Dec 2026: the card said "Wear it" on
 * 34 of 40 such cases). What the guide holds now, in either weapon set, is never touched.
 */
function hands(v, item, build, lvl, pinned, lang) {
  if (!HAND.test(v.slot) || !/^(take|ok)$/.test(v.tone) || v.rightBase) return;
  const t = say(lang), cls = String(item.itemClass).toLowerCase(), isSc = (c) => /^Sceptres$/i.test(c ?? "");
  const now = (build?.slots ?? []).filter((r) => HAND.test(r.slot)).flatMap((r) => (r.stages ?? []).filter((s) => inRange(s, lvl)).map((s) => ({ slot: r.slot, classes: s.classes ?? r.classes })));
  // A stage that holds uniques names no class: then every class the guide ever wields counts.
  const has = (c) => (now.length ? now.flatMap((x) => x.classes) : build?.wields ?? []).some((x) => x.toLowerCase() === c.toLowerCase());
  if ((!now.length && !build?.wields?.length) || has(cls)) return;
  if (Object.entries(pinned).some(([k, p]) => HAND.test(k) && same(p?.itemClass, item.itemClass))) return; // the player already plays with this class: compared with it instead
  const P = buildProfile(build, lvl), mains = now.length ? now.filter((x) => x.slot.startsWith("weapon")).flatMap((x) => x.classes) : (build.wields ?? []).filter((c) => WIELD[c] && !/^(Quivers|Sceptres)$/i.test(c));
  const second = /^(Foci|Shields|Bucklers|Tower Shields|Targes|Crest Shields|Sceptres)$/i.test(item.itemClass);
  const twoMain = mains.length > 0 && mains.every((c) => TWO_HANDS.test(c)) && ![...now.filter((x) => x.slot.startsWith("offhand")).flatMap((x) => x.classes), ...(now.length ? [] : build.wields ?? [])].some((c) => /^(Foci|Shields|Bucklers|Tower Shields|Targes|Crest Shields)$/i.test(c));
  const two = TWO_HANDS.test(item.itemClass), hand = v.slot.replace(/[23]$/, "");
  const sceptre = !isSc(cls) && [...now.filter((x) => x.classes.some(isSc)).map((x) => x.slot), ...Object.keys(pinned).filter((k) => HAND.test(k) && isSc(pinned[k]?.itemClass))].some((s) => two || s.replace(/[23]$/, "") === hand);
  const add = [];
  if (sceptre) {
    lower(v, "skip", lang);
    const lost = P.tags.has("Minion") ? t("Spirit'in düşer, minyonların kaybolur", "you lose its Spirit and your minions disappear") : t("Spirit'in düşer, Spirit kullanan becerilerin kapanır", "you lose its Spirit and the skills that use it turn off");
    add.push(two ? t(`✗ İki elli: takarsan Sceptre'ın çıkar, ${lost}.`, `✗ Two-handed: it takes your Sceptre off, ${lost}.`) : t(`✗ Sceptre'ının yerine geçer: ${lost}.`, `✗ It takes your Sceptre's place: ${lost}.`));
  } else if (second && twoMain && !mains.some((c) => /^Bows$/i.test(c)) && [...(build?.bases ?? []), ...(build?.gear ?? [])].some((x) => x.slot.startsWith("offhand") && inRange(x, lvl))) {
    return; // the plan itself holds something beside a two-handed weapon (Giant's Blood, from the tree or from Treefingers)
  } else if (second && twoMain) {
    lower(v, "skip", lang);
    add.push(t("✗ Rehberin silahı iki elli: bu onunla birlikte takılmaz.", "✗ Your guide's weapon is two-handed: this can't be worn with it."));
  } else if (/^(Foci|Sceptres)$/i.test(item.itemClass) && P.names.length && !P.tags.has("Spell") && !P.tags.has("Minion")) {
    lower(v, "skip", lang);
    add.push(t("✗ Bu build büyü ya da minyon kullanmıyor: bu eşya ona yaramaz.", "✗ This build uses no spells or minions: this item does nothing for it."));
  } else {
    if (v.tone === "take") lower(v, "ok", lang);
    if (two && now.some((x) => x.slot.startsWith("offhand"))) add.push(t("İki elli: sol elindeki eşya da çıkar.", "Two-handed: your off-hand item comes off too."));
  }
  const w = ["weapon", "offhand"].map((k) => (build.bases ?? []).find((x) => x.slot === k && inRange(x, lvl))?.base ?? null);
  if ((w[0] || w[1]) && !v.lines.some((l) => /^(Rehber bu aşamada|At this stage your guide)/.test(l))) add.push(guideHands(w, t));
  if (add.length) v.lines = v.lines.filter((l) => !/\(build.de bu slot için hedef yok\)|\(the build sets no target for this slot\)/.test(l)); // the lines above say what the guide wants
  v.lines.unshift(...add);
}
const same = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
const guideHands = (w, t) => t(`Rehber bu aşamada ${[w[0] && `ana elde ${w[0]}`, w[1] && `sol elde ${w[1]}`].filter(Boolean).join(", ")} istiyor.`, `At this stage your guide wants ${[w[0] && `${w[0]} in the main hand`, w[1] && `${w[1]} in the off hand`].filter(Boolean).join(" and ")}.`);
/** "Wear it" is said only against what is worn: a slot without a guide target is compared by its fitting mods, an unknown worn item is asked for. */
function against(v, item, build, lvl, pinned, lang) {
  if (!/^(take|ok)$/.test(v.tone) || /^(charm|flask)/.test(v.slot)) return;
  const t = say(lang), plan = [...(build?.gear ?? []), ...(build?.uniques ?? [])].filter((u) => inRange(u, lvl));
  const kept = Object.entries(pinned).find(([k, p]) => p?.unique && (/^ring/.test(v.slot) ? false : k === v.slot) && plan.some((u) => same(u.name, p.name)))?.[1];
  if (kept) { lower(v, "skip", lang); v.lines.unshift(t(`✗ Rehberin bu slotta istediği ${kept.name} zaten takılı: onu çıkarma.`, `✗ You already wear ${kept.name}, the unique your guide wants here: keep it on.`)); return; }
  if (v.tone !== "take") return;
  const want = plan.find((u) => u.slot === v.slot && u.name);
  if (want) v.lines.unshift(t(`Rehber bu slotta ${want.name} (unique) istiyor: bunu ancak onu bulana kadar kullan.`, `Your guide wants ${want.name} (a unique) in this slot: use this only until you find it.`));
  const worn = (/^ring/.test(v.slot) ? [pinned.ring, pinned.ring2] : [pinned[v.slot]]).filter(Boolean);
  if (!worn.length) { v.noWorn = true; v.lines.unshift(t("Taktığın eşya kayıtlı değil, karşılaştıramadım: onun üstünde Ctrl+C yap, sonra \"Bunu giyiyorum\"a bas.", "I don't know what you wear here, so I couldn't compare: press Ctrl+C on that item, then \"I'm wearing this\".")); return; }
  if (worn.some((p) => p.text && p.text === item.text)) { lower(v, "ok", lang); v.lines.unshift(t("Şu an taktığın bu.", "This is the one you wear.")); return; }
  const sp = Math.max(0, ...worn.map((p) => p.stats?.spirit ?? 0)) - (item.stats.spirit ?? 0);
  if (sp > 0) { lower(v, "ok", lang); v.lines.unshift(t(`Spirit'in ${sp} düşer: Spirit kullanan becerilerinden biri kapanabilir.`, `You lose ${sp} Spirit: a skill that uses Spirit may turn off.`)); return; }
  if (worn.some((p) => p.unique)) { lower(v, "ok", lang); v.lines.unshift(t(`Şu an ${worn.find((p) => p.unique).name} takılı (unique: mod sayısıyla karşılaştırılmaz).`, `You wear ${worn.find((p) => p.unique).name} (a unique: not compared by its mods).`)); return; }
  if (v.fitN == null) return; // a slot with a guide target was compared by points
  const n = Math.min(...worn.map((p) => { try { return jewelFit(parseItem(p.text), build, lvl, t, p.itemClass)?.fitN ?? 0; } catch { return 0; } }));
  if (n >= v.fitN) { lower(v, "ok", lang); v.lines.unshift(t(`Taktığından daha iyi olduğu kesin değil: onda da build'ine uyan ${n} mod var, bunda ${v.fitN}.`, `Not clearly better than what you wear: that has ${n} mods that fit your build, this has ${v.fitN}.`)); }
}
function judgeItem(item, build, lvl, pinned, lang, done, at) {
  const lines = [], t = say(lang), lbl = (k) => (lang === "en" ? STAT_EN : STAT_TR)[k] ?? k;
  if (!item) return null;
  build = build ?? {}; // no build picked yet: price and item info only
  // Gems: does the build use it, and where.
  if (/Gem/i.test(item.itemClass) || /Uncut/i.test(item.name)) {
    const uncut = item.name.match(/Uncut (Skill|Support|Spirit) Gem/i);
    if (uncut) return judgeUncut(item, uncut[1], build, lvl, done, t);
    const g = (build.gems ?? []).find((x) => x.skill === item.name || (x.supports ?? []).includes(item.name));
    return g ? { tone: "take", title: item.name, lines: [t(`Build kullanıyor: ${g.skill === item.name ? "ana beceri" : `${g.skill} destek gem'i`} (Seviye ${g.from ?? 1}+).`, `Build uses it: ${g.skill === item.name ? "main skill" : `support for ${g.skill}`} (level ${g.from ?? 1}+).`)] } : { tone: "info", title: item.name, lines: [t("Bu build bu gem'i kullanmıyor.", "This build doesn't use this gem.")] };
  }
  // Uniques the guide names. Every wearable unique carries its slot, so "Bunu giyiyorum" saves it as worn
  // like a rare (it was missing: uniques had no slot and the button never showed).
  if (/^Unique$/i.test(item.rarity)) {
    const slot = handsFor(build, item, lvl)[0] ?? slotOf(build, item);
    const q = uniqueQuality(item);
    const extra = { slot, score: null, rarity: item.rarity, name: item.name, base: item.base, itemClass: item.itemClass, uniqueQ: q ? { pct: q.pct } : null };
    // Two copies of the same unique: which one to wear, by their rolls (testers: "aynı unique'ten 2 tane var, hangisini takayım").
    const cmp = compareUnique(item, q, pinned, lang);
    const u = (build.uniques ?? []).find((x) => x.name.toLowerCase() === item.name.toLowerCase());
    if (u) return { tone: cmp?.startsWith("✗") ? "ok" : inRange(u, lvl) ? "take" : "ok", title: item.name, lines: [cmp, u.why, inRange(u, lvl) ? (cmp ? null : t("Şu an tak.", "Wear it now.")) : t(`Seviye ${u.from}–${u.to} arası için.`, `For levels ${u.from}–${u.to}.`)].filter(Boolean), ...extra };
    return { tone: "info", title: item.name, lines: [cmp, t("Bu build'in rehberinde yok.", "Not in this build's guide.")].filter(Boolean), ...extra };
  }
  // Currency, runes, waystones and the like: money and materials, never "this build doesn't need it".
  if (isMoney(item) || /Waystone|Tablet|Relic|Trial|Key/i.test(item.itemClass)) return { tone: "info", title: item.name || item.base, lines: [] };
  if (/Jewel/i.test(item.itemClass) && !/^Unique$/i.test(item.rarity)) return jewelFit(item, build, lvl, t) ?? { tone: "info", title: item.name || item.base, lines: [t("Jewel: build seçince mod'larının build'e uyup uymadığını gösteririz.", "Jewel: pick a build to see whether its mods fit.")] };
  let rule = (build.slots ?? []).find((r) => r.classes.some((c) => c.toLowerCase() === item.itemClass.toLowerCase()) && (!r.base || new RegExp(r.base, "i").test(item.base)));
  // Two ring slots: a copied ring is judged for the slot it would go to, the way pin() saves it: the ring it is
  // (same name), else an empty slot, else the weaker of the two worn rings.
  const ring2 = rule?.slot === "ring" ? (build.slots ?? []).find((r) => r.slot === "ring2") : null;
  if (ring2) {
    const nm = item.name || item.base, a = pinned.ring, b = pinned.ring2;
    const to = a?.name === nm ? "ring" : b?.name === nm ? "ring2" : !a ? "ring" : !b ? "ring2" : (a.score ?? 0) <= (b.score ?? 0) ? "ring" : "ring2";
    if (to === "ring2") rule = ring2;
  }
  /*
   * No target for this slot in the build (its guide or PoB named no item there): every build wears
   * gloves, boots, rings… so the item is judged by its mods against the build's skills. "Doesn't use"
   * only where it's true: a quiver for a build without bows, a weapon type the build's skills can't use.
   */
  // The stage's target: this level's, else the last one passed. A slot only planned for later sets no target yet (a level 5
  // amulet was held against the endgame one); a weapon is compared with the stages that plan its class.
  const stageOf = (r) => { const own = (r?.stages ?? []).filter((s) => !s.classes || s.classes.some((c) => c.toLowerCase() === item.itemClass.toLowerCase())); const now = own.filter((s) => inRange(s, lvl)); return (now.length > 1 ? now.reduce((a, s) => (score(item, s).s / (s.good || 6) > score(item, a).s / (a.good || 6) ? s : a)) : now[0]) ?? own.filter((s) => (s.to ?? 100) < lvl).at(-1) ?? null; };
  // Two daggers, two weapon sets: the class serves several slots, so the item is judged for the one it suits best.
  const fits = (r) => { const s = stageOf(r); return s ? score(item, s).s / (s.good || 6) : -1; };
  if (ring2 && !pinned.ring && !pinned.ring2) { const r1 = (build.slots ?? []).find((r) => r.slot === "ring"); rule = fits(ring2) > fits(r1) ? ring2 : r1; }
  if (rule && /^(weapon|offhand)/.test(rule.slot)) {
    const mine = (build.slots ?? []).filter((r) => /^(weapon|offhand)/.test(r.slot) && r.classes.some((c) => c.toLowerCase() === item.itemClass.toLowerCase()) && (!r.base || new RegExp(r.base, "i").test(item.base)));
    rule = mine.reduce((a, r) => (fits(r) > fits(a) ? r : a), rule);
    // The same class in both hands of a set: compared with the copy it is, else with the weaker of the two it could replace.
    const worn = mine.filter((r) => setNo(r.slot) === setNo(rule.slot) && stageOf(r) && pinned?.[r.slot]);
    rule = mine.find((r) => r.slot === at) ?? mine.find((r) => pinned?.[r.slot]?.text && pinned[r.slot].text === item.text) ?? (worn.length ? worn.reduce((a, r) => ((pinned[r.slot].score ?? 0) < (pinned[a.slot].score ?? 0) ? r : a)) : rule);
  }
  const stage = stageOf(rule);
  if (!stage) rule = null;
  // A white item has no mods to judge: is it the base the guide plans now?
  if (/^Normal$/i.test(item.rarity) && /Helmet|Body Armour|Glove|Boot|Belt|Ring|Amulet|Wand|Sta(ff|ves)|Sceptre|Bow|Quarterstaff|Spear|Mace|Sword|Axe|Dagger|Claw|Flail|Talisman|Foci|Shield|Targe|Buckler|Quiver/i.test(item.itemClass)) {
    const plan = (build.bases ?? []).find((x) => inRange(x, lvl) && String(item.base).endsWith(x.base));
    return { tone: "info", title: item.name || item.base, base: item.base, rarity: item.rarity, itemClass: item.itemClass, lines: plan ? [t("Rehberin bu aşamada kullandığı taban: bulduğun Orb of Transmutation ve Augmentation ile mod ekle.", "The base your guide uses at this stage: add mods with the Orbs of Transmutation and Augmentation you find.")] : [t("Beyaz taban: üzerinde değerlendirilecek mod yok.", "White base: it has no mods to judge.")] };
  }
  if (!rule) {
    const P = buildProfile(build, lvl);
    const weaponClass = /Wand|Sta(ff|ves)|Sceptre|Bow|Crossbow|Quarterstaff|Spear|Mace|Sword|Axe|Dagger|Claw|Flail|Talisman/i.test(item.itemClass ?? "");
    if (P.names.length && /Quiver/i.test(item.itemClass ?? "") && !P.weapons.has("Bow")) return { tone: "info", title: item.name || item.base, lines: [t("Bu build yay kullanmıyor: quiver yalnızca yay build'lerine yarar. Piyasa değerine aşağıdan bak.", "This build uses no bow: quivers only serve bow builds. See its market value below.")] };
    const hand = (w) => String(w).replace(/^(One|Two) Hand /, ""), wield = Object.entries(WIELD).find(([c]) => c.toLowerCase() === String(item.itemClass).toLowerCase())?.[1];
    // Wands, staves and sceptres serve through their mods; a class the guide itself wields is never refused.
    const planned = (build.wields ?? []).some((c) => c.toLowerCase() === String(item.itemClass).toLowerCase());
    if (P.names.length && weaponClass && wield && !planned && P.weapons.size && !(/^(Wand|Staff|Sceptre)$/.test(wield) && (P.tags.has("Spell") || P.tags.has("Minion"))) && ![...P.weapons].some((w) => hand(w) === hand(wield))) return { tone: "info", title: item.name || item.base, lines: [t(`Build'in becerileri bu silahı kullanmıyor (${[...P.weapons].slice(0, 3).join(", ")}). Piyasa değerine aşağıdan bak.`, `The build's skills don't use this weapon (${[...P.weapons].slice(0, 3).join(", ")}). See its market value below.`)] };
    if (!/^Unique$/i.test(item.rarity)) { const v = jewelFit(item, build, lvl, t, item.itemClass); if (v) return v; }
    return { tone: "info", title: item.name || item.base, lines: [t("Build'de bu slot için hedef yok: piyasa değerine ve potansiyeline bak.", "The build sets no target for this slot: see its market value and potential.")] };
  }
  const { s, hits, miss } = score(item, stage);
  const need = stage.need ?? [];
  const lacks = need.filter((group) => !group.some((k) => (item.stats[k] ?? 0) > 0));
  const tooHigh = item.level && item.level > lvl + 2;
  const prev = rule.slot === "ring" && !ring2 ? [pinned.ring, pinned.ring2].filter(Boolean).sort((a, b) => a.score - b.score)[0] : pinned[rule.slot];
  let tone = s >= (stage.good ?? 6) ? "take" : s >= (stage.ok ?? 3) ? "ok" : "skip";
  if (lacks.length) tone = "skip";
  if (tone === "take" && hits.every((h) => FILLER.test(h.stat))) tone = "ok";
  // A weapon far under the guide's DPS is no upgrade, whatever else it rolled (194 DPS against 496 read "useful", 23 Dec 2026).
  const lowDps = hits.find((h) => h.stat === "dps" && h.target && h.value < h.target * 0.6);
  if (lowDps) tone = "skip";
  // The guide's own base with poor mods is the right item to wear until a better copy drops, not one to throw away: 1,805 of the
  // 1,819 bases our guides plan up to level 65 read "Don't wear it" with a weak roll (measured 24 Dec 2026).
  const plan = (build.bases ?? []).find((x) => inRange(x, lvl) && String(item.base).endsWith(x.base) && x.slot.replace(/[23]$/, "") === rule.slot.replace(/[23]$/, "")) ?? (build.bases ?? []).find((x) => inRange(x, lvl) && String(item.base).endsWith(x.base));
  const rightBase = tone === "skip" && !!plan && !(lowDps && lvl > 65); // in maps a weapon far under the DPS stays refused
  if (rightBase) { tone = "ok"; const two = HANDS.includes(plan.slot) ? plan.slot.match(/[23]$/)?.[0] : null; lines.push(t(`✓ Rehberin bu aşamada${two ? ` ${two}. silah setinde` : ""} istediği taban bu. Mod'ları zayıf: daha iyisini bulana kadar tak.`, `✓ This is the base your guide wants${two ? ` in weapon set ${two}` : ""} at this stage. Its mods are weak: wear it until you find a better one.`)); }
  for (const h of hits) lines.push(`${h === lowDps ? "✗" : "✓"} ${lbl(h.stat)}: ${h.value}${h.target ? t(` (hedef ${h.target})`, ` (target ${h.target})`) : ""}`);
  for (const group of lacks) lines.push(`✗ ${t("Şart", "Required")}: ${group.map(lbl).join(t(" ya da ", " or "))}`);
  const top = miss.sort((a, b) => b.weight - a.weight).slice(0, 2);
  if (top.length && tone !== "skip") lines.push(`${t("Eksik", "Missing")}: ${top.map((m) => lbl(m.stat)).join(", ")}`);
  const compare = [];
  if (prev?.stats) {
    for (const w of stage.want ?? []) {
      const a = item.stats[w.stat] ?? 0, b = prev.stats[w.stat] ?? 0;
      if (a || b) compare.push({ stat: w.stat, label: lbl(w.stat), now: a, worn: b, diff: a - b });
    }
  }
  if (prev && prev.score == null) lines.push(!prev.unique ? t(`Şu an ${prev.name} takılı.`, `You wear ${prev.name}.`) : t(`Şu an ${prev.name} takılı (unique: puanla karşılaştırılmaz).`, `You wear ${prev.name} (a unique: not compared by points).`));
  else if (prev) {
    const d = Math.round((s - prev.score) * 10) / 10;
    lines.push(lang === "en" ? (d > 0 ? `Better than what you wear (+${d} points; now ${prev.name}).` : d === 0 ? `No different from what you wear; now ${prev.name}.` : `Weaker than what you wear (${d} points); now ${prev.name}.`) : d > 0 ? `Taktığından daha iyi (+${d} puan; şu an ${prev.name}).` : `Taktığından ${d === 0 ? "farksız" : `daha zayıf (${d} puan)`}; şu an ${prev.name}.`);
    if (d <= 0 && tone === "take") tone = "ok";
  }
  // Nothing fits this item here: say what the guide wants in this hand instead of leaving the player with "don't".
  if (tone === "skip" && /^(weapon|offhand)/.test(rule.slot)) {
    const w = ["weapon", "offhand"].map((k) => (build.bases ?? []).find((x) => x.slot === k && inRange(x, lvl))?.base ?? null);
    if (w[0]) lines.push(guideHands(w, t));
  }
  if (/^Sceptres$/i.test(item.itemClass) && buildProfile(build, lvl).tags.has("Minion")) lines.push(t("Sceptre Spirit verir: çıkarırsan minyonların kaybolabilir.", "A Sceptre gives Spirit: taking it off can make your minions disappear."));
  if (tooHigh) lines.push(t(`Seviye ${item.level} istiyor: şimdilik sakla.`, `Requires level ${item.level}: keep it for now.`));
  // Guide notes are written in Turkish; English shows noteEn when the build has one, else nothing.
  const note = lang === "en" ? stage.noteEn : stage.note;
  if (note) lines.push(note);
  const title = lang === "en" ? `${SLOT_EN[rule.label] ?? rule.label}: ${tone === "take" ? "TAKE" : tone === "ok" ? "USEFUL" : "WEAK FOR THIS BUILD"} · ${s} points` : `${rule.label}: ${tone === "take" ? "AL" : tone === "ok" ? "İŞE YARAR" : "BU BUILD İÇİN ZAYIF"} · ${s} puan`;
  return { tone, rightBase, title, sub: item.name && item.base && item.name !== item.base ? `${item.name} · ${item.base}` : item.base, lines, slot: rule.slot, score: s, compare, worn: prev?.name ?? null, rarity: item.rarity, name: item.name, base: item.base, itemClass: item.itemClass };
}
