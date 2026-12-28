// Market (main process): the official trade site inside the overlay, as PoE Overlay II has it.
// Search with every filter the site offers, results as item cards (Hideout'a git, whisper), more pages,
// search tabs and favourites (kept in state.market) and Exchange (currency). Travelling, live search and
// everything else that needs the player's account happens on the site itself (main.js openTradeSite).
// All trade requests go through trade.mjs, which keeps to the site's own rate limits.
export function register(ctx) {
  const { ipcMain, mod, state, save } = ctx;
  const T = () => mod.trade;
  const wrap = async (fn) => { try { await ctx.tradeInit(); return await fn(); } catch (e) { return { error: e.message, retryAt: e.retryAt ?? null, own: !!e.own }; } };
  // When searching is possible again (the Market's countdown).
  ipcMain.handle("market:limits", async () => { await ctx.tradeInit().catch(() => {}); return T().limits(); });

  ipcMain.handle("market:data", () => wrap(() => T().marketData()));
  ipcMain.handle("market:search", (_e, model) => wrap(() => T().marketSearch(model)));
  ipcMain.handle("market:more", (_e, id, ids) => wrap(async () => ({ listings: await T().fetchFull(id, ids) })));
  ipcMain.handle("market:exchange", (_e, q) => wrap(() => T().exchange(q)));
  ipcMain.handle("market:import", (_e, url) => wrap(async () => ({ model: T().queryToModel(await T().loadSearch(url)) })));
  ipcMain.handle("market:site", (_e, model, id) => wrap(async () => { ctx.shell.openExternal(T().siteUrl(T().toQuery(model), id)); return { ok: true }; }));
  // Tabs and favourites survive restarts (the models only, not the results).
  ipcMain.handle("market:state", () => state.market ?? null);
  ipcMain.handle("market:save", (_e, m) => { state.market = m; save(); return true; });

  // The official site in the overlay's window: its start page, one search with all its lines, or one listing.
  ipcMain.handle("market:trade-site", () => wrap(async () => { ctx.openTradeSite(T().siteUrl({ query: { status: { option: "securable" } } }).split("?")[0]); return { ok: true }; }));
  ipcMain.handle("market:site-search", (_e, model) => wrap(async () => { ctx.openTradeSite(T().siteUrl(T().toQuery(model))); return { ok: true }; }));
  ipcMain.handle("market:listing", (_e, body, l) => wrap(async () => { if (!body?.query || !l?.seller) return { ok: false }; ctx.openTradeSite(T().listingUrl(body, l.seller)); ctx.visited(l); return { ok: true }; }));
}
