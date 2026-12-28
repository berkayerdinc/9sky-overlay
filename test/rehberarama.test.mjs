// "Search in Market" for a guide's slot asks for what the guide plans. Until 1.0.11 gloves with +2 Projectile Skills and three
// damage lines were searched by "+1 Projectile Skills" alone, and 362 of 888 lines buyers pay for were asked for.
import assert from "node:assert";
import fs from "node:fs";
const J = (f) => JSON.parse(fs.readFileSync(new URL(`../${f}`, import.meta.url), "utf8"));
const T = await import("../src/trade.mjs"), I = await import("../src/item.mjs"), M = await import("../src/mods.mjs"), P = await import("../src/importer.mjs"), { worthOf } = await import("../src/worth.mjs");
I.setGemTags(J("data/gem-tags.json")); M.setModData({ tiers: J("data/mod-tiers.json"), uniques: J("data/unique-rolls.json"), bases: J("data/unique-bases.json"), guides: [] });
const cache = J("test/fixtures/trade-cache.json"); T.setLang("en"); T.setLists?.((k) => J(`data/trade-lists/${k.replace("trade-", "")}.json`));
T.setFetcher(async () => { throw new Error("offline"); }); await T.init((k) => cache[k] ?? null, () => {});
const slotOf = (slot, base, mods, extra = {}) => P.makeBuild({ id: "t", name: "T", className: "Ranger", stages: [{ name: "Maps", level: 80, nodes: [], gems: [], slots: [{ slot, item: { rarity: "Rare", name: "X", base, mods, ...extra } }] }] }).build.slots[0];
const flat = (q) => q.stats.flatMap((g) => g.filters), id = (t) => { const r = T.itemModel({ itemClass: "Gloves", rarity: "Rare", base: "", text: "", mods: [t], itemLevel: 82 }).stats[0].rows.find((x) => x.line === t); return r.id; };

const gloves = slotOf("Gloves", "Secured Wraps", ["+(1-3) to Level of all Projectile Skills", "Adds 7 to 18 Physical Damage to Attacks", "Adds 3 to 56 Lightning damage to Attacks", "36% increased Projectile Speed"], { def: { ev: 100 } });
let q = T.guideQueries(gloves, gloves.stages[0], 90);
const lv = id("+2 to Level of all Projectile Skills"), phys = id("Adds 7 to 18 Physical Damage to Attacks");
assert.deepEqual(q.near.stats[0], { type: "and", filters: [{ id: lv, value: { min: 2 } }] }, "the guide's own skill level, not one lower");
assert.equal(q.wide.stats[0].filters[0].value.min, 2, "the wider search keeps it");
assert.ok(flat(q.near).some((f) => f.id === phys) && flat(q.near).length === 4);
assert.ok(q.wide.stats[1].value.min < q.near.stats[1].value.min && q.near.stats[1].value.min === 3 && q.near.filters.equipment_filters.filters.ev.min === 80);
assert.equal(q.near.filters.req_filters.filters.lvl.max, 90);
// Boots: 30% speed is close to the guide's 35%, 25% is not.
const boots = slotOf("Boots", "Sekhema Sandals", ["35% increased Movement Speed", "+43% to Cold Resistance"]); q = T.guideQueries(boots, boots.stages[0], 90);
const speed = flat(q.near).find((f) => /movement/.test(f.id)); assert.ok(speed.value.min > 25 && speed.value.min <= 30, JSON.stringify(speed));
// A plain leveling ring is its small lines: all three are asked for (live, one line alone matched 10,000 rings).
const ring = slotOf("Ring 1", "Ruby Ring", ["+25% to Fire Resistance", "+30 to maximum Life", "+12% to Cold Resistance"]); q = T.guideQueries(ring, ring.stages[0], 30);
assert.equal(flat(q.near).length, 2, JSON.stringify(flat(q.near))); assert.equal(q.near.stats[0].value.min, 2);
assert.ok(q.near.stats[0].filters.length >= q.mid.stats[0].value.min && q.mid.stats[0].value.min >= q.wide.stats[0].value.min);
assert.equal(T.guideQueries({ classes: ["Boots"] }, { want: [] }, 90), null, "an older imported build keeps the stat list");
// "… when on Low Life" is no movement speed.
assert.equal(I.parseItem("Item Class: Boots\nRarity: Rare\nVictory Hoof\nSekhema Sandals\n--------\nItem Level: 82\n--------\n5% increased Movement Speed (rune)\n10% increased Movement Speed when on Low Life (rune)\n--------\n35% increased Movement Speed\n").stats.movementSpeed, 40);
// Every guide's last stage: the lines buyers pay for are asked for.
let all = 0, asked = 0, bad = [];
let guides = [];
try { guides = J("data/overlay-builds.json"); } catch { console.log("no guides in this copy: skipped"); }
for (const x of guides) {
  const r = await P.fromPob(x.code, { id: x.slug, name: x.title, source: "", link: x.url, guide: x.guide }), b = r.build ?? r;
  for (const s of b.slots) {
    const st = s.stages.at(-1), g = T.guideQueries(s, st, 98); if (!g) continue;
    for (const k of [g.near, g.wide]) for (const f of flat(k)) if (f.id == null || (f.value && f.value.min != null && !Number.isFinite(f.value.min))) bad.push(`${x.slug} ${s.slot}`);
    const ids = new Set(flat(g.near).map((f) => f.id)), cls = (st.classes ?? s.classes)[0];
    for (const m of st.item.mods) { if (!/\d/.test(m) || worthOf(m, cls) < 2 || /Movement Speed|Damage$|increased (Physical Damage|Attack Speed)$/.test(m)) continue; all++; const row = T.itemModel({ itemClass: cls, rarity: "Rare", base: "", text: "", mods: [m], itemLevel: 82 }).stats[0].rows.find((y) => y.line === m); if (row && (ids.has(row.id) || row.ids?.some((i) => ids.has(i)))) asked++; }
  }
}
assert.deepEqual(bad, []); if (all) assert.ok(all > 400 && asked / all > 0.85, `${asked} of ${all}`);
console.log(`rehberarama ok: ${asked}/${all} lines`);
// A unique for maps by its rolls, one for leveling by its name.
const uq = { name: "The Bringer of Rain", from: 70, to: 100, item: { base: "Decorated Helm", mods: ["780% increased Armour and Evasion", "+290 to Accuracy Rating", "100% increased Critical Hit Chance", "58 Life Regeneration per second"] } };
let g = T.uniqueQueries(uq), ar = g.near.stats[0].filters.map((f) => f.value.min);
assert.equal(g.near.name, "The Bringer of Rain"); assert.deepEqual(ar, [730, 265, 50], JSON.stringify(ar)); assert.equal(g.wide.stats, undefined);
assert.equal(T.uniqueQueries({ ...uq, to: 40 }), null); assert.equal(T.uniqueQueries({ name: "Goldrim", to: 100 }), null);
g = T.uniqueQueries({ name: "Loreweave", to: 100, item: { base: "Thane Mail", mods: ["You can apply an additional Curse", "+28 to maximum Mana"] } });
assert.equal(g.wide.stats[0].filters.length, 1, "the line not every copy has stays in the wide search");
// The card names the guide's runes, as many as the item has sockets.
const rb = { slots: [{ slot: "gloves", label: "Eldiven", classes: ["Gloves"], stages: [{ from: 1, to: 100, want: [{ stat: "life", target: 50, weight: 2 }], good: 1, ok: 0.5, runes: ["Iron Rune", "Iron Rune", "Body Rune"] }] }], uniques: [] };
const gl = (soc, rune = "") => I.judge(I.parseItem(`Item Class: Gloves\nRarity: Rare\nGrim Grip\nSecured Wraps\n--------\n${soc ? `Sockets: ${soc}\n--------\n` : ""}Item Level: 80\n--------\n${rune}+90 to maximum Life\n`), rb, 90, {}, "tr").lines.filter((l) => /Rune/.test(l));
assert.deepEqual(gl("S S "), ["Yuvaları boş: rehber buraya şunları takıyor: Iron Rune ×2."]);
assert.match(gl("S S S ", "8% increased Attack Speed (rune)\n--------\n")[0], /^Yuvalarında rune var\..*Iron Rune ×2, Body Rune\.$/);
assert.deepEqual(gl(""), []);
console.log("unique rolls and runes ok");
