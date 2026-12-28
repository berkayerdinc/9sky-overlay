// The line that sets the price is always searched: a +5 Fireflower (asks from 10 div) was priced from +1 to +3
// copies (0.18 div) that shared its two cheap rolls (player report, 22 Dec 2026). A small stand-in trade site.
import assert from "node:assert";
import fs from "node:fs";
const J = (f) => JSON.parse(fs.readFileSync(new URL(`../${f}`, import.meta.url), "utf8"));
const T = await import("../src/trade.mjs"), I = await import("../src/item.mjs"), M = await import("../src/mods.mjs");
I.setGemTags(J("data/gem-tags.json")); M.setModData({ tiers: J("data/mod-tiers.json"), uniques: J("data/unique-rolls.json"), bases: J("data/unique-bases.json"), guides: [] });
const cache = J("test/fixtures/trade-cache.json"); T.setLang("en");
let market = [], searches = [];
const meets = (it, f) => { const v = it.v[f.id]; return v != null && (f.value?.min == null || v >= f.value.min) && (f.value?.max == null || v <= f.value.max); };
const ok = (body) => new Response(JSON.stringify(body), { status: 200 });
T.setFetcher(async (url, o) => {
  if (url.includes("poe.ninja")) throw new Error("offline");
  if (url.includes("/search/")) {
    const q = JSON.parse(o.body).query; searches.push(q);
    const hit = market.filter((it) => q.stats.every((g) => { const f = g.filters.filter((x) => !x.disabled), n = f.filter((x) => meets(it, x)).length; return g.type === "count" ? n >= g.value.min : n === f.length; }));
    return ok({ id: "Q", total: hit.length, result: hit.sort((a, b) => a.div - b.div).map((x) => x.id) });
  }
  if (url.includes("/fetch/")) return ok({ result: url.split("/fetch/")[1].split("?")[0].split(",").map((id) => { const it = market.find((x) => x.id === id); return { id, item: { name: it.id }, listing: { price: { amount: it.div, currency: "divine" }, account: { name: it.id }, indexed: new Date().toISOString(), fee: 1 } }; }) });
  throw new Error("offline");
});
await T.init((k) => cache[k] ?? null, () => {});
const text = (lv) => `Item Class: Amulets\nRarity: Unique\nFireflower\nSolar Amulet\n--------\nItem Level: 69\n--------\n+12 to Spirit (implicit)\n--------\n12% increased Rarity of Items found\n+${lv} to Level of all Fire Skills\n33% increased Mana Regeneration Rate\nTake 100 Fire Damage when you Ignite an Enemy\n--------\nCorrupted\n`;
const rows = T.itemModel(I.parseItem(text(5))).stats[0].rows, id = (re) => rows.find((r) => re.test(r.line)).id;
const LV = id(/Fire Skills/), RAR = id(/Rarity/), MANA = id(/Mana Regen/);
const copy = (n, lv, rar, mana, div) => ({ id: n, div, v: { [LV]: lv, [RAR]: rar, [MANA]: mana } });
const cheap = Array.from({ length: 20 }, (_, i) => copy(`cheap${i}`, 1 + (i % 3), 12, 33, 0.18 + i / 100));
if (!T.exaltPerDiv?.()) { /* no rates offline: divine listings still convert (1:1) */ }

market = [...cheap, copy("a", 5, 15, 40, 10), copy("b", 5, 10, 39, 10.5), copy("c", 5, 14, 31, 11)];
let p = await T.price(I.parseItem(text(5))); assert.ok(p.narrow && p.median == null, "nobody sells it: the card offers the wider search instead of a wrong price");
p = await T.price(I.parseItem(text(5)), null, { wide: true });
assert.ok(p.median >= 10, `+5 priced at ${p.median}`);
assert.ok(searches.length <= 3, `${searches.length} searches`);
T._rate.reset();
// Nobody sells a +4: the other copies are a floor, and say so. (Another level: a search's answer is kept for 10 minutes.)
market = [...cheap]; p = await T.price(I.parseItem(text(4)), null, { wide: true });
assert.ok(p.basis === "floor" && p.reliability === "low" && p.value.floor, `${p.basis} ${p.reliability}`);
T._rate.reset();
// Ticked by hand: exactly those lines, one search.
market = [...cheap, copy("a", 5, 15, 40, 10)]; searches = [];
p = await T.price(I.parseItem(text(5)), { [LV]: true, [RAR]: false, [MANA]: false, [rows[0].id]: false });
assert.ok(p.byHand && p.median === 10 && searches.length === 1);
assert.equal(searches[0].stats.flatMap((g) => g.filters).filter((f) => !f.disabled).length, 1);
T._rate.reset();
// A rare: cheap items that only share its base life and some resistance never set its price (22 Dec 2026: a 2 Divine
// amulet priced at 2 Exalted). Nobody has its strong lines but two: those two are the estimate.
const amulet = "Item Class: Amulets\nRarity: Rare\nGrim Locket\nBloodstone Amulet\n--------\nItem Level: 81\n--------\n+38 to maximum Life (implicit)\n--------\n50% increased maximum Energy Shield\n17% increased Rarity of Items found\n20% increased Cast Speed\n+18% to all Elemental Resistances\n54% increased Mana Regeneration Rate\n";
const rr = T.itemModel(I.parseItem(amulet)).stats[0].rows.filter((r) => r.on || r.pseudo), by = (re) => rr.find((r) => re.test(r.text)).id;
const junk = (i) => ({ id: `junk${i}`, div: 0.005 + i / 1000, v: { [by(/total maximum Life/)]: 60, [by(/Elemental Resistance/)]: 60 } });
const twin = (n, div) => ({ id: n, div, v: { [by(/maximum Energy Shield/)]: 45, [by(/Rarity/)]: 16, [by(/Cast Speed/)]: 18, [by(/Elemental Resistance/)]: 20, [by(/total maximum Life/)]: 0 } });
market = [...Array.from({ length: 20 }, (_, i) => junk(i)), twin("t1", 1.8), twin("t2", 2), twin("t3", 2.4)]; searches = [];
p = await T.price(I.parseItem(amulet), null, { wide: true });
assert.ok(p.median >= 1.8 && ["similar", "exact"].includes(p.basis), `rare priced at ${p.median} (${p.basis})`);
assert.ok(searches.length <= 4, `${searches.length} searches`);
console.log("keyline ok");
// A cheap instant buyout that stood for hours is the floor; a minute-old "1 Divine" beside 29s may be a slip.
const old = (n, div, h) => ({ seller: n, div, currency: "divine", instant: true, indexed: new Date(Date.now() - h * 3600e3).toISOString() });
assert.equal(T.sellerVals([old("a", 1, 5), old("b", 29, 5), old("c", 30, 5), old("d", 31, 5)])[0], 1);
assert.equal(T.sellerVals([old("a", 1, 0.02), old("b", 29, 5), old("c", 30, 5), old("d", 31, 5)])[0], 29);
