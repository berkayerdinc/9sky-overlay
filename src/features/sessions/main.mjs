// Sessions: a summary of each game launch from Client.txt (src/session.mjs). When the game closes, the panel
// opens on the summary of the session that just ended (can be turned off). Settings in userData/sessions.json.
import { sessionsFromFile } from "../../session.mjs";

export function register(ctx) {
  const { ipcMain, fs, path, USER, load } = ctx;
  const file = () => path.join(USER(), "sessions.json");
  const areas = load(path.join(ctx.ROOT, "data/areas.json"), {});
  let D = { auto: true, ...load(file(), {}) };
  const save = () => fs.writeFileSync(file(), JSON.stringify(D));
  // The whole log is read again only when it changed (size + time).
  let cache = { key: "", list: [] };
  async function list() {
    const f = process.env.SKY_SESSIONS_LOG || ctx.state.logFile;
    if (!f || !fs.existsSync(f)) return { list: [], noLog: true };
    const st = fs.statSync(f), key = `${f}|${st.size}|${st.mtimeMs}`;
    if (key !== cache.key) cache = { key, list: (await sessionsFromFile(f, areas)).filter((s) => s.play >= 60e3).reverse().slice(0, 60) };
    return { list: cache.list };
  }
  const view = async () => ({ ...(await list()), auto: D.auto, lang: ctx.lang() });
  ipcMain.handle("sessions:get", () => view());
  ipcMain.handle("sessions:auto", (_e, on) => { D.auto = !!on; save(); return view(); });
  ctx.onLog(async (e, live) => {
    if (!live || e.type !== "closed") return;
    // The close line is the log's last one: give the file a moment, then show what the session was.
    await new Promise((r) => setTimeout(r, 1500));
    const v = await view();
    ctx.send("sessions", { ...v, fresh: true });
    const last = v.list[0];
    if (!D.auto || !last || !last.closed || last.play < 5 * 60e3) return;
    const w = ctx.mainWindow();
    if (w && !w.isDestroyed()) { w.restore(); w.show(); ctx.send("go-tab", "sessions"); }
  });
}
