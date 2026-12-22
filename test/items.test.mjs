// Every item copy in test/fixtures/items → what the overlay makes of it, offline (trade site data from
// test/fixtures/trade-cache.json, no searches sent): parsed header, search rows (ticked or not, and why),
// unmatched lines, filters, free affix slots, and the build verdict for a bow build.
// Compared with test/items.snap.json; a change fails until it is looked at and accepted:
//   node test/items.test.mjs            check
//   node test/items.test.mjs --update   accept the current output (review `git diff test/items.snap.json` first)
import fs from "node:fs";
import path from "node:path";

const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const J = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8"));
const item = await import("../src/item.mjs"), trade = await import("../src/trade.mjs"), mods = await import("../src/mods.mjs");
item.setGemTags(J("data/gem-tags.json"));
mods.setModData({ tiers: J("data/mod-tiers.json"), uniques: J("data/unique-rolls.json"), bases: J("data/unique-bases.json"), guides: [] });
const cache = J("test/fixtures/trade-cache.json");
trade.setLang?.("en");
// Offline: any request fails, so the fixed (old) data is used, as when the trade site is down.
trade.setFetcher(async () => { throw new Error("offline test"); });
await trade.init((k) => cache[k] ?? null, () => {});

const BOW = { name: "Ice Shot Deadeye", gems: [{ skill: "Ice Shot", supports: ["a", "b", "c"], from: 1, to: 100 }, { skill: "Lightning Arrow", supports: [], from: 1, to: 100 }], slots: [] };
const dir = path.join(ROOT, "test/fixtures/items");
const out = {};
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".txt")).sort()) {
  const text = fs.readFileSync(path.join(dir, f), "utf8");
  const r = (out[f.replace(/\.txt$/, "")] = {});
  try {
    const it = item.parseItem(text);
    if (!it) { r.parsed = null; continue; }
    r.item = { class: it.itemClass ?? null, rarity: it.rarity ?? null, name: it.name ?? null, base: it.base ?? null, ilvl: it.itemLevel ?? null, corrupted: !!it.corrupted, unidentified: !!it.unidentified };
    for (const player of [null, BOW]) {
      mods.setModData({ player: player ? item.buildProfile(player, 60) : null });
      const m = trade.itemModel(it), key = player ? "bow" : "nobuild";
      const filters = [];
      for (const [g, o] of Object.entries(m.filters ?? {})) for (const [id, x] of Object.entries(o ?? {})) if (x?.on) filters.push(`${g}.${id}=${x.option ?? ""}${x.min ?? ""}${x.max != null ? ".." + x.max : ""}`);
      r[key] = {
        type: m.type ?? null,
        rows: m.stats[0].rows.map((x) => `${x.on ? "x" : " "} ${x.text ?? x.line} ${x.min != null ? `>=${x.min}` : ""}${x.max != null ? `<=${x.max}` : ""} | ${x.why ?? ""}`),
        missing: m.missing ?? [],
        filters,
        affixes: m.affixes ? `${m.affixes.prefixes}p ${m.affixes.suffixes}s${m.affixes.sure ? "" : " (unsure)"}` : null,
      };
    }
    mods.setModData({ player: item.buildProfile(BOW, 60) });
    const v = item.judge(it, BOW, 60, {}, "en");
    r.verdict = v ? { tone: v.tone, title: v.title, lines: v.lines } : null;
  } catch (e) { r.error = String(e?.stack ?? e).split("\n").slice(0, 2).join(" "); }
}

const snapF = path.join(ROOT, "test/items.snap.json");
if (process.argv.includes("--update") || !fs.existsSync(snapF)) {
  fs.writeFileSync(snapF, JSON.stringify(out, null, 1) + "\n");
  console.log(`items: snapshot written (${Object.keys(out).length} items)`);
} else {
  const snap = JSON.parse(fs.readFileSync(snapF, "utf8"));
  let fail = 0;
  for (const k of new Set([...Object.keys(snap), ...Object.keys(out)])) {
    const a = JSON.stringify(snap[k] ?? null, null, 1), b = JSON.stringify(out[k] ?? null, null, 1);
    if (a === b) continue;
    fail++;
    const al = a.split("\n"), bl = b.split("\n");
    console.log(`FAIL ${k}`);
    for (const l of al) if (!bl.includes(l)) console.log(`  - ${l.trim()}`);
    for (const l of bl) if (!al.includes(l)) console.log(`  + ${l.trim()}`);
  }
  const errs = Object.entries(out).filter(([, r]) => r.error);
  for (const [k, r] of errs) console.log(`ERROR ${k}: ${r.error}`);
  console.log(`items: ${Object.keys(out).length - fail}/${Object.keys(out).length} match the snapshot`);
  if (fail || errs.length) process.exit(1);
}
