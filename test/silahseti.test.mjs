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
  if (g) { assert.equal(at(g, "Glacial Lance", 95), "2"); assert.equal(at(g, "Engage", 95), "1"); assert.equal(g.treeStages.at(-1).points, 118); assert.deepEqual(g.treeStages.at(-1).setPoints, [21, 21, 0]); }
  const v = B["blazing-vortex-infiltrator"]; // its set passives sit on the Act 1 tree in the file
  if (v) { assert.deepEqual(v.treeStages[0].setPoints, [0, 0, 0]); assert.deepEqual(v.treeStages.at(-1).setPoints, [22, 22, 0]); }
  const plain = B["infernalist-minion-leveling"]; if (plain) assert.ok(plain.gems.every((q) => q.sets.every((s) => s.set == null)), "no set invented where the file names none");
}

// A Master at Arms' third weapon set ("Weapon 1 Set 3" in Path of Building) was dropped on import until 1.0.14 (29 Dec 2026).
{
  const { deflateSync } = await import("node:zlib"), Y = await import("../src/yol.mjs");
  const uq = (id, n, b) => `<Item id="${id}">\nRarity: UNIQUE\n${n}\n${b}\nImplicits: 0\n+10 to Dexterity\n</Item>`;
  const xml = `<PathOfBuilding2><Build level="90" className="Duelist" ascendClassName="Master at Arms"/><Tree activeSpec="1"><Spec title="Endgame" classId="3" ascendClassId="1" nodes=""/></Tree><Skills activeSkillSet="1"><SkillSet id="1"/></Skills><Items activeItemSet="1">${uq(1, "Sable Edge", "Covetous Blade")}${uq(2, "Greentusk", "Sanctuary Sword")}${uq(3, "Greentusk", "Sanctuary Sword")}<ItemSet id="1"><Slot name="Weapon 1" itemId="1"/><Slot name="Weapon 1 Set 3" itemId="2"/><Slot name="Weapon 2 Set 3" itemId="3"/></ItemSet></Items></PathOfBuilding2>`;
  const { build: b } = await P.fromPob(deflateSync(Buffer.from(xml)).toString("base64url"), { id: "set3", name: "set3" });
  assert.deepEqual(Y.yhEsya(b, 90, {}).map((x) => [x.key, x.name]), [["weapon", "Sable Edge"], ["weapon3", "Greentusk"], ["offhand3", "Greentusk"]]);
  console.log("third weapon set: kept");
}

// Two weapons in one set (29 Dec 2026): each copy goes to its own hand, in every set.
{
  const I = await import("../src/item.mjs"), { deflateSync } = await import("node:zlib");
  const rare = (id, n, b, d) => `<Item id="${id}">\nRarity: RARE\n${n}\n${b}\nImplicits: 0\n${d}% increased Physical Damage\n+20 to Strength\n</Item>`, uq = (id, n, b) => `<Item id="${id}">\nRarity: UNIQUE\n${n}\n${b}\nImplicits: 0\n+10 to Dexterity\n</Item>`;
  const slot = (n, id) => `<Slot name="${n}" itemId="${id}"/>`;
  const xml = `<PathOfBuilding2><Build level="90" className="Duelist" ascendClassName="Master at Arms"/><Tree activeSpec="1"><Spec title="Endgame" classId="3" ascendClassId="1" nodes=""/></Tree><Skills activeSkillSet="1"><SkillSet id="1"/></Skills><Items activeItemSet="1">${rare(1, "A", "Greatsword", 150)}${rare(2, "B", "Greatsword", 150)}${rare(3, "C", "Simple Dagger", 100)}${rare(4, "D", "Simple Dagger", 100)}${uq(5, "Greentusk", "Sanctuary Sword")}${uq(6, "Greentusk", "Sanctuary Sword")}<ItemSet id="1">${slot("Weapon 1", 1)}${slot("Weapon 2", 2)}${slot("Weapon 1 Swap", 3)}${slot("Weapon 2 Swap", 4)}${slot("Weapon 1 Set 3", 5)}${slot("Weapon 2 Set 3", 6)}</ItemSet></Items></PathOfBuilding2>`;
  const { build: b } = await P.fromPob(deflateSync(Buffer.from(xml)).toString("base64url"), { id: "el", name: "el" });
  const copy = (cls, rar, name, base, dmg, str = 20) => I.parseItem(`Item Class: ${cls}\nRarity: ${rar}\n${name}\n${base}\n--------\nItem Level: 80\n--------\n${dmg}% increased Physical Damage\n+${str} to Strength`);
  for (const capture of [true, false]) {
    const worn = {}, wear = (it) => { const v = I.judge(it, b, 90, worn, "tr"), k = I.wearAt(b, it, 90, worn, v.slot, capture); worn[k] = { name: it.name, itemClass: it.itemClass, score: v.score, text: it.text, stats: it.stats }; return k; };
    const s1 = copy("Two Hand Swords", "Rare", "Loath Edge", "Greatsword", 150), s2 = copy("Two Hand Swords", "Rare", "Gale Sever", "Greatsword", 90, 6);
    assert.deepEqual([wear(s1), wear(s2)].sort(), ["offhand", "weapon"]);
    const at = Object.keys(worn).find((k) => worn[k].name === "Gale Sever");
    assert.equal(wear(s2), at, "the same copy keeps its hand");
    assert.deepEqual([wear(copy("Daggers", "Rare", "Kraken Fang", "Simple Dagger", 100)), wear(copy("Daggers", "Rare", "Rage Thirst", "Simple Dagger", 90))].sort(), ["offhand2", "weapon2"]);
    assert.deepEqual([wear(copy("One Hand Swords", "Unique", "Greentusk", "Sanctuary Sword", 11)), wear(copy("One Hand Swords", "Unique", "Greentusk", "Sanctuary Sword", 12))].sort(), ["offhand3", "weapon3"]);
    assert.equal(Object.keys(worn).length, 6);
    // A better sword is held against the weaker of the two, and takes its hand.
    const s3 = copy("Two Hand Swords", "Rare", "Doom Bite", "Greatsword", 170), v3 = I.judge(s3, b, 90, worn, "tr");
    assert.equal(v3.worn, "Gale Sever"); assert.deepEqual(v3.hands, ["weapon", "offhand"]); assert.equal(I.wearAt(b, s3, 90, worn, v3.slot, capture), at);
  }
  // One bow planned in both sets: an upgrade replaces the worn one, it doesn't wander to set II.
  const bow = { slots: ["weapon", "weapon2"].map((s) => ({ slot: s, classes: ["Bows"], stages: [{ from: 1, to: 100, classes: ["Bows"], want: [{ stat: "strength", target: 10, weight: 2 }], good: 1, ok: 0.5 }] })) }, w = { weapon: { name: "old", score: 1, text: "x", stats: {} } };
  assert.equal(I.wearAt(bow, copy("Bows", "Rare", "New", "Warden Bow", 90), 90, w, "weapon"), "weapon");
  console.log("both hands of every set: kept apart");
}

// Two one-handed weapons where the build plans one (a tester, 30 Dec 2026): told what is worn, the second is the other hand's.
{
  const I = await import("../src/item.mjs");
  const copy = (cls, name, base, n) => I.parseItem(`Item Class: ${cls}\nRarity: Rare\n${name}\n${base}\n--------\nItem Level: 80\n--------\n+${n} to maximum Life`);
  const plan = (slot, cls) => ({ slots: [{ slot, classes: [cls], stages: [{ from: 1, to: 100, classes: [cls], want: [], good: 1, ok: 0.5 }] }] });
  const wear = (b, items, capture = true) => { const P = {}; for (const it of items) { const v = I.judge(it, b, 50, P, "tr"), k = I.wearAt(b, it, 50, P, v.slot ?? "weapon", capture), y = I.makeRoom(it, P, k); if (y) { P[y[1]] = P[y[0]]; delete P[y[0]]; } P[k] = { name: it.name, itemClass: it.itemClass, text: it.text, score: 1 }; } return Object.fromEntries(Object.entries(P).map(([k, x]) => [k, x.name])); };
  const a = copy("One Hand Swords", "Ana", "Shortsword", 20), b = copy("One Hand Swords", "Yan", "Shortsword", 30), s1 = copy("Sceptres", "Bir", "Rattling Sceptre", 20), s2 = copy("Sceptres", "Iki", "Rattling Sceptre", 25), sh = copy("Shields", "Kalkan", "Splintered Tower Shield", 40);
  assert.deepEqual(wear(plan("weapon", "One Hand Swords"), [a, b]), { weapon: "Ana", offhand: "Yan" });
  assert.deepEqual(wear({ slots: [] }, [a, b]), { weapon: "Ana", offhand: "Yan" }, "also when the build plans no sword at all");
  assert.deepEqual(wear(plan("weapon", "Sceptres"), [s1, s2, s2]), { weapon: "Bir", offhand: "Iki" }, "the same copy keeps its hand");
  assert.deepEqual(wear(plan("weapon2", "Daggers"), [copy("Daggers", "D1", "Simple Dagger", 1), copy("Daggers", "D2", "Simple Dagger", 2)]), { weapon2: "D1", offhand2: "D2" });
  assert.deepEqual(wear(plan("offhand", "Sceptres"), [s1, sh]), { weapon: "Bir", offhand: "Kalkan" }, "a shield moves the sceptre to the main hand");
  assert.deepEqual(wear(plan("weapon", "One Hand Swords"), [a, b], false), { weapon: "Yan" }, "outside of that a new sword is an upgrade for the planned hand");
  assert.deepEqual(I.handsMay(plan("weapon", "Bows"), copy("Bows", "Yay", "Warden Bow", 1), 50, "weapon"), ["weapon"], "a bow has no other hand");
  console.log("a second one-handed weapon: the other hand");
}
