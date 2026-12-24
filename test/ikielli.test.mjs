// A weapon the guide doesn't hold must not read "Wear it" for its mods alone. A player's minion Witch was told to wear a
// two-handed staff: the Sceptre came off, its Spirit went and the skeletons disappeared (24 Dec 2026).
import assert from "node:assert";
import fs from "node:fs";
const ROOT = new URL("../", import.meta.url), J = (f) => JSON.parse(fs.readFileSync(new URL(f, ROOT), "utf8"));
const I = await import("../src/item.mjs"), P = await import("../src/importer.mjs");
I.setGemTags(J("data/gem-tags.json"), J("data/gems.json"));
const rare = (cls, base, mods, name = "Doom Song") => I.parseItem(`Item Class: ${cls}\nRarity: Rare\n${name}\n${base}\n--------\nItem Level: 60\n--------\n${mods.join("\n")}`);
const SPELL = ["80% increased Spell Damage", "25% increased Cast Speed", "+90 to maximum Mana", "+3 to Level of all Spell Skills"];
const staff = rare("Staves", "Ashen Staff", SPELL), wand = rare("Wands", "Withered Wand", SPELL), sceptre = rare("Sceptres", "Rattling Sceptre", ["+4 to Level of all Minion Skills"]);
const worn = (i) => ({ name: i.name, base: i.base, itemClass: i.itemClass, text: i.text, stats: i.stats, score: 1 });
let guides = null;
try { guides = J("data/overlay-builds.json"); } catch { console.log("no guides in this copy: skipped"); }
if (guides) {
  const load = async (slug) => { const x = guides.find((g) => g.slug === slug); return (await P.fromPob(x.code, { id: x.slug, name: x.slug, guide: x.guide })).build; };
  const minion = await load("infernalist-minion-leveling");
  for (const lvl of [10, 20, 40, 60, 90]) for (const lang of ["tr", "en"]) {
    const v = I.judge(staff, minion, lvl, {}, lang);
    assert.equal(v.tone, "skip", `staff on the minion Witch at ${lvl}: ${v.title}`);
    assert.match(v.lines[0], lang === "tr" ? /^✗ İki elli: .*Sceptre.*minyonların kaybolur/ : /^✗ Two-handed: .*Sceptre.*minions disappear/);
    assert.ok(v.slot, "it can still be saved as worn");
  }
  assert.equal(I.judge(wand, minion, 60, {}, "tr").tone, "skip", "an early wand in the Sceptre's place");
  assert.notEqual(I.judge(wand, minion, 10, {}, "tr").tone, "skip", "the wand the guide holds early");
  assert.equal(I.judge(sceptre, minion, 60, {}, "tr").tone, "take", "the guide's own Sceptre");
  assert.notEqual(I.judge(staff, minion, 60, { weapon: worn(staff) }, "tr").tone, "skip", "a player who already plays with a staff");
  // Not only minions: a Sceptre or a Focus does nothing for a bow or dagger build, and mana or Strength alone is no upgrade.
  const bow = await load("ice-shot-deadeye"), filler = ["+90 to maximum Mana", "+120 to Stun Threshold", "+25 to Strength", "15% increased Rarity of Items found"];
  assert.equal(I.judge(rare("Sceptres", "Rattling Sceptre", filler), bow, 60, {}, "tr").tone, "skip");
  const knight = await load("plague-harvester-knight"), belt = rare("Belts", "Rawhide Belt", ["+90 to maximum Life", "+38% to Fire Resistance", "+36% to Cold Resistance"]);
  const uq = { name: "Meginord's Girdle", itemClass: "Belts", unique: true, score: null, stats: {}, text: "" };
  const kept = I.judge(belt, knight, 10, { belt: uq }, "tr");
  assert.equal(kept.tone, "skip"); assert.match(kept.lines[0], /Meginord's Girdle zaten takılı/);
  // The whole set of guides: no weapon class outside the guide's hands reads "Wear it".
  const said = [];
  for (const x of guides) {
    const b = await load(x.slug);
    for (const lvl of [10, 40, 85]) for (const item of [staff, wand]) {
      const now = b.slots.filter((r) => /^(weapon|offhand)/.test(r.slot)).flatMap((r) => r.stages.filter((s) => (s.from ?? 1) <= lvl && lvl <= (s.to ?? 100)).flatMap((s) => s.classes ?? r.classes));
      if (I.judge(rare("Helmets", "Iron Crown", filler), b, lvl, {}, "tr").tone === "take") said.push(`${x.slug} ${lvl} filler helmet`);
      if (now.length && !now.includes(item.itemClass) && I.judge(item, b, lvl, {}, "tr").tone === "take") said.push(`${x.slug} ${lvl} ${item.itemClass}`);
    }
  }
  assert.equal(said.length, 0, said.join("\n"));
}
// A slot without a guide target: compared with the worn item, never "Wear it" blind.
const spark = { gems: [{ skill: "Spark" }], slots: [] };
const good = rare("Gloves", "Grand Cuffs", ["+80 to maximum Life", "+40% to Fire Resistance", "+35% to Cold Resistance"]), poor = rare("Gloves", "Grand Cuffs", ["+20 to maximum Life"], "Old Grip");
assert.equal(I.judge(good, spark, 40, {}, "tr").noWorn, true);
assert.equal(I.judge(good, spark, 40, { gloves: worn(poor) }, "tr").tone, "take");
assert.equal(I.judge(good, spark, 40, { gloves: worn(poor) }, "tr").noWorn, undefined);
assert.equal(I.judge(good, spark, 40, { gloves: worn(good) }, "tr").tone, "ok");
// Losing the worn item's Spirit is said, whatever else is better.
const sp = I.judge(good, spark, 40, { gloves: { ...worn(poor), stats: { spirit: 30 } } }, "tr");
assert.equal(sp.tone, "ok"); assert.match(sp.lines[0], /Spirit'in 30 düşer/);
console.log("two-handed and worn-item checks ok");
