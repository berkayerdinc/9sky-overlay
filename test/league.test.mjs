// Price league (Settings): the chosen league when the site lists it, else the current challenge league.
import fs from "node:fs";
import path from "node:path";
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const trade = await import("../src/trade.mjs");
const cache = JSON.parse(fs.readFileSync(path.join(ROOT, "test/fixtures/trade-cache.json"), "utf8"));
trade.setFetcher(async () => { throw new Error("offline test"); });
const get = (k) => cache[k] ?? null;
let fail = 0;
for (const [want, expect] of [[null, "Fate of the Vaal"], ["Hardcore Fate of the Vaal", "Hardcore Fate of the Vaal"], ["Gone League", "Fate of the Vaal"]]) {
  trade.setLeague(want);
  const got = await trade.init(get, () => {});
  if (got === expect) console.log("ok  ", `league ${want ?? "(current)"} → ${got}`); else { fail++; console.log("FAIL", want, got); }
}
if (fail) process.exit(1);
