// Every filter the trade site defines (data/filters, fixture of 17 Dec 2026) is sent the way the site sends it:
// option → { option }, min/max → { min, max }, option + min/max (price) → both, input → the text. "any" is a
// real choice (Sale Type: Any). Stat groups: the site's six PoE2 types, weights on weighted sums.
import { readFileSync } from "node:fs";
const T = await import("../src/trade.mjs");
const cache = JSON.parse(readFileSync(new URL("./fixtures/trade-cache.json", import.meta.url)));
const groups = cache["trade-filters"].data;
let fail = 0, n = 0;
const ok = (c, name) => { n++; if (!c) { fail++; console.log("FAIL", name); } };
for (const g of groups) for (const f of g.filters) {
  const pick = f.option ? f.option.options.find((o) => o.id != null)?.id : undefined;
  const want = {};
  if (pick != null) want.option = pick;
  if (f.minMax) Object.assign(want, { min: 1, max: 5 });
  const model = { status: "securable", stats: [], filters: { [g.id]: { [f.id]: { on: true, ...(pick != null ? { option: pick } : {}), ...(f.minMax ? { min: "1", max: "5" } : {}), ...(f.input ? { input: "abc" } : {}) } } } };
  const q = T.toQuery(model).query;
  if (g.id === "status_filters") { ok(q.status.option === pick, `${g.id}.${f.id} → query.status`); continue; }
  const sent = q.filters?.[g.id]?.filters?.[f.id];
  if (f.input) ok(sent === "abc" || sent?.input === "abc", `${g.id}.${f.id} input`);
  else ok(JSON.stringify(sent) === JSON.stringify(want), `${g.id}.${f.id} sent ${JSON.stringify(sent)} want ${JSON.stringify(want)}`);
}
const sale = T.toQuery({ stats: [], filters: { trade_filters: { sale_type: { on: true, option: "any" } } } }).query;
ok(sale.filters?.trade_filters?.filters?.sale_type?.option === "any", "Sale Type: Any is sent");
for (const type of ["and", "not", "if", "count", "weight", "weight2"]) {
  const q = T.toQuery({ stats: [{ type, on: true, min: "2", rows: [{ id: "explicit.stat_1", min: "1", weight: "3", on: true }] }], filters: {} }).query;
  const s = q.stats[0];
  ok(s.type === type && s.filters[0].id === "explicit.stat_1", `stat group ${type}`);
  if (/count|weight/.test(type)) ok(s.value?.min === 2, `stat group ${type} min`);
  if (/weight/.test(type)) ok(s.filters[0].value?.weight === 3, `stat group ${type} weight`);
}
// Legacy uniques: the discriminator goes out with name and type, and comes back from a site link.
const leg = T.toQuery({ name: "Beetlebite", type: "Velour Shoes", disc: "legacy", stats: [], filters: {} }).query;
ok(leg.name?.discriminator === "legacy" && leg.type?.option === "Velour Shoes", "legacy discriminator sent");
const back = T.queryToModel(leg, "x");
ok(back.name === "Beetlebite" && back.type === "Velour Shoes" && back.disc === "legacy", "legacy link read back");
console.log(`${n} checks, ${groups.reduce((a, g) => a + g.filters.length, 0)} site filters`);
if (fail) process.exit(1);
