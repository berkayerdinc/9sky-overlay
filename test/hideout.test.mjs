// "Hideout'a git" opens the listing on the official site; instant buyouts are told apart from in-person ones.
import assert from "node:assert";
const T = await import("../src/trade.mjs");
const res = (status, body) => ({ status, ok: status < 300, headers: { get: () => null }, json: async () => body });
// Signed out (Djinn Barya, tester 17 Dec): a gold fee marks an instant buyout, its whisper is never answered.
T.setFetcher(async () => res(200, { result: [
  { id: "B1", item: { typeLine: "Djinn Barya" }, listing: { price: { amount: 1, currency: "exalted" }, account: { name: "Seller#1234" }, fee: 1250, whisper: "@x hi" } },
  { id: "B2", item: { typeLine: "Djinn Barya" }, listing: { price: { amount: 1, currency: "alch" }, account: {}, whisper: "@y hi", hideout_token: "never kept" } }] }));
const [ib, ip] = await T.fetchFull("Q2", ["B1", "B2"]);
assert.ok(ib.instant && !ip.instant && ip.whisper);
assert.ok(!JSON.stringify([ib, ip]).includes("never kept"), "no travel token is kept");
// The same search, narrowed to the seller, on the official site; the search itself stays as it was.
const body = { query: { type: "Djinn Barya", status: { option: "securable" }, filters: { trade_filters: { filters: { price: { max: 5 } } } } }, sort: { price: "asc" } };
const u = new URL(T.listingUrl(body, ib.seller)), q = JSON.parse(u.searchParams.get("q"));
assert.equal(u.origin + u.pathname.split("/").slice(0, 4).join("/"), "https://www.pathofexile.com/trade2/search/poe2");
assert.deepEqual(q.query.filters.trade_filters.filters, { price: { max: 5 }, account: { input: "Seller#1234" } });
assert.ok(!body.query.filters.trade_filters.filters.account);
assert.ok(JSON.parse(new URL(T.listingUrl({ query: { type: "X" } }, "a#1")).searchParams.get("q")).query.filters.trade_filters.filters.account);
console.log("hideout ok");
