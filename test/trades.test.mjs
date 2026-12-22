// Trade history: a hideout purchase (no line about it in Client.txt) is a card from "Hideout'a git",
// marked at the seller when a hideout is reached, booked by the player's ✓. Whisper trades still book themselves.
const { createTrades, parseTradeLine } = await import("../src/trades.mjs");
let hist = [], last = null;
const t = createTrades({ load: () => [], save: (h) => { hist = h; } }, (d) => { last = d; });
let fail = 0;
const ok = (c, n) => { if (c) console.log("ok  ", n); else { fail++; console.log("FAIL", n, JSON.stringify(last?.open)); } };
t.visit({ name: "Seller", item: "Bramblejack", amount: 3, currency: "exalted", league: "L" });
ok(last.open[0].status === "visit", "hideout visit opens a card");
t.onEvent({ type: "area", id: "HideoutVampireManor" }, true);
ok(last.open[0].status === "atseller", "arriving in a hideout marks it at the seller");
t.book(last.open[0].id);
ok(hist[0]?.dir === "bought" && hist[0]?.item === "Bramblejack" && hist[0]?.amount === 3, "✓ books the purchase");
// A whisper trade still books on "Trade accepted."
const L = (s) => `2026/12/17 00:20:38 503464484 3ef23181 [INFO Client 34448] ${s}`;
for (const l of [L("@From Buyer: Hi, I would like to buy your Ruby Ring listed for 2 exalted in L (stash tab \"T\"; position: left 1, top 2)"), L(": Buyer has joined the area."), L(": Trade accepted.")]) t.onEvent(parseTradeLine(l), true);
ok(hist[0]?.dir === "sold" && hist[0]?.item === "Ruby Ring", "whisper trade books itself");
process.exit(fail ? 1 : 0); // book() keeps a 2-minute timer for the card
