// Regex tool: the mod data for the panel, named presets and a global hotkey that puts the last used
// search string on the clipboard. We only fill the clipboard: no keys or text go to the game, the
// player pastes with Ctrl+V in the stash / vendor / map device search box.
const DEFAULT_KEY = "Control+Alt+R";

export function register(ctx) {
  const { ipcMain, globalShortcut, clipboard, path, fs } = ctx;
  const cfg = () => (ctx.state.regex ??= { key: DEFAULT_KEY, presets: [], last: null });
  let data = null;

  // The last used string: the preset it came from (its current text) or what was copied last.
  const lastStr = () => {
    const l = cfg().last;
    if (!l) return null;
    const p = l.id && cfg().presets.find((x) => x.id === l.id);
    return p ? { name: p.name, str: p.str } : l.str ? { name: l.name ?? null, str: l.str } : null;
  };
  async function copyLast() {
    const l = lastStr();
    if (!l) return ctx.flash(ctx.L("Önce Regex sekmesinden bir arama dizgisi kopyala.", "Copy a search string from the Regex tab first."));
    await clipboard.writeText(l.str);
    ctx.flash(ctx.L(`Regex panoda${l.name ? ` (${l.name})` : ""}: oyunda arama kutusuna Ctrl+V ile yapıştır.`, `Regex on the clipboard${l.name ? ` (${l.name})` : ""}: paste it in the game's search box with Ctrl+V.`));
  }

  function bind(key) {
    try { if (cfg().key) globalShortcut.unregister(cfg().key); } catch {}
    let ok = false;
    try { ok = globalShortcut.register(key, copyLast); } catch {}
    if (!ok && key !== DEFAULT_KEY) { try { globalShortcut.register(DEFAULT_KEY, copyLast); } catch {} cfg().key = DEFAULT_KEY; ctx.save(); return false; }
    cfg().key = key; ctx.save(); return ok;
  }
  bind(cfg().key);

  ipcMain.handle("regex:data", () => (data ??= JSON.parse(fs.readFileSync(path.join(ctx.ROOT, "data/regex.json"), "utf8"))));
  ipcMain.handle("regex:get", () => ({ ...cfg(), defaults: { key: DEFAULT_KEY } }));
  ipcMain.handle("regex:set", (_e, c) => {
    let ok = true;
    if (Array.isArray(c.presets)) cfg().presets = c.presets.slice(0, 200).map((p) => ({ id: String(p.id), name: String(p.name).slice(0, 60), mode: p.mode, lang: p.lang, sel: p.sel, str: String(p.str) }));
    if (c.key && c.key !== cfg().key) ok = bind(c.key);
    ctx.save();
    return { ok, ...cfg(), defaults: { key: DEFAULT_KEY } };
  });
  ipcMain.handle("regex:copy", async (_e, { str, id = null, name = null }) => {
    await clipboard.writeText(String(str));
    cfg().last = { id, name, str: String(str) };
    ctx.save();
    return true;
  });
  ipcMain.handle("regex:copy-last", () => copyLast());
}
