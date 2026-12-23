// Speedrun: an ana hikâye run timer driven by the game's log (live `area` events only). It starts when
// a character enters the first zone (G1_1) or with the Start button, splits per act and per zone,
// and keeps a personal best per class in userData/speedrun.json. Optional tiny always-on-top timer.
const FIRST = "G1_1", END_TOWN = "G_Endgame_Town";
export function register(ctx) {
  const { ipcMain, fs, path, USER, load, BrowserWindow, screen, globalShortcut, L } = ctx;
  const file = () => path.join(USER(), "speedrun.json");
  const areas = load(path.join(ctx.ROOT, "data/areas.json"), {});
  let D = { auto: true, run: null, pbs: {}, mini: { on: false, x: null, y: null }, ...load(file(), {}) };
  const save = () => fs.writeFileSync(file(), JSON.stringify(D, null, 1));
  const now = () => Date.now();
  const elapsed = (r = D.run) => (!r ? 0 : (r.end ?? (r.pausedAt ?? now())) - r.start - r.pausedMs);
  const clsKey = (r) => r?.cls || ctx.state.cls || "?";
  const view = () => {
    const r = D.run, pb = r ? D.pbs[clsKey(r)] ?? null : null;
    return { auto: D.auto, run: r ? { ...r, elapsed: elapsed(r), cls: clsKey(r), char: r.char ?? ctx.state.char ?? null } : null, pb, pbs: D.pbs, mini: !!D.mini.on, lang: ctx.lang(), alem: ctx.alem?.(), at: now(), areas: Object.fromEntries((r?.zones ?? []).map((z) => [z.id, areas[z.id]?.name ?? z.id])) };
  };
  const push = () => { const v = view(); ctx.send("speedrun", v); if (mini && !mini.isDestroyed()) mini.webContents.send("speedrun", v); };
  const newRun = () => ({ start: now(), pausedMs: 0, pausedAt: null, end: null, act: 1, acts: {}, zones: [], cls: ctx.state.cls ?? null, char: ctx.state.char ?? null });
  function start() { D.run = newRun(); if (ctx.state.areaId && areas[ctx.state.areaId]) enter(ctx.state.areaId, true); save(); push(); }
  function finish() {
    const r = D.run; if (!r || r.end) return;
    r.acts[r.act] ??= elapsed(r); r.end = (r.pausedAt ?? now()); r.pausedAt = null;
    const k = clsKey(r), pb = D.pbs[k], t = elapsed(r);
    r.newPb = !pb || t < pb.total;
    if (r.newPb) D.pbs[k] = { total: t, acts: r.acts, zones: Object.fromEntries(r.zones.map((z) => [z.id, z.at])), date: new Date().toISOString().slice(0, 10), char: r.char ?? ctx.state.char ?? null };
    ctx.flash(r.newPb ? L(`Ana hikâye bitti: ${fmt(t)} · yeni kişisel rekor!`, `Campaign done: ${fmt(t)} · new personal best!`) : L(`Ana hikâye bitti: ${fmt(t)}`, `Campaign done: ${fmt(t)}`));
  }
  // A zone entered during a run: first entry gets a split; a zone of a later act closes the earlier act.
  function enter(id, quiet) {
    const r = D.run; if (!r || r.end) return;
    if (id === END_TOWN) return r.act >= 6 ? finish() : undefined;
    const a = areas[id]; if (!a || a.act > 6) return;
    if (a.act > r.act) { for (let n = r.act; n < a.act; n++) r.acts[n] ??= elapsed(r); r.act = a.act; if (!quiet) ctx.flash(L(`Act ${a.act - 1} bitti: ${fmt(r.acts[a.act - 1])}`, `Act ${a.act - 1} done: ${fmt(r.acts[a.act - 1])}`)); }
    if (!a.town && !r.zones.some((z) => z.id === id)) r.zones.push({ id, act: a.act, at: elapsed(r) });
  }
  // A new character: entering the first zone starts a run (unless one is going in Act 1: backtracking);
  // a level-up of another character name at level ≤ 3 restarts it from that first-zone entry.
  let firstAt = null;
  ctx.onLog((e, live) => {
    if (!live) return;
    const r = D.run;
    if (e.type === "level") {
      if (D.auto && r && !r.end && r.char && r.char !== e.name && e.level <= 3) { D.run = { ...newRun(), start: firstAt ?? now(), cls: e.cls, char: e.name, zones: firstAt ? [{ id: FIRST, act: 1, at: 0 }] : [] }; }
      else if (r && !r.end) { r.cls ??= e.cls; r.char ??= e.name; }
      if (D.run) { save(); push(); }
      return;
    }
    if (e.type !== "area") return;
    if (e.id === FIRST && e.areaLevel === 1) { firstAt = now(); if (D.auto && (!r || r.end || r.act > 1)) D.run = { ...newRun(), cls: null, char: null }; }
    enter(e.id);
    if (D.run) { save(); push(); }
  });
  const fmt = (ms) => { const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return `${h ? `${h}:` : ""}${String(m).padStart(h ? 2 : 1, "0")}:${String(s % 60).padStart(2, "0")}`; };
  function pause() { const r = D.run; if (!r || r.end) return start(); if (r.pausedAt) { r.pausedMs += now() - r.pausedAt; r.pausedAt = null; } else r.pausedAt = now(); save(); push(); }

  // The tiny timer window: not focusable (the game keeps the keyboard), drag it by its body.
  let mini = null;
  function showMini(on) {
    D.mini.on = on; save();
    if (!on) { mini?.destroy(); mini = null; return push(); }
    if (mini && !mini.isDestroyed()) return;
    const area = screen.getPrimaryDisplay().workArea;
    const x = D.mini.x ?? area.x + area.width - 250, y = D.mini.y ?? area.y + 40;
    mini = new BrowserWindow({ ...ctx.PANEL, x, y, width: 230, height: 92, frame: false, transparent: true, resizable: false, focusable: false, skipTaskbar: true, alwaysOnTop: true, show: false, webPreferences: { preload: path.join(ctx.ROOT, "src/preload.js") } });
    ctx.overGame(mini).setAlwaysOnTop(true, "screen-saver");
    mini.loadFile(path.join(ctx.ROOT, "src/features/speedrun/mini.html"));
    mini.webContents.on("did-finish-load", () => { mini.webContents.send("speedrun", view()); mini.showInactive(); });
    mini.on("moved", () => { const b = mini.getBounds(); D.mini.x = b.x; D.mini.y = b.y; save(); });
    mini.on("closed", () => { mini = null; });
    push();
  }
  ipcMain.handle("speedrun:get", () => view());
  ipcMain.handle("speedrun:start", () => { start(); return view(); });
  ipcMain.handle("speedrun:pause", () => { pause(); return view(); });
  ipcMain.handle("speedrun:reset", () => { D.run = null; save(); push(); return view(); });
  ipcMain.handle("speedrun:finish", () => { finish(); save(); push(); return view(); });
  ipcMain.handle("speedrun:auto", () => { D.auto = !D.auto; save(); return view(); });
  ipcMain.handle("speedrun:mini", (_e, on) => { showMini(on ?? !D.mini.on); return view(); });
  ipcMain.handle("speedrun:clear-pb", (_e, cls) => { delete D.pbs[cls]; save(); push(); return view(); });
  // Hotkeys (Ctrl+Alt is never a game key): start/pause, mini timer.
  const reg = (k, fn) => { try { globalShortcut.register(k, fn); } catch {} };
  ctx.app.whenReady().then(() => setTimeout(() => {
    reg("Control+Alt+S", () => { pause(); ctx.flash(!D.run ? "" : D.run.pausedAt ? L("Speedrun duraklatıldı.", "Speedrun paused.") : L("Speedrun sürüyor.", "Speedrun running.")); });
    reg("Control+Alt+M", () => showMini(!D.mini.on));
    if (D.mini.on) showMini(true);
  }, 500));
  // Test hook: SKY_MINI_SHOT=<png> saves the mini window after SKY_DELAY - 500 ms.
  if (process.env.SKY_MINI_SHOT) ctx.app.whenReady().then(() => setTimeout(async () => { showMini(true); await new Promise((r) => setTimeout(r, 1500)); if (mini) fs.writeFileSync(process.env.SKY_MINI_SHOT, (await mini.webContents.capturePage()).toPNG()); }, Math.max(1000, Number(process.env.SKY_DELAY ?? 2500) - 2500)));
}
