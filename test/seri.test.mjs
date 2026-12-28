// 40 items copied one after another: every one of them gets its price, none is thrown out, inside the trade site's rules.
import assert from "node:assert/strict"; import { line } from "../src/seri.mjs";
const T = await import("../src/trade.mjs"); T.setLang("en");
const H = (o) => new Headers(o), RULES = [[5, 10], [15, 60], [30, 300], [600, 21600]];
const real = Date.now, realSet = globalThis.setTimeout; let now = real();
// A clock that jumps to the next timer.
const timers = []; Date.now = () => now; globalThis.setTimeout = (f, ms = 0) => { timers.push({ at: now + ms, f }); timers.sort((a, b) => a.at - b.at); return 0; };
const flush = async () => { for (let i = 0; i < 40; i++) await Promise.resolve(); };
const until = async (t) => { for (;;) { await flush(); if (!timers.length || timers[0].at > t) break; const x = timers.shift(); now = Math.max(now, x.at); x.f(); } now = Math.max(now, t); await flush(); };
for (const [n, gap, by] of [[10, 2, 30], [20, 2, 90], [30, 3, 330], [40, 3, 400]]) {
  T._rate.reset(); T._rate.learn("search", { status: 200, headers: H({ "x-rate-limit-ip": "5:10:60,15:60:300,30:300:1800,600:21600:3600", "x-rate-limit-ip-state": "0:10:0,0:60:0,0:300:0,0:21600:0" }) });
  const sent = [], done = [], held = new Set(), t0 = now; let card = null, shown = 0;
  const l = line({ now: () => now, current: () => card, first: (i) => ({ weak: i.n % 3 === 0, strong: [] }),
    price: async (i) => { await T._rate.gate("search"); sent.push(now); await T._rate.gate("fetch"); now += 700; return { n: i.n }; },
    on: { wait: (x) => { held.add(x.item.n); if (x.v === card) shown++; }, done: (x, p) => { done.push([x.item.n, p.n, (now - t0) / 1000]); }, fail: (x, e) => assert.fail(e.message) } });
  for (let i = 1; i <= n; i++) { card = { i }; l.add({ n: i, text: `item ${i}` }, card); await until(t0 + i * gap * 1000); }
  await until(t0 + 900e3);
  assert.deepEqual(done.map((d) => d[0]).sort((a, b) => a - b), Array.from({ length: n }, (_, i) => i + 1), `${n}: all priced once`);
  assert.ok(done.every((d) => d[0] === d[1]) && l.waiting() === 0);
  for (const [max, p] of RULES) { const most = Math.max(...sent.map((t) => sent.filter((x) => x >= t && x < t + p * 1000).length)); assert.ok(most < max, `${n}: ${most} in ${p} s`); }
  const last = Math.max(...done.map((d) => d[2])); if (process.env.GOR) console.log(`${n} eşya, ${gap} sn arayla: ${done.filter((d) => d[2] <= 60).length} tanesi ilk 1 dakikada, hepsi ${Math.round(last)} sn; sırada bekleyen ${held.size}`);
  assert.ok(last <= by, `${n}: ${last}`);
}
// The card's own item first, then the strong ones, the weak last; the same item copied again keeps one place, with its newest card.
{ const order = []; let go; const gate = new Promise((r) => { go = r; }); let card = null;
  const l = line({ now: () => now, current: () => card, first: (i) => ({ weak: /weak/.test(i.text), strong: [] }), price: async (i) => { if (i.text === "a") await gate; return i.text; }, on: { done: (x) => { order.push([x.text, x.v.k]); } } });
  l.add({ text: "a" }, { k: 1 }); l.add({ text: "weak" }, { k: 2 }); l.add({ text: "b" }, { k: 3 }); l.add({ text: "c" }, { k: 4 }); l.add({ text: "b" }, { k: 5 }); card = { k: 6 }; l.add({ text: "last" }, card); go(); await until(now + 1000);
  assert.deepEqual(order, [["a", 1], ["last", 6], ["c", 4], ["b", 5], ["weak", 2]]); }
// One that fails doesn't stop the rest.
{ const got = []; const l = line({ now: () => now, price: async (i) => { if (i.text === "x") throw new Error("no"); return 1; }, on: { done: (x) => { got.push(x.text); }, fail: (x, e) => { got.push(`${x.text}:${e.message}`); } } }); l.add({ text: "x" }, {}); l.add({ text: "y" }, {}); await until(now + 1000); assert.deepEqual(got, ["x:no", "y"]); }
Date.now = real; globalThis.setTimeout = realSet; console.log("seri ok");
