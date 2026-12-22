// Ekonomi data (main process): league-aware exchange prices. Source: ninthskygames.com's own API
// (/api/poe2/economy: poe.ninja's PoE2 exchange data with the site's item art), poe.ninja directly
// when the site does not answer. Answers are kept 10 minutes per league + category.
// IPC: economy:leagues → [names], economy:list(league, cat) → Economy, economy:all(league) → { cat: Economy }.
const NINJA = "https://poe.ninja/poe2/api/economy";
const UA = { "User-Agent": "9SKY-Overlay (contact: hello@ninthskygames.com)", Accept: "application/json" };
// Exchange categories of the site API (slug → poe.ninja type); uniques are listings, not exchange prices.
export const CATS = { currency: "Currency", fragments: "Fragments", runes: "Runes", "soul-cores": "SoulCores", essences: "Essences", ritual: "Ritual", breach: "Breach", delirium: "Delirium", idols: "Idols", "lineage-support-gems": "LineageSupportGems", "uncut-gems": "UncutGems", abyss: "Abyss", expedition: "Expedition", verisium: "Verisium" };
const TTL = 10 * 60e3;

export function register(ctx) {
  const cache = new Map(); // key → { at, data } (data null: nothing fetched)
  const get = async (url, ms = 8000) => { const r = await ctx.net.fetch(url, { headers: UA, signal: AbortSignal.timeout(ms) }); if (!r.ok) throw new Error(String(r.status)); return r.json(); };
  const abs = (a) => (!a || a.endsWith("/") ? null : a.startsWith("http") ? a : ctx.SITE + a);
  // The panel's CSP allows images from ninthskygames.com only: other art (poe.ninja's) becomes a data: URL.
  const imgs = new Map();
  const inline = async (lines) => {
    const todo = [...new Set(lines.map((l) => l.art).filter((u) => u && !u.startsWith(ctx.SITE) && !u.startsWith("data:") && !imgs.has(u)))];
    for (let i = 0; i < todo.length; i += 8) await Promise.all(todo.slice(i, i + 8).map(async (u) => {
      try { const r = await ctx.net.fetch(u, { headers: UA, signal: AbortSignal.timeout(6000) }); imgs.set(u, r.ok ? `data:${r.headers.get("content-type") || "image/webp"};base64,${Buffer.from(await r.arrayBuffer()).toString("base64")}` : null); } catch { imgs.set(u, null); }
    }));
    for (const l of lines) if (l.art && !l.art.startsWith(ctx.SITE)) l.art = imgs.get(l.art) ?? null;
  };

  // poe.ninja directly: the same line shape the site API answers with (art = poe.ninja's image).
  async function ninja(league, cat) {
    const d = await get(`${NINJA}/exchange/current/overview?league=${encodeURIComponent(league)}&type=${CATS[cat]}`);
    if (!d?.lines || !d.core?.rates) return null;
    const items = new Map([...(d.core.items ?? []), ...(d.items ?? [])].map((i) => [i.id, i]));
    const lines = d.lines.map((l) => { const it = items.get(l.id); return { id: l.id, name: it?.name ?? l.id, art: abs(it?.image), value: l.primaryValue, change7d: l.sparkline?.totalChange ?? null, spark: l.sparkline?.data ?? [], volume: l.volumePrimaryValue ?? null, pair: l.maxVolumeCurrency ? { id: l.maxVolumeCurrency, name: items.get(l.maxVolumeCurrency)?.name ?? l.maxVolumeCurrency, rate: l.maxVolumeRate } : null }; });
    return { league, category: cat, fetchedAt: new Date().toISOString(), rates: d.core.rates, lines, source: "poe.ninja" };
  }
  async function list(league, cat) {
    if (!CATS[cat]) return null;
    const key = `${league}|${cat}`, hit = cache.get(key);
    if (hit && Date.now() - hit.at < TTL) return hit.data;
    let data = null;
    try {
      const d = await get(`${ctx.SITE}/api/poe2/economy?league=${encodeURIComponent(league)}&category=${cat}&locale=${ctx.lang()}`);
      if (d?.lines) data = { ...d, source: "ninthskygames.com", lines: d.lines.map((l) => ({ id: l.id, name: l.name, art: abs(l.art), value: l.value, change7d: l.change7d, spark: l.spark, volume: l.volume, pair: l.pair ? { id: l.pair.id, name: l.pair.name, rate: l.pair.rate } : null })) };
    } catch {}
    // The site's copy can be an update behind; the Ctrl+C card, Rune Rewards and Well of Souls read poe.ninja itself.
    // So the numbers come from there and the site's lines keep their art: every page shows the same price.
    try {
      const n = await ninja(league, cat);
      if (n?.lines?.length) { const art = new Map((data?.lines ?? []).map((l) => [l.id, l.art])); data = { ...n, lines: n.lines.map((l) => ({ ...l, art: art.get(l.id) ?? l.art })) }; }
    } catch {}
    if (data) { data.lines = data.lines.filter((l) => l.value > 0).sort((a, b) => b.value - a.value); await inline(data.lines); }
    if (data || !hit) cache.set(key, { at: data ? Date.now() : Date.now() - TTL + 30e3, data: data ?? hit?.data ?? null }); // failure: retry in 30 s
    return data ?? hit?.data ?? null;
  }
  let leagues = null, leaguesAt = 0;
  ctx.ipcMain.handle("economy:leagues", async () => {
    if (leagues && Date.now() - leaguesAt < 60 * 60e3) return leagues;
    try { const l = (await get(`${NINJA}/leagues`)).map((x) => x.name).filter((n) => !/Early Access/i.test(n)); if (l.length) { leagues = l; leaguesAt = Date.now(); } } catch {}
    return leagues ?? ["Standard"];
  });
  ctx.ipcMain.handle("economy:list", (_e, league, cat) => list(league, cat));
  ctx.ipcMain.handle("economy:all", async (_e, league) => Object.fromEntries((await Promise.all(Object.keys(CATS).map(async (c) => [c, await list(league, c)]))).filter(([, d]) => d)));
}
