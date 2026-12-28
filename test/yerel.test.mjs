// Items in .build files: ours (marked parts) and Mobalytics' plain lines both give slot targets.
import assert from "node:assert/strict";
const I = await import("../src/importer.mjs");
const f = (name, slots) => ({ name: `${name}.build`, text: JSON.stringify({ name, author: "x", ascendancy: "Lich", passives: [], skills: [], inventory_slots: slots }) });
const S = (inventory_id, additional_text, level_interval = [1, 100], o = {}) => ({ inventory_id, slot_x: 0, slot_y: 0, level_interval, additional_text, ...o });
const helm = "Skycrown Tiara\n1. +32 to maximum Life\n2. 74% increased Energy Shield\n3. +36% to Cold Resistance";
let b = I.fromNative([f("Basic Setup", [S("Helm1", helm, [65, 100]), S("Weapon1", "Voltaic Staff\n1. +6 to Level of all Spell Skills", [2, 100]), { inventory_id: "Gloves1", unique_name: "Maligaro's Virtuosity" }, S("Belt1", "Utility Belt")])]).build;
const h = b.slots.find((x) => x.slot === "helmet");
assert.deepEqual(Object.fromEntries(h.stages[0].want.map((w) => [w.stat, w.target])), { life: 22, esInc: 52, res: 25 });
assert.ok(h.stages[0].from < 65, "the level an item can be worn from is not the level its target starts at");
assert.deepEqual(b.slots.map((x) => x.slot).sort(), ["helmet", "weapon"]); assert.equal(b.uniques[0].name, "Maligaro's Virtuosity");
// Two act files: each act has its own target.
b = I.fromNative([f("Act 1 (Level 1-13)", [S("Helm1", "Rusted Greathelm\n1. +20 to maximum Life", [1, 100])]), f("Act 4 (Level 41-52)", [S("Helm1", helm, [26, 100])])]).build;
const st = b.slots[0].stages; assert.equal(st.length, 2); assert.ok(st[0].to < st[1].from, JSON.stringify(st.map((x) => [x.from, x.to])));
// Our own files keep their marks and their level ranges.
b = I.fromNative([f("Mine", [S("Helm1", "<silver>{Skycrown Tiara}\n\n<grey>{+100 to maximum Life}", [20, 49])])]).build;
assert.deepEqual([b.slots[0].stages[0].from, b.slots[0].stages[0].to, b.slots[0].stages[0].want[0].target], [20, 49, 70]);
// A unique whose own line starts like a property ("Energy Shield Recharge is not…") keeps its modifiers.
const It = await import("../src/item.mjs"), fs = await import("node:fs"), rain = fs.readFileSync(new URL("fixtures/items/prayers-for-rain.txt", import.meta.url), "utf8");
const mods = It.parseItem(rain).mods; for (const m of ["94% increased Energy Shield", "+14% to Lightning Resistance"]) assert.ok(mods.includes(m), mods.join(" / "));
assert.ok(!mods.some((m) => /^Energy Shield: |^Requires/.test(m)));
// An item copied before the app started is marked once; other text on the clipboard is never touched.
assert.ok(It.markable(rain) && It.markable(rain.replace(/\n/g, "\r\n")) && !It.markable(rain + "\u200b"));
for (const t of ["", "hello: world", "https://ninthskygames.com", "a\nb: c\nd"]) assert.ok(!It.markable(t), t);
console.log("yerel ok");
