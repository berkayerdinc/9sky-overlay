// The trade site's shared limit: searches and listings in one count, the saving mode, the wider search on request.
import assert from "node:assert/strict"; import fs from "node:fs";
const R = new URL("../", import.meta.url), J = (f) => JSON.parse(fs.readFileSync(new URL(f, R), "utf8"));
const T = await import("../src/trade.mjs"), I = await import("../src/item.mjs"), M = await import("../src/mods.mjs");
I.setGemTags(J("data/gem-tags.json")); M.setModData({ tiers: J("data/mod-tiers.json"), uniques: J("data/unique-rolls.json"), bases: J("data/unique-bases.json"), guides: [] }); T.setLang("en");
const cache = J("test/fixtures/trade-cache.json"); for (const v of Object.values(cache)) v.at = Date.now();
const store = {}; let S = 0, F = 0, sellers = 0, refuse = false;
const res = (status, body, h = {}) => new Response(JSON.stringify(body), { status, headers: h });
T.setFetcher(async (u) => {
  if (/poe\.ninja/.test(u)) return res(200, { lines: [{ id: "divine", primaryValue: 1 }, { id: "exalted", primaryValue: 0.01 }] });
  if (refuse) return res(429, {}, { "retry-after": "600" });
  if (/\/search\//.test(u)) { S++; return res(200, { id: "q" + S, total: sellers, result: Array.from({ length: sellers }, (_, i) => `i${i}`) }); }
  if (/\/fetch\//.test(u)) { F++; const ids = u.split("/fetch/")[1].split("?")[0].split(","); return res(200, { result: ids.map((id) => ({ id, item: {}, listing: { price: { amount: 5 + Number(id.slice(1)), currency: "exalted", type: "~price" }, account: { name: "s" + id }, indexed: new Date().toISOString() } })) }); }
  throw new Error("unexpected " + u);
});
await T.init((k) => cache[k] ?? store[k] ?? null, (k, d) => { store[k] = d; });
const item = (l) => I.parseItem(`Item Class: Amulets\nRarity: Rare\nGrim Locket\nBloodstone Amulet\n--------\nItem Level: 81\n--------\n+3 to Level of all Melee Skills\n+${l} to maximum Life\n+40% to Fire Resistance\n+41% to Cold Resistance`);
const ago = (n, ms = 20e3) => Array.from({ length: n }, () => Date.now() - ms);

// Its equals are asked for first: three sellers of them are the price, with one search and one page of listings.
sellers = 40; await T.price(item(50)); assert.deepEqual([S, F], [1, 1]);
assert.deepEqual(store["trade-sent"].sent.length, 2, "searches and listings share one count, kept on disk");
T._rate.reset(); T._rate.sent = ago(50); S = F = 0; let r = await T.price(item(70)); assert.deepEqual([S, F, r.narrow], [1, 1, false]);
// Nobody sells it: two wider searches by themselves when there is room now, the first of them after a few seconds when there isn't; the button widens all the way.
sellers = 0; T._rate.reset(); S = 0; r = await T.price(item(100)); assert.deepEqual([S, r.narrow], [3, true]);
T._rate.reset(); T._rate.sent = ago(60, 10e3); S = 0; r = await T.price(item(110)); assert.deepEqual([S, r.narrow], [2, true]); T._rate.reset();
S = 0; T._rate.reset(); r = await T.price(item(110), null, { wide: true }); assert.ok(S >= 1 && !r.narrow, `${S} ${r.narrow}`);
// Used up: nothing is sent, the wait is known at once, short, and said to be ours.
T._rate.reset(); T._rate.sent = ago(62, 1000); S = 0;
await assert.rejects(T.price(item(140)), (e) => { const s = (e.retryAt - Date.now()) / 1000; return e.own && s > 15 && s <= 21; }); assert.equal(S, 0); assert.equal(T.left().left, 0);
// Refused without a rate-limit header: every kind stops for the time given.
T._rate.reset(); refuse = true; await assert.rejects(T.price(item(170))); refuse = false; S = F = 0;
await assert.rejects(T.fetchFull("q", ["i1"]), (e) => !e.own && e.retryAt > Date.now() + 590e3); assert.equal(F, 0);
// The allowance ends between the two pages: the first page is kept.
T._rate.reset(); T._rate.share = { max: 1, per: 1 }; F = 0; assert.equal((await T.fetchFull("q", Array.from({ length: 20 }, (_, i) => `i${i}`))).length, 10); assert.equal(F, 1); T._rate.share = null;
T._rate.reset(); T._rate.sent = ago(60, 601e3); assert.equal(T.left().left, 30);
// A player who copies the next item the moment the last one is priced, for 40 minutes: inside every rule the site states, without a
// long pause. 90 in 10 for half that before 1.0.12. After a refusal without a header: at most 20 in 10 minutes for the hour.
{ const real = Date.now; let now = real(); Date.now = () => now; const RULES = [[5, 10], [15, 60], [30, 300], [600, 21600]];
  for (const speed of [1, 3, 6, 10, 15]) {
    T._rate.reset(); const l = T._rate.learn("search", { status: 200, headers: new Headers({ "x-rate-limit-ip": "5:10:60,15:60:300,30:300:1800,600:21600:3600", "x-rate-limit-ip-state": "0:10:0,0:60:0,0:300:0,0:21600:0" }) });
    const all = [], waits = [], t0 = now;
    for (let end = now + 40 * 60e3; now < end;) {
      const from = now; for (;;) { const w = Math.max(T._rate.bothWait("search", now), ...[[4, 10], [13, 60]].map(([m, p]) => { const x = all.filter((t) => now - t < p * 1000); return x.length >= m ? x[x.length - m] + p * 1000 - now + 100 : 0; })); if (!w) break; now += Math.max(100, w); }
      waits.push((now - from) / 1000); all.push(now); l.hits = [...all]; T._rate.sent = all.filter((t) => now - t < 600e3).flatMap((t) => [t, t]); now += speed * 1000;
    }
    for (const [max, period] of RULES) { const most = Math.max(...all.map((t) => all.filter((x) => x >= t && x < t + period * 1000).length)); assert.ok(most < max, `${speed}s: ${most} in ${period}s`); }
    const first = waits.slice(1).findIndex((w) => w > 15), perMin = all.filter((t) => t > t0 + 600e3).length / 30, longest = Math.max(...waits);
    if (process.env.GOR) console.log(speed, "s arayla | ilk uzun ara", first < 0 ? "yok" : `${first + 1}. eşyadan sonra`, "| en uzun", longest.toFixed(0), "sn | dakikada", perMin.toFixed(1), "| 5 dk en çok", Math.max(...all.map((t) => all.filter((x) => x >= t && x < t + 300e3).length)));
    assert.ok(longest <= 240 && perMin >= Math.min(4.5, 57 / speed), JSON.stringify([speed, longest, perMin]));
  }
  T._rate.reset(); T._rate.learn("fetch", { status: 429, headers: new Headers({ "retry-after": "1" }) }); now += 2000; const all = [];
  for (let i = 0; i < 1200; i++) { while (T.left().left >= 1) { all.push(now, now); T._rate.sent = all.filter((t) => now - t < 10 * 60e3); } now += 1000; }
  assert.ok(Math.max(...all.map((t) => all.filter((x) => x >= t && x < t + 600e3).length)) <= 20);
  Date.now = real; T._rate.reset(); }
// Our own requests leave the count as they age, though the site's last answer still named them; a browser's stay.
T._rate.reset(); { const now = Date.now(), old = ago(10, 290e3), l = T._rate.learn("search", { status: 200, headers: new Headers() }); l.hits = [...old]; T._rate.sent = [...old];
  T._rate.learn("search", { status: 200, headers: new Headers({ "x-rate-limit-ip": "30:300:1800", "x-rate-limit-ip-state": "13:300:0" }) }); assert.ok(Math.abs(T._rate.bothLeft(now) - 57) < 0.1, String(T._rate.bothLeft(now))); assert.equal(T._rate.bothLeft(now + 299e3), 60); }
console.log("sinir ok");
// The stated search rule: full, it says so at once; as our own searches leave the five minutes, the next one goes through.
{ const real = Date.now, t0 = real(); let now = t0; Date.now = () => now; T._rate.reset(); T._rate.share = { max: 1e3, per: 1e3 };
  const l = T._rate.learn("search", { status: 200, headers: new Headers() }); l.rules = [[30, 300]]; l.hits = Array.from({ length: 28 }, (_, i) => t0 - 200e3 + i * 1000); now = t0;
  T._rate.learn("search", { status: 200, headers: new Headers({ "x-rate-limit-ip": "30:300:1800", "x-rate-limit-ip-state": "28:300:0" }) });
  await assert.rejects(T._rate.gate("search"), (e) => e.own && e.retryAt - now > 95e3 && e.retryAt - now < 105e3); now = t0 + 101e3; await T._rate.gate("search");
  Date.now = real; T._rate.share = null; }
console.log("sinir site rule ok");
// The site's six-hour rule (600 searches for everyone on the connection). A player with 59 left was told to wait 340 minutes, 28 Dec 2026.
{ const real = Date.now, t0 = real(); let now = t0; Date.now = () => now;
  const at = (hits) => { T._rate.reset(); T._rate.share = { max: 1e3, per: 1e3 }; const l = T._rate.learn("search", { status: 200, headers: new Headers() }); now = t0; l.hits = [t0 - 20 * 60e3];
    T._rate.learn("search", { status: 200, headers: new Headers({ "x-rate-limit-ip": "5:10:60,15:60:300,30:300:1800,600:21600:3600", "x-rate-limit-ip-state": `1:10:0,1:60:0,8:300:0,${hits}:21600:0` }) }); now = t0 + 11e3; return l; };
  for (const hits of [421, 541, 575, 589]) { at(hits); assert.ok(T.left().left > 0, `${hits}`); await T._rate.gate("search"); }
  for (const [hits, most] of [[590, 60], [596, 60], [598, 180], [600, 600], [640, 600]]) { at(hits); await assert.rejects(T._rate.gate("search"), (e) => { const s = (e.retryAt - now) / 1000; return e.own && s > 15 && s <= most; }, `${hits}`); now += most * 1000; await T._rate.gate("search"); }
  // Our own searches since the site's last answer count too, and a count from hours ago no longer holds anything.
  const l = at(588); l.hits.push(now, now); await assert.rejects(T._rate.gate("search")); at(600); now = t0 + 6 * 3600e3 + 1000; await T._rate.gate("search");
  // Whatever the site's count says, no pause of ours is longer than ten minutes.
  for (let h = 0; h <= 700; h += 7) { at(h); await T._rate.gate("search").catch((e) => assert.ok(e.retryAt - now <= 600e3 + 1000, `${h}: ${e.retryAt - now}`)); }
  Date.now = real; T._rate.share = null; T._rate.reset(); }
console.log("sinir six-hour rule ok");
// Others are waiting in the line: this item uses two searches at most, and all it needs when it is copied again later.
{ T._rate.reset(); sellers = 0; S = 0; r = await T.price(item(131), null, { most: 2 }); assert.deepEqual([S, r.narrow], [2, true]); await T.price(item(131), null, { most: 2 }); assert.equal(S, 2); await T.price(item(131)); assert.ok(S > 2, "not kept back by the short answer"); T._rate.reset(); }
console.log("sinir line ok");
