// A player whose game isn't in English is told apart by class like everyone else, and the card stands behind the guide's own
// bases. 24 Dec 2026: a Turkish client's "Cadı" read "this build is for Infernalist", and a Rattling Sceptre the guide wants in
// Act 1 read "Don't wear it" (1,805 of 1,819 planned bases with a weak roll did).
import assert from "node:assert";
import fs from "node:fs";
const ROOT = new URL("../", import.meta.url), J = (f) => JSON.parse(fs.readFileSync(new URL(f, ROOT), "utf8"));
const L = await import("../src/log.mjs"), I = await import("../src/item.mjs"), P = await import("../src/importer.mjs");
// The game language tables aren't in the public copy: the checks that need them are skipped there.
let idx = null; try { idx = J("data/l10n/index.json"); } catch { console.log("no language tables in this copy: skipped"); }
const EN = ["Witch", "Sorceress", "Druid", "Ranger", "Huntress", "Monk", "Shadow", "Mercenary", "Warrior", "Duelist"];
if (idx) {
L.setLangs(idx.log, idx.chars);
const ev = (l) => L.parseLine(`2026/12/24 01:40:00 1 abc [INFO Client 1] : ${l}`);
assert.deepEqual([ev("WICHSAR (Cadı) artık 14. seviyede")].map((e) => [e.name, e.cls, e.level])[0], ["WICHSAR", "Witch", 14]);
assert.equal(ev("WICHSAR (Cehennem Büyücüsü) artık 31. seviyede").cls, "Infernalist");
assert.equal(ev("Bob (Gemling Legionnaire) is now level 40").cls, "Gemling Legionnaire");
for (const [code, x] of Object.entries(idx.log)) { // every language: every class comes out in English
  const names = Object.entries(idx.chars).filter(([, en]) => EN.includes(en)).map(([loc]) => loc);
  for (const n of names) assert.ok(EN.includes(ev(x.level.replace("{0}", `Ada (${n})`).replace("{1}", "9"))?.cls), `${code} ${n}`);
}
}
assert.equal(L.className("Bilinmeyen"), "Bilinmeyen"); assert.equal(L.className(null), null);

// Saved characters are put right after the saved file is read (the first 1.0.3 build did it before, so nothing changed).
const main = fs.readFileSync(new URL("src/main.js", ROOT), "utf8"), at = (t) => { const i = main.indexOf(t); assert.ok(i > 0, t); return i; };
assert.ok(at("setLangs(") < at("load(statePath(), {})") && at("load(statePath(), {})") < at("state.cls = mod.log.className(state.cls)"), "class names are repaired after the state is loaded");

// The class check of the Roadmap, as the page runs it.
const src = fs.readFileSync(new URL("src/yol-haritasi.js", ROOT), "utf8"), fn = src.slice(src.indexOf("function sinifFarki"), src.indexOf("function yhBlok"));
const fark = new Function("SNF", "anaSinif", `${fn}; return sinifFarki;`)(EN, (c) => ({ Infernalist: "Witch", Lich: "Witch", Titan: "Warrior" })[c] ?? null);
const inf = { class: "Witch", ascendancy: "Infernalist" }, lich = { class: "Witch", ascendancy: "Lich" };
assert.equal(fark(inf, "Witch"), false); assert.equal(fark(inf, "Infernalist"), false); assert.equal(fark(inf, "Cadı"), false); assert.equal(fark(inf, null), false);
assert.equal(fark(inf, "Lich"), true); assert.equal(fark(inf, "Warrior"), true); assert.equal(fark(lich, "Abyssal Lich"), false);

let guides = null;
try { guides = J("data/overlay-builds.json"); } catch { console.log("no guides in this copy: skipped"); }
if (guides) {
  I.setGemTags(J("data/gem-tags.json"), J("data/gems.json"));
  const W = J("data/weapon-bases.json"), C = { helmet: "Helmets", body: "Body Armours", gloves: "Gloves", boots: "Boots", belt: "Belts", amulet: "Amulets", ring: "Rings", ring2: "Rings" };
  const copy = (cls, base, l) => { const it = I.parseItem(`Item Class: ${cls}\nRarity: Magic\n${base} of the Test\n--------\nItem Level: ${l}\n--------\n+5 to Accuracy Rating`); it.base = base; return it; };
  let n = 0; const no = [];
  for (const x of guides) {
    const { build: b } = await P.fromPob(x.code, { id: x.slug, name: x.slug, guide: x.guide });
    for (const p of b.bases ?? []) { const cls = C[p.slot] ?? W[p.base]?.[0]; if (!cls || p.from > 65) continue; n++; const v = I.judge(copy(cls, p.base, Math.max(p.from, 1)), b, Math.max(p.from, 1), {}, "en"); if (v.tone === "skip") no.push(`${x.slug} ${p.slot} ${p.base} ${p.from}`); }
    if (x.slug !== "infernalist-minion-leveling") continue;
    const s = I.judge(copy("Sceptres", "Rattling Sceptre", 12), b, 12, {}, "tr"); assert.ok(s.rightBase, "the guide's sceptre is the right base"); assert.match(s.lines.join("\n"), /minyonların kaybolabilir/);
    const sh = I.judge(copy("Sceptres", "Omen Sceptre", 12), b, 12, {}, "tr"); assert.equal(sh.tone, "skip"); assert.match(sh.lines.join("\n"), /ana elde Withered Wand, sol elde Rattling Sceptre/);
  }
  console.log(`${n} planned bases with a weak roll, ${no.length} refused`); assert.equal(no.length, 0, no.slice(0, 10).join("\n"));
}
