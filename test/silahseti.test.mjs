// Weapon sets in the guides (24 Dec 2026): which skill is used from which set, and the passives of each set.
// Every gem used to say "Set 1", and a stage with set passives counted them twice (140 / 123 points).
import assert from "node:assert";
import fs from "node:fs";
const ROOT = new URL("../", import.meta.url), J = (f) => JSON.parse(fs.readFileSync(new URL(f, ROOT), "utf8"));
const P = await import("../src/importer.mjs"), TREE = J("data/tree.json");
let guides = null;
try { guides = J("data/overlay-builds.json"); } catch { console.log("no guides in this copy: skipped"); }
if (guides) {
  const B = {}; let sets = 0, trees = 0;
  for (const x of guides) {
    const { build: b } = await P.fromPob(x.code, { id: x.slug, name: x.slug, guide: x.guide }); B[x.slug] = b;
    if (b.gems.some((g) => g.sets.some((s) => s.set))) sets++;
    if (b.treeStages.some((t) => t.setPoints.some(Boolean))) trees++;
    for (const g of b.gems) {
      for (let l = g.from; l <= g.to; l++) assert.ok(g.sets.some((s) => s.from <= l && l <= s.to), `${x.slug} ${g.skill} level ${l}: no set entry`);
      for (const s of g.sets) assert.ok(s.set == null || (b.ascendancy === "Master at Arms" ? /^[123](\+3)?$/ : /^[12]$/).test(s.set), `${x.slug} ${g.skill} set ${s.set}`);
    }
    for (const [i, t] of b.treeStages.entries()) { // a stage never names a set passive it doesn't have, and never one it can't reach yet
      const hash = t.url.split("#")[1].split("/"), mine = { ...TREE.nodes, ...TREE.swap[hash[0]], ...TREE.swap[hash[1]] }; // the class's own nodes
      const own = new Set(t.url.split("/").at(-2).split(".").map((n) => mine[parseInt(n, 36)]?.[0]));
      for (const n of [...t.set1Notables, ...t.set2Notables, ...t.set3Notables]) assert.ok(own.has(n), `${x.slug} stage ${i + 1}: ${n}`);
    }
  }
  console.log(`${guides.length} guides: skills with a set in ${sets}, set passives in ${trees}`);
  const g = B["glacial-lance-tactician"], at = (b, n, l) => b.gems.find((q) => q.skill === n && q.from <= l && l <= q.to)?.sets.find((s) => s.from <= l && l <= s.to)?.set;
  if (g) { assert.equal(at(g, "Glacial Lance", 95), "2"); assert.equal(at(g, "Engage", 95), "1"); assert.equal(g.treeStages.at(-1).points, 119); assert.deepEqual(g.treeStages.at(-1).setPoints, [21, 21, 0]); }
  const v = B["blazing-vortex-infiltrator"]; // its set passives sit on the Act 1 tree in the file
  if (v) { assert.deepEqual(v.treeStages[0].setPoints, [0, 0, 0]); assert.deepEqual(v.treeStages.at(-1).setPoints, [22, 22, 0]); }
  const plain = B["infernalist-minion-leveling"]; if (plain) assert.ok(plain.gems.every((q) => q.sets.every((s) => s.set == null)), "no set invented where the file names none");
}
