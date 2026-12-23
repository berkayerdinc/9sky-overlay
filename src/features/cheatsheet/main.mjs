// Cheat sheets: pictures and short notes the player keeps over the game. A hotkey (Ctrl+Alt+K by
// default) shows a transparent always-on-top sheet window. The window is click-through except for its
// small toolbar (move, previous / next sheet, opacity, close) and its corner buttons (scroll, resize);
// it never takes focus, so the game keeps the keyboard. Pictures are copied into userData/cheatsheets.
import { md } from "./md.mjs";

const DEFAULT_KEY = "Control+Alt+K";
const IMG = ["png", "jpg", "jpeg", "webp", "gif", "bmp"];
const MIME = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif", bmp: "image/bmp" };
const MIN_W = 260, MIN_H = 160;

export function register(ctx) {
  const { ipcMain, fs, path, USER, load, BrowserWindow, screen, globalShortcut, dialog } = ctx;
  const dir = () => path.join(USER(), "cheatsheets");
  const file = () => path.join(USER(), "cheatsheet.json");
  const prefabs = load(path.join(ctx.ROOT, "src/features/cheatsheet/data/prefabs.json"), []);
  let D = { key: DEFAULT_KEY, sheets: [], cur: null, opacity: 0.92, bounds: null, ...load(file(), {}) };
  // Every bundled sheet is on the list (players can switch them off, not delete them); new ones join at the end.
  for (const p of prefabs) if (!D.sheets.some((s) => s.id === `pre:${p.id}`)) D.sheets.push({ id: `pre:${p.id}`, type: "pre", on: true });
  const save = () => fs.writeFileSync(file(), JSON.stringify(D, null, 1));
  save();

  const lang = () => (ctx.lang() === "en" ? "en" : "tr");
  const pre = (s) => prefabs.find((p) => `pre:${p.id}` === s.id);
  const titleOf = (s) => (s.type === "pre" ? pre(s)?.title?.[lang()] : s.title) || "—";
  const textOf = (s) => (s.type === "pre" ? pre(s)?.[lang()] ?? "" : s.text ?? "");
  const visible = () => D.sheets.filter((s) => s.on && (s.type !== "pre" || pre(s)));
  const current = () => { const v = visible(); return v.find((s) => s.id === D.cur) ?? v[0] ?? null; };
  const imgData = (s) => {
    try { const ext = path.extname(s.file).slice(1).toLowerCase(); return `data:${MIME[ext] ?? "image/png"};base64,${fs.readFileSync(path.join(dir(), s.file)).toString("base64")}`; } catch { return null; }
  };

  let win = null, drag = null;
  const isOpen = () => !!win && !win.isDestroyed() && win.isVisible();
  const list = () => ({
    key: D.key, defaults: { key: DEFAULT_KEY }, opacity: D.opacity, open: isOpen(), cur: current()?.id ?? null, lang: ctx.lang(),
    sheets: D.sheets.filter((s) => s.type !== "pre" || pre(s)).map((s) => ({ id: s.id, type: s.type, on: s.on, title: titleOf(s), text: s.type === "md" ? s.text : undefined })),
  });
  const page = () => {
    const v = visible(), s = current();
    return { lang: ctx.lang(), alem: ctx.alem?.(), opacity: D.opacity, idx: s ? v.indexOf(s) : -1, count: v.length, sheet: s ? { id: s.id, type: s.type, title: titleOf(s), html: s.type === "img" ? null : md(textOf(s)), img: s.type === "img" ? imgData(s) : null } : null };
  };
  const push = () => { if (win && !win.isDestroyed()) win.webContents.send("sheet", page()); ctx.send("cheatsheet", list()); };

  function bounds() {
    const area = screen.getPrimaryDisplay().workArea;
    const b = D.bounds ?? { width: 420, height: 560, x: area.x + area.width - 440, y: area.y + 120 };
    // Back on screen if the saved place is on a monitor that's gone.
    const d = screen.getDisplayMatching(b).workArea;
    const w = Math.max(MIN_W, Math.min(b.width, d.width)), h = Math.max(MIN_H, Math.min(b.height, d.height));
    return { width: w, height: h, x: Math.min(Math.max(b.x, d.x), d.x + d.width - w), y: Math.min(Math.max(b.y, d.y), d.y + d.height - h) };
  }
  function open() {
    if (win && !win.isDestroyed()) { push(); win.showInactive(); ctx.send("cheatsheet", list()); return; }
    win = new BrowserWindow({ ...ctx.PANEL, ...bounds(), frame: false, transparent: true, resizable: false, focusable: false, skipTaskbar: true, alwaysOnTop: true, show: false, hasShadow: false, webPreferences: { preload: path.join(ctx.ROOT, "src/preload.js") } });
    ctx.overGame(win).setAlwaysOnTop(true, "screen-saver");
    win.setIgnoreMouseEvents(true, { forward: true });
    ctx.reapWhenHidden(win, 5 * 60e3);
    win.loadFile(path.join(ctx.ROOT, "src/features/cheatsheet/sheet.html"));
    win.webContents.on("did-finish-load", () => { push(); win.showInactive(); ctx.send("cheatsheet", list()); });
    win.on("closed", () => { win = null; });
  }
  const close = () => { if (win && !win.isDestroyed()) { win.setIgnoreMouseEvents(true, { forward: true }); win.hide(); } ctx.send("cheatsheet", list()); };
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

  const step = (dir) => { const v = visible(); if (!v.length) return; const i = Math.max(0, v.indexOf(current())); D.cur = v[(i + dir + v.length) % v.length].id; save(); push(); };
  const newId = (p) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

  // Panel
  ipcMain.handle("cheatsheet:get", () => list());
  ipcMain.handle("cheatsheet:render", (_e, text) => md(String(text ?? "").slice(0, 20000)));
  ipcMain.handle("cheatsheet:set", (_e, c) => {
    let ok = true;
    if (c?.key && c.key !== D.key) ok = bind(c.key);
    if (c?.opacity != null) D.opacity = Math.min(1, Math.max(0.3, Number(c.opacity) || 0.92));
    save(); push();
    return { ok, ...list() };
  });
  ipcMain.handle("cheatsheet:toggle", () => { toggle(); return list(); });
  ipcMain.handle("cheatsheet:show", (_e, id) => { const s = D.sheets.find((x) => x.id === id); if (s) { s.on = true; D.cur = id; save(); } open(); push(); return list(); });
  ipcMain.handle("cheatsheet:on", (_e, id) => { const s = D.sheets.find((x) => x.id === id); if (s) s.on = !s.on; save(); push(); return list(); });
  ipcMain.handle("cheatsheet:move", (_e, id, d) => { const i = D.sheets.findIndex((x) => x.id === id), j = i + (d < 0 ? -1 : 1); if (i >= 0 && j >= 0 && j < D.sheets.length) [D.sheets[i], D.sheets[j]] = [D.sheets[j], D.sheets[i]]; save(); push(); return list(); });
  ipcMain.handle("cheatsheet:del", (_e, id) => {
    const s = D.sheets.find((x) => x.id === id);
    if (!s || s.type === "pre") return list();
    if (s.type === "img") { try { fs.unlinkSync(path.join(dir(), s.file)); } catch {} }
    D.sheets = D.sheets.filter((x) => x !== s); save(); push(); return list();
  });
  ipcMain.handle("cheatsheet:note", (_e, n) => {
    const title = String(n?.title ?? "").trim().slice(0, 80), text = String(n?.text ?? "").slice(0, 20000);
    if (!title && !text.trim()) return { ok: false, ...list() };
    let s = D.sheets.find((x) => x.id === n.id && x.type === "md");
    if (!s) { s = { id: newId("n"), type: "md", on: true }; D.sheets.push(s); }
    s.title = title || text.trim().split("\n")[0].replace(/^#+\s*/, "").slice(0, 60); s.text = text;
    D.cur = s.id; save(); push(); return { ok: true, id: s.id, ...list() };
  });
  // A bundled sheet as the starting point of the player's own note.
  ipcMain.handle("cheatsheet:copy", (_e, id) => { const s = D.sheets.find((x) => x.id === id); if (!s) return null; return { title: `${titleOf(s)}`, text: textOf(s) }; });
  ipcMain.handle("cheatsheet:add-image", async () => {
    const r = await dialog.showOpenDialog(ctx.mainWindow(), { properties: ["openFile", "multiSelections"], filters: [{ name: "Images", extensions: IMG }] });
    if (r.canceled || !r.filePaths?.length) return { ok: false, ...list() };
    fs.mkdirSync(dir(), { recursive: true });
    let last = null;
    for (const f of r.filePaths) {
      const ext = path.extname(f).slice(1).toLowerCase();
      if (!IMG.includes(ext)) continue;
      const id = newId("i");
      fs.copyFileSync(f, path.join(dir(), `${id}.${ext}`));
      D.sheets.push({ id, type: "img", on: true, title: path.basename(f, path.extname(f)).slice(0, 80), file: `${id}.${ext}` });
      last = id;
    }
    if (last) D.cur = last;
    save(); push(); return { ok: !!last, ...list() };
  });
  ipcMain.handle("cheatsheet:rename", (_e, id, title) => { const s = D.sheets.find((x) => x.id === id && x.type !== "pre"); if (s && String(title).trim()) s.title = String(title).trim().slice(0, 80); save(); push(); return list(); });

  // Sheet window
  ipcMain.handle("cheatsheet:page", () => page());
  ipcMain.handle("cheatsheet:step", (_e, d) => step(d < 0 ? -1 : 1));
  ipcMain.handle("cheatsheet:opacity", (_e, d) => { D.opacity = Math.round(Math.min(1, Math.max(0.3, D.opacity + d)) * 100) / 100; save(); push(); });
  ipcMain.handle("cheatsheet:close", () => close());
  // Over the toolbar / corner buttons the window takes the mouse; everywhere else clicks go to the game.
  ipcMain.handle("cheatsheet:hover", (_e, on) => { if (win && !win.isDestroyed()) win.setIgnoreMouseEvents(!on, { forward: true }); });
  ipcMain.handle("cheatsheet:drag", (_e, mode, dx, dy) => {
    if (!win || win.isDestroyed()) return;
    if (mode === "start") { drag = win.getBounds(); return; }
    if (!drag) return;
    if (mode === "end") { D.bounds = win.getBounds(); drag = null; save(); return; }
    const b = mode === "move" ? { ...drag, x: Math.round(drag.x + dx), y: Math.round(drag.y + dy) } : { ...drag, width: Math.max(MIN_W, Math.round(drag.width + dx)), height: Math.max(MIN_H, Math.round(drag.height + dy)) };
    win.setBounds(b);
  });

  // Test hook: SKY_SHEET=<png> opens the sheet window and saves a picture of it.
  if (process.env.SKY_SHEET) setTimeout(() => { open(); setTimeout(async () => fs.writeFileSync(process.env.SKY_SHEET, (await win.webContents.capturePage()).toPNG()), 2000); }, 3000);
}
