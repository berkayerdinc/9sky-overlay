// Trade requests and the trade history, from the game's log (Client.txt):
//   @From Name: Hi, I would like to buy your <item> listed for <n> <currency> in <league> (stash tab "<tab>"; position: left x, top y)
//   @To Name: …          (the player's own whispers: outgoing requests)
//   : Name has joined the area. / : Name has left the area.
//   : Trade accepted. / : Trade cancelled.
// Other whispers (spam, chat) are ignored. A finished trade ("Trade accepted.") is booked to the
// request it belongs to: the one the player last acted on, else the newest buyer in the hideout.
// A purchase at a seller's hideout ("Hideout'a git", PoE2's asynchronous trade) and a Merchant's Tab sale
// write nothing about the deal to Client.txt (checked in a real log, 2026-12-17): only the area change into
// the seller's hideout. So a hideout visit started from the overlay opens a card with the listing, marked
// "at the seller" once the player arrives in a hideout; one click on ✓ books it.

const BUY = /^Hi, I would like to buy your (.+?) listed for ([\d.,]+) (.+?) in (.+?) \(stash tab "(.*?)"; position: left (\d+), top (\d+)\)\s*(.*)$/;
const BUY_NOPOS = /^Hi, I would like to buy your (.+?) listed for ([\d.,]+) (.+?) in ([^(.]+?)\.?\s*(.*)$/;
const BULK = /^Hi, I'd like to buy your ([\d.,]+) (.+?) for my ([\d.,]+) (.+?) in (.+?)\.\s*(.*)$/;

/** Currency word in a whisper → one key ("exalted", "divine", "chaos", …). */
export const currencyKey = (s) => String(s).toLowerCase().replace(/ orbs?$/, "").replace(/^(greater|perfect) /, "$1-").trim();

/** A whisper's text → the request it carries, or null for ordinary chat. */
export function parseRequest(text) {
  let m = text.match(BUY);
  if (m) return { item: m[1], amount: Number(m[2].replace(",", ".")), currency: currencyKey(m[3]), league: m[4], tab: m[5], left: Number(m[6]), top: Number(m[7]), note: m[8] || "" };
  m = text.match(BUY_NOPOS);
  if (m) return { item: m[1], amount: Number(m[2].replace(",", ".")), currency: currencyKey(m[3]), league: m[4].trim(), note: m[5] || "" };
  m = text.match(BULK);
  if (m) return { item: `${m[1]}× ${m[2]}`, amount: Number(m[3].replace(",", ".")), currency: currencyKey(m[4]), league: m[5], bulk: true, note: m[6] || "" };
  return null;
}

/** One log line → a trade event, or null. */
// "@From" / "@To" in every game language the client writes ("@Kimden", "@Von", …): setWords().
const re = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
let FROM = new Set(["From"]), WHISPER = /\] @(From|To) (?:<[^>]*> )?([^:]+): (.*)$/;
export function setWords(log) {
  const from = ["From", ...Object.values(log ?? {}).map((l) => l.from).filter(Boolean)], to = ["To", ...Object.values(log ?? {}).map((l) => l.to).filter(Boolean)];
  FROM = new Set(from);
  WHISPER = new RegExp(`\\] @(${[...from, ...to].map(re).join("|")}) (?:<[^>]*> )?([^:]+): (.*)$`);
}
/** The log line's own time ("2026/12/14 12:47:31", local) as an ISO time, or null. */
export const logTime = (line) => { const t = Date.parse(line.slice(0, 19).replace(/\//g, "-").replace(" ", "T")); return Number.isFinite(t) ? new Date(t).toISOString() : null; };
export function parseTradeLine(line) {
  const time = line.slice(0, 19).replace(/\//g, "-").replace(" ", "T");
  let m = line.match(WHISPER);
  if (m) { const req = parseRequest(m[3]); return { type: "whisper", dir: FROM.has(m[1]) ? "in" : "out", name: m[2].trim(), text: m[3], req, time }; }
  m = line.match(/\] : (.+?) has (joined|left) the area\.$/);
  if (m) return { type: m[2] === "joined" ? "joined" : "left", name: m[1], time };
  m = line.match(/\] : Trade (accepted|cancelled)\.$/);
  if (m) return { type: m[1] === "accepted" ? "trade-done" : "trade-cancel", time };
  return null;
}

/**
 * Open requests (incoming: people buying from you; outgoing: you buying) and the booked history.
 * store = { load(): history[], save(history) }; onChange() is called after every change.
 */
export function createTrades(store, onChange) {
  let seq = 0;
  // { id, dir, name, item, amount, currency, league, tab, left, top, at, here, last, status }
  // status: "new" (asked) → "here" (buyer in your hideout) → "done" | "cancelled"; done cards leave after a few seconds.
  const open = [];
  let history = store.load() ?? [];
  let focus = null; // the request the player last acted on (button press)
  const changed = () => onChange?.({ open: [...open], history });

  function onEvent(e, live) {
    if (!live) return; // history is booked as it happens, the log replay only restores place
    if (e.type === "area") {
      // Arriving in a hideout within 3 minutes of "Hideout'a git" (the travel itself is a click on the site): at the seller's.
      if (!/^Hideout/i.test(e.id ?? "")) return;
      let hit = false;
      for (const r of open) if (r.status === "visit" && Date.now() - r.at < 180e3) { r.status = "atseller"; r.at = Date.now(); hit = true; }
      return hit && changed();
    }
    if (e.type === "whisper" && e.req) {
      // The same buyer asking again for the same item: refresh the card instead of stacking it.
      const dup = open.find((r) => r.dir === e.dir && r.name === e.name && r.item === e.req.item);
      if (dup) Object.assign(dup, e.req, { at: Date.now() });
      else open.unshift({ id: ++seq, dir: e.dir, name: e.name, ...e.req, at: Date.now(), here: false, status: "new" });
      return changed();
    }
    if (e.type === "whisper") {
      const r = open.find((x) => x.name === e.name);
      if (r) { r.last = { dir: e.dir, text: e.text.slice(0, 160) }; changed(); }
      return;
    }
    if (e.type === "joined" || e.type === "left") {
      let hit = false;
      for (const r of open) if (r.name === e.name) { r.here = e.type === "joined"; if (r.status === "new" || r.status === "here") r.status = r.here ? "here" : "new"; hit = true; }
      return hit && changed();
    }
    if (e.type === "trade-done" || e.type === "trade-cancel") {
      const live = open.filter((x) => x.status !== "done");
      const r = (focus && live.find((x) => x.id === focus)) ?? live.find((x) => x.dir === "in" && x.here) ?? live.find((x) => Date.now() - x.at < 15 * 60e3);
      if (!r) return;
      if (e.type === "trade-done") book(r, e.time);
      else { r.status = "cancelled"; changed(); }
    }
  }
  function book(r, when) {
    if (r.status === "done") return;
    const t = (when && Number.isFinite(Date.parse(when)) ? new Date(Date.parse(when)) : new Date()).toISOString();
    history.unshift({ t, dir: r.dir === "in" ? "sold" : "bought", name: r.name, item: r.item, amount: r.amount, currency: r.currency, league: r.league ?? "" });
    history = history.slice(0, 5000);
    store.save(history);
    r.status = "done";
    changed();
    // The card stays two minutes with Teşekkür / Çıkar in front (a tester's card vanished right after the trade).
    setTimeout(() => remove(r.id), 120000);
  }
  function remove(id) { const i = open.findIndex((x) => x.id === id); if (i >= 0) open.splice(i, 1); if (focus === id) focus = null; changed(); }
  /*
   * Trades already in the game's log (before the overlay ran, or while it was closed): a whispered
   * request followed within 15 minutes by "Trade accepted." is one trade, dated by the log. Added once
   * (same time, player and item are skipped).
   */
  function backfill(events) {
    const recent = []; // requests in order: { dir, name, item, amount, currency, league, at, here, done }
    const found = [];
    for (const e of events) {
      const at = Date.parse(e.time);
      if (e.type === "whisper" && e.req) { recent.push({ dir: e.dir, name: e.name, ...e.req, at, here: false, done: false }); continue; }
      if (e.type === "joined") { for (const r of recent) if (r.name === e.name) r.here = true; continue; }
      if (e.type !== "trade-done") continue;
      const open = recent.filter((r) => !r.done && at - r.at >= 0 && at - r.at < 15 * 60e3);
      const r = open.filter((x) => x.dir === "in" && x.here).at(-1) ?? open.at(-1);
      if (!r) continue;
      r.done = true;
      found.push({ t: new Date(at).toISOString(), dir: r.dir === "in" ? "sold" : "bought", name: r.name, item: r.item, amount: r.amount, currency: r.currency, league: r.league ?? "" });
    }
    const key = (h) => `${h.t.slice(0, 16)}|${h.name}|${h.item}`;
    const have = new Set(history.map(key));
    const add = found.filter((h) => !have.has(key(h)));
    if (!add.length) return 0;
    history = [...history, ...add].sort((a, b) => b.t.localeCompare(a.t)).slice(0, 5000);
    store.save(history);
    changed();
    return add.length;
  }
  /** "Hideout'a git" on a listing (it opened on the site): its card (item, price, seller), booked by the player once bought. */
  function visit({ name, item, amount, currency, league, art }) {
    const dup = open.find((r) => r.dir === "out" && r.name === name && r.item === item && r.status !== "done");
    if (dup) { Object.assign(dup, { status: "visit", at: Date.now() }); return changed(); }
    open.unshift({ id: ++seq, dir: "out", name, item, amount, currency, league: league ?? "", art, at: Date.now(), here: false, status: "visit", via: "hideout" });
    changed();
  }
  return {
    onEvent,
    visit,
    backfill,
    open: () => [...open],
    history: () => history,
    touch: (id) => { focus = id; },
    remove,
    /** The player's own "Tamamlandı" / "İptal" on a card (when the log can't tell, e.g. a Merchant's Tab sale). */
    book: (id) => { const r = open.find((x) => x.id === id); if (r) book(r); },
    cancel: (id) => { const r = open.find((x) => x.id === id); if (r && r.status !== "done") { r.status = "cancelled"; changed(); } },
    clearHistory: () => { history = []; store.save(history); changed(); },
  };
}

/** Earnings, spending and profit per currency within the last `days` (0 = all time). */
export function summary(history, days) {
  const since = days ? Date.now() - days * 864e5 : 0;
  const by = {};
  for (const h of history) {
    if (Date.parse(h.t) < since) continue;
    const s = (by[h.currency] ??= { earned: 0, spent: 0, sold: 0, bought: 0 });
    if (h.dir === "sold") { s.earned += h.amount; s.sold++; } else { s.spent += h.amount; s.bought++; }
  }
  for (const s of Object.values(by)) s.profit = s.earned - s.spent;
  return by;
}

/** History as CSV (date, direction, player, item, amount, currency, league). */
export const toCsv = (history) => ["date,direction,player,item,amount,currency,league", ...history.map((h) => [h.t, h.dir, h.name, h.item, h.amount, h.currency, h.league].map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","))].join("\r\n");
