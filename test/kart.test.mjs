// The card's words come from one module (src/kart.mjs), shared by the Ctrl+C card, the Items page and 9SKY Vision:
// it stays free of the page, Electron and files, and no page keeps its own copy of the rules.
import assert from "node:assert/strict";
import fs from "node:fs";
const src = (f) => fs.readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
const K = await import("../src/kart.mjs");
const code = src("kart.mjs").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
assert.doesNotMatch(code, /\b(document|window|require|process|ipcMain|localStorage)\b|^import /m);
assert.doesNotMatch(src("popup.js") + src("sayfalar.js"), /şimdilik sakla\|keep it for now|function (ep)?[kK]arar\(/);
const T = (s, p = {}) => s.replace(/\{(\w+)\}/g, (_, k) => p[k]), L = (tr) => tr;
// Uncut gems: the same words on the card and the Items page (the page used to read them from the first line).
assert.deepEqual(K.karar({ uncut: { act: "up" }, lines: ["→ x"] }, T), ["Gem yükselt", 1, "tak"]);
assert.deepEqual(K.karar({ uncut: { act: "cut", gem: "Cyclone" }, lines: ["→ x"] }, T), ["Cyclone yap", 1, "tak"]);
assert.equal(K.karar({ uncut: { act: "up" }, price: { kind: "ninja", value: 3 } }, T)[2], "ucuz");
assert.equal(K.karar({ mapMods: [{ tag: "deadly" }, { tag: "deadly" }] }, T)[0], "2 ölümcül mod");
assert.equal(K.karar({ tone: "take", lines: ["✓ a"] }, T)[0], "Tak");
assert.equal(K.karar({ tone: "take", lines: ["seviye 60: şimdilik sakla"] }, T)[0], "Sakla");
for (const [l, k] of [["✗ a", "kotu"], ["→ a", "yap"], ["Taktığından daha iyi", "ust"], ["Eksik: life", "uyar"], ["a", "bil"]]) assert.equal(K.satir(l)[0], k, l);
for (const k of ["ust", "iyi", "kotu", "uyar", "bil", "yap", "pot"]) assert.equal(K.IK[k].length, 2);
// The value table: numbers for the page to write, chaos asks only when a whole chaos is asked.
const d = K.deger({ value: { exact: null, similar: { div: 2, n: 4 }, sell: { quick: 0.5, patient: 1 }, unit: { cur: "chaos", perDiv: 90, share: 80 } } }, T);
assert.deepEqual(d.rows.map((r) => r.key), ["exact", "similar", "sell"]); assert.equal(d.rows[0].div, null); assert.equal(K.chaosAsk(d.rows[2].quick, d.rows[2].chaos), 45);
assert.equal(K.deger({ value: { sell: { quick: 0.001 }, unit: { cur: "chaos", perDiv: 90 } } }, T).chaos, null);
// Where the price comes from.
const via = (rarity, itemClass, autoPrice) => K.priceRoute({ rarity, itemClass }, { L, autoPrice }).via;
assert.equal(via("Normal", "Bows"), "none"); assert.equal(via("Currency", "Stackable Currency", false), "ninja"); assert.equal(via("Rare", "Bows"), "trade"); assert.equal(via("Rare", "Bows", false), "off");
// Every text the module and the card hand to T() has its English, the same one as the app's own table.
import vm from "node:vm";
const c = vm.createContext({}); vm.runInContext(`${src("i18n.js")};globalThis.B = { ...EN }`, c);
for (const [k, v] of Object.entries(K.KART_EN)) if (k in c.B) assert.equal(v, c.B[k], k);
const said = new Set(), note = (s) => (said.add(s), s);
for (const basis of ["rolls", "near", "name", "similar", "core", "floor", "base", null]) for (const o of [{}, { foil: 1 }, { byHand: 1 }, { min: 1 }, { unique: 1 }, { missing: ["a"] }, { missing: ["a", "b"] }]) K.NEYE({ basis, ...o }, note);
for (const n of [1, 4]) for (const unique of [false, true]) for (const floor of [false, true]) K.deger({ unique, value: { exact: n > 1 ? { div: 1, n } : null, similar: { div: 2, n: 4 }, avg: { div: 1, low: 1, high: 2 }, sell: { quick: 1 }, floor, unit: { cur: "chaos", perDiv: 90 } } }, note);
K.deger({ value: { exact: { div: 1, n: 1 } } }, note);
const l = ["x"], hi = { median: 1, reliability: "high" };
const KARAR = [{ mapMods: [{ tag: "deadly" }] }, { mapMods: [{ tag: "deadly" }, { tag: "deadly" }] }, { mapMods: [{ tag: "warn" }] }, { mapMods: [{ tag: "good" }] },
  ...["cut", "up", "miss", "none"].map((act) => ({ uncut: { act, gem: "g" } })), { uncut: { act: "up" }, price: { kind: "ninja", value: 1 } }, { lines: ["şimdilik sakla"], tone: "ok" }, { lines: l, kayit: true }, { lines: l, rightBase: true },
  { lines: l, tone: "take", noWorn: true }, { lines: l, tone: "take" }, { lines: l, tone: "take", rarity: "Gem" }, { lines: l, price: { value: { floor: true } } }, { lines: l, tone: "ok", title: "Tak" }, { lines: l, tone: "ok" },
  { lines: l, price: hi }, { lines: l, price: { ...hi, median: 0.1 } }, { lines: l, tone: "skip" }, { lines: l }];
const words = KARAR.map((v) => K.karar(v, note)[0]);
assert.equal(new Set(words).size, KARAR.length - 1, words.join(", ")); // "Tak" comes twice: every other case has its own word
for (const s of said) assert.ok(K.KART_EN[s], `no English: ${s}`);
for (const x of src("popup.js").matchAll(/\bT\("([^"]+)"/g)) assert.ok(K.KART_EN[x[1]] ?? c.B[x[1]], `no English: ${x[1]}`);
// Runes and Soul Cores ("Augment" since 1.0) are exchange items: they used to be searched on the trade site and came back empty.
const I = await import("../src/item.mjs"), core = (cls, n, st) => I.parseItem(`Item Class: ${cls}\nRarity: Currency\n${n}\n--------\nStack Size: ${st}/10\n--------\nPlace into an empty Augment Socket in a Martial Weapon.`);
assert.equal(String(K.EXCHANGE_CLASS), String(I.EXCHANGE));
for (const cls of ["Augment", "Soul Cores", "Stackable Currency", "A class of tomorrow"]) { const it = core(cls, "Soul Core of Tacati", 3); assert.ok(K.isMoney(it) && I.isMoney(it), cls); assert.equal(K.priceRoute(it, { L, autoPrice: false }).via, "ninja", cls); assert.deepEqual(I.judge(it, null, 80).lines, []); }
assert.equal(K.isMoney({ rarity: "Rare", itemClass: "Body Armours" }), false);
const trade = { ninjaPrice: async (n) => (n === "Chaos Orb" ? { value: 0.04 } : { value: 0.25 }), exaltPerDiv: () => 320 };
const pr = await K.ninjaPriceOf(core("Augment", "Soul Core of Tacati", 3), { trade, L });
assert.deepEqual(K.takas(pr, note), [{ count: 1, label: "1 adet", amounts: [{ cur: "exalted", n: 80 }, { cur: "chaos", n: 6.3 }] }, { count: 3, label: "Elindeki {n} adet", amounts: [{ cur: "exalted", n: 240 }, { cur: "chaos", n: 18.8 }] }]);
assert.deepEqual(K.takas({ kind: "ninja", value: 1 / 320, name: "Exalted Orb", exaltPerDiv: 320, chaosPerDiv: 25, stack: 640 }, T)[0].amounts, [{ cur: "divine", n: 2 }, { cur: "chaos", n: 50 }]);
assert.deepEqual(K.takas({ kind: "ninja", value: 0.0001, exaltPerDiv: 320, stack: 1 }, T), []); // worth less than one exalted: nothing to ask for
for (const x of ["1 adet", "Elindeki {n} adet"]) assert.ok(K.KART_EN[x]);
console.log("card module ok");
