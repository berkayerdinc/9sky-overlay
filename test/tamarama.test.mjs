// Two ways a rare read as far too cheap (27 Dec 2026): 18% + 18% Rarity asked for as 18%, and a shield priced by
// hundreds of listings that lack its smaller lines.
import assert from "node:assert";
import fs from "node:fs";
const J = (f) => JSON.parse(fs.readFileSync(new URL(`../${f}`, import.meta.url), "utf8"));
const T = await import("../src/trade.mjs"), I = await import("../src/item.mjs"), M = await import("../src/mods.mjs");
I.setGemTags(J("data/gem-tags.json")); M.setModData({ tiers: J("data/mod-tiers.json"), uniques: J("data/unique-rolls.json"), bases: J("data/unique-bases.json"), guides: [] });
const cache = J("test/fixtures/trade-cache.json"); T.setLang("en");
let market = [];
const ok = (b) => new Response(JSON.stringify(b), { status: 200 });
T.setFetcher(async (url, o) => {
  if (url.includes("/search/")) {
    const q = JSON.parse(o.body).query, has = (it, f) => (it.v[f.id] ?? -1) >= (f.value?.min ?? 0);
    const hit = market.filter((it) => q.stats.every((g) => { const f = g.filters.filter((x) => !x.disabled), n = f.filter((x) => has(it, x)).length; return g.type === "count" ? n >= g.value.min : n === f.length; })).sort((a, b) => a.div - b.div);
    return ok({ id: "Q", total: hit.length, result: hit.slice(0, 100).map((x) => x.id) });
  }
  if (url.includes("/fetch/")) return ok({ result: url.split("/fetch/")[1].split("?")[0].split(",").map((id) => ({ id, item: market.find((x) => x.id === id).item ?? { name: id }, listing: { price: { amount: market.find((x) => x.id === id).div, currency: "divine" }, account: { name: id }, indexed: new Date().toISOString(), fee: 1 } })) });
  throw new Error("offline");
});
await T.init((k) => cache[k] ?? null, () => {});
const rare = (cls, base, props, mods) => I.parseItem(`Item Class: ${cls}\nRarity: Rare\nGrim Locket\n${base}\n--------\n${props}Item Level: 82\n--------\n${mods.join("\n")}\n`);

const helmet = T.itemModel(rare("Helmets", "Hunter Hood", "", ["18% increased Rarity of Items found", "18% increased Rarity of Items found", "+110 to maximum Mana"]));
const rar = helmet.stats[0].rows.filter((r) => /Rarity/.test(r.text));
assert.equal(rar.length, 1); assert.equal(rar[0].v, 36);

const shield = (n, life = 155) => rare("Shields", "Vaal Tower Shield", "", [`+${life} to maximum Life`, "+39% to Lightning Resistance", `+${n}% of Armour also applies to Elemental Damage`]);
const rows = T.itemModel(shield(32)).stats[0].rows, id = (re) => rows.find((r) => re.test(r.text)).id;
const one = (n, div, small) => ({ id: n, div, v: { [id(/total maximum Life/)]: 160, [id(/total Elemental/)]: 40, ...(small ? { [id(/also applies/)]: 33 } : {}) } });
const many = Array.from({ length: 80 }, (_, i) => one(`c${i}`, 0.01 + i / 1000, false));
market = [...many, one("a", 5, true), one("b", 6, true), one("c", 7, true)];
let p = await T.price(shield(32)); assert.ok(p.median >= 5, `priced at ${p.median}`);
T._rate.reset(); // too few sellers have every line: the main lines set the price
market = [...many, one("a", 5, true)]; p = await T.price(shield(31)); assert.ok(p.median != null && p.median < 1, `priced at ${p.median}`);
console.log("tamarama ok");

// 300 sellers, the cheapest with rolls 10% lower: the ones as good as the item set its price.
T._rate.reset(); const low = (i) => ({ id: `l${i}`, div: 100 + i / 100, v: { [id(/total maximum Life/)]: 143, [id(/total Elemental/)]: 36 } });
market = [...Array.from({ length: 60 }, (_, i) => low(i)), ...Array.from({ length: 12 }, (_, i) => one(`h${i}`, 250 + i, false))];
p = await T.price(shield(30, 157)); assert.ok(p.median >= 250, `priced at ${p.median}`);

// Few sellers, and each lacks one of its lines: no price of its own, "at least" theirs.
T._rate.reset(); const L = id(/total maximum Life/), weak = (i) => ({ ...one(`w${i}`, 1 + i, false), item: { name: `w${i}`, explicitMods: ["+160 to maximum Life", "+40% to Lightning Resistance"], extended: { hashes: { explicit: [["explicit.stat_3299347043", [0]]] } } } });
market = [weak(0), weak(1), weak(2), weak(3)]; p = await T.price(shield(33, 159)); assert.ok(p.min && p.reliability === "low" && L, JSON.stringify([p.min, p.basis, p.median]));

// Listings with hardly half of it say nothing: no "at least 1 Regal", the wider search is offered.
T._rate.reset(); market = [0, 1, 2, 3].map((i) => { const w = weak(i); w.id = `x${i}`; w.item.explicitMods = ["+10 to maximum Life"]; return w; });
p = await T.price(shield(34, 161)); assert.ok(p.median == null && p.narrow, JSON.stringify([p.median, p.narrow, p.basis]));

// The allowance runs out between its searches, at any point: a price or none, never an error.
for (let n = 16; n <= 28; n++) {
  T._rate.reset(); T._rate.sent = Array.from({ length: n }, () => Date.now()); T._rate.share = { max: 30, per: 900 };
  for (const k of ["search", "fetch"]) T._rate.learn(k, { status: 200, headers: new Headers({ "x-rate-limit-ip": "1000:1:1" }) }); // no waiting between requests here
  market = [...Array.from({ length: 60 }, (_, i) => ({ ...low(i), v: { ...low(i).v, [id(/total maximum Life/)]: Math.floor((200 - n) * 0.93) } })), { ...one(`k${n}`, 250, true), v: { ...one('', 0, true).v, [id(/total maximum Life/)]: 210, [id(/also applies/)]: 60 } }];
  p = await T.price(shield(20 + n, 200 - n)).catch((e) => { if (!e.retryAt) throw e; return null; });
  market = Array.from({ length: 30 }, (_, i) => one(`q${n}-${i}`, 1 + i, false)); p = await T.price(shield(20 + n, 150 - n)).catch((e) => { if (!e.retryAt) throw e; return null; });
}
T._rate.share = null;

// Uniques whose copies differ by a line without a number (Loreweave's "additional Curse"): that line is asked for.
const uq = (name, base, mods) => T.itemModel(I.parseItem(`Item Class: X\nRarity: Unique\n${name}\n${base}\n--------\nItem Level: 80\n--------\n${mods.join("\n")}\n`)).stats[0].rows;
const lore = uq("Loreweave", "Thane Mail", ["+206 to Accuracy Rating", "+28 to maximum Mana", "9% increased Rarity of Items found", "You can apply an additional Curse"]);
assert.ok(lore.find((r) => /additional Curse/.test(r.text)).variant);
// A stat the game writes on two lines is read as one; a timeless jewel is asked for by whose line it is.
const grip = uq("Grip of Kulemak", "Abyssal Signet", ["20% reduced Light Radius", "10% chance to revive one of your Persistent Minions when you kill an", "enemy affected by Abyssal Wasting"]);
assert.ok(grip.some((r) => r.v === 10 && /Abyssal Wasting/.test(r.text)));
const jewel = uq("Heroic Tragedy", "Timeless Jewel", ["Remembrancing 2401 songworthy deeds by the line of Olroth", "Passives in radius are Conquered by the Kalguur"]);
assert.ok(jewel[0].variant && jewel[0].min == null && /\|23$/.test(jewel[0].id), JSON.stringify(jewel[0]));
console.log("unique lines ok");
// A weapon's crit is asked for in the game's present wording; a listing with the DPS but not the crit is weaker.
const spear = T.itemModel(I.parseItem("Item Class: Spears\nRarity: Rare\nGrim Bite\nWinged Spear\n--------\nSpear\nQuality: +20%\nPhysical Damage: 173-290\nCritical Hit Chance: 7.60%\nAttacks per Second: 1.83\n--------\nItem Level: 82\n--------\n206% increased Physical Damage\n18% increased Attack Speed\n52% increased Critical Hit Chance\n"));
assert.equal(spear.filters.equipment_filters.crit?.min, 6.8);
console.log("weapon crit ok");
// A magic item's price goes by what its item level can still roll: the mod step it reaches, not the number itself.
const magic = (lv) => T.itemModel(I.parseItem(`Item Class: Bows\nRarity: Magic\nHeavy Bow of Skill\n--------\nItem Level: ${lv}\n--------\n14% increased Attack Speed\n`)).filters.type_filters.ilvl;
assert.deepEqual([magic(83), magic(81), magic(79)].map((x) => [x.on, x.min]), [[true, 82], [true, 81], [true, M.levelStep("Bows", 79)]]);
assert.ok(M.levelStep("Bows", 79) >= 75 && M.levelStep("Bows", 79) <= 79);
console.log("magic item level ok");
const flask = T.itemModel(I.parseItem("Item Class: Life Flasks\nRarity: Magic\nUltimate Life Flask of the Ample\n--------\nRecovers 1371 Life over 3 Seconds\nConsumes 10 of 123 Charges on use\nCurrently has 0 Charges\n--------\nItem Level: 81\n--------\n64% increased maximum Charges\n"));
assert.deepEqual(flask.missing, []);
console.log("flask ok");
const belt = T.itemModel(I.parseItem("Item Class: Belts\nRarity: Rare\nGrim Cord\nHeavy Belt\n--------\nItem Level: 80\n--------\n+1 Charm Slot\n+120 to maximum Life\n"));
assert.ok(belt.stats[0].rows.some((r) => /Charm Slot/.test(r.text) && r.v === 1 && r.on) && !belt.missing.length, JSON.stringify(belt.stats[0].rows.map((r) => [r.text, r.on])));
console.log("charm slot ok");
const charm = T.itemModel(I.parseItem("Item Class: Charms\nRarity: Magic\nDousing Charm\n--------\nItem Level: 80\n--------\n38% increased Duration\n"));
assert.ok(charm.stats[0].rows.some((r) => r.v === 38), JSON.stringify(charm.missing));
console.log("charm duration ok");
