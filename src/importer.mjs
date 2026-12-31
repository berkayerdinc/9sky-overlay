// Build import: a PoB code / link (pobb.in, maxroll, poe.ninja, pastebin), a 9SKY guide's PoB, or the
// game's own .build files → the overlay's build JSON (gem plan by level, tree stages, slot targets,
// uniques) plus the Build Planner files to send to the game.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { DOMParser } from "linkedom";
import { STATS } from "./item.mjs";
import { WIELD, weaponsOf } from "./mods.mjs";

const DATA = new URL("../data/", import.meta.url);
const load = (f) => JSON.parse(readFileSync(new URL(f, DATA), "utf8"));
const MX = load("maxroll-ids.json"); // the game's ids → names and lines: a maxroll planner's items have only ids (scripts/maxroll-ids.mjs)
const TREE = load("tree.json"); // { nodes: {id: [name, kind, asc?]}, swap, classes } (scripts/tree-data.mjs)
const NODE_IDS = load("node-ids.json"); // node number → game passive id
const GEMS = load("gems.json"); // BaseItemTypes id → { n: name, i: icon, k: kind } (from 9SKY's 1.0 game data)
// A support gem's id has "Support" in it; Tactician's own skill Supporting Fire is not one.
const isSupport = (id) => /Support(?!ing)/.test(id);
// Gems written without an id (guides made by hand) are told apart by their name: Brutality I counted as a second skill and
// two minion guides lost every support of their act stages.
const supportGem = (g) => { const k = (gem(g.id) ?? GEMS[gemByName(g.name)])?.k; return k ? k === "support" : isSupport(g.id); };
// Older overlay data keyed supports by their skill id ("SkillGemRapidAttacksSupport"); the game's
// Build Planner rejects those ("Unrecognised skill", the planner then shows None), so they only map here.
const ALIASES = load("gem-aliases.json");
// Error texts and Build Planner notes in the interface language (main.js setModLang).
let LANG = "tr";
export const setLang = (l) => { LANG = l; };
const LT = (tr, en) => (LANG === "en" ? en : tr);
/** The game's own id for a gem (BaseItemTypes, ".../Gems/X" or ".../Gem/X" exactly as the game has it), or null. */
export const canonGem = (id) => {
  const s = String(id ?? "");
  for (const k of [s, s.replace("/Gem/", "/Gems/"), s.replace("/Gems/", "/Gem/")]) {
    if (GEMS[k]) return k;
    if (ALIASES[k]) return ALIASES[k];
  }
  return null;
};
const gem = (id) => GEMS[canonGem(id)] ?? null;
const ID_NODE = Object.fromEntries(Object.entries(NODE_IDS).map(([n, id]) => [id, n]));
// Some names belong to a support and to skills that can't be cut ("Unleash"): the support is the one a build means.
const GEM_BY_NAME = Object.fromEntries(Object.entries(GEMS).sort((a, b) => (a[1].k === "support") - (b[1].k === "support")).map(([id, g]) => [g.n, id]));
// A PoB written by hand or another planner can carry an id the game doesn't have (".../SupportGemChainI"):
// the gem is found by its name then, also without a trailing " I" ("Remnant Potency I" is "Remnant Potency").
const gemByName = (n) => (n ? GEM_BY_NAME[n] ?? GEM_BY_NAME[String(n).replace(/ I$/, "")] ?? null : null);
const SITE = "https://ninthskygames.com";
const UA = { "User-Agent": "9SKY-Overlay (contact: hello@ninthskygames.com)" };

/* ---------- PoB ---------- */
function rawUrl(u) {
  let m = /pobb\.in\/(?:u\/[^/]+\/)?([A-Za-z0-9_-]+)/.exec(u);
  if (m) return `https://pobb.in/${m[1]}/raw`;
  m = /maxroll\.gg\/poe2\/pob\/([A-Za-z0-9]+)/.exec(u);
  if (m) return `https://maxroll.gg/poe2/api/pob/${m[1]}`;
  m = /pastebin\.com\/(?:raw\/)?([A-Za-z0-9]+)/.exec(u);
  if (m) return `https://pastebin.com/raw/${m[1]}`;
  m = /poe\.ninja\/poe2\/pob\/(?:raw\/)?(.+)$/.exec(u);
  if (m) return `https://poe.ninja/poe2/pob/raw/${m[1]}`;
  return null;
}
export async function codeFrom(input) {
  const s = input.trim();
  if (!/^https?:/i.test(s)) return s;
  const raw = rawUrl(s);
  if (!raw) throw new Error(LT("Bu link tanınmadı. pobb.in, maxroll (rehber ya da planner), poe.ninja ya da pastebin linki ya da düz PoB kodu yapıştır.", "This link isn't recognised. Paste a pobb.in, maxroll (guide or planner), poe.ninja or pastebin link, or a plain PoB code."));
  const r = await fetch(raw, { headers: UA });
  if (!r.ok) throw new Error(LT(`Link açılamadı (${r.status}).`, `Couldn't open the link (${r.status}).`));
  return (await r.text()).trim();
}
export function decodePob(code) {
  const b = Buffer.from(code.replace(/-/g, "+").replace(/_/g, "/"), "base64");
  const xml = inflateSync(b).toString("utf8");
  if (!/<PathOfBuilding2?[\s>]/.test(xml)) throw new Error(LT("Bu bir PoE2 Path of Building kodu değil.", "This isn't a PoE2 Path of Building code."));
  return xml;
}

const kids = (el, tag) => Array.from(el?.children ?? []).filter((c) => c.tagName === tag);
const num = (v) => (v == null || v === "nil" || v === "" ? null : Number(v));

/** "Act 3", "Level 12-28", "Lv 40", "Endgame", "Maps" → a starting level. */
function levelOf(title, i, n) {
  const t = String(title).toLowerCase().replace(/\bact\s*(\d+)\s*[-–&+]\s*\d+\b/, "act $1"); // "Act 5 - 6" starts at Act 5, not at level 5
  let m = t.match(/(?:lv\.?|level|lvl|seviye|sv)\s*(\d+)/);
  if (m) return Number(m[1]);
  m = t.match(/(\d+)\s*[-–]\s*\d+/);
  if (m) return Number(m[1]);
  m = t.match(/act\s*(\d+)/);
  if (m) return [1, 1, 13, 23, 33, 45, 55][Number(m[1])] ?? 1;
  if (/map|endgame|end game|t\d+|red|yellow|white|atlas/.test(t)) return /early|erken|white|start|geçiş|gecis/.test(t) ? 65 : 75;
  return Math.round(1 + (i * 90) / Math.max(1, n));
}

function parseItemText(text) {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const rarity = (lines.find((l) => l.startsWith("Rarity:")) ?? "Rarity: NORMAL").slice(7).trim();
  const body = lines.filter((l) => !l.startsWith("Rarity:"));
  const named = /RARE|UNIQUE|RELIC/i.test(rarity);
  const name = body[0] ?? "", base = named ? body[1] ?? "" : name;
  // PoB writes its own notes under an item ("<ModRange id="1" range="0.5"/>", the roll it shows): not mods.
  // What a socketed rune adds ("{rune}…") is kept apart from the item's mods, and the runes themselves
  // ("Sockets: S S", "Rune: Perfect Desert Rune") are read from the header.
  const rest = body.slice(named ? 2 : 1).filter((l) => !/^</.test(l));
  const mods = rest.filter((l) => (!/^[A-Za-z ]+:/.test(l) || /^Grants Skill:/.test(l)) && !/\{rune\}/.test(l)).map((l) => l.replace(/\{[^}]*\}/g, ""));
  const runes = rest.filter((l) => /\{rune\}/.test(l)).map((l) => l.replace(/\{[^}]*\}/g, ""));
  const sockets = (rest.find((l) => /^Sockets:/.test(l))?.match(/S/g) ?? []).length;
  const socketed = rest.filter((l) => /^Rune:/.test(l)).map((l) => l.slice(5).trim());
  const quality = Number(rest.find((l) => /^Quality: /.test(l))?.match(/\d+/)?.[0] ?? 0);
  const def = Object.fromEntries([["ar", /^Armour: (\d+)/], ["ev", /^Evasion(?: Rating)?: (\d+)/], ["es", /^Energy Shield: (\d+)/]].map(([k, re]) => [k, Number(rest.map((l) => l.match(re)?.[1]).find(Boolean) ?? 0)]).filter(([, v]) => v));
  return { rarity: rarity[0] + rarity.slice(1).toLowerCase(), name, base, mods, ...(Object.keys(def).length ? { def } : {}), ...(quality ? { quality } : {}), ...(runes.length ? { runes } : {}), ...(sockets ? { sockets } : {}), ...(socketed.length ? { socketed } : {}) };
}

/* ---------- campaign choices ---------- */
// The quest rewards a build picks (altar, Venom, tattoos…), read from free text: a PoB's notes or a
// .build's description. Same choice points as the 9SKY guides (overlay-builds.mjs on the site).
const CHOICES = {
  altar: { act: 2, re: /Valley of the Titans|Ancient Vows|\baltar|sunağ/i },
  venom: { act: 3, re: /Venom/i },
  tattoo: { act: 4, re: /dövme|Tattoo/i },
  sharkfin: { act: 4, re: /Shark ?Fin|Köpekbalığı/i },
  tribal: { act: 4, re: /Tribal Medicine|Rakiata's Lesson/i },
  solitary: { act: 4, re: /Solitary Confinement|Goddess of Justice/i },
  pillars: { act: 4, re: /Pillars? of/i },
};
export function choicesFrom(text) {
  const plain = String(text ?? "").replace(/\^x[0-9a-f]{6}|\^\d/gi, "").replace(/\r/g, "");
  const lines = plain.split(/\n+|(?<=[.!?])\s+|;\s+/).map((s) => s.replace(/^[\s\-*•#>]+/, "").trim()).filter((s) => s.length > 3 && s.length < 260);
  const out = {};
  for (const [key, { act, re }] of Object.entries(CHOICES)) {
    const parts = lines.flatMap((h) => h.split(/,\s+(?=[^,→>]*(?:→|->|:))/)).filter((s) => re.test(s));
    const pick = parts.find((s) => /→|->|:|\b(take|pick|choose|get|al|seç)\b/i.test(s)) ?? parts[0];
    if (pick) out[key] = { act, text: pick.replace(/->/g, "→").replace(/\.$/, "") };
  }
  return Object.keys(out).length ? out : null;
}

export function parsePob(xml) {
  const doc = new DOMParser().parseFromString(xml, "text/xml");
  const build = doc.querySelector("Build");
  const tree = doc.querySelector("Tree");
  const specs = kids(tree, "Spec");
  const skillSets = kids(doc.querySelector("Skills"), "SkillSet");
  const itemsEl = doc.querySelector("Items");
  const itemSets = kids(itemsEl, "ItemSet");
  const items = new Map(kids(itemsEl, "Item").map((it) => [it.getAttribute("id"), parseItemText(Array.from(it.childNodes).filter((n) => n.nodeType === 3).map((n) => n.textContent).join(""))]));
  // Which weapon set a skill is tied to in PoB (checkboxes per set): "1", "2", "3", "1+3", "2+3"; null = any set, or the file doesn't say.
  const setOf = (s) => { const f = [1, 2, 3].map((n) => s.getAttribute(`set${n}`)); if (f.every((v) => v == null) || (f[0] !== "false" && f[1] !== "false")) return null; return f.map((v, k) => (v === "true" ? k + 1 : 0)).filter(Boolean).join("+") || null; };
  const groupsOf = (set) => kids(set ?? doc.querySelector("Skills"), "Skill").filter((s) => s.getAttribute("enabled") !== "false").map((s) => {
    const gems = Array.from(s.querySelectorAll("Gem")).filter((g) => g.getAttribute("enabled") !== "false").map((g) => ({ id: g.getAttribute("gemId") ?? "", name: (g.getAttribute("nameSpec") ?? "").replace(/&apos;/g, "'") })).filter((g) => g.name);
    const main = gems.find((g) => !supportGem(g)) ?? null;
    return main ? { skill: main.name, skillId: main.id, supports: gems.filter((g) => g !== main && supportGem(g)).map((g) => g.name), supportIds: gems.filter((g) => g !== main && supportGem(g)).map((g) => g.id), set: setOf(s), inner: gems.filter((g) => g !== main && !supportGem(g) && g.id !== main.id).map((g) => ({ id: g.id, name: g.name })) } : null; // inner: active gems socketed in a meta gem (Sunder in Summon Squire, a curse in Blasphemy)
  }).filter(Boolean);
  const slotsOf = (set) => kids(set ?? itemsEl, "Slot").map((s) => ({ slot: s.getAttribute("name"), item: items.get(s.getAttribute("itemId") ?? "") })).filter((s) => s.item && s.item.name);
  const stages = (specs.length ? specs : [null]).map((sp, i) => {
    const title = sp?.getAttribute("title") || `${i + 1}`;
    const ss = skillSets.find((x) => x.getAttribute("title") === title) ?? skillSets[i] ?? skillSets[0];
    const is = itemSets.find((x) => x.getAttribute("title") === title) ?? itemSets[i] ?? itemSets[0];
    return {
      name: title.replace(/\s*\{\d+\}$/, ""),
      classId: num(sp?.getAttribute("classId")), ascendClassId: num(sp?.getAttribute("ascendClassId")),
      nodes: (sp?.getAttribute("nodes") ?? "").split(",").filter(Boolean),
      setNodes: [1, 2, 3].map((k) => kids(sp, `WeaponSet${k}`).flatMap((w) => (w.getAttribute("nodes") ?? "").split(",").filter(Boolean))),
      gems: groupsOf(ss), slots: slotsOf(is),
      jewels: kids(kids(sp, "Sockets")[0], "Socket").map((x) => ({ node: x.getAttribute("nodeId"), item: items.get(x.getAttribute("itemId") ?? "") })).filter((x) => x.item?.name),
    };
  });
  // Twelve of our guides carry the final setup's set passives on their Act 1 tree. A set that isn't inside its own stage goes to
  // the last stage that holds all of it, and nowhere if none does: a stage never names a passive it doesn't have.
  const has = (s, w) => { const n = new Set(s.nodes); return w.flat().length > 0 && w.flat().every((x) => n.has(x)); };
  const own = stages.map((s) => has(s, s.setNodes)), stray = stages.filter((s, i) => !own[i] && s.setNodes.flat().length).map((s) => s.setNodes);
  stages.forEach((s, i) => { if (!own[i]) s.setNodes = [[], [], []]; });
  for (const w of stray) { const to = stages.findLastIndex((s, i) => !own[i] && has(s, w)); if (to >= 0) stages[to].setNodes = w; }
  stages.forEach((s, i) => (s.level = levelOf(s.name, i, stages.length)));
  for (let i = 1; i < stages.length; i++) if (stages[i].level <= stages[i - 1].level) stages[i].level = stages[i - 1].level + 1;
  return { className: build?.getAttribute("className") ?? "", ascendancy: build?.getAttribute("ascendClassName") ?? "", level: num(build?.getAttribute("level")) ?? 90, stages, notes: doc.querySelector("Notes")?.textContent ?? "" };
}

/* ---------- native .build ---------- */
// [1, 100] in a .build means "all of this stage": the stage's own range applies then.
const span = (iv) => (!iv || (iv[0] <= 1 && iv[1] >= 100) ? [undefined, undefined] : iv);
/*
 * A gem in a .build: the game writes { id: "Metadata/…" }, but files from other planners (or empty
 * sockets) may give a bare id string, another key, or nothing at all. Those are skipped, never fatal
 * (a player's file failed with "Cannot read properties of undefined (reading 'split')").
 */
const gemIdOf = (o) => { const v = typeof o === "string" ? o : o?.id ?? o?.skill_id ?? o?.skillId ?? o?.gem_id ?? o?.gemId ?? null; return typeof v === "string" && v ? v : null; };
const gemName = (id) => gem(id)?.n ?? id.split("/").pop();
/*
 * A planned item in a .build. Our files mark the parts (<silver>{base}, <grey>{mods}); Mobalytics' files are plain
 * lines: the base, then "1. +36% to Cold Resistance". Its level range is only the level the base can be worn from, so
 * the item belongs to the whole stage there (a player's files gave no slot targets at all, 26 Dec 2026).
 */
function nativeSlot(x) {
  const text = String(x.additional_text ?? ""), tag = (k) => text.match(new RegExp(`<${k}>\\{([\\s\\S]*?)\\}`))?.[1];
  const marked = /<(silver|grey|gold)>\{/.test(text), lines = text.replace(/<[^<>]*>\{?|\}/g, "").split("\n").map((l) => l.trim()).filter(Boolean);
  const numbered = lines.filter((l) => /^\d+\.\s/.test(l)).map((l) => l.replace(/^\d+\.\s+/, ""));
  const base = marked ? tag("silver") ?? "" : lines.find((l) => !/^\d+\.\s/.test(l) && l !== x.unique_name) ?? "", mods = marked ? (tag("grey") ?? "").split("\n").filter(Boolean) : numbered;
  const [from, to] = marked ? span(x.level_interval) : [undefined, undefined];
  return { slot: x.inventory_id, item: { rarity: x.unique_name ? "Unique" : "Rare", name: x.unique_name ?? "", base, mods }, from, to };
}
export function parseNative(files) {
  const list = files.map((f) => ({ file: f.name, ...JSON.parse(f.text) }));
  const stages = list.map((d, i) => ({
    name: d.name ?? d.file,
    asc: d.ascendancy,
    nodes: (Array.isArray(d.passives) ? d.passives : []).map((p) => ID_NODE[typeof p === "string" ? p : p?.id]).filter(Boolean),
    gems: (Array.isArray(d.skills) ? d.skills : []).filter((s) => gemIdOf(s)).map((s) => {
      const id = gemIdOf(s), sup = (Array.isArray(s.support_skills) ? s.support_skills : []).map(gemIdOf).filter(Boolean);
      return { skill: gemName(id), skillId: id, supports: sup.map(gemName), supportIds: sup, from: span(s.level_interval)[0], to: span(s.level_interval)[1] };
    }),
    slots: (Array.isArray(d.inventory_slots) ? d.inventory_slots : []).filter((x) => x && typeof x === "object").map(nativeSlot),
  }));
  stages.forEach((s, i) => (s.level = levelOf(s.name, i, stages.length)));
  stages.sort((a, b) => a.level - b.level || a.nodes.length - b.nodes.length);
  for (let i = 1; i < stages.length; i++) if (stages[i].level <= stages[i - 1].level) stages[i].level = stages[i - 1].level + 1;
  return { className: "", ascendancyId: list[0]?.ascendancy ?? null, stages, author: list[0]?.author ?? "", link: list[0]?.link ?? "", notes: list.map((d) => d.description ?? "").join("\n") };
}

/* ---------- shared: stages → overlay build + game files ---------- */
const SLOT_BY_POB = { "Weapon 1": "weapon", "Weapon 2": "offhand", "Weapon 1 Swap": "weapon2", "Weapon 2 Swap": "offhand2", "Weapon 1 Set 3": "weapon3", "Weapon 2 Set 3": "offhand3", Helmet: "helmet", "Body Armour": "body", Gloves: "gloves", Boots: "boots", Amulet: "amulet", "Ring 1": "ring", "Ring 2": "ring2", Belt: "belt", "Flask 1": "flask", "Flask 2": "flask", "Charm 1": "charm", "Charm 2": "charm", "Charm 3": "charm",
  Weapon1: "weapon", Offhand1: "offhand", Weapon2: "weapon2", Offhand2: "offhand2", Helm1: "helmet", BodyArmour1: "body", Gloves1: "gloves", Boots1: "boots", Amulet1: "amulet", Ring1: "ring", Ring2: "ring2", Belt1: "belt", Flask1: "flask", Charm1: "charm" };
const NATIVE_SLOT = { weapon: "Weapon1", offhand: "Offhand1", weapon2: "Weapon2", helmet: "Helm1", body: "BodyArmour1", gloves: "Gloves1", boots: "Boots1", amulet: "Amulet1", ring: "Ring1", ring2: "Ring2", belt: "Belt1", flask: "Flask1", charm: "Charm1" };
const SLOT_LABEL = { weapon: "Sağ el", offhand: "Sol el", weapon2: "2. set sağ el", offhand2: "2. set sol el", weapon3: "3. set sağ el", offhand3: "3. set sol el", helmet: "Kask", body: "Gövde zırhı", gloves: "Eldiven", boots: "Bot", amulet: "Kolye", ring: "Yüzük 1", ring2: "Yüzük 2", belt: "Kemer", flask: "Flask", charm: "Charm" };
const SLOT_CLASSES = { helmet: ["Helmets"], body: ["Body Armours"], gloves: ["Gloves"], boots: ["Boots"], amulet: ["Amulets"], ring: ["Rings"], ring2: ["Rings"], belt: ["Belts"], flask: ["Life Flasks", "Mana Flasks"], charm: ["Charms"] };
// Every weapon and off-hand base → [item class, physical min, max, attacks per second] (game data; by name: "Gothic Maul" says no class).
/** Level a unique asks for (9SKY's item data). A stage that wears it from its first level used to say "level 1–43" for a level 40 belt. */
const ULEVEL = load("unique-levels.json");
const wearable = (list) => list.map((x) => ({ ...x, from: Math.max(x.from, ULEVEL[x.name] ?? 1) })).filter((x) => x.from <= x.to);
const WBASES = load("weapon-bases.json"), GEM_TAGS = load("gem-tags.json");
const baseOf = (item) => WBASES[item.base] ?? WBASES[Object.keys(WBASES).filter((b) => String(item.base).includes(b)).sort((a, b) => b.length - a.length)[0]] ?? null; // a magic item's base sits inside its name
const WEIGHT = { dps: 6, attackLevels: 4, projectileLevels: 4, minionLevels: 4, fireSpellLevels: 4, coldSpellLevels: 4, lightningSpellLevels: 4, physSpellLevels: 4, fireDamage: 1.5, coldDamage: 1.5, lightningDamage: 1.5, attackAdds: 2, attackSpeed: 1.5, critChance: 1, critDamage: 1, strength: 0.5, dexterity: 0.5, chaosSpellLevels: 4, spellLevels: 4, chaosLevels: 4, moreSpellDamage: 3, spellDamage: 2, chaosDamage: 2, castSpeed: 2, es: 2.5, esFlat: 1, esInc: 1.5, life: 2, res: 2, allRes: 1, chaosRes: 1, spirit: 2, movementSpeed: 3, manaOnKill: 3, mana: 0.5, manaRegen: 1, intelligence: 0.5 };
/** "+(31-35)% to Fire Resistance": a PoB's planned range counts as its middle (its targets were lost before). */
const mid = (l) => String(l).replace(/\((-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)\)/g, (_, a, b) => String(Math.round((Number(a) + Number(b)) / 2)));
/** DPS of a planned weapon: (base + added) × (1 + increased) × (1 + quality), plus its elemental damage, × attack speed. */
function dpsOf(item) {
  const w = baseOf(item);
  if (!w || w.length < 4) return null;
  let phys = (w[1] + w[2]) / 2, ele = 0, inc = 0, as = 0;
  for (const raw of [...item.mods, ...(item.runes ?? [])]) {
    const l = mid(raw), add = l.match(/^Adds (\d+(?:\.\d+)?) to (\d+(?:\.\d+)?) (\w+) Damage$/i), p = l.match(/^(\d+(?:\.\d+)?)% increased Physical Damage$/i), a = l.match(/^(\d+(?:\.\d+)?)% increased Attack Speed$/i);
    if (add) { const v = (Number(add[1]) + Number(add[2])) / 2; if (/physical/i.test(add[3])) phys += v; else ele += v; }
    if (p) inc += Number(p[1]);
    if (a) as += Number(a[1]);
  }
  return Math.round((phys * (1 + inc / 100) * (1 + (item.quality ?? 0) / 100) + ele) * w[3] * (1 + as / 100));
}
/** The planned item's own lines, kept with its slot: what "Search in Market" asks for. */
const planned = (item) => ({ base: item.base, mods: item.mods.map(mid).filter((l) => !/^(Corrupted|Mirrored|Unidentified)$/i.test(l)), ...(item.def ? { def: item.def } : {}) });
const statsOf = (raw) => {
  const mods = raw.map(mid), s = {};
  for (const [k, re] of Object.entries(STATS)) for (const l of mods) { const m = l.match(re); if (m) s[k] = (s[k] ?? 0) + Number(m[1]); }
  s.res = (s.allRes ?? 0) * 3 + (s.fireRes ?? 0) + (s.coldRes ?? 0) + (s.lightningRes ?? 0);
  if (!s.res) delete s.res;
  return s;
};

/**
 * The game's skills list: only real support gems go in support_skills. An active gem held by a meta
 * gem (Temporal Chains in Blasphemy) becomes its own skill and the meta gem says so in its hover text,
 * so one unexpected id can't make the game reject the whole file.
 */
// A tamed beast's own gem ("Companion: …") can't be cut; the gem the player cuts is Tame Beast.
const CUT_AS = { "Metadata/Items/Gems/SkillGemSummonBeast": "Metadata/Items/Gem/SkillGemTameBeast" };
/*
 * The game shows, in the gem cutting window, only the entries whose level_interval holds the character's level. A stage's
 * file therefore lists that stage's own groups from level 0 (the player who picks the stage wants its gems now, whatever
 * level our plan gives them) and the later stages' groups from their own levels; groups of the stages before are left out.
 * Until 27 Dec 2026 every file carried the plan's levels only: a level 61 Plague Harvester Knight saw one skill.
 */
function nativeSkills(all, own, [from, to]) {
  const same = (a, b) => a.skill === b.skill && a.supports.join() === b.supports.join();
  const gems = [...own.map((g) => ({ ...g, from: 0, to: Math.max(to, all.find((x) => same(x, g) && x.to >= to)?.to ?? to) })), ...all.filter((g) => g.from > to && !own.some((x) => same(x, g) && g.from <= to))];
  const out = [];
  for (const g of gems) {
    const raw = canonGem(g.skillId) ?? gemByName(g.skill), id = CUT_AS[raw] ?? raw;
    // A skill the game can't show (a spectre, a skill an item grants) still has gems inside that the player cuts.
    if (!id) { for (const x of g.inner ?? []) { const c = canonGem(x.id) ?? gemByName(x.name); if (c) out.push({ id: c, level_interval: [g.from, g.to], support_skills: [] }); } continue; }
    const lv = [g.from, g.to];
    const sup = (g.supportIds ?? []).map((x, k) => canonGem(x) ?? gemByName(g.supports?.[k])).filter(Boolean);
    const inner = [...new Set([...sup.filter((x) => GEMS[x].k !== "support"), ...(g.inner ?? []).map((x) => canonGem(x.id) ?? gemByName(x.name)).filter(Boolean)])], holds = GEMS[id].k === "spirit";
    out.push({ id, level_interval: lv, ...(inner.length && holds ? { additional_text: LT(`İçine: ${inner.map((x) => GEMS[x].n).join(", ")}`, `Socket inside: ${inner.map((x) => GEMS[x].n).join(", ")}`) } : {}), support_skills: sup.filter((x) => GEMS[x].k === "support").map((x) => ({ id: x, level_interval: lv })) });
    for (const x of inner) out.push({ id: x, level_interval: lv, ...(holds ? { additional_text: LT(`${GEMS[id].n} içinde kullan.`, `Use inside ${GEMS[id].n}.`) } : {}) });
  }
  return out;
}

/** Raised when built builds change shape: installed guide builds are rebuilt once (main.js refreshGuideBuilds). 2: stage ranges. 3: two ring slots. 5: gear (slots planned as uniques). 6: weapon DPS and attack stats as targets, item classes per stage. 7: weapon sets (skills, passives). 8: passives named by the class's own nodes. 9: game files show the stage's gems at any level. 10: uniques start at the level they ask for. */
const SOCKETS = load("jewel-sockets.json"), FREE = new Set(SOCKETS.free);
/*
 * What a stage plans outside the slots: the jewels of its tree (each with the big passive its socket is near), its flasks
 * and its charms → [{ from, to, jewel, flask, charm }], stages in a row with the same set as one. A jewel in a socket the
 * stage hasn't reached is left out: PoB keeps them filled on every tree.
 */
const EXTRA_BASES = Object.entries(MX.b).filter(([k]) => /^(Flasks|Jewels)\//.test(k)).map(([, n]) => n).sort((a, b) => b.length - a.length);
/** The base of a magic flask or jewel sits inside its name ("Full-bodied Ultimate Life Flask of the Plentiful"). */
const baseIn = (item) => EXTRA_BASES.find((b) => b === item.base) ?? EXTRA_BASES.find((b) => `${item.base || item.name}`.includes(b)) ?? item.base ?? "";
/** Its lines, with what an enchant gives (Megalomaniac's passives); a unique's flavour text, pasted in by some planners, isn't one. */
const linesOf = (item) => planned({ ...item, mods: [...item.mods, ...(item.runes ?? [])] }).mods.filter((l) => !MX.f.includes(l) && !/^(Requires|Limited to|Radius)\b/i.test(l));
function extrasOf(stages, ranges) {
  const out = [];
  stages.forEach((s, i) => {
    const row = { jewel: [], flask: [], charm: [] }, held = new Set(s.nodes);
    const add = (kind, item, node) => {
      const it = { name: item.name || item.base, base: baseIn(item), rarity: item.rarity, mods: linesOf(item), ...(ULEVEL[item.name] > 1 && /unique/i.test(item.rarity) ? { lv: ULEVEL[item.name] } : {}) };
      const same = row[kind].find((x) => x.name === it.name && x.base === it.base && x.mods.join() === it.mods.join()), t = same ?? it;
      t.n = (t.n ?? 0) + 1; if (node && SOCKETS[node]) (t.at ??= []).push(SOCKETS[node]);
      if (!same) row[kind].push(it);
    };
    for (const j of s.jewels ?? []) if (held.has(String(j.node))) add("jewel", j.item, j.node);
    for (const { slot, item } of s.slots) { const k = SLOT_BY_POB[slot]; if (k === "flask" || k === "charm") add(k, item); }
    const [from, to] = ranges[i], last = out.at(-1), key = JSON.stringify(row);
    if (last && last.key === key) last.to = to; else out.push({ key, from, to, ...row });
  });
  for (const x of out) delete x.key;
  return out.some((x) => x.jewel.length || x.flask.length || x.charm.length) ? out : [];
}
export const IMPORTER_REV = 13; // 13: the jewels, flasks and charms of each stage (extras). 11: a slot keeps its planned item's own lines (guideQueries in trade.mjs). 12: the weapons of a Master at Arms' third set, right and left hand per set
export function makeBuild({ id, name, source, link, className, ascendancyId, stages, guide = null }) {
  const cls = TREE.classes.find((c) => c.name === className) ?? TREE.classes.find((c) => c.ascendancies.some((a) => a.id === ascendancyId)) ?? null;
  const asc = cls?.ascendancies.find((a) => a.id === ascendancyId) ?? (stages[0]?.ascendClassId ? cls?.ascendancies[stages[0].ascendClassId - 1] : null) ?? null;
  // The class's (or ascendancy's) own node where the tree has one in a shared place (scripts/tree-data.mjs).
  const NODES = { ...TREE.nodes, ...TREE.swap?.[cls?.index], ...TREE.swap?.[asc?.id] };
  // A 9SKY guide gives each stage its real level range ("Act 1 · Sv 1–12"); a PoB alone only its level.
  // Names compared without spaces, punctuation or case: a PoB titled "Act4 Totem Respec" is the guide's "Act 4 Totem Respec".
  const key = (n) => String(n ?? "").toLocaleLowerCase("tr").replace(/[^\p{L}\p{N}]+/gu, "");
  // A creator's own stage titles ("8. Endgame: midgame") match no guide name: with as many stages on both sides, the order says which is which.
  const byName = guide?.stages?.length ? stages.map((s) => guide.stages.find((g) => g.name === s.name) ?? guide.stages.find((g) => key(g.name) === key(s.name))) : null;
  const gr = byName && !byName.every(Boolean) && guide.stages.length === stages.length ? guide.stages : byName;
  // Shown names: the guide's English stage names when the overlay runs in English (matching above stays on the PoB's own).
  const shown = (i) => (LANG === "en" && guide?.namesEn?.length === stages.length ? guide.namesEn[i] : stages[i].name);
  const ranges = gr && gr.every(Boolean) ? gr.map((g) => [g.from, g.to]) : stages.map((s, i) => [s.level, i + 1 < stages.length ? stages[i + 1].level - 1 : 100]);
  // Gem plan: each stage's groups over its level range; identical groups in a row merge.
  const gems = [];
  stages.forEach((s, i) => {
    for (const g of s.gems) {
      const from = g.from ?? ranges[i][0], to = g.to ?? ranges[i][1];
      // The weapon set by level, beside the merged group: merging stays as it was, whatever the set.
      const third = asc?.name === "Master at Arms", gset = g.set && !third ? String(g.set).replace(/\+?3$/, "") || null : g.set ?? null; // only a Master at Arms has a third set
      const setAt = (x) => { const y = (x.sets ??= []).find((q) => q.from <= from && q.to >= to); if (!y) x.sets.push({ from, to, set: gset }); else if (y.set !== gset) y.set = null; };
      const prev = gems.find((x) => x.skill === g.skill && x.supports.join() === g.supports.join() && x.to === from - 1);
      // A weapon set 2 stage at the same levels repeats set 1's groups: an identical group already covering these levels is not added again.
      const same = gems.find((x) => x.skill === g.skill && x.supports.join() === g.supports.join() && x.from <= from && x.to >= to);
      if (same) { setAt(same); continue; }
      if (prev) { prev.to = to; setAt(prev); } else gems.push({ from, to, skill: g.skill, supports: g.supports, sets: [{ from, to, set: gset }], skillId: g.skillId, supportIds: g.supportIds, ...(g.inner?.length ? { inner: g.inner } : {}), spirit: gem(g.skillId)?.k === "spirit" });
    }
  });
  // Slot targets from the planned items: 70% of each wanted stat, by stage.
  const slotMap = new Map(), uniques = [];
  // Slots the PoB fills with a unique, per slot (both rings, flasks, charms…) over the PoB's level range: slot targets
  // above only come from rare items, so an all-unique build (Radiant Grief leveling) had no "what to wear" row at all.
  const gear = [], wields = new Set(), bases = []; // bases: the base type each stage plans per slot
  stages.forEach((s, i) => {
    for (const { slot, item, from: f, to: t } of s.slots) {
      const key = SLOT_BY_POB[slot] ?? null;
      if (!key) continue;
      const range = [f ?? ranges[i][0], t ?? ranges[i][1]];
      const wb = SLOT_CLASSES[key] ? null : baseOf(item);
      if (wb) wields.add(wb[0]);
      // The runes the guide puts in its sockets travel with the slot / unique (Yol Haritası → Rünler).
      if (/unique/i.test(item.rarity)) {
        const u = uniques.find((x) => x.name === item.name);
        if (!u) uniques.push({ name: item.name, from: range[0], to: range[1], why: `${SLOT_LABEL[key]}: build'in planladığı unique.`, slot: key, item: planned(item), ...(item.socketed?.length ? { runes: item.socketed } : {}) });
        else { if (/^(weapon|offhand)/.test(key) && u.slot !== key) u.why = "Silah: build'in planladığı unique."; u.to = Math.max(u.to, range[1]); u.item = planned(item); if (item.socketed?.length) u.runes = item.socketed; }
        const g = gear.find((x) => x.slot === key && x.name === item.name && x.to >= range[0] - 1);
        if (g) g.to = Math.max(g.to, range[1]); else gear.push({ slot: key, label: SLOT_LABEL[key], name: item.name, from: range[0], to: range[1], ...(wb ? { cls: wb[0] } : {}) });
        continue;
      }
      const bn = wb ? Object.keys(WBASES).filter((b) => String(item.base).includes(b)).sort((a, b) => b.length - a.length)[0] : item.base, pb = bases.find((x) => x.slot === key && x.base === bn && x.to >= range[0] - 1);
      if (pb) pb.to = Math.max(pb.to, range[1]); else if (!/Flask|Charm/.test(slot)) bases.push({ slot: key, base: bn, from: range[0], to: range[1] });
      const st = statsOf(item.mods);
      // A weapon the stage's attacks hit with is compared by its DPS (a caster's weapon by its mods).
      if (wb && s.gems.some((g) => GEM_TAGS[g.skill]?.[0].includes("Attack") && weaponsOf(GEM_TAGS[g.skill][1]).some((w) => WIELD[wb[0]] === w))) { const d = dpsOf(item); if (d) { st.dps = d; delete st.attackSpeed; } } // its speed is inside its DPS
      const want = Object.entries(st).filter(([k]) => WEIGHT[k]).map(([k, v]) => ({ stat: k, target: Math.max(1, Math.round(v * (k === "dps" ? 1 : 0.7))), weight: WEIGHT[k] }));
      if (!want.length) continue;
      const classes = SLOT_CLASSES[key] ?? (wb ? (/Shield|Targe/.test(wb[0]) ? [wb[0], "Shields"] : [wb[0]]) : null);
      if (!classes) continue;
      const r = slotMap.get(key) ?? { slot: key, label: SLOT_LABEL[key], classes: [], stages: [] };
      for (const c of classes) if (!r.classes.includes(c)) r.classes.push(c); // a build that changes weapon type while leveling
      const good = Math.round(want.reduce((a, w) => a + w.weight, 0) * 0.7 * 10) / 10;
      r.stages.push({ from: range[0], to: range[1], ...(wb ? { classes } : {}), need: [], want, good, ok: Math.round(good * 0.5 * 10) / 10, note: `${shown(i)}: ${item.base}`, item: planned(item), ...(item.socketed?.length ? { runes: item.socketed } : {}) });
      slotMap.set(key, r);
    }
  });
  const icons = {};
  for (const g of gems) for (const [n, gid] of [[g.skill, g.skillId], ...g.supports.map((x, k) => [x, g.supportIds?.[k]])]) { const ic = (gem(gid) ?? GEMS[GEM_BY_NAME[n]])?.i; if (ic) icons[n] = SITE + ic; }
  // Tree stages: new nodes per stage, notables named, a 9SKY tree link with them marked.
  const enc = (ids) => ids.map((x) => Number(x).toString(36)).join(".");
  let prev = new Set();
  const treeStages = stages.map((s, i) => {
    const all = s.nodes.filter((x) => NODES[x]);
    const main = all.filter((x) => !NODES[x][2]);
    const fresh = all.filter((x) => !prev.has(x)), before = prev;
    prev = new Set(all);
    // Passives of the weapon sets (three for a Master at Arms): one point buys one in each, so they cost the longest list.
    const paid = (L) => L.filter((x) => !FREE.has(String(x)) && NODES[x][1] !== "class"); // quest and item gifts cost nothing ("140 of 123 points")
    const W = (s.setNodes ?? [[], [], []]).map((w) => w.filter((x) => NODES[x] && !NODES[x][2])), named = (w) => w.filter((x) => ["notable", "keystone"].includes(NODES[x][1])).map((x) => NODES[x][0]);
    // from/to: the stage's real level range (the guide's, else up to the next stage), so the Roadmap shows the
    // stage the player's level is in; level stays the stage's first level for its "≈ lv" label.
    return { part: i + 1, name: shown(i), level: ranges[i][0], from: ranges[i][0], to: ranges[i][1], points: paid(main).length - paid(W.flat()).length + Math.max(...W.map((w) => paid(w).length)), setPoints: W.map((w) => paid(w).length), ...(W.flat().some((x) => before.has(x) && !stages[i - 1]?.setNodes?.flat().includes(x)) ? { respec: true } : {}), newCount: fresh.filter((x) => !NODES[x][2]).length,
      notables: fresh.filter((x) => ["notable", "keystone"].includes(NODES[x][1]) && !NODES[x][2]).map((x) => NODES[x][0]), set1Notables: named(W[0]), set2Notables: named(W[1]), set3Notables: named(W[2]),
      url: cls ? `${SITE}/tr/poe2/pasif-agaci#${cls.index}/${asc?.id ?? "-"}/${enc(all)}/${enc(fresh.filter((x) => !NODES[x][2]))}` : null };
  });
  const ascNotables = [...new Set(stages.flatMap((s) => s.nodes).filter((x) => NODES[x]?.[2] && NODES[x][1] === "notable"))].map((x) => NODES[x][0]);
  const build = {
    id, name, class: cls?.name ?? className ?? "", ascendancy: asc?.name ?? "", patch: "1.0", source, guide: link ?? "", imported: true, importerRev: IMPORTER_REV,
    reminders: [], gemPicks: [], gems, uniques, slots: [...slotMap.values()], gear, wields: [...wields], bases, tree: [], treeStages, icons,
    ascendancyOrder: ascNotables.map((n, k) => ({ trial: k + 1, name: n })), acts: {},
    extras: extrasOf(stages, ranges),
    art: asc ? { ascendancy: `${SITE}/img/poe2/ascendancy/${asc.name.toLowerCase().replace(/[^a-z]+/g, "-")}.webp` } : {},
  };
  if (guide) applyGuide(build, guide);
  build.gear = wearable(build.gear); build.uniques = wearable(build.uniques);
  // Game Build Planner files: one per stage.
  const native = stages.map((s, i) => ({
    file: `9sky_${id}_${String(i + 1).padStart(2, "0")}.build`,
    data: {
      name: `${name} ${String(i + 1).padStart(2, "0")} - ${shown(i)}`.slice(0, 60), author: "9SKY Overlay", link: link ?? "", description: `${name} · ${shown(i)} · ${LT(`seviye ${ranges[i][0]}–${ranges[i][1]}`, `level ${ranges[i][0]}–${ranges[i][1]}`)}`,
      // No ascendancy (a leveling guide's PoB has none): the field is left out. The game refuses '' ("Unrecognised
      // ascendancy") and drops the whole file; without the field it loads.
      ...((asc?.id ?? ascendancyId) ? { ascendancy: asc?.id ?? ascendancyId } : {}), passives: s.nodes.map((x) => NODE_IDS[x]).filter(Boolean),
      skills: nativeSkills(gems, s.gems.filter((g, k) => s.gems.findIndex((x) => x.skill === g.skill && x.supports.join() === g.supports.join()) === k), ranges[i]),
      inventory_slots: s.slots.filter((x) => NATIVE_SLOT[SLOT_BY_POB[x.slot]]).map((x) => ({ inventory_id: x.slot === "Ring 2" ? "Ring2" : NATIVE_SLOT[SLOT_BY_POB[x.slot]], slot_x: 0, slot_y: 0, level_interval: [0, 100], ...(/unique/i.test(x.item.rarity) ? { unique_name: x.item.name } : {}), additional_text: `${/unique/i.test(x.item.rarity) ? `<gold>{${x.item.name}}\n` : ""}<silver>{${x.item.base}}\n\n<grey>{${x.item.mods.filter((m) => !/^Grants Skill/.test(m)).slice(0, 8).join("\n")}}` })),
    },
  }));
  return { build, native };
}

/*
 * A 9SKY guide's coaching (overlay-builds.json → guide, written from the guide page, TR + EN): what to do
 * act by act, reminders by level, which uncut gem to cut into what and why, why each unique, notes on gem
 * groups, the ascendancy order. Without it a guide build had only what a PoB holds (gems, items, tree),
 * half of what the page explains.
 */
const tx = (x) => (x == null ? "" : typeof x === "string" ? x : x[LANG] ?? x.tr ?? x.en ?? "");
export function applyGuide(build, g) {
  if (g.reminders?.length) build.reminders = g.reminders.map((r) => ({ from: r.from ?? 1, to: r.to ?? 100, text: tx(r.text ?? r) }));
  if (g.gemPicks?.length) build.gemPicks = g.gemPicks.map((p) => ({ kind: p.kind ?? "skill", tier: p.tier ?? 1, from: p.from ?? 1, to: p.to ?? 100, gem: p.gem, why: tx(p.why) }));
  if (g.acts) build.acts = Object.fromEntries(Object.entries(g.acts).map(([k, a]) => [k, (a ?? []).map(tx).filter(Boolean)]));
  if (g.ascendancyOrder?.length) build.ascendancyOrder = g.ascendancyOrder.map((a, i) => ({ trial: a.trial ?? i + 1, name: a.name }));
  if (g.gemNotes) for (const x of build.gems) { const n = g.gemNotes[x.skill]; if (n) x.note = tx(n); }
  // A note for a skill the gem plan doesn't list (granted by an item, like Worldcutter, or only in the guide's text)
  // had nowhere to show: it becomes a reminder for the whole build, named by its skill.
  for (const [skill, n] of Object.entries(g.gemNotes ?? {})) if (!build.gems.some((x) => x.skill === skill)) build.reminders.push({ from: 1, to: 100, text: `${skill}: ${tx(n)}` });
  // A PoB often lists every gem from its first stage (Despair "from level 1"): a gem group starts no earlier
  // than the level the guide's gem pick for its skill gives (the uncut gem's level).
  for (const x of build.gems) {
    const p = (g.gemPicks ?? []).filter((q) => q.gem === x.skill && q.kind !== "support").map((q) => q.from ?? 1);
    const at = p.length ? Math.min(...p) : null;
    if (at && at > x.from && at <= x.to) x.from = at;
  }
  for (const u of g.uniques ?? []) {
    const have = build.uniques.find((x) => x.name === u.name);
    const why = tx(u.why);
    if (have) Object.assign(have, { why: why || have.why, ...(u.from ? { from: u.from } : {}), ...(u.to ? { to: u.to } : {}) });
    else build.uniques.push({ name: u.name, from: u.from ?? 1, to: u.to ?? 100, why });
  }
  build.uniques.sort((a, b) => a.from - b.from);
  if (g.tree?.length) build.tree = g.tree.map((t) => ({ name: t.name, kind: t.kind ?? "notable", stage: t.stage ?? "", stats: t.stats ?? [], ...(t.why ? { why: tx(t.why) } : {}) }));
  build.guideRev = g.rev ?? null;
  return build;
}
export async function fromPob(input, { id, name, source, link, guide = null } = {}) {
  const code = await codeFrom(input);
  const pob = parsePob(decodePob(code));
  const cls = TREE.classes.find((c) => c.name === pob.className);
  const asc = cls?.ascendancies.find((a) => a.name === pob.ascendancy) ?? (pob.stages[0]?.ascendClassId ? cls?.ascendancies[pob.stages[0].ascendClassId - 1] : null);
  const nm = name || `${pob.ascendancy || pob.className} · PoB`;
  const out = makeBuild({ id: id || `pob-${Date.now().toString(36)}`, name: nm, source: source || (input.startsWith("http") ? input : "PoB kodu"), link: link || (input.startsWith("http") ? input : ""), className: pob.className, ascendancyId: asc?.id ?? null, stages: pob.stages, guide });
  out.build.pob = code;
  const ch = choicesFrom(pob.notes);
  if (ch) out.build.choices = ch;
  return out;
}

/* ---------- maxroll planner ---------- */
// A maxroll guide page (maxroll.gg/poe2/build-guides/…) or planner link (…/poe2/planner/<id>): the
// planner's own profile data is read, since maxroll's PoB export fails for many guides.
const MX_SLOT = { Weapon: "Weapon 1", Offhand: "Weapon 2", Weapon2: "Weapon 1 Swap", Offhand2: "Weapon 2 Swap", Helm: "Helmet", BodyArmour: "Body Armour", Gloves: "Gloves", Boots: "Boots", Amulet: "Amulet", Ring: "Ring 1", Ring2: "Ring 2", Belt: "Belt", Flask1: "Flask 1", Flask2: "Flask 2", Charm1: "Charm 1", Charm2: "Charm 2", Charm3: "Charm 3" };
/** { stat id: value } → the lines a player reads. A stat the game gives no line of its own is left out. */
function mxLines(stats) {
  const left = new Map(Object.entries(stats ?? {})), out = [];
  const say = ([line, div = 1], vals) => {
    let i = 0, l = line;
    if (vals.length === 1 && vals[0] < 0 && /^#% (increased|reduced)/.test(l)) { vals = [-vals[0]]; l = l.replace(/increased|reduced/, (w) => (w === "increased" ? "reduced" : "increased")); }
    out.push(l.replace(/\+?#/g, (h) => { const v = Math.round((vals[i++] / div) * 10) / 10; return (h[0] === "+" && v >= 0 ? "+" : "") + v; }).replace(/^(Has (?!1 )\d+ Charm Slot)$/, "$1s"));
  };
  for (const k of [...left.keys()]) for (const o of left.keys()) if (left.has(k) && k !== o && MX.s[`${k}|${o}`] && !MX.s[k]) { say(MX.s[`${k}|${o}`], [left.get(k), left.get(o)]); left.delete(k); left.delete(o); }
  for (const [k, v] of left) if (MX.s[k] && typeof v === "number") say(MX.s[k], [v]);
  return out;
}
function mxItem(it) {
  const base = MX.b[String(it?.base).slice(15)] ?? "", unique = it?.rarity === "unique", name = unique ? it.name || MX.u[it.unique] : "";
  if (unique ? !name : !base) return null;
  const st = it.stats ?? {}, sum = {};
  for (const k of ["implicit", "explicit", "fractured", "crafted", "desecrated"]) for (const [id, v] of Object.entries(st[k] ?? {})) if (typeof v === "number") sum[id] = (sum[id] ?? 0) + v;
  const runes = mxLines(st.rune), socketed = (it.sockets ?? []).map((x) => MX.b[String(x).slice(15)]).filter(Boolean);
  return { rarity: unique ? "Unique" : it.rarity === "magic" ? "Magic" : "Rare", name, base, mods: mxLines(sum), ...(it.quality ? { quality: it.quality } : {}), ...(runes.length ? { runes } : {}), ...(socketed.length ? { socketed } : {}) };
}
/** A profile's later steps can have a gear or tree variant of their own ("Min-Max +2 Belt" → "Min-Max"); else the open one. */
const mxVariant = (o, step) => {
  const V = o?.variants ?? [], low = (x) => String(x ?? "").trim().toLowerCase();
  return V.filter((v) => low(v.name) && low(step).startsWith(low(v.name))).sort((a, b) => b.name.length - a.name.length)[0] ?? V[o?.active ?? 0] ?? V[0];
};
export const isMaxroll = (s) => /maxroll\.gg\/poe2\/(build-guides|planner)\//i.test(s);
/** Allocation history (ids and { add: [...], remove: [...] } respec steps) → the nodes held once `n` of them are taken. */
function treeAt(history, n = Infinity) {
  const held = new Set();
  for (const h of history) {
    if (typeof h === "number") { if (held.size >= n) break; held.add(String(h)); }
    else { for (const x of h?.remove ?? []) held.delete(String(x)); for (const x of h?.add ?? []) held.add(String(x)); }
  }
  return [...held];
}
const LEVELLED = /\bact\s*\d|(?:lv\.?|level|lvl)\s*\d|\d+\s*[-–]\s*\d+/i;
export async function fromMaxroll(url, { id } = {}) {
  let pid = /maxroll\.gg\/poe2\/planner\/([A-Za-z0-9]+)/i.exec(url)?.[1];
  if (!pid) {
    const r = await fetch(url, { headers: UA });
    if (!r.ok) throw new Error(LT(`Maxroll sayfası açılamadı (${r.status}). Build'in PoB kodunu kopyalayıp yapıştır.`, `Couldn't open the maxroll page (${r.status}). Copy the build's PoB code and paste that.`));
    const ids = [...(await r.text()).matchAll(/poe2\/planner\/([a-z0-9]{6,12})(?![a-z0-9-])/gi)].map((m) => m[1]).filter((x) => !/^community/.test(x));
    pid = ids[0];
    if (!pid) throw new Error(LT("Bu maxroll sayfasında build planı bulunamadı.", "No build planner found on this maxroll page."));
  }
  const r = await fetch(`https://planners.maxroll.gg/profiles/poe2/${pid}`, { headers: UA });
  if (!r.ok) throw new Error(LT(`Maxroll planı açılamadı (${r.status}). Build'in PoB kodunu kopyalayıp yapıştır.`, `Couldn't open the maxroll planner (${r.status}). Copy the build's PoB code and paste that.`));
  const j = await r.json(), d = JSON.parse(j.data);
  const gemsOf = (step) => (step?.skills ?? []).map((sk) => {
    const ids = (sk.gems ?? []).map((g) => g?.id).filter(Boolean);
    const main = ids.find((x) => !isSupport(x));
    if (!main || !gem(main)) return null;
    const sup = ids.filter((x) => x !== main && gem(x));
    return { skill: gem(main).n, skillId: canonGem(main), supports: sup.map((x) => gem(x).n), supportIds: sup.map(canonGem) };
  }).filter(Boolean);
  const slotsOf = (p, step) => Object.entries(mxVariant(p.equipment, step)?.items ?? {}).map(([slot, ix]) => ({ slot: MX_SLOT[slot], item: mxItem(d.items?.[ix]) })).filter((x) => x.slot && x.item);
  const stages = [];
  for (const p of d.profiles ?? []) {
    const jewelsOf = (step) => Object.entries(mxVariant(p.passives, step)?.jewels ?? {}).map(([node, ix]) => ({ node, item: mxItem(d.items?.[ix]) })).filter((x) => x.item);
    const histOf = (step) => mxVariant(p.passives, step)?.history ?? [];
    const steps = p.skills?.steps ?? [];
    if (steps.length > 1) {
      // Campaign profiles: one stage per act step, the tree cut to the points held at that level. Steps that name no act or
      // level ("Late Greater Leadership") are later gear, not earlier points: their tree stays whole (it was cut to 2 passives).
      steps.forEach((st, k) => {
        const level = levelOf(st.name, stages.length, 8);
        const next = k + 1 < steps.length ? levelOf(steps[k + 1].name, 0, 8) : p.level ?? 90;
        stages.push({ name: `${p.name} · ${st.name}`, level, asc: p.ascendancy, nodes: treeAt(histOf(st.name), k + 1 < steps.length && LEVELLED.test(steps[k + 1].name) ? Math.max(1, next + 1) : Infinity), gems: gemsOf(st), slots: slotsOf(p, st.name), jewels: jewelsOf(st.name) });
      });
    } else stages.push({ name: p.name, level: levelOf(p.name, stages.length, 8), asc: p.ascendancy, nodes: treeAt(histOf(steps[0]?.name)), gems: gemsOf(steps[0]), slots: slotsOf(p, steps[0]?.name), jewels: jewelsOf(steps[0]?.name) });
  }
  if (!stages.length) throw new Error(LT("Maxroll planında profil yok.", "The maxroll planner has no profiles."));
  for (let i = 1; i < stages.length; i++) if (stages[i].level <= stages[i - 1].level) stages[i].level = stages[i - 1].level + 1;
  // Late profiles ran past the game's last level ("Min-Max" at 125) and were never reached: kept in order up to 100.
  for (let i = stages.length - 1, top = 100; i > 0 && stages[i].level > top; i--, top -= 2) stages[i].level = top;
  const asc = stages[0].asc;
  const out = makeBuild({ id: id || `maxroll-${pid}`, name: j.name || "Maxroll build", source: "maxroll.gg", link: url, className: "", ascendancyId: asc, stages });
  const ch = choicesFrom(JSON.stringify(d.globalNotes ?? "") + JSON.stringify(d.profiles?.map((p) => p.widgetNotes) ?? ""));
  if (ch) out.build.choices = ch;
  return out;
}

export function fromNative(files, { id, name } = {}) {
  const n = parseNative(files);
  const nm = name || (files[0]?.name ?? "Build").replace(/(_act.*|_endgame.*|\.build)$/i, "").replace(/_/g, " ");
  const out = makeBuild({ id: id || `game-${Date.now().toString(36)}`, name: nm, source: n.author ? `${n.author} (.build)` : ".build dosyası", link: n.link, className: "", ascendancyId: n.ascendancyId, stages: n.stages });
  const ch = choicesFrom(n.notes);
  if (ch) out.build.choices = ch;
  return out;
}

/*
 * The last list fetched from the site is kept in the user's folder (main.js setSiteCache), so an overlay opened
 * offline still has every guide it saw online, not only the copy shipped with the app.
 */
let SITE_CACHE = null;
export const setSiteCache = (file) => { SITE_CACHE = file; };
/** 9SKY's build guides (the site's list; the last fetched copy or the one shipped with the app if the site can't be reached). */
export async function siteBuilds() {
  let local = [], site = [];
  try { local = load("overlay-builds.json"); } catch {}
  try {
    const r = await fetch(`${SITE}/data/poe2/overlay-builds.json`, { headers: UA, signal: AbortSignal.timeout(15000) });
    if (r.ok) { site = await r.json(); if (SITE_CACHE && Array.isArray(site) && site.length) try { writeFileSync(SITE_CACHE, JSON.stringify(site)); } catch {} }
  } catch {}
  if (!site.length && SITE_CACHE && existsSync(SITE_CACHE)) try { site = JSON.parse(readFileSync(SITE_CACHE, "utf8")); } catch {}
  // Both lists merged, the newer copy of each guide winning: a guide published after the site's last
  // deploy is still offered from the copy shipped with the app, and the other way round.
  const by = new Map();
  // Same date: the copy with the guide's coaching wins (one deploy may be behind the other).
  for (const x of [...local, ...site]) { const p = by.get(x.slug); const u = x.updated ?? "", v = p?.updated ?? ""; if (!p || u > v || (u === v && (x.gen ?? 0) >= (p.gen ?? 0) && (x.guide || !p.guide))) by.set(x.slug, x); }
  return [...by.values()].sort((a, b) => (b.updated ?? "").localeCompare(a.updated ?? ""));
}
