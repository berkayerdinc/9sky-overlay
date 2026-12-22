// Chat macros: a global hotkey types one chat line into the game (/hideout, @last thanks!, …).
// GGG's rule for third-party tools is one key press = one server action, so a press sends exactly one
// line through the overlay's own chat helper (the one the trade window uses): no chains, no loops, no
// timers. A held key repeats on Windows, so presses that come in while a line is being sent, or within
// HOLD_MS of the last one, are dropped. No macro is bound until the player picks its hotkey.
const HOLD_MS = 800;
const MAX_LEN = 240;
// The overlay's own fixed hotkeys (src/main.js) and the game keys a macro must never take.
const TAKEN = ["Control+Alt+H", "Control+Alt+T", "Control+Alt+E", "Control+Alt+G", "Control+Alt+D"];
const GAME = ["Control+C", "Control+Alt+C", "Control+V", "Control+A", "Control+F", "Control+Enter", "Alt+Enter", "Alt+F4", "Escape", "Enter", "Tab", "Space"];
const PRESETS = ["/hideout", "/kingsmarch", "/exit", "/reloaditemfilter", "@last thanks!", "/leave"];

/** One line, trimmed, no line breaks (a break would send a second line). */
export const clean = (t) => String(t ?? "").replace(/[\r\n\t]+/g, " ").replace(/\s{2,}/g, " ").trim().slice(0, MAX_LEN);

export function register(ctx) {
  const { ipcMain, fs, path, USER, load, globalShortcut, L } = ctx;
  const file = () => path.join(USER(), "macros.json");
  let D = { list: [], ...load(file(), {}) };
  const save = () => fs.writeFileSync(file(), JSON.stringify(D, null, 1));
  const bound = new Map(); // key → macro id, only what this feature registered
  let busy = false;
  const last = new Map(); // id → time of the last accepted press

  const view = () => ({ list: D.list.map((m) => ({ ...m, live: !!m.key && bound.get(m.key) === m.id })), presets: PRESETS, windows: process.platform === "win32", lang: ctx.lang() });
  const push = () => ctx.send("macros", view());

  async function fire(id) {
    const m = D.list.find((x) => x.id === id);
    if (!m || !m.on || !m.text) return { ok: false, error: "off" };
    const t = Date.now();
    if (busy || t - (last.get(id) ?? 0) < HOLD_MS) return { ok: false, error: "held" };
    busy = true; last.set(id, t);
    try {
      const chat = ctx.chat?.();
      if (!chat) return { ok: false, error: "nochat" };
      const r = await chat.send(m.text); // exactly one line per press
      if (!r.ok) ctx.flash(r.error === "windows" ? L("Yalnızca Windows'ta: makrolar oyunun sohbetine Windows'ta yazılır.", "Windows only: macros type into the game chat on Windows.") : r.error === "nogame" ? L("Oyun penceresi bulunamadı.", "The game window wasn't found.") : L("Makro gönderilemedi, tekrar dene.", "The macro couldn't be sent, try again."));
      else { m.sent = (m.sent ?? 0) + 1; save(); push(); }
      return r;
    } finally { busy = false; }
  }

  // (Re)register every enabled macro's hotkey; report the ones the system refused.
  function bindAll() {
    for (const k of bound.keys()) { try { globalShortcut.unregister(k); } catch {} }
    bound.clear();
    const failed = [];
    for (const m of D.list) {
      if (!m.on || !m.key || bound.has(m.key)) continue;
      let ok = false;
      try { ok = !globalShortcut.isRegistered(m.key) && globalShortcut.register(m.key, () => fire(m.id)); } catch {}
      if (ok) bound.set(m.key, m.id); else failed.push(m.id);
    }
    return failed;
  }
  // Why a key can't be used: one of ours, a game key, another macro, or another overlay hotkey.
  function keyProblem(key, id) {
    if (!key) return null;
    if (GAME.includes(key)) return "game";
    if (TAKEN.includes(key)) return "overlay";
    if (D.list.some((m) => m.id !== id && m.key === key)) return "macro";
    if (globalShortcut.isRegistered(key) && !bound.has(key)) return "overlay";
    return null;
  }

  ipcMain.handle("macros:get", () => view());
  ipcMain.handle("macros:save", (_e, m) => {
    const text = clean(m?.text);
    if (!text) return { ok: false, error: "empty", ...view() };
    const key = m.key ? String(m.key) : "";
    const p = keyProblem(key, m.id);
    if (p) return { ok: false, error: p, ...view() };
    let x = D.list.find((y) => y.id === m.id);
    if (!x) { x = { id: `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, on: true }; D.list.push(x); }
    x.text = text; x.key = key; if (m.on != null) x.on = !!m.on;
    const failed = bindAll();
    if (failed.includes(x.id)) x.key = ""; // another app holds that key: keep the macro, drop the key
    save(); push();
    return { ok: !failed.includes(x.id), error: failed.includes(x.id) ? "system" : null, id: x.id, ...view() };
  });
  ipcMain.handle("macros:toggle", (_e, id) => { const x = D.list.find((y) => y.id === id); if (x) x.on = !x.on; const failed = bindAll(); save(); push(); return { ok: !failed.includes(id), error: failed.includes(id) ? "system" : null, ...view() }; });
  ipcMain.handle("macros:unbind", (_e, id) => { const x = D.list.find((y) => y.id === id); if (x) x.key = ""; bindAll(); save(); push(); return view(); });
  ipcMain.handle("macros:del", (_e, id) => { D.list = D.list.filter((y) => y.id !== id); bindAll(); save(); push(); return view(); });
  ipcMain.handle("macros:move", (_e, id, dir) => { const i = D.list.findIndex((y) => y.id === id), j = i + (dir < 0 ? -1 : 1); if (i >= 0 && j >= 0 && j < D.list.length) [D.list[i], D.list[j]] = [D.list[j], D.list[i]]; save(); push(); return view(); });
  // "Gönder" in the panel: the same single send as the hotkey.
  ipcMain.handle("macros:send", async (_e, id) => ({ ...(await fire(id)), ...view() }));

  bindAll();
  return { fire, bindAll, keyProblem, get data() { return D; } }; // returned for the stub test
}
