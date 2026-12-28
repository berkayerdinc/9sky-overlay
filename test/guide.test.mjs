// A 9SKY guide's coaching (overlay-builds.json → guide) applied to a guide build: stage level ranges,
// reminders, gem picks, acts, unique reasons, gem notes, in the interface language.
const I = await import("../src/importer.mjs");
let fail = 0;
const ok = (c, n) => { if (c) console.log("ok  ", n); else { fail++; console.log("FAIL", n); } };
const stages = [{ name: "Act 1", level: 14, nodes: [], gems: [{ skill: "Contagion", supports: [], skillId: "x" }], slots: [{ slot: "Helmet", item: { rarity: "Unique", name: "Goldrim", base: "Felt Cap", mods: [] } }] }, { name: "Maps", level: 70, nodes: [], gems: [{ skill: "Contagion", supports: [], skillId: "x" }], slots: [] }];
const guide = {
  stages: [{ name: "Act 1", from: 1, to: 64 }, { name: "Maps", from: 65, to: 100 }],
  reminders: [{ from: 1, to: 100, text: { tr: "Contagion → Essence Drain.", en: "Contagion → Essence Drain." } }],
  gemPicks: [{ kind: "skill", tier: 1, gem: "Contagion", why: { tr: "ilk uncut gem Contagion.", en: "first uncut gem: Contagion." } }],
  gemNotes: { Contagion: { tr: "not", en: "note" } },
  uniques: [{ name: "Goldrim", from: 1, to: 40, why: { tr: "dirençler", en: "resistances" } }, { name: "Atziri's Disdain", from: 65, to: 100, why: { tr: "son kask", en: "final helmet" } }],
  acts: { 1: [{ tr: "Unearth ile başla.", en: "Start with Unearth." }], 7: [{ tr: "Haritalar.", en: "Maps." }] },
  ascendancyOrder: [{ name: "Soulless Form" }],
  rev: "abc",
};
I.setLang("en");
const b = I.makeBuild({ id: "t", name: "T", className: "Witch", stages, guide }).build;
ok(b.gems[0].from === 1 && b.gems[0].to === 100, "stage ranges from the guide (gem from level 1, not the PoB's 14)");
ok(b.reminders[0].text === "Contagion → Essence Drain." && b.gemPicks[0].why === "first uncut gem: Contagion.", "reminders and gem picks in the interface language");
ok(b.acts[1][0] === "Start with Unearth." && b.acts[7].length === 1, "act checklists");
ok(b.uniques.find((u) => u.name === "Goldrim").why === "resistances" && b.uniques.some((u) => u.name === "Atziri's Disdain"), "unique reasons, guide-only uniques added");
ok(b.gems[0].note === "note" && b.ascendancyOrder[0].name === "Soulless Form" && b.guideRev === "abc", "gem notes, ascendancy order, rev");
I.setLang("tr");
const t = I.makeBuild({ id: "t", name: "T", className: "Witch", stages, guide }).build;
ok(t.acts[1][0] === "Unearth ile başla.", "Turkish when the interface is Turkish");

// Supporting Fire (Tactician) is a skill, though its id has "Support" in it: it was read as a support and its group was lost.
{
  const P = await import("../src/importer.mjs");
  const xml = `<PathOfBuilding2><Build level="40" className="Mercenary" ascendClassName="Tactician"/><Skills activeSkillSet="1"><SkillSet id="1"><Skill enabled="true" slot=""><Gem nameSpec="Supporting Fire" gemId="Metadata/Items/Gems/SkillGemAscendancySupportingFire" level="10" enabled="true"/><Gem nameSpec="Brutality I" gemId="Metadata/Items/Gems/SupportGemBrutality" level="1" enabled="true"/></Skill></SkillSet></Skills><Tree activeSpec="1"><Spec nodes="1"/></Tree><Items/></PathOfBuilding2>`;
  const g = P.parsePob(xml).stages[0].gems;
  if (g.length !== 1 || g[0].skill !== "Supporting Fire" || g[0].supports.length !== 1) throw new Error(`Supporting Fire: ${JSON.stringify(g)}`);
}
process.exit(fail ? 1 : 0);
