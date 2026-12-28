// "Search market" for a copied item ticks every line it has; only the free affix counts wait for the player.
import assert from "node:assert/strict"; import fs from "node:fs";
const J = (f) => JSON.parse(fs.readFileSync(new URL(`../${f}`, import.meta.url), "utf8"));
const T = await import("../src/trade.mjs"), I = await import("../src/item.mjs"), M = await import("../src/mods.mjs");
I.setGemTags(J("data/gem-tags.json")); M.setModData({ tiers: J("data/mod-tiers.json"), uniques: J("data/unique-rolls.json"), bases: J("data/unique-bases.json"), guides: [] });
const cache = J("test/fixtures/trade-cache.json"); T.setLang("en"); T.setLists((k) => J(`data/trade-lists/${k.replace("trade-", "")}.json`)); T.setFetcher(async () => { throw new Error("offline"); }); await T.init((k) => cache[k] ?? null, () => {});
// The crossbow of the report.
const lines = ["Adds 56 to 107 Cold Damage", "49% increased Physical Damage", "+117 to Accuracy Rating", "52% increased Critical Hit Chance", "Gain 29 Mana per enemy killed", "+30 to Strength"];
const item = I.parseItem(`Item Class: Crossbows\nRarity: Rare\nGale Thunder\nTense Crossbow\n--------\nPhysical Damage: 40-90\nCold Damage: 56-107\nCritical Hit Chance: 7.60%\nAttacks per Second: 1.60\n--------\nItem Level: 81\n--------\n16% chance to double Projectiles of Merging Skills (implicit)\n--------\n${lines.join("\n")}\n`);
const before = T.itemModel(item), m = T.everyLine(before), rows = m.stats.flatMap((g) => g.rows);
assert.ok(before.stats[0].rows.filter((r) => r.on).length < 4, "the price search keeps its own choice");
for (const l of lines) { const r = rows.find((x) => (x.line ?? x.text) === l); assert.ok(r?.on, l); }
assert.ok(rows.filter((r) => /empty_(prefix|suffix)/.test(r.id)).every((r) => !r.on));
const sent = new Map(T.toQuery(m).query.stats.flatMap((g) => g.filters).map((f) => [f.id, !f.disabled])); for (const r of rows) assert.ok((r.ids ?? [r.id]).some((i) => sent.get(i) === !!r.on), r.id); // what is ticked is what is asked
console.log(`marketara ok: ${rows.filter((r) => r.on).length} of ${rows.length} ticked`);
