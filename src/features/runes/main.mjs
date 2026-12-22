// Rune Rewards: bundled reward data (runes, alloys, crests, Verisium; runeforging; legacy runes) and
// live poe.ninja prices for it. Falls back to the bundled snapshot when the price fetch fails.
export function register(ctx) {
  const { ipcMain, fs, path, USER, load } = ctx;
  const data = load(path.join(ctx.ROOT, "src/features/runes/data/runes.json"), { rewards: [], forge: [], legacy: [] });
  const cache = (k) => path.join(USER(), `cache-${k}.json`);
  let live = null, liveAt = 0;
  ipcMain.handle("runes:data", () => data);
  // { name: { value (div), change7d } } for every reward + "exPerDiv"; null when poe.ninja is unreachable.
  ipcMain.handle("runes:prices", async () => {
    if (live && Date.now() - liveAt < 10 * 60e3) return live;
    try {
      const t = ctx.mod.trade;
      await t.init((k) => load(cache(k), null), (k, d) => fs.writeFileSync(cache(k), JSON.stringify(d)));
      const out = {}, names = [...data.rewards.map((r) => r.n), "Exalted Orb"];
      for (const n of names) { const p = await t.ninjaPrice(n); if (p) out[n] = { value: p.value, change7d: p.change7d }; }
      if (!Object.keys(out).length) return null;
      live = { prices: out, exPerDiv: out["Exalted Orb"]?.value ? 1 / out["Exalted Orb"].value : null, at: Date.now() }; liveAt = Date.now();
      return live;
    } catch { return null; }
  });
}
