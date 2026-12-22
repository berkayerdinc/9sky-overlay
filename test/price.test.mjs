// Price rules that need no network: bait / typo listings left out of a seller's price (trade.sellerVals).
import assert from "node:assert/strict";
const { sellerVals } = await import("../src/trade.mjs");
const L = (seller, div, currency = "exalted") => ({ seller, div, currency });
const cases = [
  ["one Chance Orb lure under real Exalted prices", [L("a", 0.0005, "chance"), L("b", 0.2), L("c", 0.22), L("d", 0.25), L("e", 0.3)], 0.2],
  ["a typo far under the rest", [L("a", 0.01), L("b", 0.2), L("c", 0.21), L("d", 0.23), L("e", 0.3)], 0.2],
  ["a real cheap end is kept", [L("a", 0.15), L("b", 0.2), L("c", 0.21), L("d", 0.23)], 0.15],
  ["too few sellers: nothing dropped", [L("a", 0.01), L("b", 0.2), L("c", 0.21)], 0.01],
  ["one price per seller", [L("a", 0.3), L("a", 0.2), L("b", 0.25), L("c", 0.26)], 0.2],
  ["odd currencies only: kept", [L("a", 0.1, "regal"), L("b", 0.12, "alch"), L("c", 0.11, "regal")], 0.1],
];
let fail = 0;
for (const [name, ls, want] of cases) {
  const got = sellerVals(ls)[0];
  try { assert.equal(got, want); console.log("ok  ", name); } catch { fail++; console.log("FAIL", name, "got", got, "want", want); }
}
if (fail) process.exit(1);
const { fmt } = await import("../src/trade.mjs");
for (const [args, want] of [[[0.0004, 400], "0.16 ex"], [[0.00001, 400], "0.004 ex"], [[0.0004, null], "0.0004 div"], [[2.34, 400], "2.3 div"]]) {
  const got = fmt(...args);
  if (got === want) console.log("ok  ", `fmt ${args} → ${want}`); else { console.log("FAIL", `fmt ${args}`, got, "want", want); process.exitCode = 1; }
}
// The site's rate-limit state headers: its count (browser use on the same IP) becomes ours; a ban holds.
const { _rate } = await import("../src/trade.mjs");
const hdr = (o) => ({ status: 200, headers: { get: (k) => o[k] ?? null } });
let l = _rate.learn("search", hdr({ "x-rate-limit-ip": "8:10:60,15:60:120,600:21600:3600", "x-rate-limit-ip-state": "6:10:0,9:60:0,105:21600:0" }));
if (l.site[10].hits === 6 && l.site[60].hits === 9 && l.site[21600].hits === 105 && l.hits.length === 0 && l.rules.length === 3) console.log("ok   site's request count adopted per rule"); else { console.log("FAIL rate state", JSON.stringify(l.site), l.hits.length); process.exitCode = 1; }
l = _rate.learn("fetch", hdr({ "x-rate-limit-ip": "8:10:60", "x-rate-limit-ip-state": "9:10:45" }));
if (l.until - Date.now() > 40e3) console.log("ok   site's ban adopted"); else { console.log("FAIL ban", l.until - Date.now()); process.exitCode = 1; }
// "Query is too complex": unticked lines dropped first, then only the first 6 ticked ones.
const { simpler } = await import("../src/trade.mjs");
const big = { query: { stats: [{ type: "and", filters: Array.from({ length: 10 }, (_, i) => ({ id: `s${i}`, ...(i % 3 === 0 ? { disabled: true } : {}) })) }, { type: "count", disabled: true, filters: [{ id: "x" }] }] } };
const a1 = simpler(big, Infinity), a2 = simpler(big, 6);
if (a1.query.stats.length === 1 && a1.query.stats[0].filters.length === 6 && a2.query.stats[0].filters.length === 6 && !a1.query.stats[0].filters.some((f) => f.disabled)) console.log("ok   too-complex query simplified"); else { console.log("FAIL simpler", JSON.stringify(a1)); process.exitCode = 1; }
// Widening a rare's search: rolls to 70% / 50%, skill levels kept, negative rolls widen downwards.
const { widened } = await import("../src/trade.mjs");
const wm = { stats: [{ rows: [{ on: true, v: 40, min: 36 }, { on: true, v: 2, min: 2 }, { on: true, v: -22, min: -25 }, { on: true, v: -20, max: -18 }, { on: false, v: 50, min: 45 }] }] };
const w = widened(wm, 0.7).stats[0].rows;
if (w[0].min === 28 && w[1].min === 2 && w[2].min === -29 && w[3].max === -14 && w[4].min === 45) console.log("ok   widened rolls"); else { console.log("FAIL widened", JSON.stringify(w)); process.exitCode = 1; }
