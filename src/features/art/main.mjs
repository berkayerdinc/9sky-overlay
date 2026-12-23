// Art mode: a full-screen transparent drawing layer over the game for content creators (arrows, circles,
// notes on a map or the passive tree). A hotkey (Ctrl+Alt+P by default) opens it on the screen under the
// mouse; Esc or the hotkey closes it. While it's open it takes the mouse and keyboard; closed, the window
// is hidden (and freed after a while), so nothing of it is left in front of the game.
const DEFAULT_KEY = "Control+Alt+P";
const COLORS = ["#ff4b3e", "#ffa726", "#ffe14d", "#4ade80", "#00e5ff", "#6b8cff", "#d66bff", "#ffffff", "#141414"];
const SIZES = [3, 6, 12, 24];

export function register(ctx) {
  const { ipcMain, fs, path, USER, load, BrowserWindow, screen, globalShortcut, dialog, shell, app } = ctx;
  const file = () => path.join(USER(), "art.json");
  let D = { key: DEFAULT_KEY, color: COLORS[0], size: SIZES[1], tool: "pen", ...load(file(), {}) };
  const save = () => fs.writeFileSync(file(), JSON.stringify(D, null, 1));
  const outDir = () => { try { return path.join(app.getPath("pictures"), "9SKY"); } catch { return path.join(USER(), "art"); } };

  let win = null;
  const isOpen = () => !!win && !win.isDestroyed() && win.isVisible();
  const info = () => ({ key: D.key, defaults: { key: DEFAULT_KEY }, color: D.color, size: D.size, tool: D.tool, colors: COLORS, sizes: SIZES, open: isOpen(), dir: outDir(), lang: ctx.lang(), alem: ctx.alem?.() });
  const push = () => { if (win && !win.isDestroyed()) win.webContents.send("art", info()); ctx.send("art", info()); };

  function open() {
    const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).bounds;
    if (!win || win.isDestroyed()) {
      win = new BrowserWindow({ ...ctx.PANEL, ...d, frame: false, transparent: true, resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false, skipTaskbar: true, alwaysOnTop: true, show: false, hasShadow: false, enableLargerThanScreen: true, webPreferences: { preload: path.join(ctx.ROOT, "src/preload.js") } });
      ctx.overGame(win).setAlwaysOnTop(true, "screen-saver");
      ctx.reapWhenHidden(win, 10 * 60e3);
      win.loadFile(path.join(ctx.ROOT, "src/features/art/art.html"));
      win.webContents.on("did-finish-load", () => { push(); win.show(); win.focus(); });
      win.on("closed", () => { win = null; ctx.send("art", info()); });
    } else { win.setBounds(d); push(); win.show(); win.focus(); }
    ctx.send("art", info());
  }
  const close = () => { if (win && !win.isDestroyed() && win.isVisible()) win.hide(); ctx.send("art", info()); };
  const toggle = () => (isOpen() ? close() : open());

  // A key another tool or app holds is refused; the previous key stays.
  let held = null;
  function bind(key) {
    const prev = held;
    try { if (prev) globalShortcut.unregister(prev); } catch {}
    let ok = false;
    try { ok = !globalShortcut.isRegistered(key) && globalShortcut.register(key, toggle); } catch {}
    if (ok) { held = key; D.key = key; save(); return true; }
    if (prev) { try { globalShortcut.register(prev, toggle); held = prev; D.key = prev; } catch {} }
    else if (key !== DEFAULT_KEY) return bind(DEFAULT_KEY) && false;
    save(); return false;
  }
  bind(D.key);

  ipcMain.handle("art:get", () => info());
  ipcMain.handle("art:set", (_e, c) => {
    let ok = true;
    if (c?.key && c.key !== D.key) ok = bind(c.key);
    if (COLORS.includes(c?.color)) D.color = c.color;
    if (SIZES.includes(Number(c?.size))) D.size = Number(c.size);
    if (typeof c?.tool === "string") D.tool = c.tool;
    save();
    if (c?.key || !win) push(); else ctx.send("art", info());
    return { ok, ...info() };
  });
  ipcMain.handle("art:open", () => { open(); return info(); });
  ipcMain.handle("art:close", () => { close(); return info(); });
  ipcMain.handle("art:toggle", () => { toggle(); return info(); });
  // Only the drawing (transparent PNG); the game under it isn't captured.
  ipcMain.handle("art:save", (_e, dataUrl) => {
    const m = /^data:image\/png;base64,(.+)$/.exec(String(dataUrl ?? ""));
    if (!m) return { ok: false };
    const t = new Date(), p2 = (n) => String(n).padStart(2, "0");
    const name = `9sky-cizim-${t.getFullYear()}-${p2(t.getMonth() + 1)}-${p2(t.getDate())}-${p2(t.getHours())}${p2(t.getMinutes())}${p2(t.getSeconds())}.png`;
    for (const dir of [outDir(), path.join(USER(), "art")]) {
      try { fs.mkdirSync(dir, { recursive: true }); const f = path.join(dir, name); fs.writeFileSync(f, Buffer.from(m[1], "base64")); return { ok: true, path: f, dir }; } catch {}
    }
    return { ok: false };
  });
  ipcMain.handle("art:pick-image", async () => {
    const r = await dialog.showOpenDialog(win && !win.isDestroyed() ? win : ctx.mainWindow(), { properties: ["openFile"], filters: [{ name: "Images", extensions: ["png", "jpg", "jpeg", "webp", "gif", "bmp"] }] });
    if (r.canceled || !r.filePaths?.[0]) return null;
    const f = r.filePaths[0], ext = path.extname(f).slice(1).toLowerCase();
    const mime = { jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif", bmp: "image/bmp" }[ext] ?? "image/png";
    try { return `data:${mime};base64,${fs.readFileSync(f).toString("base64")}`; } catch { return null; }
  });
  ipcMain.handle("art:folder", () => { const d = outDir(); try { fs.mkdirSync(d, { recursive: true }); } catch {} shell.openPath(d); return d; });

  // Test hook: SKY_ART=<png> opens the layer, runs SKY_ART_EVAL in it (draws), and saves a picture of it.
  if (process.env.SKY_ART) setTimeout(() => {
    open();
    setTimeout(async () => {
      if (process.env.SKY_ART_EVAL) console.log("ART", await win.webContents.executeJavaScript(process.env.SKY_ART_EVAL).catch((e) => "ERR " + e.message));
      await new Promise((r) => setTimeout(r, 600));
      fs.writeFileSync(process.env.SKY_ART, (await win.webContents.capturePage()).toPNG());
    }, 2000);
  }, 3000);
}
