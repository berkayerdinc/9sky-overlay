// Price check: an item's own mods → a search on the official trade site (pathofexile.com/trade2),
// the cheapest listings fetched and converted to Divine / Exalted with poe.ninja's rates.
// Same API the trade site uses; one search + one fetch per check, within its rate limits.
import { worthOf } from "./worth.mjs";
import { playerFit, lineTiers, levelStep, uniqueRoll, uniqueVaries, guideSet, affixes, chanceTargets } from "./mods.mjs";
// Says who is asking, with this app's version (main.js setVersion).
const ua = (v) => `9SKY-Overlay/${v} (contact: hello@ninthskygames.com)`;
const BASE = "https://www.pathofexile.com/api/trade2";
const H = { "User-Agent": ua("dev"), Accept: "application/json" };
export const setVersion = (v) => { H["User-Agent"] = ua(v); };

let stats = null; // template text → { explicit, implicit, rune, local }
// The trade site writes some stats in the singular ("Has # Charm Slot", "Loads an additional bolt"), the
// game copies the plural ("Has 2 Charm Slots", "Loads 2 additional bolts"): a second key without plural s / articles.
const sing = (k) => k.replace(/\b(an?)\b/g, "#").replace(/\b(\w{3,}?)s\b/g, "$1");
let statsSing = null;
const statOf = (line) => stats?.get(tpl(line)) ?? statsSing?.get(sing(tpl(line))) ?? stats?.get(`${tpl(line)} (global)`) ?? statsSing?.get(sing(`${tpl(line)} (global)`)); // "+1 Charm Slot"
let bases = null; // every base type the trade site knows ("Withered Wand", "Topaz Ring", …)
let RAW = {}; // the trade site's own lists for the Market view: stats, items, filters, static (currency)
let league = null, wantLeague = null;
/** The league to price in (Settings): null = the current challenge league. Prices and rates are fetched again. */
export function setLeague(id) { wantLeague = id || null; league = null; rates = null; ninja = null; ninjaU = null; }
export const leagues = () => ({ current: league, chosen: wantLeague, list: RAW.leagues ?? [] });
let rates = null; // currency id → value in Divine
let ratesAt = 0;

// Lower case: the trade site's texts and the game's differ in case now and then ("Rare monster" / "Rare Monster").
const tpl = (s) => s.replace(/[+-]?\d+(?:\.\d+)?/g, "#").replace(/\s+/g, " ").trim().toLowerCase();

// Requests go through main.js's fetcher, which never sends the player's sign-in: a price check or a Market search is
// never tied to the player's account, signed in or not.
let doFetch = (url, opts) => fetch(url, opts);
export const setFetcher = (fn) => { doFetch = fn; };
// Error texts in the interface language (main.js setModLang).
let LANG = "tr";
export const setLang = (l) => { LANG = l; };
const LT = (tr, en) => (LANG === "en" ? en : tr);
/*
 * The trade site's own rate limits, read from its answers (X-Rate-Limit-Ip / -Account: "max:period:ban,…"
 * per policy). Each request waits until every rule has room, so the overlay never reaches a 429 and
 * the player never gets a temporary ban; a 429 that still happens holds that policy for Retry-After.
 */
const LIM = new Map(); // policy → { rules: [[max, periodS]], hits: [ms], until: ms, chain: Promise }
const policyOf = (url) => (/\/search\//.test(url) ? "search" : /\/fetch\//.test(url) ? "fetch" : /\/exchange\//.test(url) ? "exchange" : /\/whisper/.test(url) ? "whisper" : "data");
/*
 * In front of those rules something closes a connection for 10 minutes, without a rate-limit header. Measured 26 and 27 Dec
 * 2026: after 26 to 30 requests in 10 minutes when each came without the visitor cookie the site hands out (as they did until
 * 1.0.10); with the cookie kept (main.js tradeFetch) it stayed open well past that, and only
 * the stated rules applied. 92 requests in 10 minutes passed that way. The share below is only a ceiling over
 * the stated rules, which decide the pace (paceWait); until 1.0.11 it let through half of what they allow. After a refusal without a header it falls back for an hour to what was safe without the cookie.
 */
const MIN = 60e3, NORMAL = { max: 60, per: 12 }, CAREFUL = { max: 6, per: 1.4 }, SHARED = ["search", "fetch", "exchange", "data"];
let sent = [], refusedAt = 0; // ms of each request; the last refusal of that kind
let test = null;
const shares = () => test ?? (Date.now() - refusedAt < 60 * MIN ? CAREFUL : NORMAL);
/*
 * The site's long rule: 600 searches in 6 hours, for everyone on the connection together. Its count says how many, never how
 * old they are, so how long a full window lasts can't be worked out. Until 1.0.11 it closed at 90% and stayed closed for the
 * whole six hours: a player with 59 searches left was told to wait 340 minutes (28 Dec 2026). Now everything but the last ten
 * can be used freely; those go one at a time, minutes apart, and each answer brings the site's new count.
 */
const LONG = 3600, LAST = 10;
const capOf = (max, period) => (period >= LONG ? Math.max(1, max - LAST) : period > 60 ? Math.max(1, max - 2) : Math.max(1, max - 1));
/** Milliseconds a nearly full long window holds the next request: never more than ten minutes after the last one. */
function longWait(l, max, period, now) {
  const left = max - usedOf(l, period, now); if (left > LAST) return 0;
  const last = Math.max(l.hits.at(-1) ?? 0, l.site?.[period]?.at ?? 0);
  return Math.max(0, last + (left > 3 ? 1 : left > 0 ? 3 : 10) * MIN - now);
}
/*
 * The rule a player meets first: 30 searches in 5 minutes, half an hour closed for more. Two are left as a margin, the other
 * 28 go as fast as the one-minute rule lets them: a ritual's 20 items are priced in 72 seconds. (1.0.12 spread the last third
 * over the window, which made the same 20 take 112.) The items beyond wait in the line (seri.mjs), not in the player's way.
 */
/** When each request in the window was made: ours, and the ones the site counted beyond them, taken as spread evenly before its answer. */
function timesIn(l, period, now) {
  const p = period * 1000, ours = l.hits.filter((t) => now - t < p), st = l.site?.[period], n = st && now - st.at < p ? st.extra ?? 0 : 0;
  for (let i = 0; i < n; i++) { const t = st.at - (p * (i + 0.5)) / n; if (now - t < p) ours.push(t); }
  return ours.sort((a, b) => a - b);
}
/** Milliseconds a rule of a minute to an hour holds the next request. */
function paceWait(l, max, period, now) {
  const cap = Math.max(1, max - 2), T = timesIn(l, period, now);
  return T.length < cap ? 0 : Math.max(0, T[T.length - cap] + period * 1000 - now) + 100;
}
/** Requests of one kind within the last `period` seconds: ours, and what the site counted beyond them (a browser on the same connection). */
function usedOf(l, period, now = Date.now()) {
  if (period >= LONG) { const st = l.site?.[period], since = st && now - st.at < period * 1000 ? st : null; return since ? since.hits + l.hits.filter((t) => t > since.at).length : l.hits.filter((t) => now - t < period * 1000).length; }
  const ours = l.hits.filter((t) => now - t < period * 1000).length, st = l.site?.[period];
  return ours + (st && now - st.at < period * 1000 ? st.extra ?? 0 : 0); // ours leave the count one by one as they age
}
/** Requests the shared count lets through right now (a fraction while one is filling up). */
function bothLeft(now = Date.now()) {
  const { max, per } = shares();
  let have = max, at = 0;
  for (const t of sent) { have = Math.min(max, have + ((t - at) / MIN) * per) - 1; at = t; }
  have = Math.min(max, have + ((now - at) / MIN) * per);
  // What the site counted beyond ours: a browser on the same connection. It fills up again at the same rate.
  const others = SHARED.reduce((a, k) => { const st = LIM.get(k)?.site?.[300]; return a + (st && now - st.at < 5 * MIN ? Math.max(0, Math.min(max, st.extra ?? 0) - ((now - st.at) / MIN) * per) : 0); }, 0);
  return Math.max(0, have - others);
}
/** Milliseconds until the shared count lets this kind through (0 = now). A search leaves room for its listings. */
function bothWait(p, now = Date.now()) {
  if (!SHARED.includes(p)) return 0;
  const need = (p === "search" ? 2 : 1) - 1e-6;
  let ms = 0;
  while (bothLeft(now + ms) < need && ms < 10 * MIN) ms += 1000;
  const l = LIM.get(p);
  return Math.max(ms, ...(l?.rules ?? []).filter(([, period]) => period > 60 && period < LONG).map(([max, period]) => paceWait(l, max, period, now)));
}
/** Items that can be priced right now without a pause (one search and one page of listings each). */
export const left = () => {
  const l = LIM.get("search"), now = Date.now(), free = l ? l.rules.filter(([, period]) => period > 60).map(([max, period]) => capOf(max, period) - (period >= LONG ? usedOf(l, period, now) : timesIn(l, period, now).length)) : [];
  return { left: l?.until > now ? 0 : Math.max(0, Math.min(Math.floor(bothLeft() / 2 + 1e-6), ...free)) };
};
async function gate(p) {
  const l = LIM.get(p) ?? { rules: [[5, 10]], hits: [], until: 0, chain: Promise.resolve() };
  LIM.set(p, l);
  // A ban longer than a few seconds (the site's 30-minute one) isn't waited out: the caller gets the time
  // left at once and the Market shows a countdown.
  if (l.until - Date.now() > 15000) throw limitError(Math.ceil((l.until - Date.now()) / 1000));
  const turn = l.chain.then(async () => {
    for (;;) {
      const now = Date.now();
      l.hits = l.hits.filter((t) => now - t < 3600e3);
      let ms = Math.max(0, l.until - now);
      for (const [max, period] of l.rules) {
        if (period >= LONG) { ms = Math.max(ms, longWait(l, max, period, now)); continue; }
        if (period > 60) { ms = Math.max(ms, paceWait(l, max, period, now)); continue; }
        const inWin = l.hits.filter((t) => now - t < period * 1000);
        // Ours leave the count as they age; what the site counted beyond them (a browser on the same connection) stays for the
        // period. Until 1.0.10 the site's last number stood still, so a full window held the next search far too long.
        const used = usedOf(l, period, now);
        // A margin under the stated limits: short windows stop one early, longer ones at 90%.
        const cap = capOf(max, period);
        if (used >= cap) ms = Math.max(ms, (inWin.length ? period * 1000 - (now - inWin[0]) : Math.min(period * 1000, 10000)) + 100);
      }
      // A pause of our own over 15 s is said at once: the card counts down and prices the item by itself.
      const both = bothWait(p, now);
      ms = Math.max(ms, both);
      if (ms > 15000) throw limitError(Math.ceil(ms / 1000), true);
      if (!ms) break;
      await wait(Math.min(ms, 30000));
    }
    l.hits.push(Date.now());
    if (SHARED.includes(p)) { sent = sent.filter((t) => Date.now() - t < 10 * MIN).concat(Date.now()); keepBans?.("trade-sent", { sent, refusedAt }); }
  });
  l.chain = turn.catch(() => {});
  return turn;
}
function learn(p, r) {
  const l = LIM.get(p);
  if (!l) return;
  const rules = [];
  for (const h of ["x-rate-limit-ip", "x-rate-limit-account"]) for (const part of String(r.headers.get(h) ?? "").split(",")) { const [max, period] = part.split(":").map(Number); if (max && period) rules.push([max, period]); }
  if (rules.length) l.rules = rules;
  // The site's own count (X-Rate-Limit-*-State "hits:period:banSeconds"): requests from the player's
  // browser on the same IP or account count too, so ours is raised to the site's and never runs into a 429.
  // Kept per rule (its period): the 6-hour count must not count as requests made in the last 10 seconds.
  const now = Date.now();
  l.site ??= {};
  for (const h of ["x-rate-limit-ip-state", "x-rate-limit-account-state"]) for (const part of String(r.headers.get(h) ?? "").split(",")) {
    const [hits, period, ban] = part.split(":").map(Number);
    if (ban > 0) l.until = Math.max(l.until, now + ban * 1000);
    if (!period) continue;
    if ((l.site[period]?.hits ?? -1) <= hits || now - (l.site[period]?.at ?? 0) > 1000) l.site[period] = { hits, at: now, extra: Math.max(0, hits - l.hits.filter((t) => now - t < period * 1000).length) };
  }
  if (r.status === 429) {
    l.until = Date.now() + (Number(r.headers.get("retry-after")) || 60) * 1000;
    // Refused by the shared count (no rate-limit header): it closes every kind of request, not only this one.
    if (!r.headers.get("x-rate-limit-ip") && SHARED.includes(p)) {
      refusedAt = Date.now(); keepBans?.("trade-sent", { sent, refusedAt });
      for (const k of SHARED) { if (!LIM.has(k)) LIM.set(k, { rules: [[5, 10]], hits: [], until: 0, chain: Promise.resolve() }); LIM.get(k).until = Math.max(LIM.get(k).until, l.until); }
    }
    keepBans?.("trade-bans", limits());
  }
}
export const _rate = { gate, bothLeft, bothWait, reset() { LIM.clear(); sent = []; refusedAt = 0; }, set sent(v) { sent = v; }, set share(v) { test = v; }, learn: (p, r) => { if (!LIM.has(p)) LIM.set(p, { rules: [[5, 10]], hits: [], until: 0, chain: Promise.resolve() }); learn(p, r); return LIM.get(p); } }; // tests
// Bans survive a restart, so reopening the overlay shows the countdown instead of asking again.
let keepBans = null;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** own: our short pause before the site refuses; without it, the site itself refused. */
function limitError(sec, own = false) {
  const e = new Error(own
    ? LT(`Path of Exile'ın resmi trade sitesi seni 10 dakika engellemesin diye kısa bir ara: ${sec} sn sonra tekrar dene.`, `A short pause so Path of Exile's official trade site doesn't block you for 10 minutes: try again in ${sec} s.`)
    : LT(`Path of Exile'ın resmi trade sitesi bu bağlantıdan gelen aramaları geçici olarak engelledi; ${sec} sn sonra tekrar dene.`, `Path of Exile's official trade site is refusing searches from this connection for now; try again in ${sec} s.`));
  e.own = own;
  e.retryAt = Date.now() + sec * 1000;
  return e;
}
/** How much of the site's search allowance is left right now (0–1), by its tightest rule and with our margin. */
export function room() {
  const l = LIM.get("search"), now = Date.now();
  const both = Math.min(1, bothLeft() / shares().max);
  if (!l) return both;
  if (l.until > now) return 0;
  return Math.max(0, Math.min(both, ...l.rules.filter(([, period]) => period >= 60).map(([max, period]) => {
    const cap = capOf(max, period);
    return (cap - usedOf(l, period, now)) / cap;
  })));
}
/** When each kind of trade request is free again (ms timestamps; 0 = now). */
export const limits = () => Object.fromEntries([...LIM].map(([k, l]) => [k, l.until > Date.now() ? l.until : 0]));

/*
 * Every trade request gives up after 20 s: a request the site never answers (a dropped connection, its
 * browser check) used to leave the Market on "Searching…" forever. Network failures and timeouts become
 * a plain message with the reason, instead of "fetch failed" or nothing at all.
 */
const TIMEOUT = 20000;
async function send(url, opts) {
  try {
    return await doFetch(url, { ...opts, signal: opts.signal ?? AbortSignal.timeout(TIMEOUT) });
  } catch (e) {
    const timeout = e?.name === "TimeoutError" || e?.name === "AbortError";
    const why = timeout ? "" : String(e?.cause?.code ?? e?.code ?? e?.message ?? e).slice(0, 80);
    throw Object.assign(
      new Error(timeout
        ? LT(`Trade sitesi ${TIMEOUT / 1000} sn içinde yanıt vermedi (zaman aşımı). Tekrar dene; sürerse site bakımda olabilir.`, `The trade site didn't answer within ${TIMEOUT / 1000} s (timeout). Try again; if it keeps happening the site may be down.`)
        : LT(`Trade sitesine bağlanılamadı (${why}). İnternet bağlantını kontrol edip tekrar dene.`, `Couldn't reach the trade site (${why}). Check your connection and try again.`)),
      { network: true, timeout },
    );
  }
}
async function json(url, opts = {}) {
  const ggg = url.startsWith("https://www.pathofexile.com/");
  const p = policyOf(url);
  if (ggg) await gate(p);
  const r = await send(url, { ...opts, headers: { ...H, ...(opts.headers ?? {}) } });
  if (ggg) learn(p, r);
  if (r.status === 429) throw limitError(Number(r.headers.get("retry-after")) || 60);
  if (!r.ok) {
    // The site says why (e.g. "Unknown item base type"); keep its message and code instead of the bare status.
    let why = null, code = null;
    try { const b = await r.json(); why = b?.error?.message ?? null; code = b?.error?.code ?? null; } catch {}
    const e = new Error(LT(`Trade sitesi hata verdi (${r.status}${why ? `: ${why}` : ""}).`, `The trade site returned an error (${r.status}${why ? `: ${why}` : ""}).`));
    e.status = r.status; e.code = code; e.reason = why;
    throw e;
  }
  return r.json();
}

/*
 * The site's static lists (stats, bases, filters, leagues): fresh when the cache is over 3 days old, but
 * when the site is down (maintenance, a Cloudflare check) the old copy is used, however old: otherwise
 * every price failed, poe.ninja ones too.
 */
// After one failed refresh the site counts as down for a minute: the other lists use their copies at once
// instead of each trying (and waiting on the request limit) in turn.
let siteDownUntil = 0;
let bundled = () => null; // the lists as they were when this version was built (main.js setLists)
export const setLists = (fn) => { bundled = fn; };
async function cachedData(cacheGet, cacheSet, key, url, maxAge = 14 * 864e5) {
  // The app carries the lists: a fresh install spent five uncounted requests on them before its first price (until 1.0.10).
  const cached = [cacheGet(key), bundled(key)].filter((x) => x?.data).sort((a, b) => b.at - a.at)[0];
  if (cached && (Date.now() - cached.at < maxAge || Date.now() < siteDownUntil)) return cached.data;
  try {
    const data = (await json(url)).result;
    cacheSet(key, { at: Date.now(), data });
    return data;
  } catch (e) {
    if (!cached?.data) throw e;
    siteDownUntil = Date.now() + 60e3;
    return cached.data;
  }
}
export async function init(cacheGet, cacheSet) {
  if (!keepBans) {
    keepBans = cacheSet;
    for (const [p, until] of Object.entries(cacheGet("trade-bans") ?? {})) if (until > Date.now()) LIM.set(p, { rules: [[5, 10]], hits: [], until, chain: Promise.resolve() });
    const kept = cacheGet("trade-sent") ?? {};
    sent = (kept.sent ?? []).filter((t) => t <= Date.now()).concat(sent); refusedAt = Math.min(kept.refusedAt ?? 0, Date.now());
  }
  if (!stats) {
    const data = await cachedData(cacheGet, cacheSet, "trade-stats", `${BASE}/data/stats`);
    RAW.stats = data;
    stats = new Map();
    for (const g of data) for (const e of g.entries) {
      const local = / \(Local\)$/.test(e.text);
      const key = tpl(e.text.replace(/ \(Local\)$/, ""));
      const kind = e.id.split(".")[0];
      const cur = stats.get(key) ?? {};
      if (local) cur[`${kind}Local`] ??= e.id; else cur[kind] ??= e.id;
      // The same text under several ids (52 of them: Spirit, Critical Hit Chance, all Attributes, more Spell
      // Damage…): a listing carries only one of them, so all are searched (Exiled Exchange 2 does the same).
      const all = `${kind}${local ? "Local" : ""}All`;
      (cur[all] ??= []).includes(e.id) || cur[all].push(e.id);
      stats.set(key, cur);
    }
    statsSing = new Map();
    for (const [k, v] of stats) if (!statsSing.has(sing(k))) statsSing.set(sing(k), v);
  }
  if (!bases) {
    const data = await cachedData(cacheGet, cacheSet, "trade-items", `${BASE}/data/items`);
    bases = new Set(data.flatMap((g) => g.entries).filter((e) => !e.name && e.type).map((e) => e.type));
    RAW.items = data;
  }
  for (const k of ["filters", "static"]) {
    if (RAW[k]) continue;
    RAW[k] = await cachedData(cacheGet, cacheSet, `trade-${k}`, `${BASE}/data/${k}`);
  }
  if (!league) {
    const l = (await cachedData(cacheGet, cacheSet, "trade-leagues", `${BASE}/data/leagues`, 3 * 864e5)).filter((x) => x.realm === "poe2").map((x) => x.id);
    RAW.leagues = l;
    league = (wantLeague && l.includes(wantLeague) ? wantLeague : null) ?? l.find((x) => !/^(Standard|Hardcore|HC |SSF|Solo)/i.test(x)) ?? "Standard";
  }
  if (!rates || Date.now() - ratesAt > 15 * 60e3) {
    try {
      const d = await json(`https://poe.ninja/poe2/api/economy/exchange/current/overview?league=${encodeURIComponent(league)}&type=Currency`);
      rates = Object.fromEntries(d.lines.map((l) => [l.id, l.primaryValue]));
      rates.divine = 1;
      ratesAt = Date.now();
    } catch { rates ??= { divine: 1 }; }
  }
  return league;
}

const LOCAL_CLASSES = /Wands|Staves|Staff|Sceptres|Bows|Crossbows|Quarterstaves|Spears|Maces|Swords|Axes|Daggers|Claws|Flails|Talismans|Body Armours|Helmets|Gloves|Boots|Shields|Bucklers|Foci|Focus/i;

/**
 * The item's real base type. A magic item's name wraps it in affixes ("Glowing Withered Wand of the
 * Apprentice" → "Withered Wand"), a quality one may start with "Superior": the longest known base
 * type inside the name.
 */
export function baseOf(item) {
  const b = String(item.base ?? "").replace(/^Superior /, "");
  if (!bases || bases.has(b)) return b;
  let best = "";
  for (const t of bases) if (t.length > best.length && b.includes(t)) best = t;
  return best || b;
}

/* ---------- the search model: what the Market view's filter panel shows ----------
 * { status, name, type, term, sort,
 *   stats: [{ type: "and"|"not"|"if"|"count"|"weight"|"weight2", on, min, max, rows: [{ id, text, min, max, weight, on }] }],
 *   filters: { <group>: { <filter>: { on, option } | { on, min, max } } } }
 * toQuery() turns it into the trade site's query; the overlay and "open on the site" send the same one.
 */
const n2 = (x) => (x === "" || x == null || Number.isNaN(Number(x)) ? undefined : Number(x));
export function toQuery(m) {
  const query = { status: { option: m.status || "securable" } };
  // A legacy unique shares its name with the current one: the site tells them apart with a discriminator.
  if (m.name) query.name = m.disc ? { option: m.name, discriminator: m.disc } : m.name;
  if (m.type) query.type = m.disc ? { option: m.type, discriminator: m.disc } : m.type;
  if (m.term) query.term = m.term;
  const extra = [];
  query.stats = (m.stats ?? []).filter((g) => g.rows?.length || g.type !== "and").map((g) => {
    const one = (r, id) => {
      const v = {}; if (n2(r.min) != null) v.min = n2(r.min); if (n2(r.max) != null) v.max = n2(r.max); if (n2(r.weight) != null) v.weight = n2(r.weight); if (r.option != null) v.option = r.option;
      return { id, ...(Object.keys(v).length ? { value: v } : {}), ...(r.on === false ? { disabled: true } : {}) };
    };
    // A line with several ids: in an "and" group its own "any of them" group; in a count group each id
    // joins the count (a listing has only one of them, so the count stays right).
    const out = { type: g.type || "and", filters: (g.rows ?? []).filter((r) => r.id).flatMap((r) => {
      if (!(r.ids?.length > 1)) return [one(r, r.id)];
      if ((g.type || "and") === "and") { extra.push({ type: "count", value: { min: 1 }, filters: r.ids.map((id) => one(r, id)), ...(r.on === false ? { disabled: true } : {}) }); return []; }
      return r.ids.map((id) => one(r, id));
    }) };
    if (g.type === "count" || g.type === "weight" || g.type === "weight2") { const v = {}; if (n2(g.min) != null) v.min = n2(g.min); if (n2(g.max) != null) v.max = n2(g.max); out.value = v; }
    if (g.on === false) out.disabled = true;
    return out;
  });
  query.stats.push(...extra);
  if (!query.stats.length) query.stats = [{ type: "and", filters: [] }];
  const filters = {};
  for (const [grp, fl] of Object.entries(m.filters ?? {})) {
    const o = {};
    for (const [id, f] of Object.entries(fl ?? {})) {
      if (!f || f.on === false) continue;
      // "any" is a real choice (Sale Type: Any includes unpriced listings: 399 vs 391 for Test of Time Barya), sent as the site sends it.
      if (f.option != null && f.option !== "") o[id] = { option: f.option };
      else if (f.input != null && f.input !== "") o[id] = f.input;
      const v = {}; if (n2(f.min) != null) v.min = n2(f.min); if (n2(f.max) != null) v.max = n2(f.max);
      if (Object.keys(v).length) o[id] = { ...(o[id] ?? {}), ...v };
    }
    if (Object.keys(o).length) filters[grp] = { filters: o };
  }
  // The online status lives in status_filters on the site's form, in query.status in the API.
  if (filters.status_filters) { query.status = { option: filters.status_filters.filters.status?.option ?? query.status.option }; delete filters.status_filters; }
  if (Object.keys(filters).length) query.filters = filters;
  return { query, sort: m.sort ?? { price: "asc" } };
}
export const siteUrl = (body, id) => `https://www.pathofexile.com/trade2/search/poe2/${encodeURIComponent(league ?? "Standard")}${id ? `/${id}` : `?q=${encodeURIComponent(JSON.stringify(body))}`}`;

// Item level the trade site stops caring about, per class (EE2's caps): wands and staves 81, jewels none, others 82.
const ilvlCap = (cls) => (/Jewel|Waystone|Tablet/i.test(cls) ? null : /Wand|Sta(ff|ves)/i.test(cls) ? 81 : 82);
/** Weapon and armour numbers from the copied text: DPS (physical, elemental), armour, evasion, energy shield, spirit. */
export function propsOf(item) {
  const t = String(item.text ?? "");
  const range = (re) => { const m = t.match(re); if (!m) return 0; return m[1].split(",").map((r) => r.trim().match(/(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)/)).filter(Boolean).reduce((a, x) => a + (Number(x[1]) + Number(x[2])) / 2, 0); };
  const num = (re) => { const m = t.match(re); return m ? Number(m[1]) : null; };
  const aps = num(/^Attacks per Second: (\d+(?:\.\d+)?)/m);
  const phys = range(/^Physical Damage: (.+)$/m);
  const ele = range(/^Elemental Damage: (.+)$/m) + range(/^Fire Damage: (.+)$/m) + range(/^Cold Damage: (.+)$/m) + range(/^Lightning Damage: (.+)$/m);
  const chaos = range(/^Chaos Damage: (.+)$/m);
  const out = {};
  if (aps) { out.pdps = Math.round(phys * aps * 10) / 10; out.edps = Math.round(ele * aps * 10) / 10; out.dps = Math.round((phys + ele + chaos) * aps * 10) / 10; out.aps = aps; }
  for (const [k, re] of [["ar", /^Armour: (\d+)/m], ["ev", /^Evasion Rating: (\d+)/m], ["es", /^Energy Shield: (\d+)/m], ["spirit", /^Spirit: (\d+)/m], ["block", /^Block chance: (\d+)/m], ["crit", /^Critical Hit Chance: (\d+(?:\.\d+)?)/m]]) { const v = num(re); if (v != null) out[k] = v; }
  out.quality = num(/^Quality: \+?(\d+)/m);
  /*
   * The trade site indexes weapon DPS and armour numbers at 20% quality (as Exiled Exchange 2 notes), so a
   * 0% copy searched by its own numbers matched weaker items. Quality adds to the item's local "increased"
   * lines: shown = (base + flat) × (1 + (inc + q) / 100), so at 20% it is shown × (1 + (inc + 20)/100) / (1 + (inc + q)/100).
   * Weapons since 1.0: quality multiplies the damage on its own (an Alpha Talisman, base 71-107, +49-76, 182% increased, 20%
   * quality shows 406-619 = 120-183 × 2.82 × 1.2), so there it is shown × 1.2 / (1 + q/100).
   * A corrupted item can't take quality any more: its own numbers stay.
   */
  const q = out.quality ?? 0;
  // The numbers as the item is now (the Ctrl+C window shows both); the ones below may become 20% quality numbers.
  if (out.dps) { out.dpsNow = out.dps; out.pdpsNow = out.pdps; out.edpsNow = out.edps; }
  if (q < 20 && !item.corrupted) {
    const at20 = (v, i) => Math.round(v * (1 + (i + 20) / 100) / (1 + (i + q) / 100) * 10) / 10;
    if (out.pdps) { out.pdps = Math.round(out.pdps * 1.2 / (1 + q / 100) * 10) / 10; out.dps = Math.round((out.pdps + out.edps + (aps ? chaos * aps : 0)) * 10) / 10; out.q20 = true; }
    // Local defence lines ("40% increased Armour and Evasion") count for each defence they name.
    const DEF = { ar: /Armour/, ev: /Evasion/, es: /Energy Shield/ };
    for (const k of ["ar", "ev", "es"]) if (out[k]) {
      const i = (item.mods ?? []).filter((l) => /^\d+% increased (Armour|Evasion|Energy Shield)/.test(l) && DEF[k].test(l)).reduce((a, l) => a + Number(l.match(/^(\d+)/)[1]), 0);
      out[k] = Math.round(at20(out[k], i)); out.q20 = true;
    }
  }
  out.sockets = (t.match(/^Sockets: (.+)$/m)?.[1].match(/S/g) ?? []).length || null;
  out.gemLevel = num(/^Level: (\d+)/m);
  out.mapTier = num(/^Waystone Tier: (\d+)/m) ?? (/Waystone/i.test(item.itemClass ?? "") ? Number((String(item.base ?? item.name ?? "").match(/\(Tier (\d+)\)/) ?? [])[1]) || null : null);
  // A waystone's own numbers (written as properties, "Pack Size: +34%"): the trade site's map filters.
  out.map = {};
  for (const [k, re] of Object.entries(MAP_PROPS)) { const v = num(re); if (v != null) out.map[k] = v; }
  return out;
}
const MAP_PROPS = { map_revives: /^Revives Available: (\d+)/m, map_packsize: /^(?:Monster )?Pack Size: \+?(\d+)%/m, map_rare_monsters: /^(?:Rare Monsters|Monster Rarity): \+?(\d+)%/m,
  map_magic_monsters: /^(?:Magic Monsters|Monster Effectiveness): \+?(\d+)%/m, map_iir: /^(?:Map )?Item Rarity: \+?(\d+)%/m, map_bonus: /^Waystone Drop Chance: \+?(\d+)%/m };
const MAP_PROP_LINE = /^(Revives Available|(Monster )?Pack Size|Rare Monsters|Magic Monsters|Monster Rarity|Monster Effectiveness|(Map )?Item Rarity|Waystone Drop Chance|Gold Found):/;

/**
 * A copied item → the search model for "this same item", the way PoE Overlay II / Exiled Exchange 2 do
 * it, with every mod ticked (the player unticks to widen): the base type (never the magic name), the
 * unique's name, unidentified items by base + item level, the granted skill's level, "reduced" lines
 * through their "increased" stat, corrupted / mirrored as they are, weapon DPS and defences shown
 * (unticked). Nothing is loosened behind the player's back: no match is "0 listings".
 */
const RANGE = /\d to \d/; // "Adds 3 to 5": one roll; "35% chance to fire 2 additional" is not
export function itemModel(item, { band = 0.1 } = {}) {
  const unique = /^Unique$/i.test(item.rarity), unid = !!item.unidentified, base = baseOf(item);
  const local = LOCAL_CLASSES.test(item.itemClass ?? "");
  // Small whole numbers (+2 to Level of …) are searched as they are; a 10% band would make them 1.
  // Negative rolls (Ventor's Gamble's "-22% to Fire Resistance") keep their sign: "at least as good" is -22 or more, widened to -25.
  const lo = (x) => (x < 0 ? (Number.isInteger(x) ? Math.floor(x * (1 + band)) : Math.floor(x * (1 + band) * 10) / 10) : Number.isInteger(x) ? (x <= 5 ? x : Math.floor(x * (1 - band))) : Math.floor(x * (1 - band) * 10) / 10);
  const rows = [], missing = [];
  // A stat the game writes on two or three lines ("… when you kill an" / "enemy affected by …") is one stat on the site.
  // A flask's or charm's own numbers are no mods; counted as unread ones they made its price "low confidence".
  const mods = (item.mods ?? []).map(String).filter((l) => !/^(Recovers [\d.]+ (Life|Mana) over|Consumes \d+ of|Currently has \d+ Charge|Lasts [\d.]+ Second)/.test(l)), bare = (l) => l.replace(/ \([a-z ]+\)$/, "").trim();
  for (let i = 0; i < mods.length - 1; i++) {
    if (statOf(bare(mods[i]))) continue;
    for (const n of [3, 2]) {
      const part = mods.slice(i, i + n); if (part.length < n || part.some((l) => /uses? remaining/.test(l)) || !statOf(part.map(bare).join(" "))) continue;
      mods.splice(i, n, part.map(bare).join(" ") + (part[0].match(/ \([a-z ]+\)$/)?.[0] ?? "")); break;
    }
  }
  for (const raw of mods) {
    const m = String(raw).match(/^(.*?)(?: \((implicit|rune|added rune|crafted|enchant|fractured|desecrated|augmented)\))?$/);
    const line = m[1].trim(), tag = m[2] === "augmented" ? null : m[2] === "added rune" ? "rune" : m[2];
    const gs = line.match(/^Grants Skill: Level (\d+) (.+)$/);
    if (gs) { const e = stats?.get(tpl(`Grants Skill: Level # ${gs[2]}`)); if (e?.skill) rows.push({ id: e.skill, text: line, min: Number(gs[1]), on: true }); continue; }
    // The site names a few stats by the item they sit on: "38% increased Duration" is "… (Charm)" there.
    const own = /Charm/i.test(item.itemClass ?? "") ? "charm" : /Flask/i.test(item.itemClass ?? "") ? "flask" : /Jewel/i.test(item.itemClass ?? "") ? "jewel" : null;
    let e = (own && stats?.get(`${tpl(line)} (${own})`)) || statOf(line), neg = false;
    if (!e && /\b(reduced|less)\b/.test(line)) { e = statOf(line.replace(/\breduced\b/, "increased").replace(/\bless\b/, "more")); neg = !!e; }
    if (!e && /\bincreased\b/.test(line)) { e = statOf(line.replace(/\bincreased\b/, "reduced")); neg = !!e; }
    const kind = tag ?? "explicit";
    const id = e && ((local && e[`${kind}Local`]) || e[kind] || (/fractured|desecrated|crafted/.test(kind) ? (local && e.explicitLocal) || e.explicit : null));
    const uses = !id && line.match(/^(\d+) uses? remaining$/); // tablets
    if (uses) { rows.push({ id: "pseudo.pseudo_number_of_uses_remaining", text: line, line, kind: "uses", on: true, min: Number(uses[1]), v: Number(uses[1]), why: LT2("kalan kullanım: tabletin fiyatını belirler", "uses left: sets a tablet's price") }); continue; }
    if (!id) { if (/\d/.test(line) && !/^(Unidentified( \(Tier \d+\))?|Corrupted|Mirrored)$/.test(line)) missing.push(line); continue; }
    const nums = (line.match(/(?<![\w.])[-+]?\d+(?:\.\d+)?/g) ?? []).map(Number);
    const v = nums.length === 2 && RANGE.test(line) ? (nums[0] + nums[1]) / 2 : nums[0];
    const row = { id, text: tag ? `${line} (${tag})` : line, on: !unique && kind !== "rune", line, kind, local: !!(local && e[`${kind}Local`]) };
    const alts = Object.entries(e).find(([k, v]) => k.endsWith("All") && Array.isArray(v) && v.includes(id))?.[1];
    if (alts?.length > 1) row.ids = alts;
    if (v != null) { if (neg) row.max = -lo(v); else row.min = lo(v); row.v = neg ? -v : v; } // v: the roll itself, for "comparable rolls"
    rows.push(row);
  }
  // The same stat from a prefix and a suffix (18% + 18% Rarity) is one number on the site: asked for apart, each half matched
  // items with only one of them, and a helmet with 36% Rarity read as a Regal.
  if (!unique) for (let i = rows.length - 1; i > 0; i--) {
    const r = rows[i], first = rows.find((x) => x.id === r.id && x !== r); if (!first || r.v == null || first.v == null || r.min == null || first.min == null || /uses/.test(r.kind ?? "")) continue;
    first.v += r.v; first.min = lo(first.v); first.sum = (first.sum ?? 1) + (r.sum ?? 1); first.text = first.text.replace(/[+-]?\d+(?:\.\d+)?/, (x) => `${x.startsWith("+") ? "+" : ""}${Math.round(first.v * 10) / 10}`); rows.splice(i, 1);
  }
  const P = propsOf(item);
  const f = { type_filters: {}, equipment_filters: {}, misc_filters: {}, trade_filters: {}, status_filters: { status: { on: true, option: "securable" } } };
  const model = { status: "securable", stats: [{ type: "and", on: true, rows }], filters: f, sort: { price: "asc" }, missing };
  // A foil unique sells for many times the plain one: searched as "Unique (Foil)". The game copies a
  // foil with a "Foil Unique (<variant>)" line (as Path of Building reads it); a rarity line saying
  // Foil is taken too.
  const foil = unique && (/^Foil Unique\b/m.test(item.text ?? "") || /foil/i.test(item.rarity ?? ""));
  if (unique) {
    model.type = base;
    if (item.name) model.name = item.name;
    else if (unid) { const c = (RAW.items ?? []).flatMap((g) => g.entries).filter((x) => x.name && x.type === base && x.flags?.unique); if (c.length === 1) model.name = c[0].name; model.candidates = c.map((x) => x.name); }
    if (unid) f.misc_filters.identified = { on: true, option: "false" };
    f.type_filters.rarity = { on: true, option: foil ? "uniquefoil" : "unique" };
    model.foil = foil;
    // Every roll ticked, as on a rare: "Markette ara" on a well-rolled unique showed 10,000 copies of it,
    // cheapest (worst rolled) first. Untick to widen. Rune lines stay off.
    rows.forEach((r) => { if (!/\(rune\)$/.test(r.text)) r.on = true; });
  } else {
    if (base) model.type = base;
    f.type_filters.rarity = { on: true, option: /^Normal$/i.test(item.rarity) ? "normal" : "nonunique" };
    const cap = ilvlCap(item.itemClass ?? "");
    if (item.itemLevel && cap) f.type_filters.ilvl = { on: unid, min: Math.min(item.itemLevel, cap) };
    // A magic or normal item is a base to craft on: what it can still roll goes by its item level, and so does its price.
    const step = !unid && /^(Magic|Normal)$/i.test(item.rarity) && item.itemLevel && CRAFTED.test(CATEGORY[item.itemClass] ?? "") ? levelStep(item.itemClass, item.itemLevel) : 0;
    if (step >= 60 && f.type_filters.ilvl) f.type_filters.ilvl = { on: true, min: Math.min(step, cap) };
    if (unid) f.misc_filters.identified = { on: true, option: "false" };
  }
  // "Unidentified (Tier 4)": the tier its hidden mods were rolled at sets an unidentified item's price.
  if (unid && item.unidTier) f.misc_filters.unidentified_tier = { on: true, min: item.unidTier, max: item.unidTier };
  if (P.quality != null) f.type_filters.quality = { on: false, min: P.quality };
  if (!/Gem/i.test(item.itemClass ?? "")) f.misc_filters.corrupted = { on: true, option: item.corrupted ? "true" : "false" };
  if (/^Mirrored$/m.test(item.text ?? "")) f.misc_filters.mirrored = { on: true, option: "true" };
  // States that change a unique's price as much as its rolls: the same state as the copied item.
  if (/^Twice Corrupted$/m.test(item.text ?? "")) f.misc_filters.twice_corrupted = { on: true, option: "true" };
  if (/^Sanctified$/m.test(item.text ?? "")) f.misc_filters.sanctified = { on: true, option: "true" };
  if (/^(Cultivated|Mutated)\b/m.test(item.text ?? "") && unique) f.misc_filters.mutated = { on: true, option: "true" };
  if (/Gem/i.test(item.itemClass ?? "") && P.gemLevel) f.misc_filters.gem_level = { on: true, min: P.gemLevel };
  if (P.mapTier) {
    // A waystone sells for its tier and its numbers (pack size, rarity, drop chance…), not its single mods,
    // which are mostly drawbacks: the numbers are searched at 90%, the mods stay unticked (Exiled Exchange 2's rule).
    f.map_filters = { map_tier: { on: true, min: P.mapTier, max: P.mapTier } };
    // Measured on the live site (T14): tier + pack size + drop chance leaves hundreds of listings, adding
    // revives or rare monsters leaves a handful, so those two are shown unticked.
    for (const [k, v] of Object.entries(P.map ?? {})) f.map_filters[k] = { on: ["map_packsize", "map_bonus", "map_iir"].includes(k), min: k === "map_revives" ? v : Math.floor(v * 0.9) };
    f.type_filters.category = { on: true, option: "map" }; delete model.type;
    for (const r of rows) { r.on = false; r.why = LT2("harita mod'u: fiyatı üstteki sayılar belirler", "map mod: the numbers above set the price"); }
    for (let i = missing.length - 1; i >= 0; i--) if (MAP_PROP_LINE.test(missing[i])) missing.splice(i, 1); // read above, not mods
  }
  for (const k of ["dps", "pdps", "edps", "ar", "ev", "es", "spirit"]) if (P[k]) f.equipment_filters[k] = { on: false, min: Math.floor(P[k] * (1 - band)) };
  if (P.sockets) f.equipment_filters.rune_sockets = { on: false, min: P.sockets };
  model.title = item.name || base || item.base;
  smartSelect(item, model, P);
  return model;
}

/*
 * Which filters a search really needs, each with its reason (row.why), so the first Ctrl+C price is the
 * useful one and the player sees why. Built on Exiled Exchange 2's rules (its source, read 2026-12-16)
 * and on what it parses but doesn't use:
 *  - totals instead of single lines: elemental and chaos resistance, life, movement speed (pseudo stats;
 *    "all elemental" counts ×3, dual ×2), the absorbed lines leave the list
 *  - weapons by DPS (elemental at 15%+ of the total, physical at 67%+ for physical weapon classes);
 *    local damage / speed / crit lines leave the list; armour by its defence numbers
 *  - every other mod by tier against the best tier the item level allows (T1–T2 of what this ilvl can
 *    roll are searched, lower ones are not, so they can't narrow the search); single-tier jewel mods by
 *    roll quality; skill levels always
 *  - mods that together serve one of 9SKY's guide builds (a "set": mace + melee + warcry → Sunder Titan)
 *    are searched even when their tiers alone wouldn't be
 *  - rares by item category, not base type; uniques: fixed lines off, rolls compared within their range
 */
const RES = /^([+-]?\d+)% to (Fire|Cold|Lightning|Chaos) Resistance$/i, RES_ALL = /^([+-]?\d+)% to all Elemental Resistances$/i, RES_DUAL = /^([+-]?\d+)% to (Fire|Cold|Lightning) and (Fire|Cold|Lightning|Chaos) Resistances$/i;
const PHYS_WEAPON = /Axe|Sword|Mace|Bow|Quarterstaff|Crossbow|Spear|Flail|Trap/i;
const LT2 = (tr, en) => (LANG === "en" ? en : tr);
function smartSelect(item, model, P) {
  const unique = /^Unique$/i.test(item.rarity), rows = model.stats[0].rows, f = model.filters;
  if (item.unidentified || /^Normal$/i.test(item.rarity) || /Gem|Waystone|Tablet/i.test(item.itemClass ?? "")) return;
  const pct = (x) => `%${Math.round(x * 100)}`;
  if (unique) {
    // Uniques: fixed lines tell nothing, rolls do. Three or fewer rolls: all of them; more: the good ones.
    const variable = [], plain = (r) => /Light Radius|Presence Area of Effect|Attribute Requirements/i.test(r.line ?? ""), telling = rows.filter((r) => r.v != null && r.kind !== "rune" && !plain(r)).length;
    for (const r of rows) {
      if (r.kind === "rune") { r.why = LT2("rün: fiyatı belirlemiyor", "rune: doesn't set the price"); continue; }
      const u = uniqueRoll(item.name, r.line ?? "");
      // A timeless jewel: whose line it is sets the price; a number near its own is another jewel altogether.
      if (/songworthy deeds|defilement of \d+ souls/.test(r.line ?? "")) { delete r.min; delete r.max; delete r.v; r.on = r.variant = true; r.why = LT2("kimin soyundan olduğu fiyatı belirler", "whose line it is sets the price"); continue; }
      if (r.v == null && r.kind !== "implicit" && uniqueVaries(item.name, r.line ?? "", rows.map((x) => x.line ?? ""))) {
        r.on = r.variant = true; r.why = LT2("her kopyada olmayan satır: fiyatı belirler", "not on every copy: sets the price"); continue;
      }
      if (!u) continue;
      if (telling >= 3 && plain(r)) { r.on = false; r.why = LT2("fiyatı belirlemiyor", "doesn't set the price"); continue; }
      r.range = [u.lo, u.hi];
      if (u.fixed) { r.on = false; r.fixed = true; r.why = LT2("sabit değer: her kopyada aynı", "fixed: the same on every copy"); continue; }
      // Where a lower number is the good one ("reduced …" ranges), quality runs the other way.
      r.quality = u.lowerBetter ? 1 - u.roll : u.roll;
      variable.push(r);
    }
    for (const r of variable) {
      r.on = variable.length <= 3 || r.quality >= 0.6;
      r.why = r.on ? LT2(`iyi roll (${pct(r.quality)})`, `good roll (${pct(r.quality)})`) : LT2(`ortalama roll (${pct(r.quality)}): aramayı daraltmasın`, `average roll (${pct(r.quality)}): kept out of the search`);
      if (r.v != null && (r.v < r.range[0] || r.v > r.range[1])) { r.on = true; r.why = LT2(`bu unique'in normal aralığının (${r.range[0]}–${r.range[1]}) dışında: nadir, aranır`, `beyond this unique's normal range (${r.range[0]}–${r.range[1]}): rare, searched`); continue; }
      if (variable.length <= 3 && r.quality < 0.6) r.why = LT2(`roll ${pct(r.quality)} (az roll'lu unique: hepsi aranır)`, `roll ${pct(r.quality)} (few rolls: all searched)`);
    }
    return;
  }
  const weapon = !!P.aps, armour = /Armour|Helmet|Glove|Boot|Shield|Buckler|Foci|Focus/i.test(item.itemClass ?? "") && (P.ar || P.ev || P.es);
  const drop = new Set();
  const TIERS = lineTiers(item);
  // Totals (pseudo stats): resistances, life, movement speed.
  const res = { Fire: 0, Cold: 0, Lightning: 0, Chaos: 0 };
  let resLines = 0, life = 0, ms = 0, mana = 0, esFlat = 0;
  const attr = { Strength: 0, Dexterity: 0, Intelligence: 0 }, attrLines = { Strength: 0, Dexterity: 0, Intelligence: 0 };
  // A total is searched when it means something: 2+ lines add up, or one of them is near the best tier this
  // item level allows (a lone low "+20 to maximum Mana" would only narrow the search).
  const from = { Strength: [], Dexterity: [], Intelligence: [], mana: [], es: [], life: [], res: [], chaos: [] };
  const good = (rs) => rs.length >= 2 || rs.some((r) => { const t = TIERS.get(r.line ?? ""); return t && (t.tiers > 1 ? t.rel <= 1 : t.roll >= 0.5); });
  // A total worth keeping when a search is widened: one of its own mods (not the base's implicit) is near the top tier.
  const top = (rs) => rs.some((r) => r.kind !== "implicit" && (() => { const t = TIERS.get(r.line ?? ""); return !t || (t.tiers > 1 ? t.rel <= 1 : t.roll >= 0.5); })());
  for (const r of rows) {
    const l = (r.line ?? "").trim();
    if (TIERS.get(l)?.hybrid) continue; // part of a two-line hybrid mod: searched as its own line, not in a total
    let m;
    if ((m = l.match(RES))) { res[m[2][0].toUpperCase() + m[2].slice(1).toLowerCase()] += Number(m[1]); from[/chaos/i.test(m[2]) ? "chaos" : "res"].push(r); drop.add(r); resLines++; }
    else if ((m = l.match(RES_ALL))) { for (const k of ["Fire", "Cold", "Lightning"]) res[k] += Number(m[1]); from.res.push(r); drop.add(r); resLines++; }
    else if ((m = l.match(RES_DUAL))) { for (const k of [m[2], m[3]]) res[k[0].toUpperCase() + k.slice(1).toLowerCase()] += Number(m[1]); drop.add(r); resLines++; }
    else if ((m = l.match(/^\+?(\d+) to maximum Life$/i)) && !r.local) { life += Number(m[1]); from.life.push(r); drop.add(r); }
    else if ((m = l.match(/^(\d+)% increased Movement Speed$/i)) && r.kind !== "implicit") { ms += Number(m[1]); drop.add(r); }
    // Attributes, mana and (off armour) flat energy shield: totals too, so "+20 Str" and "+10 all Attributes" add up.
    else if ((m = l.match(/^\+?(\d+) to (Strength|Dexterity|Intelligence)$/i))) { const k = m[2][0].toUpperCase() + m[2].slice(1).toLowerCase(); attr[k] += Number(m[1]); attrLines[k]++; from[k].push(r); drop.add(r); }
    else if ((m = l.match(/^\+?(\d+) to (Strength|Dexterity|Intelligence) and (Strength|Dexterity|Intelligence)$/i))) { for (const x of [m[2], m[3]]) { const k = x[0].toUpperCase() + x.slice(1).toLowerCase(); attr[k] += Number(m[1]); attrLines[k]++; from[k].push(r); } drop.add(r); }
    else if ((m = l.match(/^\+?(\d+) to all Attributes$/i))) { for (const k of Object.keys(attr)) { attr[k] += Number(m[1]); attrLines[k]++; from[k].push(r); } drop.add(r); }
    else if ((m = l.match(/^\+?(\d+) to maximum Mana$/i)) && !r.local) { mana += Number(m[1]); from.mana.push(r); drop.add(r); }
    else if ((m = l.match(/^\+?(\d+) to maximum Energy Shield$/i)) && !r.local && !armour) { esFlat += Number(m[1]); from.es.push(r); drop.add(r); }
  }
  const pseudo = [];
  const ele = res.Fire + res.Cold + res.Lightning;
  if (ele) pseudo.push({ id: "pseudo.pseudo_total_elemental_resistance", text: `+${ele}% total Elemental Resistance`, min: Math.floor(ele * 0.9), on: true, pseudo: true, strong: ele >= 75 || top(from.res), why: LT2(`toplam elemental direnç (${resLines} satırdan)`, `total elemental resistance (from ${resLines} lines)`) });
  if (res.Chaos) pseudo.push({ id: "pseudo.pseudo_total_chaos_resistance", text: `+${res.Chaos}% total to Chaos Resistance`, min: Math.floor(res.Chaos * 0.9), on: true, pseudo: true, strong: top(from.chaos), why: LT2("toplam chaos direnci", "total chaos resistance") });
  if (life) pseudo.push({ id: "pseudo.pseudo_total_life", text: `+${life} total maximum Life`, min: Math.floor(life * 0.9), on: true, pseudo: true, strong: top(from.life), why: LT2("toplam Life", "total Life") });
  for (const [k, v] of Object.entries(attr)) if (v) pseudo.push({ id: `pseudo.pseudo_total_${k.toLowerCase()}`, text: `+${v} total to ${k}`, min: Math.floor(v * 0.9), on: good(from[k]), pseudo: true, strong: top(from[k]), why: LT2(`toplam ${k}${attrLines[k] > 1 ? ` (${attrLines[k]} satırdan)` : ""}`, `total ${k}${attrLines[k] > 1 ? ` (from ${attrLines[k]} lines)` : ""}`) });
  if (mana) pseudo.push({ id: "pseudo.pseudo_total_mana", text: `+${mana} total maximum Mana`, min: Math.floor(mana * 0.9), on: good(from.mana), pseudo: true, strong: top(from.mana), why: LT2("toplam Mana", "total Mana") });
  if (esFlat) pseudo.push({ id: "pseudo.pseudo_total_energy_shield", text: `+${esFlat} total maximum Energy Shield`, min: Math.floor(esFlat * 0.9), on: good(from.es), pseudo: true, strong: top(from.es), why: LT2("toplam Energy Shield", "total Energy Shield") });
  if (ms) pseudo.push({ id: "pseudo.pseudo_increased_movement_speed", text: `${ms}% increased Movement Speed`, min: Math.floor(ms * 0.9), on: true, pseudo: true, why: LT2("hareket hızı: botlarda fiyatın ana belirleyicisi", "movement speed: the main price driver on boots") });
  for (const x of pseudo) if (!x.on) x.why += LT2(" · tek ve düşük tier: aramayı daraltmasın", " · one low-tier line: kept out of the search");
  // Weapons by DPS, armour by its defences: the local lines that make them leave the list.
  if (weapon) {
    const fe = model.filters.equipment_filters;
    const share = P.dps ? P.edps / P.dps : 0, pshare = P.dps ? P.pdps / P.dps : 0;
    // Its whole DPS, always; its main kind on top when that is two thirds of it. Until 1.0.10 a weapon with 15% elemental
    // damage was searched by that part alone: a 310 DPS quarterstaff by its 61 elemental DPS, so 15 Divine read as a few Exalted.
    if (P.dps) { fe.dps = { on: true, min: Math.floor(P.dps * 0.9) }; model.dpsWhy = `DPS ${Math.round(P.dps)}`; }
    if (P.edps && share >= 0.67) { fe.edps = { on: true, min: Math.floor(P.edps * 0.9) }; model.dpsWhy = LT2(`elemental DPS ${Math.round(P.edps)}`, `elemental DPS ${Math.round(P.edps)}`); }
    if (P.pdps && pshare >= 0.67 && PHYS_WEAPON.test(item.itemClass ?? "")) { fe.pdps = { on: true, min: Math.floor(P.pdps * 0.9) }; model.dpsWhy = LT2(`fiziksel DPS ${Math.round(P.pdps)}`, `physical DPS ${Math.round(P.pdps)}`); }
    if (P.crit && rows.some((r) => r.kind !== "implicit" && r.kind !== "rune" && /(to|increased) Critical Hit Chance$/i.test(r.line ?? ""))) fe.crit = { on: true, min: Math.floor(P.crit * 9) / 10 };
    if (P.q20 && model.dpsWhy) model.dpsWhy += LT2(" (kalite %20'ye göre, trade sitesi böyle arar)", " (at 20% quality, as the trade site indexes it)");
    // The weapon's own damage / speed / crit lines (all local on a weapon): already inside its DPS.
    for (const r of rows) if (r.kind !== "implicit" && /^Adds \d+ to \d+ \w+ Damage$|^\d+% increased Physical Damage$|increased Attack Speed$|Critical Hit Chance$|to Accuracy Rating$/i.test(r.line ?? "")) { r.on = false; r.why = LT2("DPS filtresinin içinde", "inside the DPS filter"); r.absorbed = true; }
  }
  if (armour) {
    const fe = model.filters.equipment_filters;
    for (const [k, v] of [["ar", P.ar], ["ev", P.ev], ["es", P.es]]) if (v) fe[k] = { on: true, min: Math.floor(v * 0.9) };
    // The piece's own defence lines (local on armour): already inside its Armour / Evasion / ES numbers.
    for (const r of rows) if (r.kind !== "implicit" && /^\d+% increased (Armour|Evasion Rating|Evasion|Energy Shield)(,? (and )?(Armour|Evasion Rating|Evasion|Energy Shield))*$|^\+\d+ to (Armour|Evasion Rating|maximum Energy Shield)$/i.test(r.line ?? "")) { r.on = false; r.why = LT2("savunma değeri filtresinin içinde", "inside the defence filter"); r.absorbed = true; }
  }
  // Every other line: tier against what this item level can roll, a guide build set, or skill levels.
  const rest = rows.filter((r) => !drop.has(r) && !r.absorbed);
  const set = guideSet(rest.filter((r) => r.kind === "explicit" || r.kind === "desecrated" || r.kind === "fractured").map((r) => r.line), item.itemClass);
  for (const r of rest) {
    const mine = playerFit(r.line ?? "", item.itemClass);
    // Rares are searched by category, so the base's implicit differs between listings: one the player's build uses is searched.
    if (r.kind === "implicit") { r.on = !!mine && /^Rare$/i.test(item.rarity) && !!CATEGORY[item.itemClass]; r.why = r.on ? LT2(`taban özelliği, senin build'in kullanıyor (${mine.join(", ")})`, `base implicit your build uses (${mine.join(", ")})`) : LT2("taban özelliği: aynı tabandaki her eşyada var", "base implicit: on every item of this base"); continue; }
    if (r.kind === "uses") { r.why = LT2("kalan kullanım: tabletin fiyatını belirler", "uses left: sets a tablet's price"); continue; }
    // On a corrupted item an enchant line came from the Vaal Orb: permanent, and often what the item sells for.
    if (r.kind === "enchant" && item.corrupted) { r.on = true; r.why = LT2("corruption ile gelen kalıcı mod: fiyatı belirler", "permanent mod from corruption: sets the price"); continue; }
    if (r.kind === "rune" || r.kind === "enchant") { r.on = false; r.why = LT2("rün / enchant: değiştirilebilir", "rune / enchant: replaceable"); continue; }
    if (/to Level of all .* Skills/i.test(r.line ?? "")) { r.on = true; r.why = LT2("beceri seviyesi: en değerli statlardan", "skill levels: among the most valuable lines"); continue; }
    if (/Light Radius|Thorns/i.test(r.line ?? "")) { r.on = false; r.why = LT2("fiyata etkisi yok denecek kadar az", "barely moves the price"); continue; }
    const t = TIERS.get(r.line ?? "") ?? null;
    const inSet = set?.fit.includes(r.line);
    if (!t) { r.on = true; r.why = inSet ? LT2(`${set.names.join(", ")} için uyumlu set`, `a set for ${set.names.join(", ")}`) : LT2("tier bilinmiyor: aranır", "tier unknown: searched"); continue; }
    r.tier = t.tier; r.bestTier = t.best; r.worth = worthOf(r.line, item.itemClass);
    // Nobody pays for it, however good its tier; what buyers look for counts down to its fourth-best tier.
    if (!r.worth) { r.on = false; r.why = LT2("alıcıların aradığı bir satır değil: aramayı daraltmasın", "not a line buyers look for: kept out of the search"); if (!mine && !inSet) continue; }
    else if (r.worth >= 2 && t.tiers > 1 && t.rel <= 3) { r.on = true; r.why = LT2(`T${t.tier}: alıcıların aradığı satır`, `T${t.tier}: a line buyers look for`); }
    else if (t.tiers > 1) {
      r.on = t.rel <= 1;
      r.why = r.on ? LT2(`T${t.tier}: bu item level'da en iyi ${t.rel ? "ikinci" : ""} tier`.replace("  ", " "), `T${t.tier}: ${t.rel ? "second-best" : "best"} tier for this item level`) : LT2(`T${t.tier} (bu ilvl'de en iyisi T${t.best}): aramayı daraltmasın`, `T${t.tier} (best here T${t.best}): kept out of the search`);
    } else {
      r.on = t.roll >= 0.5;
      r.why = r.on ? LT2(`yüksek roll (${pct(t.roll)})`, `high roll (${pct(t.roll)})`) : LT2(`düşük roll (${pct(t.roll)}): aramayı daraltmasın`, `low roll (${pct(t.roll)}): kept out of the search`);
    }
    // A line the player's own build uses: searched unless its tier is far below what this item level allows.
    if (mine && !r.on && (t.tiers > 1 ? t.rel <= 3 : t.roll >= 0.3)) { r.on = true; r.why = LT2(`senin build'in kullanıyor (${mine.join(", ")}), T${t.tier}`, `your build uses it (${mine.join(", ")}), T${t.tier}`); }
    else if (mine && r.on) r.why += LT2(` · build'in kullanıyor`, ` · your build uses it`);
    if (t.hybrid) r.why += LT2(" · iki satırlık tek mod (hibrit)", " · one mod over two lines (hybrid)");
    if (inSet && !r.on) { r.on = true; r.why = LT2(`${set.names.join(", ")} gibi build'ler için uyumlu set (T${t.tier})`, `part of a set for builds like ${set.names.join(", ")} (T${t.tier})`); }
    else if (inSet) r.why += LT2(` · ${set.names[0]} seti`, ` · ${set.names[0]} set`);
  }
  // Nothing ticked (no line near the top tier, no totals): a search for "any rare of the category" says
  // nothing about this item. Its two strongest lines are searched instead, so the price compares like with like.
  if (!pseudo.some((x) => x.on) && !rows.some((r) => r.on && !drop.has(r)) && !model.filters.equipment_filters?.dps?.on && !model.filters.equipment_filters?.pdps?.on && !model.filters.equipment_filters?.edps?.on) {
    const cand = rest.filter((r) => r.tier != null && !r.absorbed && r.kind !== "implicit" && r.kind !== "rune" && r.kind !== "enchant")
      .map((r) => ({ r, t: TIERS.get(r.line ?? "") })).sort((a, b) => a.t.rel - b.t.rel || b.t.roll - a.t.roll).slice(0, 2);
    for (const { r } of cand) { r.on = true; r.why = LT2(`en güçlü iki mod'undan (T${r.tier}); üst tier mod'u yok`, `one of its two strongest mods (T${r.tier}); it has no top-tier mod`); }
    if (cand.length) model.weak = true;
  }
  // The absorbed lines stay visible (unticked, with their reason) under the totals that took them.
  for (const r of drop) { r.on = false; r.why = LT2("toplam filtresinin içinde", "inside a total filter"); r.absorbed = true; }
  rows.unshift(...pseudo);
  model.set = set;
  model.affixes = affixes(item, TIERS);
  // Free prefix / suffix slots (a crafting base): offered unticked; ticked, only items with as many free slots are searched.
  const af = model.affixes;
  if (af?.sure && /^Rare$/i.test(item.rarity) && !item.corrupted) for (const [k, n, tr, en] of [["prefix", af.openP, "boş prefix", "free prefix"], ["suffix", af.openS, "boş suffix", "free suffix"]]) if (n) rows.push({ id: `pseudo.pseudo_number_of_empty_${k}_mods`, text: `${n} Empty ${k[0].toUpperCase() + k.slice(1)} Modifier${n > 1 ? "s" : ""}`, min: n, on: false, pseudo: true, why: LT2(`${n} ${tr}: işaretlersen yalnızca craft'a açık olanlar aranır`, `${n} ${en}: tick to search only items still open to crafting`) });
  // Rares: any base of the category, as on the trade site's own price checks (the base rarely sets a rare's price).
  if (/^Rare$/i.test(item.rarity) && CATEGORY[item.itemClass]) { model.baseType = model.type; delete model.type; f.type_filters.category = { on: true, option: CATEGORY[item.itemClass] }; }
}

/** A query without disabled stat lines and groups, at most `keep` lines per group. */
export function simpler(body, keep) {
  const q = structuredClone(body);
  q.query.stats = (q.query.stats ?? []).filter((g) => !g.disabled).map((g) => ({ ...g, filters: (g.filters ?? []).filter((f) => !f.disabled).slice(0, keep) }));
  if (!q.query.stats.length) q.query.stats = [{ type: "and", filters: [] }];
  return q;
}
/** Search → { id, total, ids, url, body }. */
export async function searchRaw(model) {
  let body = toQuery(model);
  const go = (b) => json(`${BASE}/search/poe2/${encodeURIComponent(league)}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) });
  let s;
  try { s = await go(body); } catch (e) {
    // "Query is too complex": the same search with the unticked lines left out (they are sent disabled, so
    // the site still counts them), then, if needed, with only the first 6 ticked ones.
    if (e.status === 400 && /too complex/i.test(e.reason ?? "")) {
      body = simpler(body, Infinity);
      try { s = await go(body); } catch (e2) { if (!(e2.status === 400 && /too complex/i.test(e2.reason ?? ""))) throw e2; body = simpler(body, 6); s = await go(body); }
      return { id: s.id, total: s.total ?? 0, ids: s.result ?? [], inexact: !!s.inexact, simplified: true, url: siteUrl(body, s.id), body };
    }
    // A unique's base the site doesn't know (renamed in a patch, or a reader slip): its name alone is enough.
    if (!(e.status === 400 && /base type/i.test(e.reason ?? "") && body.query?.name && body.query?.type)) throw e;
    body = { ...body, query: { ...body.query } };
    delete body.query.type;
    s = await go(body);
  }
  return { id: s.id, total: s.total ?? 0, ids: s.result ?? [], inexact: !!s.inexact, url: siteUrl(body, s.id), body };
}
/** Full listings (item JSON + seller + price) for up to 10 ids per request, as the trade site shows them. */
export async function fetchFull(searchId, ids) {
  const out = [];
  for (let i = 0; i < ids.length; i += 10) {
    let f;
    // The limit reached at the second page: the first ten are still an answer.
    try { f = await json(`${BASE}/fetch/${ids.slice(i, i + 10).join(",")}?query=${searchId}&realm=poe2`); } catch (e) { if (e.retryAt && out.length) break; throw e; }
    for (const r of f.result.filter(Boolean)) {
      const p = r.listing?.price ?? {};
      out.push({
        id: r.id, item: r.item, ilvl: r.item?.ilvl ?? null, quality: Number(String((r.item?.properties ?? []).find((x) => /Quality/.test(x.name))?.values?.[0]?.[0] ?? "").replace(/[^\d]/g, "")) || 0,
        name: r.item?.name || r.item?.typeLine, base: r.item?.typeLine, amount: p.amount ?? null, currency: p.currency ?? null, priceType: p.type ?? null,
        div: p.amount != null && rates?.[p.currency] != null ? p.amount * rates[p.currency] : null,
        seller: r.listing?.account?.name ?? "", character: r.listing?.account?.lastCharacterName ?? "", online: !!r.listing?.account?.online, status: r.listing?.account?.online?.status ?? null,
        indexed: r.listing?.indexed, whisper: r.listing?.whisper ?? null, fee: r.listing?.fee ?? null,
        // Instant Buyout: the gold fee marks it. Such a listing still carries a whisper, which the seller never
        // answers (Djinn Barya, tester 17 Dec): its card offers "Go to hideout", which opens the site.
        instant: r.listing?.fee != null,
      });
    }
  }
  return out;
}
/** Market search: the first 20 listings; more pages via fetchFull with the remaining ids. */
export async function marketSearch(model) {
  const s = await searchRaw(model);
  const listings = s.ids.length ? await fetchFull(s.id, s.ids.slice(0, 20)) : [];
  return { ...s, listings, exaltPerDiv: rates?.exalted ? 1 / rates.exalted : null, value: searchValue(listings) };
}
/*
 * The value row for a Market search: from that search's own listings (one ask per seller, lures left out), so it
 * always agrees with the list under it. The Ctrl+C price can differ: it was searched with the item's own filters.
 */
export function searchValue(listings) {
  const vals = sellerVals(listings ?? []);
  if (!vals.length) return null;
  return { ...valueOf({ exactVals: vals, vals, listings, basis: "exact", median: vals[Math.floor((vals.length - 1) / 2)] }), search: true };
}

/**
 * Price of a copied item: the same search as "Search the market" (no currency filter, nothing
 * loosened), listings converted to Divine with poe.ninja's rates, one price per seller (one seller's
 * ten copies are one ask). Rares: the cheapest seller; uniques: the lower middle of the cheapest sellers.
 *
 * basis says what the price stands on, and caps how sure it can be:
 *   exact   — every readable mod searched (high with 6+ sellers, medium with 3+)
 *   similar — few exact matches, so all but one of the mods at the same values: never above medium
 *   base    — no mod could be read for a rare / magic item: only the base was priced, always low
 *   rolls   — copies of the unique with every roll comparable, ±15% (foil / corrupted state matched)
 *   near    — too few: copies with most rolls comparable (60%), never above medium
 *            (one or two close copies are used too, at low reliability: few, but the right ones)
 *   name    — none close: every copy in the same state; low when the unique has 3+ rolls
 * A jewel priced by its base showed "1 Exalted · 10,000 listings · high" and "vendor it", for an item
 * whose real copies sold for chaos to divines: an item's mods decide its price, its base rarely does.
 */
/** The model with every ticked line asking for `f` of its roll instead of 90% (skill levels and other small whole numbers stay). */
export function widened(model, f) {
  const m = structuredClone(model);
  for (const r of m.stats[0].rows) {
    if (!r.on) continue;
    const v = r.v ?? (r.min != null ? r.min / 0.9 : r.max != null ? r.max / 0.9 : null);
    if (v == null || (Number.isInteger(v) && Math.abs(v) <= 5)) continue;
    const dec = !Number.isInteger(v);
    if (r.max != null && r.min == null) r.max = dec ? Math.ceil(v * f * 10) / 10 : Math.ceil(v * f);
    else { const g = v < 0 ? 2 - f : f; r.min = dec ? Math.floor(v * g * 10) / 10 : Math.floor(v * g); } // a negative roll widens downwards
  }
  return m;
}
/*
 * One price per seller (their cheapest), in Divine, cheapest first, without bait: the cheapest listings
 * of a search are often "1 Chance Orb" / "1 Regal" lures or typos, and a rare took the single cheapest as
 * its price. With 3+ sellers asking Exalted / Divine / Chaos only those count (Exiled Exchange 2 warns on
 * the same pattern); a price under 40% of the next sellers' middle (5 cheapest after it) is left out too.
 */
const MAIN_CURRENCY = new Set(["exalted", "divine", "chaos"]);
export function sellerVals(listings) {
  const best = (ls) => { const by = new Map(); for (const l of ls) if (l.div != null && (!by.has(l.seller) || by.get(l.seller).div > l.div)) by.set(l.seller, l); return [...by.values()].sort((a, b) => a.div - b.div); };
  let sellers = best(listings);
  const main = sellers.filter((l) => MAIN_CURRENCY.has(l.currency));
  if (main.length >= 3) sellers = main;
  while (sellers.length >= 4) {
    const next = sellers.slice(1, 6).map((l) => l.div), mid = next[Math.floor((next.length - 1) / 2)];
    if (sellers[0].div >= mid * 0.4) break;
    // An instant buyout that has stood for an hour is no lure: anyone could have bought it. That is the market's
    // floor (22 Dec 2026: a chest listed at 1 Divine was priced at 29 from three hopeful asks).
    if (sellers[0].instant && MAIN_CURRENCY.has(sellers[0].currency) && sellers[0].indexed && Date.now() - Date.parse(sellers[0].indexed) > 3600e3) break;
    sellers = sellers.slice(1);
  }
  return sellers.map((l) => l.div);
}
/** A listing's roll for a stat id ("explicit.stat_…"), read from its own mod line: signed, "Adds 1 to 4" → 2.5. */
const ROLLS = new WeakMap(); // listing item → stat number → its roll
/*
 * Read from the lines' own texts: the place the site gives a stat in its lists (extended.hashes) is not the place of its
 * line there. Read by that place, 89 of 150 real items came out unlike themselves (27 Dec 2026).
 */
function rollOf(it, id) {
  let got = ROLLS.get(it);
  if (!got) {
    ROLLS.set(it, got = new Map());
    const value = (txt) => { const nums = (txt.match(/(?<![\w.])[-+]?\d+(?:\.\d+)?/g) ?? []).map(Number); return !nums.length ? null : nums.length === 2 && RANGE.test(txt) ? (nums[0] + nums[1]) / 2 : nums[0]; };
    for (const kind of ["explicit", "fractured", "crafted", "desecrated", "implicit", "enchant"]) for (const line of it?.[`${kind}Mods`] ?? []) {
      const txt = String(typeof line === "object" ? line.text ?? line.description ?? "" : line).replace(/\[([^\]|]+)\|([^\]]+)\]/g, "$2").replace(/\[([^\]]+)\]/g, "$1");
      let e = statOf(txt), neg = false; const v = value(txt); if (v == null) continue;
      if (!e && /\b(reduced|less)\b/.test(txt)) { e = statOf(txt.replace(/\breduced\b/, "increased").replace(/\bless\b/, "more")); neg = !!e; }
      if (!e && /\bincreased\b/.test(txt)) { e = statOf(txt.replace(/\bincreased\b/, "reduced")); neg = !!e; }
      // The base's own lines count apart from the rest: "implicit" keeps its name.
      const own = kind === "implicit" || kind === "enchant" ? `${kind}.` : "";
      for (const n of new Set(Object.values(e ?? {}).flat().filter((x) => typeof x === "string").map((x) => own + x.split(".")[1]))) got.set(n, (got.get(n) ?? 0) + (neg ? -v : v)); // a prefix and a suffix add up, as on the site
    }
  }
  const [kind, n] = id.split(".");
  return got.get(kind === "implicit" || kind === "enchant" ? `${kind}.${n}` : n) ?? null;
}
const SCACHE = new Map(); // query → its answer for 10 minutes: "Benzerlerini ara" goes on from what the first search found
async function sellersOf(model, short = false, again = false) {
  const key = `${league}|${JSON.stringify(toQuery(model))}`, hit = SCACHE.get(key);
  if (again && hit && Date.now() - hit.at < 10 * 60e3) return hit.r;
  const s = await searchRaw(model);
  // short (the allowance runs low): the ten cheapest listings, one request instead of two.
  const listings = s.ids.length ? (await fetchFull(s.id, s.ids.slice(0, short ? 10 : 20))).sort((a, b) => (a.div ?? 1e9) - (b.div ?? 1e9)) : [];
  const r = { s, listings, vals: sellerVals(listings) };
  SCACHE.set(key, { at: Date.now(), r });
  if (SCACHE.size > 60) SCACHE.delete(SCACHE.keys().next().value);
  return r;
}
/*
 * The same item copied again within 10 minutes (Ctrl+C twice, comparing, closing and reopening) answers
 * from memory instead of spending the trade site's request limit on the same search.
 */
const PCACHE = new Map();
/** most: how many searches this item may use (others are waiting in the line); a wider one left out is the card's button. */
export async function price(item, picks = null, { wide = false, most = Infinity } = {}) {
  const model = picked(itemModel(item), picks);
  const key = `${league}|${picks ? "picked|" : ""}${JSON.stringify(toQuery(model))}`, hit = PCACHE.get(key);
  if (hit && Date.now() - hit.at < 10 * 60e3 && !(hit.r.narrow && (wide || most > hit.most))) return { ...hit.r, cached: true };
  const r = await priceFresh(item, model, !!picks, wide, most);
  PCACHE.set(key, { at: Date.now(), r, most });
  if (PCACHE.size > 50) PCACHE.delete(PCACHE.keys().next().value);
  return r;
}
/** The model with the stats the player ticked in the Ctrl+C window: { row id: true | false }. */
function picked(model, picks) {
  if (picks) for (const g of model.stats) for (const r of g.rows) if (r.id in picks) r.on = !!picks[r.id];
  return model;
}
/*
 * Lines that set the price on their own: a widened search may lower or drop the others, never these. A +5
 * Fireflower (2970 Exalted) was priced from +1 to +3 copies (54 Exalted) whose rarity and mana rolls
 * happened to match (player report, 22 Dec 2026).
 */
const KEY_LINE = /to Level of all .*Skills|\bto Spirit\b|increased Movement Speed/i;
const isKey = (r) => (r.kind !== "implicit" && KEY_LINE.test(r.line ?? r.text ?? "")) || (r.kind === "enchant" && r.on);
/** A line that makes a rare worth more than its base: a key line, a top-tier mod or a total built on one. */
const isStrong = (r) => isKey(r) || (r.pseudo ? !!r.strong : r.kind !== "implicit" && r.kind !== "rune" && (r.tier == null || r.tier - r.bestTier <= 1));
const strength = (r) => (isKey(r) ? 4 : 0) + (r.tier != null ? 2 - Math.min(2, r.tier - r.bestTier) : r.pseudo ? 1 : 0.5);
/** How much a searched line weighs in a rare's price (0–3): what it is, then how good its tier is. */
function power(r) {
  if (isKey(r)) return 3;
  if (/pseudo_increased_movement_speed/.test(r.id)) return 2.5;
  if (r.pseudo) {
    const v = (r.min ?? 0) / 0.9;
    if (/elemental_resistance/.test(r.id)) return v >= 75 ? 2 : v >= 45 ? 1.5 : v >= 25 ? 0.8 : 0.4;
    if (/total_life/.test(r.id)) return v >= 100 ? 2 : v >= 60 ? 1.5 : v >= 40 ? 0.8 : 0.4;
    if (/energy_shield/.test(r.id)) return r.strong ? 2 : 0.6;
    if (/chaos_resistance/.test(r.id)) return v >= 20 ? 1.2 : 0.5;
    return /total_mana/.test(r.id) && r.strong ? 0.8 : 0.5; // attributes: they come with every item
  }
  return (r.worth ?? 1) * (r.tier != null ? 1 - 0.12 * Math.min(4, r.tier - r.bestTier) : 0.8);
}
/** The search for a rare: its key lines and its best other lines (five in all), the smaller ones as "most of these". null: nothing to search by. */
export function rareModel(model, step = 0) {
  const f = [0.9, 0.8, 0.75][step], m = structuredClone(widened(model, f)), eq = Object.values(m.filters.equipment_filters ?? {}).filter((x) => x.on);
  const first = model.stats[0].rows, rows = m.stats[0].rows.filter((r) => r.on && power(r) >= 0.7).sort((a, b) => power(b) - power(a)).slice(0, 5);
  if (!rows.length && !eq.length) return null;
  for (const r of rows) if (isKey(r) && !r.pseudo) r.min = first.find((y) => y.id === r.id)?.min ?? r.min; // skill levels stay
  if (step) for (const x of eq) x.min = Math.floor((x.min / 0.9) * f); // DPS and defences widen with the lines
  // What must be there: the key lines and the best line; from the second step on only those are certain.
  const must = step === 0 ? rows.length : Math.max(rows.filter(isKey).length, 1);
  const and = rows.slice(0, must), rest = rows.slice(must), need = step === 2 ? 0 : Math.max(0, rest.length - 1);
  m.stats = [{ type: "and", on: true, rows: and }]; if (need) m.stats.push({ type: "count", on: true, min: need, rows: rest });
  m.compared = rows.map((r) => ({ id: r.id, ids: r.ids, v: first.find((y) => y.id === r.id)?.v ?? (r.pseudo && r.min != null ? r.min / f : undefined), w: power(r), sure: and.includes(r) }));
  return m;
}
/**
 * The same search for items as good as this one: its main lines at their own rolls instead of 90%, and with `small` its
 * smaller lines too, at 80%. Of 300 matches the ten cheapest are those at the bottom of the 90%, not its equals.
 */
export function fullModel(model, small = true) {
  const m = rareModel(model, 0); if (!m) return null;
  const have = new Set(m.stats[0].rows.map((r) => r.id)), up = (x) => { if (x.min > 5) x.min = Math.floor(Math.round((x.min / 0.9) * 100) / 100); };
  for (const r of m.stats[0].rows) { const v = model.stats[0].rows.find((x) => x.id === r.id)?.v; if (r.min == null) continue; if (v != null && v > 0) r.min = Math.floor(v * 10) / 10; else if (r.min > 0) up(r); }
  for (const x of Object.values(m.filters.equipment_filters ?? {})) if (x.on && x.min) x.min = Math.floor((x.min / 0.9) * 0.97 * 10) / 10; // DPS and defences
  if (small) m.stats[0].rows.push(...model.stats[0].rows.filter((r) => !have.has(r.id) && r.min != null && r.min > 0 && (r.pseudo ? /pseudo_total/.test(r.id) && power(r) >= 0.4 : r.kind !== "implicit" && r.kind !== "rune" && (r.worth ?? 0) >= 1)).map((r) => ({ ...structuredClone(r), on: true, min: r.min <= 5 ? r.min : Math.floor((r.min / 0.9) * 0.8) }))); // "+1 Maximum Impales" stays 1
  return m;
}
/** Every line that counts, with its weight: what a listing is held against once it is read (rareModel searches by five at most). */
export function wholeOf(model) {
  const m = fullModel(model), rows = m?.stats[0].rows ?? [], base = rareModel(model, 0)?.compared ?? [];
  // A weapon is its DPS and crit, worn gear its defences: a listing states them outside its mod lines.
  const props = Object.entries(model.filters.equipment_filters ?? {}).filter(([k, x]) => x.on && x.min && k in PROP_W).map(([k, x]) => ({ prop: k, v: x.min / 0.9, w: PROP_W[k] }));
  return props.concat(rows.filter((r) => !(r.max != null && r.min == null)).map((r) => base.find((c) => c.id === r.id) ?? { id: r.id, ids: r.ids, v: model.stats[0].rows.find((x) => x.id === r.id)?.v ?? (r.pseudo ? r.min / 0.8 : undefined), w: power(r) }));
}
const PROP_W = { dps: 3, pdps: 1, edps: 1, crit: 1.5, ar: 1, ev: 1, es: 1 };
function propOf(it, k) {
  if (k !== "crit") return it.extended?.[k] ?? null;
  const p = (it.properties ?? []).find((x) => /Critical Hit Chance/.test(x.name ?? "")); return p ? parseFloat(p.values?.[0]?.[0]) || null : null;
}
/**
 * "Search market" for an item: every line it has is ticked, at 90% of its roll, and the player unticks what they don't care
 * about (with one or two ticked it looked like the search ignored the item). Free prefix
 * and suffix counts aren't lines of the item: they stay for the player to tick.
 */
export function everyLine(model) {
  const m = structuredClone(model);
  for (const g of m.stats) for (const r of g.rows) if (!/empty_(prefix|suffix)/i.test(r.id)) r.on = true;
  return m;
}
/** The search to open on the official site for an item: what its price is looked up by. */
export const siteModel = (item) => { const m = itemModel(item); return (/^Rare$/i.test(item.rarity) && !item.unidentified && CATEGORY[item.itemClass] && rareModel(m, 0)) || m; };
/** A listing's own total for one of the site's pseudo stats, from its mod lines (null: one we don't add up). */
function totalOf(it, id) {
  const lines = ["implicitMods", "fracturedMods", "explicitMods", "craftedMods", "desecratedMods", "runeMods"].flatMap((k) => it?.[k] ?? []).flatMap((m) => String(typeof m === "object" ? m.text ?? m.description ?? "" : m).replace(/\[([^\]|]+)\|([^\]]+)\]/g, "$2").replace(/[\[\]]/g, "").split("\n"));
  const add = (re, by = () => 1) => lines.reduce((a, l) => { const m = l.match(re); return m ? a + Number(m[1]) * by(m) : a; }, 0);
  if (/elemental_resistance/.test(id)) return add(/^([+-]?\d+)% to all Elemental Resistances$/i, () => 3) + add(/^([+-]?\d+)% to (?:Fire|Cold|Lightning) Resistance$/i) + add(/^([+-]?\d+)% to (?:Fire|Cold|Lightning) and (Fire|Cold|Lightning|Chaos) Resistances$/i, (m) => (/chaos/i.test(m[2]) ? 1 : 2));
  if (/movement_speed/.test(id)) return add(/^(\d+)% increased Movement Speed$/i);
  if (/chaos_resistance/.test(id)) return add(/^([+-]?\d+)% to (?:\w+ and )?Chaos Resistances?$/i);
  const flat = id.match(/total_(life|mana|energy_shield|strength|dexterity|intelligence)$/)?.[1];
  if (!flat) return null;
  if (/life|mana|shield/.test(flat)) return add(new RegExp(`^\\+?(\\d+) to maximum ${flat.replace("_", " ")}$`, "i"));
  return add(new RegExp(`^\\+?(\\d+) to (?:.*\\b)?(?:${flat}|all Attributes)\\b`, "i"));
}
/** How strong a listing is beside the copied item (1 = as strong), over the lines the item is priced by. */
export function likeness(it, compared) {
  if (!it?.extended?.hashes) return 1; // nothing to weigh: the search itself chose it
  let sum = 0, all = 0;
  for (const c of compared) {
    if (c.v == null) continue; // a line without a number: the search itself asked for it
    if (c.prop) { const got = propOf(it, c.prop); if (got != null) { all += c.w; sum += c.w * Math.min(1.05, got / c.v); } continue; }
    let got = /^pseudo/.test(c.id) ? totalOf(it, c.id) : null; for (const id of c.ids ?? [c.id]) got ??= rollOf(it, id);
    all += c.w; sum += c.w * Math.max(0, Math.min(1.05, got == null ? 0 : got / c.v));
  }
  return all ? sum / all : 1;
}
/** Stat groups asking for every key line and `need` of the others. */
function groupsOf(rows, need) {
  const key = (r) => r.variant || isKey(r), keys = rows.filter(key), rest = rows.filter((r) => !key(r)), out = [];
  if (keys.length) out.push({ type: "and", on: true, rows: keys });
  if (rest.length && need > 0) out.push(need >= rest.length ? { type: "and", on: true, rows: rest } : { type: "count", on: true, min: need, rows: rest });
  return out.length ? out : [{ type: "and", on: true, rows: [] }];
}
/** What the item's own mods say while no price can be searched: its strong lines (no request sent), or that it has none. */
export function quickLook(item) {
  if (!/^Rare$/i.test(item.rarity) || item.unidentified) return null;
  const m = itemModel(item), minor = /Attribute Requirements|Light Radius|to (Strength|Dexterity|Intelligence)$|Accuracy|Thorns/i; // never why an item sells
  const rows = (m.stats[0]?.rows ?? []).filter((r) => !minor.test(r.text ?? r.line) && (r.pseudo ? r.strong : r.kind !== "implicit" && r.kind !== "rune" && (isKey(r) || (r.tier != null && r.tier - r.bestTier <= 1))));
  // Without a strong line only worn gear can be called weak: a weapon sells for its DPS, a waystone or tablet for other things.
  const P = propsOf(item), dps = P.aps && P.dpsNow ? [`${Math.round(P.dpsNow)} DPS`] : [];
  if (!rows.length && !dps.length && (P.aps || !/^(armour|accessory|jewel)/.test(CATEGORY[item.itemClass] ?? ""))) return null;
  return { weak: !rows.length && !dps.length, strong: dps.concat(rows.sort((a, b) => strength(b) - strength(a)).slice(0, 3 - dps.length).map((r) => String(r.text ?? r.line).replace(/ \((\w+)\)$/, ""))) };
}
/** wide: the player asked for similar items ("Benzerlerini ara"), so the search widens all the way. */
async function priceFresh(item, model, byHand, wide = false, most = Infinity) {
  const unique = /^Unique$/i.test(item.rarity), plain = /^Normal$/i.test(item.rarity);
  const on = (model.stats[0]?.rows ?? []).filter((r) => r.on);
  const modsRead = (item.mods ?? []).some((l) => /\d/.test(l) && !/^(Place into|Right click|Corrupted|Mirrored)/i.test(l));
  const mapF = Object.values(model.filters.map_filters ?? {}).some((x) => x.on);
  // One search and one page of listings per item, so the shared count lasts for more of them. Nobody selling it at all:
  // one wider search by itself when there is room for it now. Anything beyond that is a button on the card.
  const tight = !wide;
  let extra = 1;
  const mayWiden = () => wide || (!r.vals.length && extra-- > 0 && !bothWait("search"));
  let narrow = false; // a wider search was left out
  // A wider search the limit stops doesn't cost the player what the first one found.
  let asked = 1;
  const more = async (m) => { if (++asked > most) { narrow = true; return null; } try { return await sellersOf(m, tight, wide); } catch (e) { if (!e.retryAt || (wide && !r?.vals.length)) throw e; narrow = true; return null; } };
  let lacks = false; // the price comes from items without one of its strong mods: a minimum
  const byProps = Object.values(model.filters.equipment_filters ?? {}).some((x) => x.on); // a weapon by its DPS, armour by its defences
  let basis = unique || plain || item.unidentified || on.length || mapF || byProps ? "exact" : modsRead ? "base" : "exact";
  let used = model, r, rollsN = 0;
  // Uniques: the price follows the rolls. (1) Copies with every roll comparable. Under 3 sellers: (2) the key
  // lines (skill levels, Spirit, movement speed) and most of the others, (3) the key lines alone.
  // Still nobody: every copy in the same state, which says little about this one (low; a floor when it has a key line).
  if (unique && !byHand && !item.unidentified && model.stats[0]?.rows?.length) {
    const rolled = structuredClone(model);
    const dec = (x) => !Number.isInteger(x);
    const win = [];
    for (const x of rolled.stats[0].rows) {
      const keep = x.on && !x.fixed;
      x.on = false;
      if (x.variant) { x.on = true; win.push(x); continue; } // a line without a number: a copy has it or not
      if (x.v == null || !keep) continue;
      // Comparable = within a window both ways: whether more or less is better depends on the stat
      // ("reduced Rarity", "-22% Fire Resistance"). With the unique's roll range known: ±10% of that
      // range (Exiled Exchange 2's rule); otherwise ±15% of the value. Small numbers get ±1, skill levels none.
      const w = /to Level of all .*Skills|Maximum .*Resistances?\b/i.test(x.line ?? "") || (!x.range && Number.isInteger(x.v) && Math.abs(x.v) <= 3) ? 0 : Math.max(dec(x.v) ? 0.1 : 1, x.range ? Math.abs(x.range[1] - x.range[0]) * 0.1 : Math.abs(x.v) * 0.15);
      x.min = dec(x.v) ? Math.floor((x.v - w) * 10) / 10 : Math.floor(x.v - w);
      x.max = dec(x.v) ? Math.ceil((x.v + w) * 10) / 10 : Math.ceil(x.v + w);
      x.on = true;
      win.push(x);
    }
    const keys = win.filter((x) => x.variant || isKey(x)).length, rest = win.length - keys;
    rollsN = win.filter((x) => !x.variant).length;
    if (win.length) {
      const seen = new Set();
      for (const [need, b] of [[rest, "rolls"], [Math.ceil(rest * 0.6), "near"], [0, "near"]]) {
        if ((!need && !keys) || seen.has(need)) continue;
        seen.add(need);
        const m = { ...structuredClone(rolled), stats: groupsOf(win, need) };
        if (r && !mayWiden()) { narrow = true; break; }
        const rr = r ? await more(m) : await sellersOf(m, tight, wide);
        if (!rr) break;
        if (!r || rr.vals.length > r.vals.length) { r = rr; used = m; basis = b; }
        if (r?.vals.length >= 3) break;
      }
    }
    if (!r || (!r.vals.length && !narrow)) {
      const plainU = structuredClone(model); for (const x of plainU.stats[0].rows) x.on = false;
      const rr = r ? await more(plainU) : await sellersOf(plainU, tight, wide);
      if (rr) { r = rr; used = plainU; basis = keys ? "floor" : "name"; }
    }
  }
  // A magic item sells as a base to craft on: other magic ones of its item level's reach. Nobody: the same at any item level,
  // then rares with the same two lines; both say no more than "at least" (27 Dec 2026).
  if (/^(Magic|Normal)$/i.test(item.rarity) && !byHand && !mapF && !item.unidentified && CRAFTED.test(CATEGORY[item.itemClass] ?? "")) {
    const clean = structuredClone(model), lv = clean.filters.type_filters.ilvl; if (!plain) clean.filters.type_filters.rarity = { on: true, option: "magic" };
    r = await sellersOf(clean, tight, wide); used = clean;
    const any = structuredClone(clean); if (lv) any.filters.type_filters.ilvl.on = false;
    const mixed = structuredClone(any); if (!plain) mixed.filters.type_filters.rarity.option = "nonunique";
    for (const m of [lv?.on && any, !plain && mixed].filter(Boolean)) {
      if (r.vals.length) break; if (!mayWiden()) { narrow = true; break; }
      const rr = await more(m); if (rr?.vals.length) { r = rr; used = m; lacks = true; basis = "core"; }
    }
  }
  const rare = /^Rare$/i.test(item.rarity) && !byHand && !mapF && !item.unidentified && !!CATEGORY[item.itemClass] && rareModel(model, 0);
  if (rare) { basis = rare.stats.length > 1 ? "similar" : "exact"; used = rare; }
  let loose = false; // priced from the cheapest of many, not from its equals
  let few = null; // one or two equals: too few to be the market, better than a crowd of weaker ones
  const whole = rare ? wholeOf(model) : [];
  /*
   * Its equals first: all of its lines at its own rolls. Three sellers of those are the price, with one search. Fewer: its
   * main lines at 90%, and when that finds a crowd, whose cheapest are its weakest, the main lines at its own rolls. (Until
   * 27 Dec 2026 the crowd came first: short of searches, a 2 Divine jewel read as a Regal.)
   */
  if (rare && whole.reduce((a, c) => a + c.w, 0) >= 2) {
    const m = fullModel(model); r = await sellersOf(m, tight, wide); used = m;
    if (r.vals.length < 3) {
      if (r.vals.length) few = { r, m };
      const r2 = await more(rare);
      if (r2 && r2.vals.length >= r.vals.length) {
        r = r2; used = rare;
        if (r.s.total > 15 && r.vals.length >= 3) {
          loose = true; const m3 = bothLeft() >= 6 ? fullModel(model, false) : null, r3 = m3 ? await more(m3) : null;
          if (r3?.vals.length >= 3) { r = r3; used = m3; loose = false; } else if (r3) { if (r3.vals.length) few ??= { r: r3, m: m3 }; narrow = false; }
        }
      }
    }
  }
  r ??= await sellersOf(rare || model, tight, wide);
  // "Most of these" let weaker items in: only listings about as strong as this one set its price, the rest say "at least".
  if (rare && used === rare && rare.stats.length > 1 && r.vals.length) {
    const peers = r.listings.filter((l) => likeness(l.item, rare.compared) >= 0.85), vals = sellerVals(peers);
    if (vals.length) r = { ...r, listings: peers, vals }; else { lacks = true; basis = "core"; }
  }
  // The search before any widening: its sellers are the "exact" price of the value row (valueOf).
  let exactR = basis === "exact" || basis === "rolls" ? r : null;
  // A waystone with too few matches: tier and pack size only (pack size sets most of its price).
  if (mapF && !byHand && r.vals.length < 3 && !mayWiden()) narrow = true;
  else if (mapF && !byHand && r.vals.length < 3) {
    const wider = structuredClone(model);
    for (const [k, x] of Object.entries(wider.filters.map_filters)) if (k !== "map_tier" && k !== "map_packsize") x.on = false;
    const r2 = await more(wider);
    if (r2?.vals.length > r.vals.length) { r = r2; used = wider; basis = "similar"; }
  }
  /*
   * A rare is never one of a kind, so what is compared is what buyers pay for (rareModel). (1) every such line at 90%,
   * from four lines on one of the smaller ones may be missing, (2) at 80% with one more missing, (3) by request: its
   * best line alone. From (2) on the listings are weighed against the item: only those about as strong set the price;
   * weaker ones say no more than "at least this much". Until 1.0.10 the two highest tiers were enough, whatever they
   * were: a 25 Divine staff could read as a few Exalted.
   */
  if (rare) for (const step of [1, 2]) {
    if (r.vals.length >= (step === 1 ? 3 : 1) || lacks) break; // sellers enough, or weaker items only: a wider search finds more of those
    if (step === 2 ? !wide : !mayWiden()) { narrow = true; break; }
    const m = rareModel(model, step), r2 = m && await more(m);
    if (!r2) break;
    const peers = step === 2 ? [] : r2.listings.filter((l) => likeness(l.item, m.compared) >= 0.85), vals = sellerVals(peers);
    if (vals.length > r.vals.length || (!r.vals.length && r2.vals.length)) {
      lacks = !vals.length; basis = lacks ? "core" : "similar"; used = m;
      r = { s: r2.s, listings: lacks ? r2.listings : peers, vals: lacks ? r2.vals : vals };
    }
    if (!wide) { narrow = r.vals.length < 3 || lacks; break; }
  }
  // The listings read, held against all of its lines: those as strong set the price; when they are all weaker, it is "at least".
  if (rare && r.vals.length && !lacks) {
    const like = r.listings.map((l) => likeness(l.item, whole)), peers = r.listings.filter((l, i) => like[i] >= 0.9), vals = sellerVals(peers);
    if (vals.length >= 3) { const first = exactR === r; r = { ...r, listings: peers, vals }; if (first) exactR = r; }
    else if (like.length && like.every((x) => x < 0.9)) loose = true; // near, none its equal
    if (vals.length < 3 && like.length && like.slice().sort((a, b) => a - b)[Math.floor(like.length / 2)] < 0.85) {
      exactR = null;
      // Its equals: the one or two the narrow search found, else items with all of its lines but one.
      let m = few?.m, rr = few?.r;
      if (!rr && loose && bothLeft() >= 6) {
        m = fullModel(model); const rows = m.stats[0].rows, keys = rows.filter((x) => isKey(x) && !x.pseudo), rest = rows.filter((x) => !keys.includes(x));
        if (rest.length >= 3) {
          for (const x of rest) if (x.min > 5) x.min = Math.floor(x.min * 0.85);
          m.stats = [{ type: "and", on: true, rows: keys }, { type: "count", on: true, min: rest.length - 1, rows: rest }];
          const found = await more(m), near = found?.listings.filter((l) => likeness(l.item, whole) >= 0.8) ?? [];
          if (near.length) rr = { s: found.s, listings: near, vals: sellerVals(near) }; narrow = false;
        }
      }
      if (rr?.vals.length) { r = rr; used = m; basis = "similar"; }
      // Listings with hardly half of it say nothing about it, not even "at least": the card offers the wider search.
      else if (!wide && like.every((x) => x < 0.6)) { r = { ...r, listings: [], vals: [] }; narrow = true; }
      else { lacks = true; basis = "core"; }
    }
  }
  // Still nobody: the same base with no mods, the floor its mods add to.
  if (!tight && !narrow && !unique && !rare && !byHand && !mapF && !plain && r.vals.length === 0 && (on.length || basis === "base")) {
    const floor = structuredClone(model); for (const x of floor.stats[0].rows) x.on = false;
    const r4 = await more(floor);
    if (r4?.vals.length) { r = r4; used = floor; basis = "floor"; }
  }
  const { s, listings, vals } = r;
  const all = { total: s.total, url: s.url, byHand, narrow, min: lacks || basis === "floor" || basis === "core", picks: model, unique, foil: !!model.foil, league, model: used, missing: mapF ? [] : model.missing, basis, exactTotal: basis === "similar" ? undefined : s.total };
  if (!s.ids.length) return { ...all, listings: [], reliability: "none" };
  const head = vals.slice(0, 10);
  // Similar items vary more than exact copies: the middle of up to 10 sellers. Exact copies: the middle of the
  // cheapest 5, not the single cheapest (measured 21 Dec: the cheapest alone sat 20–50% under what the next
  // sellers ask, and players reported items selling well above the estimate).
  const median = !head.length ? null : unique || basis === "similar" || basis === "near" ? head[Math.floor((head.length - 1) / 2)] : mid5(head);
  let reliability = !vals.length ? "none" : vals.length >= 6 ? "high" : vals.length >= 3 ? "medium" : "low";
  if ((loose || basis === "similar" || basis === "near" || basis === "name") && reliability === "high") reliability = "medium";
  if ((basis === "core" || basis === "floor") && reliability !== "none") reliability = "low";
  // Every copy of a unique with several rolls: the cheapest copies are the badly rolled ones.
  if (basis === "name" && rollsN >= 3 && reliability !== "none") reliability = "low";
  // A waystone is searched by its numbers, its mods are never searched: an unread mod line doesn't make its price unsure.
  if (basis === "base" || (model.missing?.length && !unique && !mapF)) reliability = vals.length ? "low" : "none";
  return { ...all, listings, sellers: vals.length, low: head[0] ?? null, median, high: head.length ? head[Math.min(head.length - 1, Math.ceil(head.length * 0.75))] : null, reliability, exaltPerDiv: rates?.exalted ? 1 / rates.exalted : null, sell: sellAt(listings, median), value: valueOf({ exactVals: exactR?.vals ?? [], vals, listings, basis, median, used }) };
}

/*
 * The value row (Ctrl+C card and Market): four prices a seller can act on, each with what it stands on.
 *   exact   — sellers of this very item (all its searched mods, rolls ≥90%); null when there are none
 *   similar — the widened search's middle (most mods / rolls ~70%, the two key mods, or the bare base)
 *   avg     — the middle half of the sellers found (a trimmed mean) with the range, not the single cheapest
 *   sell    — quick: the cheapest recent listing; patient: the upper middle of the asks
 * A price from the bare base ("floor") is what an item with none of these mods sells for: this one is worth more.
 */
export function valueOf({ exactVals = [], vals = [], listings = [], basis, median, used, chaosDiv }) {
  const r3 = (x) => (x == null ? null : Math.round(x * 1000) / 1000);
  const widenedBasis = ["similar", "near", "name", "core", "floor"].includes(basis);
  const head = vals.slice(0, 12);
  const exact = exactVals.length ? { div: r3(mid5(exactVals)), n: exactVals.length } : null;
  const rows = (used?.stats ?? []).flatMap((g) => g.rows ?? []).filter((x) => x.on).length;
  const similar = widenedBasis && head.length ? { div: r3(head[Math.floor((head.length - 1) / 2)]), n: head.length, basis, mods: rows } : null;
  let avg = null;
  if (head.length >= 2) { const cut = Math.floor(head.length / 4), mid = head.slice(cut, head.length - cut); avg = { div: r3(mid.reduce((a, b) => a + b, 0) / mid.length), low: r3(head[0]), high: r3(head.at(-1)), n: head.length }; }
  // Quick sale from real asks only: a recent "1 Chance Orb" lure under the sellers' floor (sellerVals drops those) isn't a price to undercut.
  const q = sellAt(head.length ? listings.filter((l) => l.div != null && l.div >= head[0] * 0.98) : listings, median);
  const p75 = head.length ? head[Math.min(head.length - 1, Math.ceil(head.length * 0.75) - 1)] : null;
  const patient = p75 != null && q && p75 > q.div * 1.08 ? r3(p75) : null;
  const sell = q ? { quick: q.div, from: q.from, n: q.n, patient } : null;
  return { exact, similar, avg, sell, floor: basis === "floor" || basis === "core", unit: askUnit(listings, chaosDiv ?? rates?.chaos) };
}
/*
 * The currency to write the ask in: chaos when most sellers of similar items ask chaos (one listing per seller),
 * so the player can type the same number into the listing. Exalted / Divine otherwise; small currencies
 * (alchemy, regal…) are rarely used for prices and swing in value, so they never set the unit.
 */
export function askUnit(listings, chaosDiv) {
  if (!chaosDiv) return null;
  const by = new Map();
  for (const l of listings ?? []) if (l.seller != null && l.div != null && !by.has(l.seller)) by.set(l.seller, l.currency);
  const cur = [...by.values()], chaos = cur.filter((c) => c === "chaos").length;
  return cur.length >= 3 && chaos / cur.length > 0.5 ? { cur: "chaos", perDiv: 1 / chaosDiv, share: Math.round((chaos / cur.length) * 100) } : null;
}

/** The middle of the cheapest 5 seller prices (sorted ascending). */
function mid5(vals) { const v = vals.slice(0, 5); return v.length ? v[Math.floor((v.length - 1) / 2)] : null; }
/*
 * What to list it for: the cheapest listing of the last 3 days (old listings that haven't sold are usually
 * overpriced). With no recent listing, the estimate. Not under them: players reported items selling well above
 * the old "5% under the cheapest" (21 Dec).
 */
function sellAt(listings, estimate) {
  const day = 24 * 3600e3, now = Date.now();
  const priced = (listings ?? []).filter((l) => l.div != null && l.div > 0);
  const recent = priced.filter((l) => l.indexed && now - Date.parse(l.indexed) < 3 * day).sort((a, b) => a.div - b.div);
  if (recent.length) return { div: Math.round(recent[0].div * 1000) / 1000, from: "recent", n: recent.length };
  if (estimate != null) return { div: Math.round(estimate * 1000) / 1000, from: "estimate", n: priced.length };
  return null;
}

/**
 * Currency exchange (the trade site's Exchange tab): offers for `want` paid in `have`, cheapest first.
 * Each offer: seller, how much of `have` for how much of `want`, stock, the whisper to send.
 */
export async function exchange({ want, have, minimum, status = "online" }) {
  const body = { engine: "new", query: { status: { option: status }, have: [].concat(have).filter(Boolean), want: [].concat(want).filter(Boolean), ...(n2(minimum) ? { minimum: n2(minimum) } : {}) }, sort: { have: "asc" } };
  const r = await json(`${BASE}/exchange/poe2/${encodeURIComponent(league)}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const offers = [];
  for (const x of Object.values(r.result ?? {})) {
    const l = x.listing ?? {};
    for (const o of l.offers ?? []) {
      const pay = o.exchange ?? {}, get = o.item ?? {};
      const fill = (t, a) => String(t ?? "").replace("{0}", a);
      offers.push({ id: x.id, seller: l.account?.name ?? "", character: l.account?.lastCharacterName ?? "", online: !!l.account?.online, indexed: l.indexed,
        pay: { currency: pay.currency, amount: pay.amount }, get: { currency: get.currency, amount: get.amount, stock: get.stock },
        ratio: get.amount ? pay.amount / get.amount : null,
        whisper: l.whisper ? fill(fill(l.whisper, fill(get.whisper, get.amount)).replace("{1}", fill(pay.whisper, pay.amount)), "") : null });
    }
  }
  return { offers, total: r.total ?? offers.length, url: `https://www.pathofexile.com/trade2/exchange/poe2/${encodeURIComponent(league)}?q=${encodeURIComponent(JSON.stringify({ exchange: body.query }))}` };
}

/** A trade site link ("…/trade2/search/poe2/<league>/<id>") → its saved query, for Import. */
export async function loadSearch(url) {
  const m = String(url).match(/trade2\/search\/poe2\/([^/?#]+)\/([A-Za-z0-9]+)/);
  if (!m) throw new Error(LT("Bu bir trade arama linki değil.", "This isn't a trade search link."));
  const r = await json(`${BASE}/search/poe2/${m[1]}/${m[2]}`);
  return r.query ?? r;
}

/** A trade site query (an imported link, the Roadmap's searches) → the search model, so it opens in the same panel. */
let statTexts = null;
const statText = (id) => { statTexts ??= new Map((RAW.stats ?? []).flatMap((g) => g.entries.map((e) => [e.id, e.text]))); return statTexts.get(id) ?? id; };
export function queryToModel(q, title) {
  const m = { status: q.status?.option ?? "securable", sort: { price: "asc" }, title, filters: {} };
  // A site link may carry { option, discriminator } (legacy uniques): unwrapped into name/type + disc.
  for (const k of ["name", "type", "term"]) if (q[k] != null) { m[k] = typeof q[k] === "object" ? q[k].option : q[k]; if (q[k]?.discriminator) m.disc = q[k].discriminator; }
  m.stats = (q.stats ?? []).map((g) => ({ type: g.type ?? "and", on: !g.disabled, min: g.value?.min, max: g.value?.max,
    rows: (g.filters ?? []).map((f) => ({ id: f.id, text: statText(f.id), min: f.value?.min, max: f.value?.max, weight: f.value?.weight, option: f.value?.option, on: !f.disabled })) }));
  if (!m.stats.length) m.stats = [{ type: "and", on: true, rows: [] }];
  for (const [g, v] of Object.entries(q.filters ?? {})) {
    m.filters[g] = {};
    for (const [id, f] of Object.entries(v.filters ?? {})) m.filters[g][id] = typeof f === "string" ? { on: !v.disabled, input: f } : { on: !v.disabled, ...f };
  }
  m.filters.status_filters = { status: { on: true, option: m.status } };
  return m;
}

/** Everything the Market view draws its panels from (the trade site's own lists). */
export const marketData = () => ({ league, leagues: RAW.leagues ?? [league], filters: RAW.filters ?? [], stats: (RAW.stats ?? []).map((g) => ({ id: g.id, label: g.label, entries: g.entries.map((e) => [e.id, e.text, e.option ? e.option.options.map((o) => [o.id, o.text]) : null]) })),
  items: (RAW.items ?? []).map((g) => ({ id: g.id, label: g.label, entries: g.entries.map((e) => [e.name ?? "", e.type, e.flags?.unique ? 1 : 0, e.disc ?? null]) })),
  static: (RAW.static ?? []).map((g) => ({ id: g.id, label: g.label, entries: g.entries.map((e) => [e.id, e.text, e.image ? `https://web.poecdn.com${e.image}` : null]) })), exaltPerDiv: rates?.exalted ? 1 / rates.exalted : null, rates });


/* ---------- currency and other exchange items: poe.ninja's exchange overview (GGG's hourly aggregate) ---------- */
const NINJA_TYPES = ["Currency", "Fragments", "Runes", "SoulCores", "Essences", "Verisium", "UncutGems", "LineageSupportGems", "Breach", "Delirium", "Ritual", "Expedition", "Abyss", "Idols"];
let ninja = null, ninjaAt = 0;
export async function ninjaPrice(name) {
  if (!ninja || Date.now() - ninjaAt > 10 * 60e3) {
    const map = new Map();
    for (const type of NINJA_TYPES) {
      try {
        const d = await json(`https://poe.ninja/poe2/api/economy/exchange/current/overview?league=${encodeURIComponent(league)}&type=${type}`);
        const names = new Map([...(d.core?.items ?? []), ...(d.items ?? [])].map((i) => [i.id, i.name]));
        for (const l of d.lines ?? []) map.set((names.get(l.id) ?? l.id).toLowerCase(), { value: l.primaryValue, volume: l.volumePrimaryValue ?? null, change7d: l.sparkline?.totalChange ?? null, type });
        if (d.core?.rates?.exalted) rates.exalted = 1 / d.core.rates.exalted;
      } catch {}
    }
    ninja = map; ninjaAt = Date.now();
  }
  return ninja.get(String(name).toLowerCase()) ?? null;
}

/**
 * Unique prices from poe.ninja (one per unique: its cheapest variant), in Divine, kept 30 minutes. For the
 * uniques an Orb of Chance could make out of a normal base. Since 1.0 poe.ninja quotes uniques in Exalted.
 */
let ninjaU = null, ninjaUAt = 0;
export async function ninjaUnique(name) {
  if (!ninjaU || Date.now() - ninjaUAt > 30 * 60e3) {
    const map = new Map();
    for (const type of ["UniqueWeapons", "UniqueArmours", "UniqueAccessories", "UniqueFlasks", "UniqueJewels", "UniqueCharms"]) {
      try {
        const d = await json(`https://poe.ninja/poe2/api/economy/stash/current/item/overview?league=${encodeURIComponent(league)}&type=${type}`);
        const toDiv = d.core?.primary === "exalted" ? d.core.rates?.divine ?? null : 1;
        if (toDiv == null) continue;
        for (const l of d.lines ?? []) { const k = l.name.toLowerCase(), v = l.primaryValue * toDiv; if (!map.has(k) || map.get(k) > v) map.set(k, v); }
      } catch {}
    }
    ninjaU = map; ninjaUAt = Date.now();
  }
  return ninjaU.get(String(name).toLowerCase()) ?? null;
}

/** Exalted per Divine as the price checks use it (null before the first rates load). */
export const exaltPerDiv = () => (rates?.exalted ? 1 / rates.exalted : null);

/** "0.42 div" or "27 ex" or "3 chaos": the friendliest unit for a Divine amount. */
export function fmt(div, exPerDiv) {
  if (div == null) return "?";
  if (div >= 1) return `${Math.round(div * 10) / 10} div`;
  // Cheap currency (a fraction of an Exalted) keeps two significant digits instead of rounding to "0".
  const sig = (x) => Number(x.toPrecision(2));
  if (exPerDiv) { const ex = div * exPerDiv; return ex >= 1 ? `${Math.round(ex * 10) / 10} ex` : `${sig(ex)} ex`; }
  return `${div >= 0.01 ? Math.round(div * 1000) / 1000 : sig(div)} div`;
}

/* ---------- searches for what the build needs (Yol Haritası → "Markette ara") ---------- */
// A build stat key (item.mjs STATS) → the trade site's mod text (numbers as #, no sign); "pseudo." ids are used as they are.
const STAT_TEXT = {
  chaosSpellLevels: "# to Level of all Chaos Spell Skills", spellLevels: "# to Level of all Spell Skills", chaosLevels: "# to Level of all Chaos Skills",
  fireSpellLevels: "# to Level of all Fire Spell Skills", coldSpellLevels: "# to Level of all Cold Spell Skills", lightningSpellLevels: "# to Level of all Lightning Spell Skills", physSpellLevels: "# to Level of all Physical Spell Skills",
  minionLevels: "# to Level of all Minion Skills", projectileLevels: "# to Level of all Projectile Skills", fireDamage: "#% increased Fire Damage", coldDamage: "#% increased Cold Damage", lightningDamage: "#% increased Lightning Damage",
  attackSpeed: "#% increased Attack Speed", critChance: "#% increased Critical Hit Chance", critDamage: "#% increased Critical Damage Bonus", strength: "# to Strength", dexterity: "# to Dexterity",
  spellDamage: "#% increased Spell Damage", moreSpellDamage: "#% more Spell Damage", es: "# to maximum Energy Shield", chaosDamage: "#% increased Chaos Damage", castSpeed: "#% increased Cast Speed", critSpell: "#% increased Critical Hit Chance for Spells",
  esFlat: "# to maximum Energy Shield", esInc: "#% increased Energy Shield", life: "# to maximum Life", mana: "# to maximum Mana", manaRegen: "#% increased Mana Regeneration Rate",
  manaOnKill: "Recover #% of maximum Mana on Kill", spirit: "# to Spirit", movementSpeed: "#% increased Movement Speed", intelligence: "# to Intelligence",
  allRes: "#% to all Elemental Resistances", fireRes: "#% to Fire Resistance", coldRes: "#% to Cold Resistance", lightningRes: "#% to Lightning Resistance", chaosRes: "#% to Chaos Resistance",
  res: "pseudo.pseudo_total_elemental_resistance", decay: "#% increased Magnitude of Decay", skillDuration: "#% increased Skill Effect Duration", rarity: "#% increased Rarity of Items found",
};
// The overlay's item classes → the trade site's category filter.
const CATEGORY = { "One Hand Maces": "weapon.onemace", "Two Hand Maces": "weapon.twomace", "One Hand Swords": "weapon.onesword", "Two Hand Swords": "weapon.twosword", "One Hand Axes": "weapon.oneaxe", "Two Hand Axes": "weapon.twoaxe", Traps: "weapon.trap", "Tower Shields": "armour.towershield", Targes: "armour.targe", "Crest Shields": "armour.crestshield", Wands: "weapon.wand", Wand: "weapon.wand", Staves: "weapon.staff", Staff: "weapon.staff", Quarterstaves: "weapon.warstaff", Crossbows: "weapon.crossbow", Bows: "weapon.bow", Sceptres: "weapon.sceptre", Spears: "weapon.spear", Talismans: "weapon.talisman", Maces: "weapon.onemace", Swords: "weapon.onesword", Axes: "weapon.oneaxe", Daggers: "weapon.dagger", Claws: "weapon.claw", Flails: "weapon.flail",
  Foci: "armour.focus", Focus: "armour.focus", Shields: "armour.shield", Bucklers: "armour.buckler", Quivers: "armour.quiver", Helmets: "armour.helmet", "Body Armours": "armour.chest", Gloves: "armour.gloves", Boots: "armour.boots",
  Rings: "accessory.ring", Amulets: "accessory.amulet", Belts: "accessory.belt", Jewels: "jewel", Jewel: "jewel", "Life Flasks": "flask.life", "Mana Flasks": "flask.mana", Charms: "flask.charm" };
const ARMOUR = /^armour\./, CRAFTED = /^(weapon|armour|accessory|jewel)/;

/** A slot target (its wanted stats at this level) → a trade query: the right category, items you can wear now, most of the wanted stats. */
export function slotQuery(slot, stage, level) {
  const category = (stage.classes ?? slot.classes).map((c) => CATEGORY[c]).find(Boolean) ?? null;
  const filters = [];
  for (const w of stage.want.slice().sort((a, b) => b.weight - a.weight)) {
    // The same target reads "Attack Skills" on a weapon and "Melee Skills" on an amulet or gloves.
    const t = w.stat === "attackLevels" ? `# to Level of all ${/^weapon/.test(category ?? "") ? "Attack" : "Melee"} Skills` : STAT_TEXT[w.stat];
    if (!t) continue;
    let id = t.startsWith("pseudo.") ? t : null;
    if (!id) { const e = stats?.get(tpl(t)); id = e && ((category && ARMOUR.test(category) && e.explicitLocal) || e.explicit || e.implicit); }
    if (id && !filters.some((f) => f.id === id)) filters.push({ id, value: { min: w.target } });
    if (filters.length === 5) break;
  }
  const need = filters.length <= 2 ? filters.length : Math.ceil(filters.length * 0.6), dps = stage.want.find((w) => w.stat === "dps")?.target;
  return {
    status: { option: "securable" },
    stats: filters.length ? [{ type: "count", value: { min: need }, filters }] : [{ type: "and", filters: [] }],
    filters: { type_filters: { filters: { rarity: { option: "nonunique" }, ...(category ? { category: { option: category } } : {}) } }, ...(dps ? { equipment_filters: { filters: { dps: { min: dps } } } } : {}), ...(level ? { req_filters: { filters: { lvl: { max: level } } } } : {}) },
  };
}
const LOCAL_HIT = /^Adds .* Damage$|increased (Physical Damage|Attack Speed)$/i; // inside a weapon's DPS
/**
 * "Search in Market" for a guide's slot: two searches made from the item the guide plans, not from a fixed stat list
 * (until 1.0.11 only 362 of the 888 lines buyers pay for were asked for, so gloves were searched by +1 Projectile Skills alone).
 * near: its key lines at the guide's own level and its other lines (all but one from the fifth on) at 80%; then, each for when hardly anyone
 * sells the one before, mid: most of them at 70%, and wide: half of them at 55%. null: nothing planned to search by.
 * Live, 28 Dec 2026: with two thirds of the lines at 75% as the first search, 9 of 12 slots matched 10,000 listings and the
 * cheapest carried a line or two of the guide's; a ring planned with three lines was searched by one.
 */
export function guideQueries(slot, stage, level) {
  const cls = (stage.classes ?? slot.classes ?? [])[0], category = (stage.classes ?? slot.classes ?? []).map((c) => CATEGORY[c]).find(Boolean) ?? null;
  if (!stage.item?.mods?.length || !category) return null;
  const dps = stage.want?.find((w) => w.stat === "dps")?.target;
  const item = { itemClass: cls, rarity: "Rare", name: "", base: stage.item.base, text: "", stats: {}, itemLevel: Math.max(1, Math.min(82, (stage.to ?? 100) + 2)), mods: stage.item.mods.filter((l) => !/^Grants Skill|^Allocates /.test(l) && !(dps && LOCAL_HIT.test(l))) };
  const all = fullModel(itemModel(item))?.stats[0].rows ?? [], first = itemModel(item).stats[0].rows;
  const rows = all.map((r) => { const f = first.find((x) => x.id === r.id); return { id: r.id, ids: r.ids, line: r.line ?? r.text, key: isKey(r) && !(/Movement Speed/i.test(r.line ?? r.text) && (f?.v ?? f?.min ?? 0) < 10), w: power(r), v: f?.v ?? (f?.min != null ? f.min / 0.9 : null) }; })
    .sort((a, b) => b.key - a.key || b.w - a.w).filter((r, i) => r.key || (!/total_(strength|dexterity|intelligence)/.test(r.id) && (r.w >= 0.7 || i < 4))).slice(0, 8); // a plain item is its small lines
  const def = Object.entries(stage.item.def ?? {});
  if (!rows.length && !dps && !def.length) return null;
  const make = (part, share) => {
    const at = (r) => (r.v == null ? {} : { value: r.v < 0 ? { max: undefined, min: Math.floor(r.v * 1.25) } : { min: /to Level of all/i.test(r.line) || r.v <= 3 ? Math.floor(r.v) : Math.floor(r.v * (r.key ? Math.max(part, 0.8) : part)) } });
    const keys = rows.filter((r) => r.key), rest = rows.filter((r) => !r.key), f = (r) => ({ id: r.id, ...at(r) });
    const stats = []; if (keys.length) stats.push({ type: "and", filters: keys.map(f) });
    if (rest.length) stats.push({ type: "count", value: { min: share === 1 ? (rest.length <= 4 ? rest.length : rest.length - 1) : Math.max(1, Math.round(rest.length * share)) }, filters: rest.map(f) });
    const eq = { ...(dps ? { dps: { min: Math.floor(dps * (part + 0.1)) } } : {}), ...Object.fromEntries(def.map(([k, v]) => [k, { min: Math.floor(v * part) }])) };
    return { status: { option: "securable" }, stats: stats.length ? stats : [{ type: "and", filters: [] }], filters: { type_filters: { filters: { rarity: { option: "nonunique" }, category: { option: category } } }, ...(Object.keys(eq).length ? { equipment_filters: { filters: eq } } : {}), ...(level ? { req_filters: { filters: { lvl: { max: level } } } } : {}) } };
  };
  return { near: make(0.8, 1), mid: make(0.7, 0.67), wide: make(0.55, 0.5) };
}
export const uniqueQuery = (name) => ({ status: { option: "securable" }, name, filters: { type_filters: { filters: { rarity: { option: "unique" } } } } });
/**
 * A unique the guide wears in maps, by its rolls: near is most of its rolls no further under the guide's than a quarter of
 * their range, wide any copy with the lines not every copy has. While leveling any copy does: null, searched by name.
 */
export function uniqueQueries(u) {
  if (!u?.item?.mods?.length || (u.to ?? 100) <= 65) return null;
  const rows = itemModel({ itemClass: "", rarity: "Unique", name: u.name, base: u.item.base, text: "", stats: {}, itemLevel: 82, mods: u.item.mods.filter((l) => !/^Allocates |^Grants Skill/.test(l)) }).stats[0].rows; // an amulet's anoint is the player's own
  const must = [...new Set(rows.filter((r) => r.variant).map((r) => r.id))].map((id) => ({ id })), rolls = [];
  for (const r of rows) {
    if (r.variant || r.fixed || !r.range || r.v == null || r.kind === "implicit" || /Light Radius|Presence Area of Effect|Attribute Requirements/i.test(r.line ?? "")) continue;
    // A lower number is the good one where the range is written as "reduced …": there the limit is a maximum.
    const [lo, hi] = r.range, slack = (hi - lo) * 0.25, whole = Number.isInteger(r.v), low = r.max != null && r.min == null;
    if (r.v < lo || r.v > hi || rolls.some((x) => x.id === r.id)) continue; // read in another unit than its range, or the same stat twice
    const v = low ? r.v + slack : Math.max(lo, r.v - slack);
    rolls.push({ id: r.id, value: low ? { max: whole ? Math.ceil(v) : Math.round(v * 10) / 10 } : { min: whole ? Math.floor(v) : Math.round(v * 10) / 10 } });
  }
  if (!rolls.length && !must.length) return null;
  const make = (withRolls) => { const stats = []; if (must.length) stats.push({ type: "and", filters: must }); if (withRolls && rolls.length) stats.push({ type: "count", value: { min: rolls.length <= 2 ? rolls.length : Math.round(rolls.length * 0.7) }, filters: rolls }); return { ...uniqueQuery(u.name), ...(stats.length ? { stats } : {}) }; };
  return { near: make(true), wide: make(false) };
}
/**
 * A listing on the official site: the same search narrowed to its seller. Travelling is done there, by the
 * player, with the site's own button. The overlay must never send that request (or the site's whisper
 * request) itself: GGG's web developers told Path of Building that doing so gets players banned
 * (PathOfBuilding-PoE2 pull 1306, Dec 2025). test/noaccount.test.mjs guards this.
 */
export function listingUrl(body, seller) {
  const b = structuredClone(body), f = ((b.query.filters ??= {}).trade_filters ??= { filters: {} });
  (f.filters ??= {}).account = { input: seller };
  return siteUrl(b);
}
