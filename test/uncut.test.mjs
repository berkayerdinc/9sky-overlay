// An uncut gem says one thing to do with it, for its own level (it stands in the item's name).
import assert from "node:assert/strict";
import fs from "node:fs";
const I = await import("../src/item.mjs");
I.setGemTags(JSON.parse(fs.readFileSync(new URL("../data/gem-tags.json", import.meta.url), "utf8")), JSON.parse(fs.readFileSync(new URL("../data/gems.json", import.meta.url), "utf8")));
const gem = (kind, lv) => I.parseItem(fs.readFileSync(new URL(`./fixtures/items/ee2-Uncut${kind}Gem.txt`, import.meta.url), "utf8").replace(/\(Level \d+\)/, `(Level ${lv})`).replace(/level \d+/i, `level ${lv}`));
const build = {
  gems: [{ skill: "Cyclone", supports: ["A", "B", "C"], from: 1, to: 100 }, { skill: "Frost Bomb", supports: [], from: 1, to: 100 }, { skill: "Withering Presence", supports: ["D"], from: 1, to: 100 }],
  gemPicks: [
    { kind: "skill", tier: 5, from: 1, to: 100, gem: "Frost Bomb", why: "Frost Bomb: boss'ta exposure." },
    { kind: "skill", tier: 7, from: 1, to: 100, gem: "Elemental Weakness", why: "seviye 7 uncut skill → Elemental Weakness: boss laneti." },
    { kind: "spirit", tier: 4, from: 1, to: 100, gem: "Withering Presence", why: "Withering Presence: düşmanları zayıflatır." },
    { kind: "support", tier: 2, from: 1, to: 100, gem: "Potent Exposure", why: "Frost Bomb'a." }, { kind: "support", tier: 4, from: 1, to: 100, gem: "Cursed Ground", why: "lanete." },
  ],
};
const J = (k, lv, done = {}, lang = "tr", b = build) => I.judge(gem(k, lv), b, 31, {}, lang, done);
// A player's case: level 18, picks of level 5 and 7. It raises the main skill; the picks need less.
let v = J("Skill", 18);
assert.equal(v.uncut.act, "up"); assert.equal(v.uncut.level, 18); assert.equal(v.title, "Uncut Skill Gem (seviye 18)");
assert.match(v.lines[0], /^→ Cyclone .*18\. seviyeye/); assert.match(v.lines[1], /yeter: Frost Bomb, Elemental Weakness/);
// Level 7: the curse now, its reason without the repeated name.
v = J("Skill", 7); assert.equal(v.uncut.act, "cut"); assert.deepEqual(v.lines, ["→ Frost Bomb: boss'ta exposure.", "→ Elemental Weakness: boss laneti."]);
v = J("Skill", 7, { "Frost Bomb|*": true }); assert.equal(v.uncut.gem, "Elemental Weakness"); assert.equal(v.lines.length, 1);
v = J("Skill", 7, { "Frost Bomb|*": true, "Elemental Weakness|*": true }); assert.equal(v.uncut.act, "up");
assert.equal(J("Skill", 3).uncut.act, "up"); // below every pick
v = J("Spirit", 16); assert.equal(v.uncut.act, "cut"); assert.equal(v.uncut.gem, "Withering Presence");
v = J("Spirit", 16, { "Withering Presence|*": true }); assert.equal(v.uncut.act, "up"); assert.match(v.lines[0], /Withering Presence/);
v = J("Support", 2); assert.equal(v.uncut.gem, "Potent Exposure"); assert.equal(v.lines.length, 1);
v = J("Support", 5, { "Frost Bomb|Potent Exposure": true, "Elemental Weakness|Cursed Ground": true, "Cyclone|A": true, "Cyclone|B": true, "Cyclone|C": true, "Withering Presence|D": true }); assert.equal(v.uncut.act, "none");
v = J("Skill", 18, {}, "en"); assert.match(v.lines[0], /If your Cyclone is below level 18/);
v = J("Skill", 20, {}, "tr", null); assert.equal(v.uncut.act, "up"); assert.match(v.lines[0], /20\. seviyeye/); // no build picked
// A guide that calls a persistent buff a skill gem; a guide without support advice.
const b2 = { gems: [{ skill: "Radiance", supports: ["Ignite III", "Searing Flame III"], from: 1, to: 100 }, { skill: "Withering Presence", supports: [], from: 1, to: 100 }], gemPicks: [{ kind: "skill", tier: 5, from: 1, to: 100, gem: "Withering Presence", why: "x." }] };
assert.equal(J("Skill", 7, {}, "tr", b2).uncut.act, "up"); assert.match(J("Skill", 7, {}, "tr", b2).lines[0], /Radiance/); assert.equal(J("Spirit", 7, {}, "tr", b2).uncut.gem, "Withering Presence");
assert.equal(J("Support", 3, {}, "tr", b2).uncut.act, "miss"); assert.equal(J("Support", 3, { "Radiance|Ignite III": true, "Radiance|Searing Flame III": true }, "tr", b2).uncut.act, "none");
// Worth something: said before it is spent, also when the build could use it. No "currency is money" line for a gem.
assert.match(I.guidance(gem("Skill", 20), J("Skill", 20), { value: 3.2, text: "3.2 div" }).join(), /satmayı düşün/); assert.equal(I.guidance(gem("Skill", 18), J("Skill", 18), { value: 0.0008, text: "x" }).length, 0);
// Every guide the app ships: no repeated names, never an empty answer.
const f = new URL("../data/overlay-builds.json", import.meta.url); let n = 0;
if (fs.existsSync(f)) {
  const A = JSON.parse(fs.readFileSync(f, "utf8")), P = await import("../src/importer.mjs");
  for (const lang of ["tr", "en"]) for (const x of Array.isArray(A) ? A : A.builds ?? Object.values(A)) {
    if (!x.guide?.gemPicks?.length) continue;
    P.setLang(lang); const b = { gems: [], gemPicks: x.guide.gemPicks.map((p) => ({ kind: p.kind ?? "skill", tier: p.tier ?? 1, from: p.from ?? 1, to: p.to ?? 100, gem: p.gem, why: p.why?.[lang] ?? p.why })) };
    for (const k of ["Skill", "Spirit", "Support"]) for (const lv of k === "Support" ? [1, 2, 3, 4, 5] : [1, 4, 7, 9, 11, 14, 18, 20]) for (const pl of [10, 31, 60, 95]) {
      const r = I.judge(gem(k, lv), b, pl, {}, lang); n++; assert.ok(r.lines.length && r.uncut.act);
      for (const l of r.lines) { const m = /^→ ([^:]+): (.*)$/.exec(l); if (m) assert.ok(!m[2].toLowerCase().startsWith(`${m[1].toLowerCase()}:`) && !/uncut \w+ →/.test(m[2]), `${x.slug ?? x.title}: ${l}`); }
    }
  }
}
console.log(`uncut ok (${n} guide cases)`);
