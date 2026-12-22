// Eşya bilgisi: the last Ctrl+C item in full (base, class, requirements, implicit / explicit mods,
// item level, flags), its picture and its page on ninthskygames.com. The clipboard still holds the
// item text when main sends "judged", so the view asks for it right then; the last one is kept.
export function register(ctx) {
  const { ipcMain, path, load, clipboard } = ctx;
  const urls = load(path.join(ctx.ROOT, "src/features/iteminfo/data/site-items.json"), {});
  let last = null;
  const KIND = /\s\((implicit|rune|enchant|desecrated|fractured|crafted|scourge)\)$/i;
  function detail(text) {
    const it = ctx.mod.item.parseItem(text);
    if (!it) return null;
    const blocks = text.replace(/\r/g, "").split(/\n-{4,}\n/).map((b) => b.split("\n").map((l) => l.trim()).filter(Boolean)).slice(1);
    const req = {}, props = [], implicit = [], explicit = [], rune = [], enchant = [], flags = [], notes = [];
    let sockets = null, flavour = [];
    const isProp = (l) => !KIND.test(l) && !/^Grants Skill/.test(l) && /^[A-Z][\w' ]+: .+/.test(l) && !/^(Requires|Item Level|Sockets|Note)/.test(l) && !/[%+]\d|\d% /.test(l.split(": ")[0]);
    blocks.forEach((b, bi) => {
      if (b.every((l) => /^(Corrupted|Mirrored|Unidentified|Sanctified|Unmodifiable|Split|Fractured Item|Desecrated Item)$/i.test(l))) { flags.push(...b); return; }
      if (b[0]?.startsWith("Note:")) { notes.push(...b.map((l) => l.replace(/^Note:\s*/, ""))); return; }
      if (b[0] === "Requirements:" || b[0]?.startsWith("Requires:")) {
        const s = b.join(", ").replace(/^Requirements:,?\s*|^Requires:\s*/, "");
        for (const m of s.matchAll(/(Level|Str|Dex|Int|Strength|Dexterity|Intelligence):?\s*(\d+)|(\d+)\s*(Str|Dex|Int)\b/gi)) { const k = (m[1] ?? m[4]).slice(0, 3).toLowerCase(), v = Number(m[2] ?? m[3]); req[k === "lev" ? "level" : k] = v; }
        return;
      }
      if (b.length === 1 && b[0].startsWith("Item Level:")) return;
      if (b.length === 1 && b[0].startsWith("Sockets:")) { sockets = b[0].slice(8).trim(); return; }
      if (b.every(isProp)) { props.push(...b); return; }
      // Mod lines: tagged ones by their suffix, the rest explicit; a unique's last untagged block of plain words is its flavour text.
      const untagged = b.filter((l) => !KIND.test(l));
      if (it.rarity === "Unique" && blocks.slice(bi + 1).every((x) => x.every((l) => /^(Corrupted|Mirrored|Unidentified|Sanctified|Note:)/.test(l))) && untagged.length === b.length && b.every((l) => !/\d/.test(l)) && explicit.length) { flavour = b; return; }
      for (const l of b) {
        const k = l.match(KIND)?.[1]?.toLowerCase(), t = l.replace(KIND, "");
        if (k === "implicit") implicit.push(t); else if (k === "rune") rune.push(t); else if (k === "enchant") enchant.push(t);
        else explicit.push({ t, k: k ?? (/unrevealed/i.test(l) ? "unrevealed" : null) });
      }
    });
    const key = (it.rarity === "Unique" ? it.name : it.base).toLowerCase();
    const site = urls[key] ?? urls[it.base?.toLowerCase()] ?? urls[it.name?.toLowerCase()] ?? null;
    return { name: it.name, base: it.base, rarity: it.rarity, itemClass: it.itemClass, itemLevel: it.itemLevel, level: it.level, gemLevel: it.gemLevel, corrupted: it.corrupted,
      req, props, implicit, explicit, rune, enchant, flags, notes, sockets, flavour, site,
      art: ctx.artOf(it.rarity === "Unique" ? it.name : it.base) ?? ctx.artOf(it.name), at: Date.now() };
  }
  ipcMain.handle("iteminfo:get", async () => {
    try { const t = (await clipboard.readText()) ?? ""; const d = detail(t); if (d) last = d; } catch {}
    return last;
  });
}
