// The files the game's Build Planner reads: the game shows a gem only when the character's level is inside its
// level_interval, so the stage a player picks must show its own gems whatever the character's level is.
import { readFileSync } from "node:fs";
import { fromPob } from "../src/importer.mjs";
const J = (f) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url), "utf8"));
let list = [];
try { list = J("overlay-builds.json"); } catch { console.log("no guides in this copy: skipped"); process.exit(0); }
const GEMS = J("gems.json");
let bad = 0, files = 0; const no = (m) => { if (bad++ < 15) console.log("FAIL", m); };
const shown = (d, lvl) => d.skills.filter((s) => s.level_interval[0] <= lvl && lvl <= s.level_interval[1]);
for (const b of list) {
  const { build, native } = await fromPob(b.code, { id: "x", name: b.title, guide: b.guide });
  // The guide's level ranges reach every stage, also when the PoB carries the creator's own stage titles.
  if (b.guide?.stages?.length === build.treeStages.length) build.treeStages.forEach((s, i) => { const g = b.guide.stages[i]; if (s.from !== g.from || s.to !== g.to) no(`${b.slug} ${i + 1}: levels ${s.from}-${s.to}, the guide says ${g.from}-${g.to}`); });
  native.forEach(({ data }, i) => {
    files++;
    const { from, to } = build.treeStages[i];
    if (!data.skills.length) no(`${b.slug} ${i + 1}: no skills`);
    // At any level up to the stage's end the stage's own skills are there, once each.
    const own = shown(data, from).map((s) => s.id).sort().join();
    for (const l of [1, from, Math.floor((from + to) / 2), to]) if (shown(data, l).map((s) => s.id).sort().join() !== own) no(`${b.slug} ${i + 1}: level ${l} shows other skills than level ${from}`);
    for (const s of data.skills) { if (!GEMS[s.id]) no(`${b.slug}: unknown id ${s.id}`); if (/SummonBeast$/.test(s.id)) no(`${b.slug}: a tamed beast's gem can't be cut`); for (const x of s.support_skills ?? []) if (GEMS[x.id]?.k !== "support") no(`${b.slug}: ${x.id} is no support`); }
    for (const s of data.inventory_slots) if (s.level_interval[0] !== 0 || s.level_interval[1] !== 100) no(`${b.slug} ${i + 1}: item hidden by level`);
  });
}
// No unique is offered before the level it asks for, and none is planned in a stage that ends before it (27 Dec 2026).
const UL = J("unique-levels.json");
for (const b of list) { const { build } = await fromPob(b.code, { id: "x", name: b.title, guide: b.guide }); for (const x of [...build.gear, ...build.uniques]) if (x.from < (UL[x.name] ?? 1)) no(`${b.slug}: ${x.name} from ${x.from}, asks for ${UL[x.name]}`); }
// The report this comes from: Plague Harvester Knight at level 61, stage "Act 6".
const k = list.find((b) => b.slug === "plague-harvester-knight");
if (k) { const r = await fromPob(k.code, { id: "x", name: "k", guide: k.guide }); const at = (i) => shown(r.native[i].data, 61).map((s) => GEMS[s.id].n); for (const n of ["Resonating Shield", "Shield Wall", "Tame Beast", "War Banner"]) if (!at(5).includes(n)) no(`Act 6 at 61: ${n} missing (${at(5)})`); if (!at(7).includes("Sunder")) no("endgame: the Squire's Sunder missing"); }
console.log(bad ? `${bad} errors` : `ok: ${files} game files`);
process.exit(bad ? 1 : 0);
