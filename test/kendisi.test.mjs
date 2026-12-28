// A listing's rolls are read off its own lines: every real item weighs 1 beside itself. Read by the site's index they
// came out as other lines, and 89 of 150 items were unlike themselves (27 Dec 2026).
import assert from "node:assert";
import fs from "node:fs";
const J = (f) => JSON.parse(fs.readFileSync(new URL(`../${f}`, import.meta.url), "utf8"));
const T = await import("../src/trade.mjs"), I = await import("../src/item.mjs"), M = await import("../src/mods.mjs");
I.setGemTags(J("data/gem-tags.json")); M.setModData({ tiers: J("data/mod-tiers.json"), uniques: J("data/unique-rolls.json"), bases: J("data/unique-bases.json"), guides: [] });
const cache = J("test/fixtures/trade-cache.json"); T.setLang("en"); T.setLists?.((k) => J(`data/trade-lists/${k.replace("trade-", "")}.json`));
T.setFetcher(async () => { throw new Error("offline"); }); await T.init((k) => cache[k] ?? null, () => {});
const cl = (s) => String(typeof s === "string" ? s : s.description ?? s.text ?? "").replace(/\[([^\]|]+)\|([^\]]+)\]/g, "$2").replace(/[[\]]/g, "");
const tag = (it, k, t) => (it[k] ?? []).map((m) => cl(m) + t);
for (const it of J("test/fixtures/real-rares.json")) {
  const props = (it.properties ?? []).map((p) => cl(p.name) + (p.values?.length ? `: ${p.values.map((v) => v[0]).join(", ")}` : ""));
  const text = [`Item Class: ${it.cls}`, "Rarity: Rare", "Grim Locket", it.baseType, "--------", ...props, "--------", `Item Level: ${it.ilvl}`, "--------", ...(it.implicitMods?.length ? [...tag(it, "implicitMods", " (implicit)"), "--------"] : []), ...tag(it, "fracturedMods", " (fractured)"), ...tag(it, "explicitMods", ""), ...tag(it, "desecratedMods", " (desecrated)")].join("\n");
  const like = T.likeness(it, T.wholeOf(T.itemModel(I.parseItem(text))));
  assert.ok(like >= 0.95, `${it.cls} ${it.baseType}: ${like}\n${text}`);
}
console.log("kendisi ok");
