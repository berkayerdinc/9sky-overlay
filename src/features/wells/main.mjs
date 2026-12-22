// Well of Souls: bundled lich (desecrated) mod pools per item class, omens and bones, with live
// poe.ninja prices for the omens and bones (bundled snapshot when offline).
export function register(ctx) {
  const { ipcMain, fs, path, USER, load } = ctx;
  const data = load(path.join(ctx.ROOT, "src/features/wells/data/wells.json"), { mods: {}, omens: [], bones: [] });
  const cache = (k) => path.join(USER(), `cache-${k}.json`);
  let live = null, liveAt = 0;
  ipcMain.handle("wells:data", () => data);
  ipcMain.handle("wells:prices", async () => {
    if (live && Date.now() - liveAt < 10 * 60e3) return live;
    try {
      const t = ctx.mod.trade;
      await t.init((k) => load(cache(k), null), (k, d) => fs.writeFileSync(cache(k), JSON.stringify(d)));
      const out = {};
      for (const n of [...data.omens.map((o) => o.n), ...data.bones.map((b) => b.n), "Exalted Orb"]) { const p = await t.ninjaPrice(n); if (p) out[n] = { value: p.value, change7d: p.change7d }; }
      if (!Object.keys(out).length) return null;
      live = { prices: out, exPerDiv: out["Exalted Orb"]?.value ? 1 / out["Exalted Orb"].value : null }; liveAt = Date.now();
      return live;
    } catch { return null; }
  });
}
