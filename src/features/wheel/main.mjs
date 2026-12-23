// Quick menu: a hotkey opens a ring of the panel's pages around the mouse; a click opens that
// tool in the panel. It only shows our own windows: no keys or clicks go to the game. The wheel
// can't take focus (the game keeps it) and closes on a pick, the centre, the hotkey again or after 8 s.
const DEFAULT_KEY = "Control+Alt+W";
const DEFAULT_ITEMS = ["roadmap", "guide", "build", "items", "market", "trades", "economy", "crafting"];
const SIZE = 440;

export function register(ctx) {
  const { ipcMain, BrowserWindow, screen, globalShortcut, path } = ctx;
  let wheel = null, items = [], timer = null;
  const cfg = () => (ctx.state.wheel ??= { key: DEFAULT_KEY, items: DEFAULT_ITEMS });

  function open() {
    const p = screen.getCursorScreenPoint();
    const b = { x: Math.round(p.x - SIZE / 2), y: Math.round(p.y - SIZE / 2), width: SIZE, height: SIZE };
    if (!wheel || wheel.isDestroyed()) {
      wheel = new BrowserWindow({ ...ctx.PANEL, ...b, frame: false, transparent: true, resizable: false, focusable: false, skipTaskbar: true, alwaysOnTop: true, show: false, hasShadow: false, webPreferences: { preload: path.join(ctx.ROOT, "src/preload.js") } });
      ctx.overGame(wheel).setAlwaysOnTop(true, "screen-saver");
      ctx.reapWhenHidden(wheel, 2 * 60e3);
      wheel.loadFile(path.join(ctx.ROOT, "src/features/wheel/wheel.html"));
      wheel.webContents.on("did-finish-load", () => { push(); wheel.showInactive(); });
    } else { wheel.setBounds(b); push(); wheel.showInactive(); }
    clearTimeout(timer); timer = setTimeout(close, 8000);
  }
  const push = () => wheel && !wheel.isDestroyed() && wheel.webContents.send("wheel", { items: items.filter((i) => cfg().items.includes(i.t)).sort((a, b) => cfg().items.indexOf(a.t) - cfg().items.indexOf(b.t)), lang: ctx.lang(), alem: ctx.alem() });
  const close = () => { clearTimeout(timer); if (wheel && !wheel.isDestroyed()) wheel.hide(); };
  const toggle = () => (wheel && !wheel.isDestroyed() && wheel.isVisible() ? close() : open());

  function bind(key) {
    try { if (cfg().key) globalShortcut.unregister(cfg().key); } catch {}
    let ok = false;
    try { ok = globalShortcut.register(key, toggle); } catch {}
    if (!ok && key !== DEFAULT_KEY) { globalShortcut.register(DEFAULT_KEY, toggle); cfg().key = DEFAULT_KEY; ctx.save(); return false; }
    cfg().key = key; ctx.save(); return ok;
  }
  bind(cfg().key);
  // Test hook: SKY_WHEEL=<png> opens the wheel and saves a picture of it.
  if (process.env.SKY_WHEEL) setTimeout(() => { open(); setTimeout(async () => ctx.fs.writeFileSync(process.env.SKY_WHEEL, (await wheel.webContents.capturePage()).toPNG()), 1500); }, 4000);

  // The panel tells which tools exist (its nav buttons) and what the player picked.
  ipcMain.handle("wheel:get", () => ({ ...cfg(), defaults: { key: DEFAULT_KEY, items: DEFAULT_ITEMS } }));
  ipcMain.handle("wheel:tools", (_e, list) => { items = list; return true; });
  ipcMain.handle("wheel:set", (_e, c) => {
    if (Array.isArray(c.items)) cfg().items = c.items.slice(0, 8);
    let ok = true;
    if (c.key && c.key !== cfg().key) ok = bind(c.key);
    ctx.save(); push();
    return { ok, ...cfg() };
  });
  ipcMain.handle("wheel:open", () => { open(); return true; });
  ipcMain.handle("wheel:close", () => close());
  ipcMain.handle("wheel:pick", (_e, t) => {
    close();
    const w = ctx.mainWindow();
    if (!w || w.isDestroyed()) return;
    if (w.isMinimized()) w.restore();
    w.showInactive();
    ctx.send("wheel-go", t);
  });
}
