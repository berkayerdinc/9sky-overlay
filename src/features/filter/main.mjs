// Loot filter (main process): finds the game's .filter files, keeps an edited draft of the active one,
// matches the last copied item against it, saves with a checkpoint (a timestamped copy) first, and
// audits the filter's tiers against poe.ninja prices. Nothing is typed into the game: the player reloads
// the filter there with /reloaditemfilter (the panel copies the command) or by picking it again in Options.
// IPC: filter:state, filter:pick, filter:dir, filter:area, filter:edit, filter:save, filter:discard,
// filter:checkpoints, filter:restore, filter:audit, filter:apply, filter:key.
import * as F from "./core.mjs";

const DEFAULT_KEY = "Control+Alt+F";
const KEEP = 40; // checkpoints kept per filter
const FILE = /\.(filter|ruthlessfilter)$/i;

export function register(ctx) {
  const { ipcMain, fs, path, app, globalShortcut, mod } = ctx;
  const cfg = () => (ctx.state.filter ??= { key: DEFAULT_KEY });
  const L = (tr, en) => ctx.L(tr, en);

  /* ---------- where the filters are ---------- */
  // Windows: Documents\My Games\Path of Exile 2 (Electron's Documents follows a OneDrive move).
  // Mac: ~/Library/Application Support/Path of Exile 2 (mac.js). Elsewhere (development): SKY_FILTER_DIR or a test folder in the profile.
  const gameDir = () => process.env.SKY_FILTER_DIR || cfg().dir || (process.platform === "win32" ? path.join(app.getPath("documents"), "My Games", "Path of Exile 2") : ctx.macGameDir?.() ?? path.join(ctx.USER(), "filter-test"));
  function files() {
    const dir = gameDir();
    try {
      return fs.readdirSync(dir).filter((n) => FILE.test(n)).map((n) => { const s = fs.statSync(path.join(dir, n)); return { name: n, mtime: s.mtimeMs, size: s.size }; }).filter((f) => f.size > 0).sort((a, b) => b.mtime - a.mtime);
    } catch { return []; }
  }
  const active = (list = files()) => list.find((f) => f.name === cfg().file)?.name ?? list[0]?.name ?? null;

  /* ---------- the draft: the active filter's text with the player's unsaved edits ---------- */
  let D = null; // { name, file, enc, text, disk, mtime, sel, parsed, known }
  function load(force = false) {
    const list = files(), name = active(list);
    if (!name) { D = null; return null; }
    const file = path.join(gameDir(), name);
    const mtime = list.find((f) => f.name === name).mtime;
    const dirty = D && D.text !== D.disk;
    if (!force && D && D.name === name && (dirty || D.mtime === mtime)) return D;
    const { text, enc } = F.decode(fs.readFileSync(file));
    D = { name, file, enc, text, disk: text, mtime, sel: null };
    reparse();
    return D;
  }
  function reparse() {
    D.parsed = F.parse(D.text);
    D.known = new Set(D.parsed.blocks.flatMap((b) => b.conds.filter((c) => c.key === "BaseType").flatMap((c) => c.vals)));
  }
  const setText = (t) => { D.text = t; reparse(); };

  /* ---------- the item ---------- */
  // The last Ctrl+C the overlay judged; else an item copy already on the clipboard (copied before the
  // overlay started). Only text that is an item copy is used.
  let clipItem = null;
  async function item() {
    const it = ctx.lastItem?.();
    if (it) return it;
    try {
      const t = String((await ctx.clipboard.readText()) ?? "").replace(/\u200b$/, "");
      if (clipItem?.rawText === t) return clipItem;
      const lang = mod.l10n.detect(t);
      if (!lang || lang === "unknown") return clipItem; // e.g. the reload command we copied: keep the item
      const x = mod.item.parseItem(lang === "en" ? t : mod.l10n.toEnglish(t, lang));
      if (x) x.rawText = t;
      clipItem = x;
      return x;
    } catch { return null; }
  }

  // For the Ctrl+C window: the rule of the player's active filter that decides this item, with its
  // NeverSink tags ($type, $tier), so "why does my filter highlight this white belt?" has an answer.
  ctx.hooks.filterWhy = (it) => {
    try {
      if (!it || !load()) return null;
      const f = F.itemFacts(it, { areaLevel: Math.min(it.itemLevel ?? ctx.state.level ?? 1, 100), known: D.known });
      const m = F.match(D.parsed, f);
      if (!m.decider) return null;
      const b = m.decider.b;
      return { kind: b.kind, ...F.tagsOf(b), comment: b.comment ?? "", file: D.name, line: b.line + 1, big: b.acts.some((a) => (a.key === "SetFontSize" && Number(a.args[0]) >= 40) || /AlertSound|PlayEffect/.test(a.key)) };
    } catch { return null; }
  };

  /* ---------- what the panel shows ---------- */
  const TRIM = 8;
  const condOut = (r) => {
    const { c } = r;
    let vals = c.vals;
    // Long BaseType lists: the value that hit first, then a few, then "+N".
    if (vals.length > TRIM) { const hit = r.hit ? [r.hit] : []; vals = [...hit, ...vals.filter((v) => v !== r.hit).slice(0, TRIM - hit.length)]; }
    return { key: c.key, op: c.op, vals, more: c.vals.length - vals.length, count: c.count ?? null, ok: r.ok, have: r.have ?? null, line: c.line + 1 };
  };
  const blockOut = (b, t) => ({
    line: b.line, kind: b.kind, comment: b.comment, cont: b.cont, tags: F.tagsOf(b),
    conds: t ? t.res.map(condOut) : [], acts: b.acts.map((a) => ({ key: a.key, args: a.args })),
    src: D.parsed.lines.slice(b.line, Math.min(b.last + 1, b.line + 30)).map((l, i) => ({ n: b.line + i + 1, s: l.s.length > 240 ? `${l.s.slice(0, 240)} …` : l.s })),
  });
  async function view() {
    const list = files();
    const base = { dir: gameDir(), files: list, file: active(list), key: cfg().key, area: cfg().area ?? null, ruthless: /\.ruthlessfilter$/i.test(active(list) ?? ""), checkpoints: active(list) ? checkpoints().length : 0 };
    if (!load()) return { ...base, empty: true };
    const it = await item();
    const out = { ...base, dirty: D.text !== D.disk, blocks: D.parsed.blocks.length, lines: D.parsed.lines.length, warnings: D.parsed.warnings.slice(0, 5).map((w) => ({ line: w.line + 1, msg: w.msg })) };
    if (!it) return out;
    // Area level: set by the player, else the item level (where it dropped), else the character level.
    const area = cfg().area ?? Math.min(it.itemLevel ?? ctx.state.level ?? 1, 100);
    const f = F.itemFacts(it, { areaLevel: area, known: D.known });
    const m = F.match(D.parsed, f);
    const sel = D.sel != null && D.parsed.blocks.some((b) => b.line === D.sel) ? D.sel : m.decider?.b.line ?? null;
    const selB = D.parsed.blocks.find((b) => b.line === sel);
    return {
      ...out,
      item: { name: it.name, base: f.BaseType, cls: f.Class, rarity: it.rarity, ilvl: it.itemLevel ?? null, stack: f.StackSize, quality: f.Quality, tier: f.WaystoneTier || null, area, areaAuto: cfg().area == null },
      decider: m.decider ? blockOut(m.decider.b, m.decider.t) : null,
      chain: m.chain.filter((x) => x.b !== m.decider?.b).map((x) => blockOut(x.b, x.t)),
      maybe: m.maybe.slice(0, 4).map((x) => ({ ...blockOut(x.b, x.t), src: [] })),
      next: m.next.map((x) => ({ ...blockOut(x.b, x.t), src: [] })),
      look: m.look, shown: m.shown,
      sel: selB ? { line: selB.line, kind: selB.kind, acts: Object.fromEntries(selB.acts.map((a) => [a.key, a.args])), decider: selB.line === m.decider?.b.line } : null,
    };
  }

  /* ---------- checkpoints: a copy of the file on disk before every write ---------- */
  const cpDir = () => path.join(ctx.USER(), "filter-checkpoints", (D?.name ?? active() ?? "x").replace(/[^\w.() -]/g, "_"));
  function checkpoints() {
    try {
      return fs.readdirSync(cpDir()).filter((n) => n.endsWith(".bak")).sort().reverse().map((n) => {
        const m = n.match(/^(\d+)-(\w+)\.bak$/);
        return { id: n, at: m ? Number(m[1]) : 0, why: m?.[2] ?? "", size: fs.statSync(path.join(cpDir(), n)).size };
      });
    } catch { return []; }
  }
  function checkpoint(why) {
    const dir = cpDir();
    fs.mkdirSync(dir, { recursive: true });
    if (fs.existsSync(D.file)) fs.copyFileSync(D.file, path.join(dir, `${Date.now()}-${why}.bak`));
    for (const c of checkpoints().slice(KEEP)) try { fs.unlinkSync(path.join(dir, c.id)); } catch {}
  }
  function write(why) {
    checkpoint(why);
    fs.writeFileSync(D.file, F.encode(D.text, D.enc));
    D.disk = D.text;
    D.mtime = fs.statSync(D.file).mtimeMs;
  }

  /* ---------- IPC ---------- */
  const wrap = (fn) => async (_e, ...a) => { try { return await fn(...a); } catch (e) { return { error: e.message }; } };
  ipcMain.handle("filter:state", wrap(() => view()));
  ipcMain.handle("filter:pick", wrap((name) => { cfg().file = name; ctx.save(); D = null; return view(); }));
  ipcMain.handle("filter:dir", wrap(async (reset) => {
    if (reset) { delete cfg().dir; ctx.save(); D = null; return view(); }
    const r = await ctx.dialog.showOpenDialog(ctx.mainWindow(), { properties: ["openDirectory"], defaultPath: gameDir() });
    if (!r.canceled && r.filePaths[0]) { cfg().dir = r.filePaths[0]; delete cfg().file; ctx.save(); D = null; }
    return view();
  }));
  ipcMain.handle("filter:area", wrap((n) => { if (n == null) delete cfg().area; else cfg().area = Math.max(1, Math.min(100, Math.round(Number(n)) || 1)); ctx.save(); return view(); }));
  ipcMain.handle("filter:select", wrap((line) => { if (D) D.sel = line; return view(); }));
  ipcMain.handle("filter:edit", wrap(async (op) => {
    if (!load()) return view();
    const p = D.parsed;
    if (op.op === "kind") setText(F.setKind(p, op.line, op.kind));
    else if (op.op === "act") setText(F.setAction(p, op.line, op.key, op.args));
    else if (op.op === "rule") {
      const it = await item();
      if (!it) return { ...(await view()), error: L("Önce oyunda bir eşyanın üstünde Ctrl+C yap.", "Press Ctrl+C on an item in game first.") };
      const f = F.itemFacts(it, { known: D.known });
      const r = F.addRuleAbove(p, op.line, f);
      setText(r.text);
      D.sel = r.line;
    }
    return view();
  }));
  ipcMain.handle("filter:save", wrap(() => { if (!load()) return view(); write("save"); return view(); }));
  ipcMain.handle("filter:discard", wrap(() => { D = null; return view(); }));
  ipcMain.handle("filter:checkpoints", wrap(() => (load(), checkpoints())));
  ipcMain.handle("filter:restore", wrap((id) => {
    if (!load()) return view();
    const src = path.join(cpDir(), path.basename(id));
    const buf = fs.readFileSync(src);
    checkpoint("restore");
    fs.writeFileSync(D.file, buf);
    load(true);
    return view();
  }));

  /* ---------- economy audit: tier lists vs poe.ninja (trade.mjs's ninjaPrice: exchange items) ---------- */
  let sugg = [];
  async function prices(names) {
    // Test hook: SKY_FILTER_PRICES=<json { name: divine }> (no network).
    if (process.env.SKY_FILTER_PRICES) {
      const j = JSON.parse(fs.readFileSync(process.env.SKY_FILTER_PRICES, "utf8"));
      return { map: new Map(Object.entries(j).map(([k, v]) => [k.toLowerCase(), v])), exPerDiv: j.__exPerDiv ?? null };
    }
    await ctx.tradeInit();
    const map = new Map();
    for (const n of names) { const p = await mod.trade.ninjaPrice(n); if (p?.value > 0) map.set(n.toLowerCase(), p.value); }
    let exPerDiv = null;
    try { exPerDiv = mod.trade.marketData().exaltPerDiv; } catch {}
    return { map, exPerDiv };
  }
  ipcMain.handle("filter:audit", wrap(async () => {
    if (!load()) return { list: [] };
    const groups = F.tierGroups(D.parsed);
    const names = [...new Set(groups.flatMap((g) => g.tiers.flatMap((t) => t.bases)))];
    const { map, exPerDiv } = await prices(names);
    sugg = F.audit(D.parsed, map);
    const fmt = (v) => mod.trade.fmt(v, exPerDiv);
    // Coverage over the groups poe.ninja prices at all (gear-base groups have no exchange price).
    const pg = groups.filter((g) => g.tiers.some((t) => t.bases.some((n) => map.has(n.toLowerCase()))));
    const pn = [...new Set(pg.flatMap((g) => g.tiers.flatMap((t) => t.bases)))];
    return { at: Date.now(), groups: pg.length, priced: pn.filter((n) => map.has(n.toLowerCase())).length, names: pn.length,
      list: sugg.map((s) => ({ id: s.id, type: s.type, name: s.name, price: fmt(s.price), from: s.from.tier, to: s.to.tier, fromMed: s.from.med != null ? fmt(s.from.med) : null, toMed: fmt(s.to.med), up: s.up })) };
  }));
  ipcMain.handle("filter:apply", wrap((ids) => {
    if (!load()) return view();
    const moves = sugg.filter((s) => ids.includes(s.id));
    if (!moves.length) return view();
    setText(F.applyMoves(D.text, moves));
    write("audit");
    sugg = sugg.filter((s) => !ids.includes(s.id));
    return view();
  }));

  /* ---------- hotkey: opens the filter tab for the last copied item ---------- */
  async function open() {
    if (!(await item())) return ctx.flash(L("Önce oyunda bir eşyanın üstünde Ctrl+C yap.", "Press Ctrl+C on an item in game first."));
    const w = ctx.mainWindow();
    if (w && !w.isDestroyed()) { if (w.isMinimized()) w.restore(); w.showInactive(); }
    if (D) D.sel = null;
    ctx.send("go-tab", "filter");
    ctx.send("filter:item", true);
  }
  function bind(key) {
    try { if (cfg().key && globalShortcut.isRegistered(cfg().key)) globalShortcut.unregister(cfg().key); } catch {}
    let ok = false;
    try { ok = globalShortcut.register(key, open); } catch {}
    if (!ok && key !== DEFAULT_KEY) { try { globalShortcut.register(DEFAULT_KEY, open); } catch {} cfg().key = DEFAULT_KEY; ctx.save(); return false; }
    cfg().key = key; ctx.save(); return ok;
  }
  app.whenReady().then(() => bind(cfg().key ?? DEFAULT_KEY));
  ipcMain.handle("filter:key", wrap((key) => ({ ok: bind(key || DEFAULT_KEY), key: cfg().key, def: DEFAULT_KEY })));
}
