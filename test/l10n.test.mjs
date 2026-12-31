// Game clients in other languages: a copy is turned into English text (l10n.toEnglish) and must give the
// same numbers as the English copy. Decimal commas ("Angriffe pro Sekunde: 1,20") were read as 1.
import fs from "node:fs";
import path from "node:path";
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const L = await import("../src/l10n.mjs"), I = await import("../src/item.mjs"), T = await import("../src/trade.mjs");
L.setDir(path.join(ROOT, "data/l10n"));
if (!fs.existsSync(path.join(ROOT, "data/l10n/index.json"))) {
  // The source repository has no language tables: English copies must still be read, nothing may throw.
  const ok = L.detect("Item Class: Bows\nRarity: Rare") === "en" && Object.keys(L.logStrings()).length === 0 && L.detect("hello") === null;
  console.log(ok ? "ok   no language tables: English only" : "FAIL without language tables"); process.exit(ok ? 0 : 1);
}
const cases = [["de-bow.txt", { lang: "de", itemClass: "Bows", base: "Recurve Bow", aps: 1.2, pdps: 43.2, crit: 5 }], ["tr-amu.txt", { lang: "tr", itemClass: "Amulets", base: "Lapis Amulet", mods: 7, corrupted: true }]];
let fail = 0;
for (const [f, want] of cases) {
  const t = fs.readFileSync(path.join(ROOT, "test/fixtures/l10n", f), "utf8");
  const lang = L.detect(t), it = I.parseItem(L.toEnglish(t, lang)), P = it ? T.propsOf(it) : {};
  const got = { lang, itemClass: it?.itemClass, base: it?.base, aps: P.aps, pdps: P.pdps, crit: P.crit, mods: it?.mods?.length, corrupted: it?.corrupted };
  const bad = Object.keys(want).filter((k) => got[k] !== want[k]);
  if (bad.length) { fail++; console.log("FAIL", f, bad.map((k) => `${k}: ${got[k]} (want ${want[k]})`).join(", ")); } else console.log("ok  ", f);
}
if (fail) process.exit(1);

// Every language, plain and in the detailed copy 1.0 writes: Korean, Japanese, Thai and Chinese items were never read until
// 31 Dec 2026, because the label's word is also the game's "item classes".
{
  const J = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, "data/l10n", f), "utf8")), labels = J("index.json").itemClass; let bad = 0;
  for (const code of Object.keys(labels)) {
    const d = J(`${code}.json`), of = (o, en) => Object.keys(o).find((k) => o[k] === en), st = (en) => Object.keys(d.stats).find((k) => d.stats[k][0] === en);
    const life = st("{0:+d} to maximum Life"), cold = st("{0:+d}% to Cold Resistance"), head = [labels[code] + of(d.classes, "Rings"), `${of(d.h, "Rarity")}: ${of(d.h, "Rare")}`, "Xyz", "Sapphire Ring", "--------", `${of(d.h, "Item Level") ?? "Item Level"}: 80`, "--------"];
    const plainT = [...head, cold.replace("#", "+25"), "--------", life.replace("#", "+70")], full = [...head, `{ ${of(d.h, "Implicit Modifier")} — x }`, cold.replace("#", "+25(20-30)"), "--------", '{ Zzz "A" (1) — x }', life.replace("#", "+70(60-79)")];
    for (const [t, want] of [[plainT, ["+25% to Cold Resistance", "+70 to maximum Life"]], [full, ["+25% to Cold Resistance (implicit)", "+70 to maximum Life"]]]) {
      const x = t.join("\r\n"), it = I.parseItem(L.toEnglish(x, L.detect(x)));
      if (L.detect(x) !== code || it?.itemClass !== "Rings" || it.mods.join() !== want.join()) { bad++; console.log("FAIL", code, it?.itemClass, it?.mods); }
    }
  }
  if (bad) process.exit(1); console.log(`ok   ${Object.keys(labels).length} languages, plain and detailed`);
}
