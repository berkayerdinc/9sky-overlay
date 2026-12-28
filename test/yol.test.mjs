// The Yol Haritası's rules come from one module (src/yol.mjs), shared by the panel and 9SKY Vision: free of the page,
// Electron and files, no copy of them in the panel, and every text it gives has its English.
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const src = (f) => fs.readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8"), Y = await import("../src/yol.mjs");
assert.doesNotMatch(src("yol.mjs").replace(/\/\*[\s\S]*?\*\/|^\/\/.*$/gm, ""), /\b(document|window|require|process|localStorage|innerWidth|esc)\b|\bS\.|^import /m);
assert.doesNotMatch(src("ui.js") + src("yol-haritasi.js") + src("sayfalar.js"), /function (slotState|gearRows|setups|stageNow|yhEsya|yhDurak|yhFark|yhIsler)\(|const (TRIALS|STAT_LBL|SLOT_TR|SLOT_ORDER|BEL) =/);
const c = vm.createContext({}); vm.runInContext(`${src("i18n.js")};globalThis.at = atTr; globalThis.B = { ...EN }`, c);
for (let n = 1; n <= 100; n++) assert.equal(Y.atTr(n), c.at(n), n);
for (const [k, v] of Object.entries(Y.YOL_EN)) if (k in c.B) assert.equal(v, c.B[k], k);
const said = new Set(), T = (s, p = {}) => { said.add(s); return s.replace(/\{(\w+)\}/g, (_, k) => p[k] ?? ""); };
const b = {
  name: "Test", gems: [{ skill: "A", supports: ["x", "y"], from: 1, to: 20 }, { skill: "B", supports: ["z"], from: 1, to: 100 }, { skill: "A", supports: ["x", "w"], from: 21, to: 100 }],
  slots: [{ slot: "helmet", label: "Kask", good: 10, ok: 5, stages: [{ from: 1, to: 100, want: [{ stat: "life", weight: 1 }] }] }, { slot: "gloves", label: "Eldiven", good: 10, ok: 5, stages: [{ from: 1, to: 100, want: [] }] }, { slot: "boots", label: "Bot", good: 10, ok: 5, stages: [{ from: 1, to: 100, want: [] }] }],
  uniques: [{ name: "U1", slot: "belt", from: 1, to: 100, art: "u.webp" }, { name: "U2", slot: "amulet", from: 30, to: 100 }], gear: [{ slot: "belt", label: "Kemer", name: "U1", from: 1, to: 100 }, { slot: "amulet", label: "Kolye", name: "U2", from: 30, to: 100 }],
  reminders: [{ text: "not", from: 1, to: 100 }], treeStages: [{ part: 1, level: 15, from: 1, to: 15, points: 14, notables: ["N"], respec: true }, { part: 2, level: 40, from: 16, to: 40, points: 40 }, { part: 3, level: 90, from: 41, to: 100, points: 110 }], ascendancyOrder: [{ name: "Asc <1>", trial: 1 }], acts: { 2: ["iş 1", "iş 2", "iş 3"] },
};
const st = (o = {}) => ({ level: 20, lang: "tr", done: {}, socketed: {}, pinned: {}, act: 2, ...o });
assert.deepEqual(Y.yhDurak(b), [15, 40, 90]); assert.equal(Y.yolOran(b, 1), 0); assert.equal(Y.yolOran(b, 95), 100);
assert.deepEqual(Y.yhEsya(b, 20, {}).map((x) => [x.key, x.tone]), [["helmet", "none"], ["gloves", "none"], ["boots", "none"], ["belt", "none"], ["amulet", "none"]]);
let is = Y.yhIsler(b, 20, st(), T);
assert.deepEqual(is.map((x) => x.id), ["gem", "asc", "agac", "tani", "act2:0", "act2:1"]); assert.equal(is[1].ad, "Ascendancy: Asc <1>"); assert.match(is[2].alt, /sv 40'a kadar 40 puan/);
is = Y.yhIsler(b, 20, st({ pinned: { gloves: { name: "g", score: 1 }, boots: { name: "b", score: 2 } }, done: { "asc:0": true, "tree:2": true, "act2:0": true } }), T);
assert.equal(is.find((x) => x.id === "zayif").ad, "Eldiven ve botu yükselt"); assert.deepEqual(is.slice(-2).map((x) => x.id), ["act2:1", "act2:2"]);
const f = Y.yhFark(b, 10, 30, {}); assert.deepEqual([f.yeni.length, f.gunc.map((g) => g.skill), f.uniq.map((u) => u.name)], [0, ["A"], ["U2"]]);
const all = { "A|*": true, "A|x": true, "A|y": true, "B|*": true, "B|z": true }, good = Object.fromEntries(["helmet", "gloves", "boots"].map((k) => [k, { name: k, score: 50 }]));
const doors = [st(), st({ capture: true }), st({ socketed: all, pinned: { ...good, belt: { name: "U1" }, amulet: { name: "x" } } }), st({ pinned: { helmet: { name: "h", score: 0 } } })].flatMap((s) => { Y.yhIsler(b, 10, s, T); return [[20, false], [20, true], [10, false], [95, false]].map(([t, dar]) => Y.yhKonu(b, t, s, T, { dar })); });
Y.yhKonu({ name: "", gems: [], slots: [], reminders: [] }, 20, st(), T);
for (const d of doors) { assert.deepEqual(d.map((x) => x.key), ["gem", "esya", "uniq", "not"]); for (const x of d) assert.ok(x.title && x.answer && Object.keys(x.res).length, x.key); }
for (const x of [...Y.TRIALS.map((t) => t.where), ...["Aldım", "Dağıttım", "Yaptım"], ...said]) assert.ok(Y.YOL_EN[x] ?? c.B[x] ?? !/[çğıöşüÇĞİÖŞÜ]|\{/.test(x), `no English: ${x}`);
for (const x of said) if (/[çğıöşüÇĞİÖŞÜ]|\{/.test(x)) assert.ok(Y.YOL_EN[x], `not in YOL_EN: ${x}`);
// The short stat names cover the same stats as the item reader's, and the Turkish ones have their English.
const I = await import("../src/item.mjs");
assert.deepEqual(Object.keys(Y.STAT_LBL).sort(), Object.keys(I.STAT_TR).sort());
for (const x of Object.values(Y.STAT_LBL)) if (/[çğıöşüÇĞİÖŞÜ]|beceri|hareket/.test(x)) assert.ok(Y.YOL_EN[x], `no English: ${x}`);
console.log(`roadmap module ok, ${said.size} texts`);
