// A maxroll planner names its gear by the game's ids: uniques and rares must both arrive, by name, with their lines,
// and every stage must sit on a level a player can reach (31 Dec 2026: neither did).
import assert from "node:assert/strict";
import { fromMaxroll } from "../src/importer.mjs";
import * as YOL from "../src/yol.mjs";

const item = (o) => ({ ilvl: 80, quality: 0, sockets: [], ...o, stats: { implicit: {}, explicit: {}, crafted: {}, fractured: {}, enchant: {}, rune: {}, ...o.stats } });
const items = {
  1: item({ base: "Metadata/Items/Armours/BodyArmours/FourBodyStrInt1", rarity: "unique", unique: "FourUniqueBodyStrInt1_" }),
  2: item({ base: "Metadata/Items/Rings/FourRing4", rarity: "rare", name: "Budget", stats: { implicit: { "base_cold_damage_resistance_%": 26 }, explicit: { base_maximum_life: 70, "base_cold_damage_resistance_%": 42 } } }),
  3: item({ base: "Metadata/Items/Weapons/OneHandWeapons/Sceptres/FourSceptre1", rarity: "rare", name: "x", sockets: ["Metadata/Items/SoulCores/TalismanMonkey"], stats: { explicit: { "minion_skill_gem_level_+": 3, allies_in_presence_attack_minimum_added_lightning_damage: 2, allies_in_presence_attack_maximum_added_lightning_damage: 35, no_such_stat: 5 } } }),
  4: item({ base: "Metadata/Items/Rings/FourRing4", rarity: "rare", name: "y", stats: { explicit: { base_maximum_life: 119 } } }),
  6: item({ base: "Metadata/Items/Jewels/JewelInt", rarity: "rare", stats: { explicit: { base_maximum_life: 5 } } }),
  5: item({ base: "Metadata/Items/Armours/BodyArmours/FourBodyStrInt1", rarity: "unique", unique: "NotAUniqueWeKnow" }),
};
const step = (name) => ({ name, skills: [] });
const profile = (name, steps, variants) => ({ name, level: 100, ascendancy: "Witch3", skills: { steps: steps.map(step) }, passives: { active: 0, variants: [{ name: "x", history: [4, 55, 52, { add: [2491], remove: [55] }], jewels: { 2491: 6 } }] }, equipment: { active: 0, variants } });
const data = { items, profiles: [
  profile("Campaign", ["Act 1", "Act 2", "Act 5 - 6"], [{ name: "Campaign", items: { BodyArmour: 1, Ring: 2, Weapon: 3 } }]),
  ...["Early Mapping", "Mid", "Good", "Better", "Best"].map((n) => profile(n, [n], [{ name: n, items: { Ring: 2, Belt: 99, BodyArmour: 5 } }])),
  profile("Late", ["Late", "Late two", "Min-Max one", "Min-Max two"], [{ name: "Late", items: { Ring: 2 } }, { name: "Min-Max", items: { Ring: 4 } }]),
] };
globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ name: "Test", data: JSON.stringify(data) }) });
const { build: b } = await fromMaxroll("https://maxroll.gg/poe2/planner/abcd1234");
const slot = (k) => b.slots.find((s) => s.slot === k)?.stages ?? [];

assert.deepEqual(b.uniques.map((u) => [u.name, u.slot]), [["Enfolding Dawn", "body"]], "the unique comes by its name, an unknown one is left out");
const ring = slot("ring")[0];
assert.equal(ring.item.base, "Sapphire Ring");
assert.deepEqual(ring.item.mods, ["+68% to Cold Resistance", "+70 to maximum Life"], "implicit and explicit of one stat are one line");
const sc = slot("weapon")[0];
assert.ok(sc.item.mods.includes("+3 to Level of all Minion Skills"));
assert.ok(sc.item.mods.some((l) => /deal 2 to 35 added/.test(l)), "a two-number line is one line");
assert.equal(sc.item.mods.length, 2, "a stat without a line is left out");
assert.deepEqual(sc.runes, ["Primate Idol"]);
assert.deepEqual(slot("ring").at(-1).item.mods, ["+119 to maximum Life"], "a later step wears its own gear variant");
const from = b.treeStages.map((s) => s.from ?? s.level);
assert.ok(from.every((x, i) => x <= 100 && (!i || x > from[i - 1])), `levels in order, none past 100: ${from}`);
assert.ok(b.slots.every((s) => s.stages.every((g) => g.from <= g.to)));
assert.deepEqual(b.extras.at(-1).jewel.map((x) => [x.base, x.mods[0]]), [["Sapphire", "+5 to maximum Life"]]);
assert.equal(b.treeStages[2].level, 45, "\"Act 5 - 6\" starts at Act 5");
assert.ok(YOL.ekler(b, 92).s.jewel.length, "a late step without an act or level keeps its whole tree and its jewels");
console.log("maxroll: gear, runes, variants and levels");
