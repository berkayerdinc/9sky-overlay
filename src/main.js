// 9SKY Overlay: a small always-on-top window beside PoE2 (Windowed Fullscreen). It follows the
// game's log for zone and level, shows the build guide's next steps, and judges items the player
// copies with Ctrl+C. It never reads game memory or sends input to the game.
const { app, BrowserWindow, clipboard, globalShortcut, ipcMain, screen, dialog, shell, session, Tray, Menu, nativeImage, net } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const sec = require("./security.js");
const mac = require("./mac.js");
mac.shortcuts(globalShortcut);
sec.lockDown({ app, ipcMain, session, srcDir: __dirname }); // before any handler or window

let mod; // ESM helpers (item.js, log.js)
const ROOT = path.join(__dirname, "..");
const USER = () => app.getPath("userData");
// An error in the main process must never stop the app: Electron's default is a modal error box that
// freezes everything (Ctrl+C, updates, trade window) until it's closed, and in game it hides behind
// the game window. Written to errors.log and shown as a short note instead.
const onCrash = (e) => {
  try { fs.appendFileSync(path.join(USER(), "errors.log"), `${new Date().toISOString()} ${e?.stack ?? e}\n`); } catch {}
  try { flash(String(e?.message ?? e).slice(0, 160)); } catch {}
};
process.on("uncaughtException", onCrash);
process.on("unhandledRejection", onCrash);
const statePath = () => path.join(USER(), "state.json");
const load = (p, d) => { try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch { return d; } };

// No build until the player picks one (the welcome "Build seç" screen); it was Essence Drain Lich for everyone.
let state = { build: null, logFile: null, char: null, cls: null, level: 1, areaId: null, areaName: null, areaLevel: null, done: {}, pinned: {}, bounds: null, clickThrough: false };
const save = () => fs.writeFileSync(statePath(), JSON.stringify(state, null, 1));

const areas = load(path.join(ROOT, "data/areas.json"), {});
const route = load(path.join(ROOT, "data/route.json"), { route: [], quests: [] });
function builds() {
  const dirs = [path.join(ROOT, "builds"), path.join(USER(), "builds")];
  const out = {};
  for (const d of dirs) if (fs.existsSync(d)) for (const f of fs.readdirSync(d)) if (f.endsWith(".json") && !f.endsWith(".en.json")) {
    const b = load(path.join(d, f), null);
    if (!b?.id) continue;
    // A hand-written build keeps its English texts next to it (<id>.en.json): used when the interface is English.
    if (state.lang === "en") { const en = load(path.join(d, f.replace(/\.json$/, ".en.json")), null); if (en) englishTexts(b, en); }
    out[b.id] = b;
  }
  return out;
}
/** Puts a build's English texts (<id>.en.json, same order as the build) over its Turkish ones. */
function englishTexts(b, en) {
  en.reminders?.forEach((t, i) => { if (b.reminders?.[i] && t) b.reminders[i].text = t; });
  en.gemPicks?.forEach((t, i) => { if (b.gemPicks?.[i] && t) b.gemPicks[i].why = t; });
  for (const [i, t] of Object.entries(en.gems ?? {})) if (b.gems?.[i]) b.gems[i].note = t;
  en.uniques?.forEach((t, i) => { if (b.uniques?.[i] && t) b.uniques[i].why = t; });
  for (const [i, notes] of Object.entries(en.slotNotes ?? {})) for (const [j, t] of Object.entries(notes)) { const st = b.slots?.[i]?.stages?.[j]; if (st) st.note = st.noteEn = t; }
  for (const [act, list] of Object.entries(en.acts ?? {})) if (b.acts?.[act]) b.acts[act] = list;
}

let win, pop, stopLog;
const send = (ch, data) => win && !win.isDestroyed() && win.webContents.send(ch, data);
// Campaign choices of the build (from its 9SKY guide: overlay-builds.json), and 9SKY art for item names.
const siteList = load(path.join(ROOT, "data/overlay-builds.json"), []);
const ART = load(path.join(ROOT, "data/overlay-art.json"), {});
const SITE = "https://ninthskygames.com";
const artOf = (name) => (ART[String(name ?? "").toLowerCase()] ? SITE + ART[String(name).toLowerCase()] : null);
/** A guide's name and campaign choices in the interface language ("Essence Drain Lich", not "… Build Rehberi (PoE2 1.0): …"). */
const guideName = (x) => String((state.lang === "en" ? x.titleEn : null) ?? x.title).replace(/\s*[:(].*$/, "").replace(/\s+(Build\s+)?(Rehberi|Guide)$/i, "").trim();
const guideChoices = (x) => (state.lang === "en" ? x.choicesEn : null) ?? x.choices;
function withChoices(b) {
  if (b?.gemPicks?.length && mod?.item) b = { ...b, gemPicks: b.gemPicks.map((p) => ({ ...p, kind: mod.item.gemKind(p.gem, p.kind) })) };
  // A guide's or an imported build's uniques carry a name only: their pictures come from the app's own list.
  if (b?.uniques?.some((u) => !u.art)) b = { ...b, uniques: b.uniques.map((u) => { const art = u.art ?? artOf(u.name); return art ? { ...u, art } : u; }) };
  if (!b || b.choices) return b;
  const slug = String(b.id).replace(/^9sky-/, "");
  const s = siteList.find((x) => x.slug === slug || x.url === b.guide);
  const c = s ? guideChoices(s) : null; // in the interface language (choicesEn in English)
  return c ? { ...b, choices: c } : b;
}
// Equipped items saved with their text are scored again on every snapshot, so a reader fix or a new level
// updates them; older records (saved without their text, read by the pre-0.7.1 reader) are marked stale:
// the panel asks for one more Ctrl+C.
function refreshPinned() {
  const b = builds()[state.build];
  if (!b || !mod?.item) return;
  for (const [slot, rec] of Object.entries(state.pinned ?? {})) {
    if (rec.text) {
      const item = mod.item.parseItem(rec.text);
      const v = item && mod.item.judge(item, b, state.level, {}, state.lang, { ...state.done, ...state.socketed });
      if (v?.slot) { rec.score = v.score; rec.stats = item.stats; rec.name = item.name || item.base; }
      rec.stale = false;
    } else rec.stale = true;
    state.pinned[slot] = rec;
  }
}
const snapshot = () => (refreshPinned(), { state, area: areas[state.areaId] ?? null, route: route.route, quests: route.quests, build: withChoices(builds()[state.build] ?? null), builds: listedBuilds().map((b) => ({ id: b.id, name: b.name, asc: b.ascendancy, imported: true, source: b.source ?? "" })) , alem: alem(), arts: gearArts() });
/** Pictures for the panel's gear: worn items, the uniques planned per slot and the bases the build's stages name. */
function gearArts() {
  const b = builds()[state.build]; if (!b) return {};
  const n = [...Object.values(state.pinned ?? {}).map((p) => p?.name), ...(b.gear ?? []).map((g) => g.name), ...b.slots.flatMap((x) => x.stages.map((y) => y.note?.match(/: ([^:]+)$/)?.[1]))].filter(Boolean);
  return Object.fromEntries([...new Set(n)].map((x) => [x, itemArt(x)]).filter(([, a]) => a));
}
// The list in Settings / the welcome screen: what the player added, plus a bundled build only while it is the one being
// played (the bundled Essence Drain Lich showed for everyone and could not be removed: 19 Dec). Every listed build can be removed.
function listedBuilds() {
  const hidden = new Set(state.hiddenBuilds ?? []);
  return Object.values(builds()).filter((b) => !hidden.has(b.id) && (b.imported || b.id === state.build));
}

// Log events for feature modules (speedrun timer and the like): ctx.onLog(fn).
const logSubs = [];
/*
 * Characters: each keeps its own build and level (state.chars[name]). The game log names a character
 * only when it levels up, so a level-up from another character switches to that one, a new character is
 * recognised by where it starts, and the player can pick one from the top bar (character menu).
 */
let afterLogin = false, sinceLogin = true, logChars = [];
// After a login, until the overlay knows who logged in (area match, our level-up or allocation), areas
// aren't written to the character on screen: they belong to whoever logged in, maybe another one of ours.
let charKnown = true;
/*
 * Whose level-up is ours: the game writes "Successfully allocated passive skill" only for the player's
 * own character; log.ownScorer turns that into a score over the whole log, kept up to date live (state.mine). Party members' level-ups are written too; without this a friend already in the area
 * (no "joined" line) could take over the character name.
 */
const ownScore = () => (onLog.score ??= mod.log.ownScorer());
const isMine = (n) => !!state.mine?.includes(n);
function confirmMine(name, live) {
  if (!name || state.others?.includes(name)) return;
  if (!isMine(name)) state.mine = [...(state.mine ?? []), name].slice(-50);
  const e = onLog.lastLevel?.name === name ? onLog.lastLevel : null;
  if (state.char !== name) { switchChar(name, { cls: e?.cls, level: e?.level, keepBuild: !state.char }); if (live) flash(L(`Karakter: ${name}`, `Character: ${name}`)); }
  if (e) { state.cls = e.cls; state.level = e.level; }
  state.charAsk = null;
  charKnown = true;
  if (state.areaId) { rememberChar(); state.chars[name].area = state.areaId; }
  rememberChar();
}
/** Someone else in the log: remembered (so they never become our character) and taken off if they were. */
function notMe(name, live) {
  if (!name || state.others?.includes(name)) return;
  state.others = [...(state.others ?? []), name].slice(-300);
  ownScore().other(name);
  state.mine = (state.mine ?? []).filter((x) => x !== name);
  if (state.chars?.[name]) delete state.chars[name];
  logChars = logChars.filter((x) => x.name !== name);
  if (state.char === name) { state.char = null; state.cls = null; if (live) flash(L("Karakter adı düzeltildi: bir sonraki seviye atlamanda kendi karakterin gelecek.", "Character name corrected: your own character shows at your next level-up.")); }
}
function rememberChar() {
  if (!state.char) return;
  const c = ((state.chars ??= {})[state.char] ??= {});
  Object.assign(c, { cls: state.cls ?? c.cls ?? null, level: state.level ?? 1, build: state.build ?? null });
}
/*
 * The first area after logging in is where that character logged out. A new character starts in The
 * Riverbank at area level 1; otherwise the character last seen in this area is the one (one match →
 * switch quietly). No match or several (endgame characters share a hideout) → the title bar asks.
 */
function loginArea(e, live) {
  state.charAsk = null;
  if (e.id === "G1_1" && e.areaLevel === 1) {
    ownScore().fresh(); // a new character: see log.ownScorer (its first level-up is enough)
    if (live && (state.char || state.level > 1)) { switchChar(null, { level: 1 }); flash(L("Yeni karakter: hangi build'i oynadığını seç.", "New character: pick the build you play.")); }
    return;
  }
  const known = Object.entries(state.chars ?? {}).filter(([n]) => isMine(n));
  const here = known.filter(([, c]) => c.area === e.id).map(([n]) => n);
  if (state.char && here.includes(state.char)) { charKnown = true; return; }
  if (here.length === 1) { charKnown = true; switchChar(here[0]); if (live) flash(L(`Karakter: ${here[0]}`, `Character: ${here[0]}`)); return; }
  if (live && known.length > 1 && !(state.char && !here.length && state.chars?.[state.char]?.area == null)) state.charAsk = { area: e.id, options: here.length ? here : known.map(([n]) => n) };
}
function switchChar(name, info = {}) {
  rememberChar();
  const c = name ? state.chars?.[name] ?? logChars.find((x) => x.name === name) : null;
  const known = name ? state.chars?.[name] : null;
  state.char = name;
  state.cls = info.cls ?? c?.cls ?? null;
  state.level = info.level ?? c?.level ?? 1;
  if (known?.build && builds()[known.build]) switchBuild(known.build);
  // A new character (picked "Yeni karakter" + a build, then proven ours by its first allocations) keeps that build.
  else if (name && !known && info.keepBuild && state.build) { /* build and progress stay */ }
  else {
    // A character without a build of its own here: the welcome screen asks which build it plays.
    if (state.build) { state.byBuild ??= {}; state.byBuild[state.build] = { done: state.done, pinned: state.pinned, socketed: state.socketed }; }
    Object.assign(state, { build: null, buildChosen: false, done: {}, pinned: {}, socketed: {} });
  }
  rememberChar();
}
ipcMain.handle("char-ask-close", () => { state.charAsk = null; save(); send("state", snapshot()); return true; });
/*
 * Nothing that isn't proven ours shows: a name saved by an older version (a friend's, taken from their
 * level-up) leaves the top bar and the character menu (its saved data is kept, unused), and the log's own
 * characters (whole file, log.characters) take its place, most recently played first.
 */
function trustOnlyMine(owned = []) {
  // Recomputed from the whole log on every start: a name the log shows levelling without our allocations
  // (a friend's, taken by an older rule) drops out; a saved name the log no longer mentions stays.
  const seen = owned.seen ?? new Set();
  state.mine = [...new Set([...owned.map((c) => c.name), ...(state.mine ?? []).filter((n) => !seen.has(n))])].filter((n) => !state.others?.includes(n)).slice(-50);
  if (state.char && !isMine(state.char)) { state.char = null; state.cls = null; }
  if (!state.char && owned[0] && isMine(owned[0].name)) switchChar(owned[0].name, { cls: owned[0].cls, level: owned[0].level });
}
ipcMain.handle("set-char", (_e, name) => { state.charAsk = null; switchChar(typeof name === "string" && name ? name : null, name ? {} : { level: 1 }); charKnown = true; if (state.char && state.areaId) state.chars[state.char].area = state.areaId; save(); send("state", snapshot()); return snapshot(); });
ipcMain.handle("chars", () => {
  const seen = new Map(logChars.filter((x) => !state.others?.includes(x.name)).map((x) => [x.name, x]));
  // Saved characters: only ones proven ours.
  for (const [name, x] of Object.entries(state.chars ?? {})) if (!seen.has(name) && isMine(name)) seen.set(name, { name, cls: x.cls, level: x.level, at: "" });
  return [...seen.values()].map((x) => ({ ...x, build: state.chars?.[x.name]?.build ? builds()[state.chars[x.name].build]?.name ?? null : null, current: x.name === state.char }));
});

function onLog(e, live) {
  for (const fn of logSubs) try { fn(e, live); } catch {}
  // Players who join or leave our area are other people (party members, buyers): their level-ups are
  // written to the same log, so their names must never become our character.
  if (e.type === "joined" || e.type === "left") { ownScore().other(e.name); notMe(e.name, live); }
  if (["whisper", "joined", "left", "trade-done", "trade-cancel"].includes(e.type)) return trades?.onEvent(e, live);
  if (e.type === "area") trades?.onEvent(e, live); // a hideout reached after "Hideout'a git" (trades.visit)
  if (e.type === "area") {
    const a = areas[e.id];
    state.areaId = e.id;
    state.areaLevel = e.areaLevel;
    state.areaName = a?.name ?? (/^Map/.test(e.id) ? "Atlas haritası" : e.id);
  } else if (e.type === "scene" && !areas[state.areaId]) {
    state.areaName = e.name;
  }
  if (e.type === "area") {
    if (afterLogin) loginArea(e, live);
    afterLogin = false;
    // Where the character is now: the next login into this area points back to it.
    if (state.char && charKnown) { rememberChar(); state.chars[state.char].area = e.id; }
  }
  if (e.type === "login") {
    afterLogin = true; sinceLogin = true; charKnown = false;
  } else if (e.type === "passive") {
    // Our own allocation: credited to the latest level-up (see log.ownScorer); a name that crosses the line becomes ours.
    const name = ownScore().passive(e.t);
    if (name && !isMine(name) && !state.others?.includes(name) && ownScore().isOwn(name)) confirmMine(name, live);
  } else if (e.type === "level") {
    if (state.others?.includes(e.name)) { if (live) { save(); } return; } // a party member levelled up
    ownScore().level(e.name, e.t, e.level); onLog.lastLevel = e;
    // A new character's first level-up can prove it ours by itself (log.ownScorer.fresh).
    if (!isMine(e.name) && ownScore().isOwn(e.name)) confirmMine(e.name, live);
    if (isMine(e.name)) {
      // Only a character proven ours moves the top bar. A new one (or a friend's) waits for our own
      // passive allocation; a friend's never gets one, so it never shows.
      if (state.char !== e.name) switchChar(e.name, { cls: e.cls });
      charKnown = true;
      sinceLogin = false;
      state.charAsk = null;
      state.char = e.name; state.cls = e.cls; state.level = e.level;
      rememberChar();
      if (live) flash(L(`Seviye ${e.level}!`, `Level ${e.level}!`));
    }
  }
  if (live) { save(); send("state", snapshot()); }
}

/*
 * When the game starts: its exe path (where Client.txt is when no usual folder had it), and whether it
 * runs as administrator. An elevated game hides its path from us, and Windows then keeps our hotkeys and
 * chat commands from reaching it (Ctrl+C prices still work: the clipboard is read, not the game).
 */
function gameStarted() {
  const ps = "Get-Process -Name PathOfExile* -ErrorAction SilentlyContinue | Select-Object -First 1 | ForEach-Object { if ($_.Path) { $_.Path } else { '<denied>' } }";
  require("node:child_process").execFile("powershell", ["-NoProfile", "-Command", ps], { windowsHide: true, timeout: 10000 }, (err, out) => {
    const exe = String(out ?? "").trim();
    if (err || !exe) return;
    if (exe === "<denied>") { flash(L("Oyun yönetici olarak çalışıyor: overlay'in kısayolları ve sohbet komutları oyuna ulaşmaz. Oyunu normal başlat ya da overlay'i de yönetici olarak aç. (Ctrl+C fiyatları çalışır.)", "The game runs as administrator: the overlay's hotkeys and chat commands can't reach it. Start the game normally, or run the overlay as administrator too. (Ctrl+C prices still work.)")); return; }
    const file = mod.log.logFromExe(exe);
    if (file && fs.existsSync(file) && file !== state.logFile) { state.logFile = file; startLog(); send("need-log", false); }
  });
}

function startLog() {
  stopLog?.();
  const file = state.logFile && fs.existsSync(state.logFile) ? state.logFile : mod.log.findLog();
  if (!file) { send("need-log", true); return; }
  state.logFile = file;
  // Opening the overlay isn't a login: with a known character, only a login line in the log lets another
  // name take over (the history read below includes the last login).
  sinceLogin = !state.char;
  stopLog = mod.log.watchLog(file, onLog);
  onLog.score = mod.log.ownScorer(); // a fresh count: the whole log is read again below
  mod.log.characters(file, ownScore()).then((list) => { logChars = list; trustOnlyMine(list); save(); send("state", snapshot()); }, () => {});
  // Trades already in the log (before the overlay ran or while it was closed) join the history once.
  mod.log.tradeEvents(file).then((ev) => { const n = trades?.backfill(ev) ?? 0; if (n) flash(L(`Oyun kaydından ${n} eski ticaret geçmişe eklendi.`, `${n} past trades from the game log were added to the history.`)); }, () => {});
  save();
  send("state", snapshot());
}

function flash(text) { send("flash", text); }

// Ctrl+C on an item in game → the text lands on the clipboard → judged here.
let lastClip = "";
function watchClipboard() {
  const dbg = (m) => process.env.SKY_DEBUG && fs.appendFileSync(path.join(ROOT, "test-logs/debug.txt"), m + "\n");
  dbg("watch start");
  let busy = true;
  // What is on the clipboard at start is old: remember it, judge only new copies.
  clipboard.readText().then((t) => { lastClip = t ?? ""; busy = false; }, () => { busy = false; });
  // On Windows the clipboard is read only while Path of Exile 2 is running (checked every 5 s); with
  // the game closed nothing is read. When the game starts, what is already copied counts as old.
  // The same on a Mac, by the list of running programs. (Development runs without the game: always on.)
  let gameOn = !app.isPackaged && process.platform !== "win32";
  if (!gameOn && mac.MAC) {
    const look = () => mac.running((on) => {
      if (on && !gameOn) { clipboard.readText().then((t) => { lastClip = t ?? ""; gameOn = true; }, () => { gameOn = true; }); if (!state.logFile || !fs.existsSync(state.logFile)) startLog(); }
      else if (!on) gameOn = false;
    });
    look(); setInterval(look, 5000);
  } else if (!gameOn) {
    const look = () => require("node:child_process").execFile("tasklist", ["/FO", "CSV", "/NH"], { windowsHide: true, maxBuffer: 4 << 20 }, (err, out) => {
      const on = !err && /"PathOfExile[^"]*\.exe"/i.test(out);
      if (on && !gameOn) { clipboard.readText().then((t) => { lastClip = t ?? ""; gameOn = true; }, () => { gameOn = true; }); gameStarted(); }
      else if (!on) gameOn = false;
    });
    look(); setInterval(look, 5000);
  }
  setInterval(async () => {
    if (busy || !gameOn) return;
    busy = true;
    try { await checkClip(); } catch (e) { dbg(`error ${e?.message}`); } finally { busy = false; }
  }, 250);
  async function checkClip() {
    const raw = (await clipboard.readText()) ?? "";
    if (raw === lastClip) return;
    lastClip = raw;
    const t = raw.replace(/\u200b$/, "");
    // The same item copied again (Ctrl+C twice): the window closes, or opens again if it was closed.
    // The game writes identical text, which the clipboard doesn't report as a change, so the copy we
    // read gets an invisible mark at its end; the next Ctrl+C replaces it and is seen.
    const mark = async () => { if (!/^Item Class:|: /m.test(t)) return; lastClip = `${t}\u200b`; try { await clipboard.writeText(lastClip); } catch {} };
    if (lastJudged?.item?.rawText === t && pop && !pop.isDestroyed() && pop.isVisible()) { hidePopup(); return mark(); }
    // A game client in another language: the copied text is turned into English first (l10n.mjs).
    const lang = mod.l10n.detect(t); dbg(`clip lang=${lang} len=${t.length}`);
    if (lang === "unknown") return flash(L("Bu oyun dilindeki eşyaları henüz okuyamıyorum. Hangi dilde oynadığını Geri bildirim'den yazarsan ekleriz.", "I can't read items in this game language yet. Tell us your game language via Feedback and we'll add it."));
    let item = null;
    try { item = mod.item.parseItem(lang && lang !== "en" ? mod.l10n.toEnglish(t, lang) : t); } catch (e) { dbg(`l10n ${lang} ${e?.message}`); }
    if (!item) return;
    item.rawText = t;
    await mark();
    const b = builds()[state.build];
    mod.mods.setModData({ player: b ? mod.item.buildProfile(b, state.level) : null }); // the price search ticks lines this build uses
    // Every copied item gets a price; build advice only where the build has a say.
    const v = mod.item.judge(item, b, state.level, state.pinned, state.lang, { ...state.done, ...state.socketed }) ?? { tone: "info", title: item.rarity === "Unique" ? "Unique" : item.itemClass || L("Eşya", "Item"), lines: [] };
    v.rarity ??= item.rarity; v.name ??= item.name; v.base ??= item.base; v.itemClass ??= item.itemClass;
    v.art = artOf(item.rarity === "Unique" ? item.name : item.base) ?? artOf(item.name);
    v.mapMods = mapCheck(item);
    v.craftable = !/^Unique$/i.test(item.rarity) && !/Gem|Currency|Stackable|Rune|Soul Core|Omen|Essence|Catalyst|Fragment|Splinter|Tablet|Relic|Charm|Flask/i.test(item.itemClass ?? "");
    // Weapons: their DPS as the item is now and at 20% quality (how the trade site lists it), for the Ctrl+C window.
    try { const P = mod.trade.propsOf(item); if (P.aps && P.dps) v.weapon = { dps: P.dpsNow, pdps: P.pdpsNow, edps: P.edpsNow, dps20: P.q20 ? P.dps : null, pdps20: P.q20 ? P.pdps : null, aps: P.aps, crit: P.crit ?? null, quality: P.quality ?? 0 }; } catch {}
    lastJudged = { item, v };
    advise(item, v);
    if (state.capture && v.slot) {
      pin(item, v); v.kayit = true; // introducing what is worn: the card confirms it instead of judging it
      v.lines.unshift(L(`✔ Takılı olarak kaydedildi (${v.slot === "ring" || v.slot === "ring2" ? "yüzük" : v.slot}).`, `✔ Saved as worn (${v.slot === "ring2" ? "ring" : v.slot}).`));
    }
    // Gear setup copies every worn item in a row: no market search for those, so introducing a whole
    // character never runs into the trade site's request limit ("Markette ara" still searches by hand).
    const setup = state.capture && v.slot;
    if (setup) v.price = { error: L("Tanıtma modu: fiyat aranmadı. Fiyat için Markette ara ya da Ctrl+Alt+G ile modu kapat.", "Gear setup: no price search. Use Markette ara, or Ctrl+Alt+G to turn the mode off.") };
    showPopup(v);
    send("judged", v);
    if (!setup) priceCheck(item, v);
  }
}

// Price for the copied item: currency-like items from poe.ninja's exchange (GGG's hourly aggregate),
// everything else from the official trade site (one search at a time; trade.mjs keeps to the site's rate limits).
let priceBusy = Promise.resolve(), lastSearch = 0;
const cacheFile = (k) => path.join(USER(), `cache-${k}.json`);
const EXCHANGE_CLASS = /Currency|Stackable|Rune|Soul Core|Omen|Essence|Catalyst|Fragment|Idol|Splinter|Distilled|Liquid|Talisman Core|Uncut/i;
const tradeInit = () => { if (state.league !== undefined && !tradeInit.leagueSet) { mod.trade.setLeague(state.league); tradeInit.leagueSet = true; } return tradeInit0(); };
const tradeInit0 = () => mod.trade.init((k) => load(cacheFile(k), null), (k, d) => fs.writeFileSync(cacheFile(k), JSON.stringify(d)));
/*
 * Trade searches one at a time. latest: an automatic Ctrl+C price that is dropped when a newer Ctrl+C
 * came while it waited, so ten quick copies don't run twenty searches for items nobody looks at any more.
 */
let priceGen = 0;
function queued(fn, { latest = false } = {}) {
  const gen = latest ? ++priceGen : null;
  const job = priceBusy.then(async () => {
    if (latest && gen !== priceGen) throw Object.assign(new Error("superseded"), { superseded: true });
    lastSearch = Date.now();
    await tradeInit();
    return fn();
  });
  priceBusy = job.catch(() => {});
  return job;
}
/** The last 10 priced items (Eşyalar → Son fiyatlar), newest first; the same item again moves to the top. */
function remember(v, p) {
  if (p.median == null && p.value == null) return;
  const e = { at: new Date().toISOString(), name: v.name || v.base || v.title, rarity: v.rarity ?? null, art: v.art ?? null, text: p.text, reliability: p.kind === "ninja" ? "high" : p.reliability ?? null, url: p.url ?? null };
  state.priceHistory = [e, ...(state.priceHistory ?? []).filter((x) => x.name !== e.name)].slice(0, 10);
  save(); send("state", snapshot());
}
function fmtPrice(p) {
  if (p.kind === "ninja") {
    // A stack: the unit price and what the whole stack is worth ("0.02 ex · 7× = 0.14 ex").
    const each = mod.trade.fmt(p.value, p.exaltPerDiv);
    return p.stack > 1 ? L(`${each} · ${p.stack} adet = ${mod.trade.fmt(p.value * p.stack, p.exaltPerDiv)}`, `${each} · ${p.stack}× = ${mod.trade.fmt(p.value * p.stack, p.exaltPerDiv)}`) : each;
  }
  return p.median == null ? (p.total ? L("Fiyatı okunamadı", "Couldn't read the price") : L("Benzer ilan yok", "No similar listings")) : `${mod.trade.fmt(p.median, p.exaltPerDiv)}${p.min ? "+" : ""}`; // a floor or its two best lines only: worth more than this
}
function priceCheck(item, v) {
  clearTimeout(priceCheck.again);
  // A white base has no market price of its own, but may have potential (an Orb of Chance target, a craft base).
  if (/^(Normal)$/i.test(item.rarity) && !EXCHANGE_CLASS.test(item.itemClass) && !/Gem/i.test(item.itemClass)) {
    v.price = { note: L("Beyaz tabanın kendi piyasa fiyatı aranmaz.", "A white base has no market price of its own.") };
    advise(item, v).then(() => { if (lastJudged?.v === v) { pop && !pop.isDestroyed() && popSend(v); send("judged", v); } });
    return;
  }
  // Automatic trade-site price off (Ayarlar): no search; poe.ninja items (no trade request) still get theirs.
  if (state.autoPrice === false && !EXCHANGE_CLASS.test(item.itemClass)) {
    v.price = { error: L("Otomatik fiyat kapalı. Fiyat için Markette ara ya da Ctrl+Alt+D.", "Automatic price is off. Use Markette ara or Ctrl+Alt+D for a price.") };
    if (pop && !pop.isDestroyed() && !pop.webContents.isLoading()) popSend(v);
    send("judged", v);
    return;
  }
  const myVerdict = v;
  const job = EXCHANGE_CLASS.test(item.itemClass)
    ? (async () => { await tradeInit(); const n = await mod.trade.ninjaPrice(item.name || item.base); if (!n) throw new Error(L("poe.ninja'da fiyatı yok", "No price on poe.ninja")); return { kind: "ninja", ...n, exaltPerDiv: mod.trade.exaltPerDiv?.() ?? null, stack: Number((item.text?.match(/^Stack Size: ([\d,. ]+)\//m) ?? [])[1]?.replace(/\D/g, "")) || 1 }; })()
    : queued(() => mod.trade.price(item), { latest: true });
  job.then((p) => {
    if (p.skipped) { myVerdict.price = { note: L("Üst seviye mod'u yok. Trade sitesindeki arama hakkın azaldığı için fiyatı aranmadı; merak edersen Markette ara.", "It has no top-tier mod. Your trade site searches are running low, so its price wasn't looked up; use Search market if you want it."), weak: true }; return; }
    p.text = fmtPrice(p); myVerdict.price = p; remember(myVerdict, p);
  }, (e) => {
    myVerdict.price = { error: e.message };
    // The site makes us wait: say what the mods show meanwhile, and price the same item by itself when the wait is over.
    if (e.retryAt) {
      try { myVerdict.price.look = mod.trade.quickLook(item); } catch {}
      myVerdict.price.retryAt = e.retryAt;
      priceCheck.again = setTimeout(() => { if (lastJudged?.v === myVerdict) priceCheck(item, myVerdict); }, Math.max(1000, e.retryAt - Date.now() + 1500));
    }
  })
    .then(() => advise(item, myVerdict))
    .then(() => { if (lastJudged?.v === myVerdict) { pop && !pop.isDestroyed() && popSend(myVerdict); send("judged", myVerdict); } });
}
let lastJudged = null;

// Which other builds use an item (uniques and gems by name): the player's own builds and every 9SKY
// guide, so "this build doesn't use it" can say "but these do, keep it".
let usersIdx = null;
function usersOf(name) {
  if (!usersIdx) {
    usersIdx = new Map();
    const add = (k, who) => { k = String(k ?? "").toLowerCase(); if (!k) return; const s = usersIdx.get(k) ?? new Set(); s.add(who); usersIdx.set(k, s); };
    const short = (s) => String(s).replace(/\s*(Build )?Rehberi.*$|\s*[:(].*$/i, "");
    for (const x of siteList) {
      try { for (const st of mod.importer.parsePob(mod.importer.decodePob(x.code)).stages) { for (const g of st.gems) [g.skill, ...g.supports].forEach((n) => add(n, short(x.title))); for (const s of st.slots) if (s.item.rarity === "Unique") add(s.item.name, short(x.title)); } } catch {}
    }
    for (const b of Object.values(builds())) { for (const g of b.gems ?? []) [g.skill, ...(g.supports ?? [])].forEach((n) => add(n, short(b.name))); for (const u of b.uniques ?? []) add(u.name, short(b.name)); }
  }
  const cur = builds()[state.build]?.name;
  return [...(usersIdx.get(String(name ?? "").toLowerCase()) ?? [])].filter((n) => !cur || !cur.startsWith(n));
}
/*
 * Potential, apart from the market price and the build fit: what an Orb of Chance can make of a white base,
 * a set of mods some build wants, free affixes on a good rare, a high item level, and why the player's
 * loot filter highlights the item. "Your build doesn't use it" never means "it's worthless".
 */
function filterWhyText(fw) {
  if (!fw || fw.kind !== "Show") return null;
  const s = `${fw.type ?? ""} ${fw.tier ?? ""}`.toLowerCase();
  const raw = [fw.type, fw.tier].filter(Boolean).join(" → ");
  if (/chanc/.test(s)) return L("Loot filtren bunu Orb of Chance tabanı olarak öne çıkarıyor: değerli bir unique'e dönüşebilir.", "Your loot filter highlights it as an Orb of Chance base: it can become a valuable unique.");
  if (/craft|ilvl|\bbase|exotic|special/.test(s)) return L(`Loot filtren bunu değerli bir taban olarak öne çıkarıyor (${raw}).`, `Your loot filter highlights it as a valuable base (${raw}).`);
  if (fw.big && raw) return L(`Loot filtren bunu büyük yazı ya da sesle öne çıkarıyor (kural: ${raw}).`, `Your loot filter highlights it with a big label or sound (rule: ${raw}).`);
  return null;
}
async function potentialOf(item, v) {
  const out = [], p = v.price, model = p?.model;
  const fw = filterWhyText(hooks.filterWhy?.(item));
  if (fw) out.push(fw);
  if (/^Normal$/i.test(item.rarity) && !item.corrupted && mod.mods) {
    const names = mod.mods.chanceTargets(item.base);
    if (names.length) {
      try { await tradeInit(); } catch {}
      const priced = (await Promise.all(names.map(async (n) => [n, await mod.trade.ninjaUnique(n).catch(() => null)]))).sort((a, b) => (b[1] ?? -1) - (a[1] ?? -1));
      const chance = await mod.trade.ninjaPrice("Orb of Chance").catch(() => null);
      const xp = mod.trade.exaltPerDiv?.() ?? null;
      const list = priced.map(([n, d]) => (d != null ? `${n} (≈ ${mod.trade.fmt(d, xp)})` : n)).join(", ");
      out.push(L(`Orb of Chance ile bu taban şunlardan birine dönüşebilir: ${list}. Başarısız olursa eşya yok olur (Omen of Chance bunu bir kez önler); başarı oranını GGG açıklamıyor.${chance?.value ? ` Bir Orb of Chance ≈ ${mod.trade.fmt(chance.value, xp)}.` : ""}`,
        `An Orb of Chance can turn this base into one of: ${list}. On a failure the item is destroyed (an Omen of Chance prevents that once); GGG doesn't publish the odds.${chance?.value ? ` One Orb of Chance ≈ ${mod.trade.fmt(chance.value, xp)}.` : ""}`));
    }
  }
  if (model?.set && v.tone !== "take" && v.tone !== "ok") out.push(L(`Senin build'ine uymasa da ${model.set.names.slice(0, 2).join(", ")} gibi build'ler için uyumlu bir mod seti var: satış potansiyeli taşır.`, `It doesn't fit your build, but its mods are a set for builds like ${model.set.names.slice(0, 2).join(", ")}: it can sell.`));
  const af = model?.affixes;
  if (af?.sure && /^(Rare|Magic)$/i.test(item.rarity) && (af.openP || af.openS)) {
    // Free slots are always worth knowing (an Exalted Orb or an Essence fills one); with good mods already, the item is a crafting candidate.
    const good = model.stats[0].rows.filter((r) => r.on && !r.pseudo && r.tier != null).length >= 2;
    out.push(L(`Boş yuva: ${af.openP} prefix, ${af.openS} suffix.${good ? " İyi mod'ları olan bu eşya craft ile daha da değerlenebilir." : ""}`, `Free slots: ${af.openP} prefix, ${af.openS} suffix.${good ? " With good mods already, crafting can add value." : ""}`));
  }
  // Room for more rune sockets (an Artificer's Orb adds one): worth knowing before selling or crafting.
  const maxS = mod.mods?.maxSockets?.(item) ?? 0, hasS = mod.trade.propsOf(item).sockets ?? 0;
  if (!item.corrupted && maxS > hasS) out.push(L(`${maxS - hasS} rün yuvası daha alabilir (Artificer's Orb ile; en fazla ${maxS}).`, `It can take ${maxS - hasS} more rune socket${maxS - hasS > 1 ? "s" : ""} (with an Artificer's Orb; at most ${maxS}).`));
  if (/^(Normal|Magic)$/i.test(item.rarity) && (item.itemLevel ?? 0) >= 81 && mod.mods?.poolOf(item.itemClass)) out.push(L(`Item level ${item.itemLevel}: en üst tier mod'lar çıkabilir; craft tabanı olarak değer taşıyabilir.`, `Item level ${item.itemLevel}: the top mod tiers can roll; it can be worth something as a crafting base.`));
  return out;
}
async function advise(item, v) {
  try { v.potential = await potentialOf(item, v); } catch (e) { console.error("potential", e?.message); v.potential = []; }
  if (/^Unique$/i.test(item.rarity) && item.name) try { v.uniqueEval = await uniqueEval(item, v); } catch (e) { console.error("unique eval", e?.message); }
  const p = v.price;
  const unpriced = /^Normal$/i.test(item.rarity) && !EXCHANGE_CLASS.test(item.itemClass) && !/Gem/i.test(item.itemClass);
  const price = unpriced ? { value: null, potential: !!v.potential?.length } : p && !p.error ? { value: p.kind === "ninja" ? p.value : p.median, text: p.text, exaltPerDiv: p.exaltPerDiv, sure: (p.kind === "ninja" || ((p.basis === "exact" || p.basis === "rolls") && (p.reliability === "high" || p.reliability === "medium"))), basis: p.basis, missing: p.missing?.length ?? 0, potential: !!v.potential?.length } : unpriced && v.potential?.length ? { value: null, potential: true } : p;
  v.advice = mod.item.guidance(item, v, price, item.rarity === "Unique" || /Gem/i.test(item.itemClass) ? usersOf(item.name) : [], state.lang);
}

/*
 * How a unique is valued (testers didn't know): its roll quality with the best and weakest roll, what every copy
 * sells for (poe.ninja) against copies rolled like this one (the trade price), and who uses it (this build,
 * other 9SKY guides). The trade search is the one Ctrl+C already made; poe.ninja is a cached bulk list.
 */
async function uniqueEval(item, v) {
  const q = mod.item.uniqueQuality(item);
  const rank = q?.lines.slice().sort((a, b) => a.q - b.q) ?? [];
  const pick = (x) => (x ? { line: x.line, pct: Math.round(x.q * 100) } : null);
  let all = null;
  try { await tradeInit(); all = await Promise.race([mod.trade.ninjaUnique(item.name), new Promise((r) => setTimeout(() => r(null), 8000))]); } catch {}
  const p = v.price, close = p && !p.error && (p.basis === "rolls" || p.basis === "near") && p.median != null ? p.median : null;
  const b = builds()[state.build], inBuild = !!(b?.uniques ?? []).find((u) => u.name.toLowerCase() === item.name.toLowerCase());
  return { pct: q?.pct ?? null, best: rank.length > 1 ? pick(rank.at(-1)) : null, worst: rank.length > 1 ? pick(rank[0]) : null, n: rank.length,
    all, close, factor: all && close ? Math.round((close / all) * 10) / 10 : null, basis: p?.basis ?? null, exaltPerDiv: p?.exaltPerDiv ?? mod.trade.exaltPerDiv?.() ?? null,
    build: inBuild ? b.name : null, users: usersOf(item.name).slice(0, 4), corrupted: !!item.corrupted, foil: !!p?.foil };
}

// The popup has no snapshot: each verdict carries the interface language.
/*
 * Small windows that are hidden most of the time (Ctrl+C popup, trade window, quick menu) are closed after a
 * few minutes out of sight and made again the next time they're needed: each one is a whole Chromium
 * renderer (~30 MB in Task Manager), which used to stay in memory for the rest of the session.
 */
function reapWhenHidden(w, ms) {
  let t = null;
  w.on("hide", () => { clearTimeout(t); t = setTimeout(() => { if (!w.isDestroyed() && !w.isVisible()) w.destroy(); }, Number(process.env.SKY_REAP_MS) || ms); });
  w.on("show", () => clearTimeout(t));
  w.on("closed", () => clearTimeout(t));
}
const hideWin = (w) => { if (w && !w.isDestroyed()) w.hide(); };
// Every window wears the character's world: the build's ascendancy (else its class) and the colour setting.
const alemId = () => { const b = builds()[state.build], k = (x) => String(x ?? "").toLowerCase().trim().replace(/ /g, "-"); return k(b?.ascendancy) || k(b?.className ?? b?.class) || "baslangic"; };
// Until a build is picked the app starts in the original gold; the pick (a 9SKY guide or an imported PoB) brings its own colours.
const alem = () => { const id = alemId(); return { id, renk: ["orijinal", "monokrom"].includes(state.renk) ? state.renk : id === "baslangic" ? "orijinal" : "alem" }; };
const popSend = (v) => pop.webContents.send("verdict", { ...v, lang: state.lang ?? "tr", alem: alem(), wornArt: v.slot && state.pinned?.[v.slot]?.name ? itemArt(state.pinned[v.slot].name) : null });
function showPopup(v) {
  const p = screen.getCursorScreenPoint();
  const d = screen.getDisplayNearestPoint(p).workArea;
  const w = 440, h = 600;
  const x = Math.min(p.x + 24, d.x + d.width - w - 8), y = Math.min(Math.max(p.y - 20, d.y + 8), d.y + d.height - h - 8);
  if (!pop || pop.isDestroyed()) {
    pop = new BrowserWindow({ ...mac.PANEL, width: w, height: h, x, y, frame: false, transparent: true, resizable: false, focusable: false, skipTaskbar: true, alwaysOnTop: true, show: false, webPreferences: { preload: path.join(__dirname, "preload.js") } });
    mac.overGame(pop).setAlwaysOnTop(true, "screen-saver");
    reapWhenHidden(pop, 3 * 60e3);
    // Click-through except over the action buttons: the popup tells us when the mouse is on them.
    pop.setIgnoreMouseEvents(true, { forward: true });
    pop.loadFile(path.join(__dirname, "popup.html"));
    pop.webContents.on("did-finish-load", () => { popSend(v); pop.showInactive(); });
  } else {
    pop.setBounds({ x, y, width: w, height: h });
    popSend(v);
    pop.showInactive();
  }
  popTimer();
  escOn();
}
// Auto-close after state.popupSecs (Ayarlar: 5–30 s, 0 = stays until Esc / ✕ / Ctrl+C again).
const popTimer = () => { clearTimeout(showPopup.t); const s = state.popupSecs ?? 12; if (s > 0) showPopup.t = setTimeout(hidePopup, s * 1000); };
// While the window is up, Esc closes it (the key is only taken while it shows; the game gets it otherwise).
function hidePopup() {
  clearTimeout(showPopup.t);
  if (pop && !pop.isDestroyed()) pop.hide();
  if (globalShortcut.isRegistered("Escape")) globalShortcut.unregister("Escape");
}
// Registered again on every show: a registration lost to another app (or a failed one) used to leave Esc dead.
const escOn = () => { try { if (globalShortcut.isRegistered("Escape")) globalShortcut.unregister("Escape"); globalShortcut.register("Escape", hidePopup); } catch {} };
ipcMain.handle("pop-close", () => hidePopup());
/*
 * Map check: on a waystone each mod line can be marked good / warning / deadly by the player (click in the
 * Ctrl+C window: none → good → warning → deadly → none). Marks are kept per mod text with the numbers as #,
 * so the same mod on the next waystone is coloured at once and a deadly one is called out first.
 */
const MAP_TAGS = ["good", "warn", "deadly"];
function mapCheck(item) {
  if (!/Waystone/i.test(item.itemClass ?? "")) return null;
  const lines = (item.mods ?? []).filter((l) => /[a-z]/i.test(l) && !/^(Revives Available|(Monster )?Pack Size|Rare Monsters|Magic Monsters|Monster Rarity|Monster Effectiveness|(Map )?Item Rarity|Waystone Drop Chance|Gold Found|Can be used in|Waystones can only|Corrupted|Unidentified)/.test(l));
  return lines.map((line) => { const key = mod.mods.keyOf(line.replace(/ \(\w+\)$/, "")); return { line, key, tag: state.mapTags?.[key] ?? null }; });
}
ipcMain.handle("map-tag", (_e, key) => {
  state.mapTags ??= {};
  const next = MAP_TAGS[MAP_TAGS.indexOf(state.mapTags[key]) + 1] ?? null;
  if (next) state.mapTags[key] = next; else delete state.mapTags[key];
  save(); send("state", snapshot()); // the Crafting tab colours waystone mods by these marks
  return next;
});
// The window grows to its content (it was a fixed 600 px and longer verdicts hid the buttons under the
// edge, out of reach): never taller than the screen, moved up if it would run off the bottom.
ipcMain.handle("pop-size", (_e, hh) => {
  if (!pop || pop.isDestroyed()) return;
  const b = pop.getBounds(), d = screen.getDisplayMatching(b).workArea;
  const h = Math.max(160, Math.min(Math.ceil(Number(hh) || 600), d.height - 16));
  if (Math.abs(h - b.height) < 2) return;
  pop.setBounds({ x: b.x, y: Math.max(d.y + 8, Math.min(b.y, d.y + d.height - h - 8)), width: b.width, height: h });
});
ipcMain.handle("set-popup-secs", (_e, n) => { state.popupSecs = Number(n); save(); return state.popupSecs; });
// Over the buttons the popup takes clicks and stays open; off them it lets the mouse through again.
ipcMain.handle("pop-hover", (_e, on) => {
  if (!pop || pop.isDestroyed()) return;
  pop.setIgnoreMouseEvents(!on, { forward: true });
  // Over a button the countdown pauses, but never forever: a missed "mouse left" (the cursor jumping back
  // into the game) used to keep the window up until Esc. 45 s after the last hover it closes anyway.
  if (on) { clearTimeout(showPopup.t); showPopup.t = setTimeout(hidePopup, 45000); } else popTimer();
});
ipcMain.handle("pop-pin", () => {
  pinLast();
  if (lastJudged?.v?.slot && pop && !pop.isDestroyed()) popSend({ ...lastJudged.v, pinnedNow: true });
});
// "Yeniden fiyatla": the same item, searched with exactly the lines the player ticked ({ row id: ticked }).
ipcMain.handle("pop-reprice", async (_e, picks) => {
  const j = lastJudged; if (!j || !picks || typeof picks !== "object") return;
  const v = j.v, old = v.price;
  try { const p = await queued(() => mod.trade.price(j.item, picks), { latest: true }); p.text = fmtPrice(p); v.price = p; remember(v, p); await advise(j.item, v); }
  catch (e) { v.price = old && !old.error ? { ...old } : { error: e.message }; flash(e.message); }
  if (lastJudged === j && pop && !pop.isDestroyed() && pop.isVisible()) popSend(v);
  send("judged", v);
});
// "Markette ara": this same item in the Market view, every stat in the filter panel (the search the
// price came from). Currency-like items open the Exchange tab. "Sitede aç": the same search on the site.
const itemMarket = async () => { await tradeInit(); return { model: mod.trade.itemModel(lastJudged.item), price: lastJudged.v?.price?.value ? lastJudged.v.price : null, exchange: EXCHANGE_CLASS.test(lastJudged.item.itemClass ?? "") ? lastJudged.item.name || lastJudged.item.base : null }; };
ipcMain.handle("pop-market", async () => {
  if (!lastJudged) return;
  hidePopup();
  showMarket({ ...(await itemMarket()), auto: true });
});
// "Craft": the copied item into the Crafting tab (its class, base, item level, rarity and mods), as the craft guide's start.
const craftItem = () => { const i = lastJudged?.item; return i ? { name: i.name, base: i.base, itemClass: i.itemClass, itemLevel: i.itemLevel ?? null, rarity: i.rarity, corrupted: !!i.corrupted, mods: i.mods ?? [] } : null; };
ipcMain.handle("craft:last", () => craftItem());
// Orb of Chance on a normal base: the uniques it can become, with what each sells for (poe.ninja, cached bulk list).
ipcMain.handle("craft:chance", async (_e, base) => {
  const names = mod.mods.chanceTargets(base);
  try { await tradeInit(); } catch {}
  const out = await Promise.all(names.map(async (n) => ({ name: n, div: await Promise.race([mod.trade.ninjaUnique(n).catch(() => null), new Promise((r) => setTimeout(() => r(null), 8000))]), art: artOf(n) })));
  return { list: out.sort((a, b) => (b.div ?? -1) - (a.div ?? -1)), exaltPerDiv: mod.trade.exaltPerDiv?.() ?? null };
});
ipcMain.handle("pop-craft", () => {
  if (!lastJudged) return;
  hidePopup();
  if (win.isMinimized()) win.restore();
  win.showInactive();
  send("go-tab", "crafting");
  send("craft:load", craftItem());
});
// "9SKY": the copied item's own page on the site (unique, base type, currency or gem; the site resolves the name).
ipcMain.handle("pop-page", () => {
  if (!lastJudged) return;
  const it = lastJudged.item;
  const q = new URLSearchParams({ name: it.rarity === "Unique" ? it.name || it.base : it.name && /currency|gem|rune|soul core|omen|essence/i.test(it.itemClass ?? "") ? it.name : it.base || it.name, base: it.base ?? "", lang: state.lang === "en" ? "en" : "tr" });
  shell.openExternal(`${SITE}/api/item?${q}`);
});
ipcMain.handle("pop-site", async () => {
  if (!lastJudged) return;
  const p = lastJudged.v.price;
  if (p?.url && sec.linkRule(p.url) === "open") return shell.openExternal(p.url);
  await tradeInit();
  shell.openExternal(mod.trade.siteUrl(mod.trade.toQuery(mod.trade.itemModel(lastJudged.item))));
});

// v0.5: a 16:9 desktop window (it was a narrow 360 px column); folded in game it is only the header bar.
const MIN_W = 760, MIN_H = 460;
function wideBounds(near) {
  const area = (near ? screen.getDisplayMatching(near) : screen.getPrimaryDisplay()).workArea;
  const width = Math.max(MIN_W, Math.min(1280, Math.round(area.width * 0.62)));
  const height = Math.min(Math.round(width * 0.688), area.height - 16); // 1250x860: the road and its text side by side
  return { width, height, x: area.x + Math.round((area.width - width) / 2), y: area.y + Math.round((area.height - height) / 2) };
}
// Pinned (default): the window sits in the top-left corner of the game's screen, folded or not, and
// can't be dragged away; unpinned it moves freely and remembers its place.
const PIN_GAP = 8;
function pinnedAt(b) {
  const area = screen.getDisplayMatching(b).workArea;
  return { ...b, x: area.x + PIN_GAP, y: area.y + PIN_GAP };
}
function applyPin() {
  if (!win || win.isDestroyed()) return;
  win.setMovable(!state.pinnedWin);
  if (state.pinnedWin) win.setBounds(pinnedAt(win.getBounds()));
}
function createWindow() {
  if (state.layout !== 2) { state.bounds = wideBounds(); state.collapsed = false; state.layout = 2; save(); }
  // The new panel is taller: once, a window kept from before grows to it (a folded one keeps its strip and grows when opened).
  if (!state.tall) { const k = state.collapsed && state.fullBounds ? "fullBounds" : "bounds", b = state[k], a = b && screen.getDisplayMatching(b).workArea; if (b && !(k === "bounds" && state.collapsed)) state[k] = { ...b, height: Math.min(Math.max(b.height, Math.round(b.width * 0.688)), a.height - 16) }; state.tall = true; save(); }
  state.pinnedWin ??= true;
  const b = state.pinnedWin ? pinnedAt(state.bounds) : state.bounds;
  win = new BrowserWindow({ ...mac.PANEL, ...b, minWidth: MIN_W, minHeight: 200, frame: false, transparent: true, alwaysOnTop: true, skipTaskbar: false, title: "9SKY Overlay", webPreferences: { preload: path.join(__dirname, "preload.js") } });
  mac.overGame(win).setAlwaysOnTop(true, "screen-saver");
  win.loadFile(path.join(__dirname, "ui.html"));
  const keep = () => { state.bounds = win.getBounds(); save(); };
  win.on("moved", keep); win.on("resized", keep);
  if (state.clickThrough) win.setIgnoreMouseEvents(true, { forward: true });
  if (state.collapsed) win.setMinimumSize(MIN_W, Math.max(28, b.height));
  win.setMovable(!state.pinnedWin);
}

// Test hooks: SKY_USERDATA points the app at a test profile, SKY_SHOT saves a screenshot of the panel and quits
// (SKY_TAB opens a tab first, SKY_JS runs a script in the panel to set up the state to capture).
if (process.env.SKY_USERDATA) app.setPath("userData", process.env.SKY_USERDATA);
// One overlay at a time: starting it again (desktop icon) brings the running one forward.
if (!process.env.SKY_SHOT && !app.requestSingleInstanceLock()) app.exit(0);
app.on("second-instance", () => { if (win && !win.isDestroyed()) { if (win.isMinimized()) win.restore(); win.show(); } });
app.setAppUserModelId("com.ninthskygames.overlay");



/* ---------- feature modules: src/features/<name>/main.mjs (optional) + view.js (+ view.css) ---------- */
const FEATURE_DIR = path.join(__dirname, "features");
const featureList = () => (fs.existsSync(FEATURE_DIR) ? fs.readdirSync(FEATURE_DIR).filter((n) => fs.existsSync(path.join(FEATURE_DIR, n, "view.js"))).sort() : []);
ipcMain.handle("features", () => featureList().map((name) => ({ name, css: fs.existsSync(path.join(FEATURE_DIR, name, "view.css")) })));
// Answers features offer the rest of the app (filter: why the loot filter shows the copied item).
const hooks = {};
async function loadFeatureMains() {
  const ctx = { hooks, ipcMain, app, BrowserWindow, screen, globalShortcut, clipboard, shell, dialog, net, session, path, fs, ROOT, SITE, USER, load, mod,
    get state() { return state; }, save: () => save(), send: (ch, d) => send(ch, d), flash: (m) => flash(m), L: (a, b) => L(a, b), lang: () => state.lang ?? "tr",
    artOf, reapWhenHidden, PANEL: mac.PANEL, overGame: mac.overGame, macGameDir: mac.MAC ? mac.gameDir : null, alem: () => alem(), onLog: (fn) => logSubs.push(fn), mainWindow: () => win, tradeInit: () => tradeInit(), openTradeSite: (u) => openTradeSite(u), visited: (l) => trades?.visit({ ...l, league: mod.trade.marketData?.().league, art: artOf(l.item) }), queued: (fn) => queued(fn), chat: () => chat, lastItem: () => lastJudged?.item ?? null };
  for (const name of featureList()) {
    const f = path.join(FEATURE_DIR, name, "main.mjs");
    if (!fs.existsSync(f)) continue;
    try { const m = await import(pathToFileURL(f).href); await m.register?.(ctx); } catch (e) { console.error(`feature ${name}:`, e); }
  }
}

/* ---------- trade requests: the in-game trade window and the trade history ---------- */
let trades = null, chat = null, tradeWin = null, tradeHidden = false;
const historyPath = () => path.join(USER(), "trades.json");
function initTrades() {
  chat = mod.chat.createChat({ clipboard, onClip: (s) => { lastClip = s; } });
  let known = 0;
  trades = mod.trades.createTrades({ load: () => load(historyPath(), []), save: (h) => fs.writeFileSync(historyPath(), JSON.stringify(h)) }, (d) => {
    const live = d.open.filter((r) => r.status !== "done").length;
    // A new request opens the window again even if the player hid it.
    if (d.open.length > known) tradeHidden = false;
    known = d.open.length;
    sendTrades(d);
    if (live && state.tradeWin !== false && !tradeHidden) showTradeWin(); else if (!d.open.length) hideWin(tradeWin);
    send("trade-history", true);
  });
}
// The requested item's picture from the site's art map: unique name ("Greentusk, Sanctuary Sword" →
// Greentusk), else the base type at the end of the name ("Doom Grip Expert Bow" → Expert Bow).
const itemArt = (name) => {
  const parts = String(name).split(/,\s*/);
  for (const p of parts) { const a = artOf(p); if (a) return a; }
  const w = String(name).replace(/^\d+×\s*/, "").split(/\s+/);
  for (let i = 0; i < w.length; i++) { const a = artOf(w.slice(i).join(" ")); if (a) return a; }
  return null;
};
const sendTrades = (d = { open: trades.open() }) => tradeWin && !tradeWin.isDestroyed() && tradeWin.webContents.send("trades", { open: d.open.map((r) => ({ ...r, art: itemArt(r.item) })), lang: state.lang ?? "tr", alem: alem() });
function showTradeWin() {
  if (!tradeWin || tradeWin.isDestroyed()) {
    const area = screen.getPrimaryDisplay().workArea;
    const pos = state.tradeWinPos ?? { x: area.x + area.width - 420, y: area.y + 90 };
    // Not focusable: clicking it leaves the focus in the game, so the chat commands land there.
    tradeWin = new BrowserWindow({ ...mac.PANEL, x: pos.x, y: pos.y, width: 400, height: 220, frame: false, transparent: true, resizable: false, focusable: false, skipTaskbar: true, alwaysOnTop: true, show: false, webPreferences: { preload: path.join(__dirname, "preload.js") } });
    mac.overGame(tradeWin).setAlwaysOnTop(true, "screen-saver");
    reapWhenHidden(tradeWin, 5 * 60e3);
    tradeWin.loadFile(path.join(__dirname, "tradewin.html"));
    tradeWin.webContents.on("did-finish-load", () => { sendTrades(); tradeWin.showInactive(); });
    tradeWin.on("moved", () => { const b = tradeWin.getBounds(); state.tradeWinPos = { x: b.x, y: b.y }; save(); });
    return;
  }
  if (!tradeWin.isVisible()) tradeWin.showInactive();
}
ipcMain.handle("tradewin-size", (_e, h) => { if (tradeWin && !tradeWin.isDestroyed()) { const b = tradeWin.getBounds(); tradeWin.setBounds({ ...b, height: Math.max(56, Math.min(680, Math.round(h))) }); } });
ipcMain.handle("tradewin-hide", () => { tradeHidden = true; hideWin(tradeWin); });
ipcMain.handle("trade-act", async (_e, id, cmd) => {
  const r = trades.open().find((x) => x.id === id);
  if (!r) return { ok: false };
  if (cmd === "done") { trades.book(id); return { ok: true }; }
  if (cmd === "cancel") { trades.cancel(id); return { ok: true }; }
  if (cmd === "close") { trades.remove(id); return { ok: true }; }
  const make = mod.chat.COMMANDS[cmd];
  if (!make) return { ok: false };
  trades.touch(id);
  const res = await chat.send(make(r));
  if (res.ok) { if (cmd === "sold") trades.cancel(id); return { ok: true }; }
  return { ok: false, msg: res.error === "windows" ? L("Mac'te sohbet komutlarını henüz oyuna yazamıyoruz: Windows'ta çalışıyor.", "On a Mac we can't type chat commands into the game yet: this works on Windows.") : res.error === "nogame" ? L("Oyun penceresi bulunamadı.", "The game window wasn't found.") : L("Komut gönderilemedi, tekrar dene.", "The command couldn't be sent, try again.") };
});
// Trade history for the Ticaret view: rows, totals per currency for a period, CSV export.
ipcMain.handle("trade-history", (_e, days) => ({ history: trades.history(), summary: mod.trades.summary(trades.history(), days) }));
ipcMain.handle("trade-export", async () => {
  const r = await dialog.showSaveDialog(win, { defaultPath: `9sky-trades-${new Date().toISOString().slice(0, 10)}.csv`, filters: [{ name: "CSV", extensions: ["csv"] }] });
  if (r.canceled || !r.filePath) return { ok: false };
  fs.writeFileSync(r.filePath, "﻿" + mod.trades.toCsv(trades.history()));
  return { ok: true, msg: L("Ticaret geçmişi kaydedildi.", "Trade history saved.") };
});
ipcMain.handle("trade-clear", () => { trades.clearHistory(); return true; });
// Ctrl+C prices on the trade site unless the player turned it off (then: judging only, price on request).
// The panel's colours: "orijinal", "monokrom" or null (the ascendancy's own).
ipcMain.handle("set-renk", (_e, r) => { state.renk = r === "orijinal" || r === "monokrom" ? r : null; save(); send("state", snapshot()); if (trades) sendTrades(); return snapshot(); });
ipcMain.handle("set-autoprice", (_e, on) => { state.autoPrice = !!on; save(); return snapshot(); });
ipcMain.handle("set-tradewin", (_e, on) => { state.tradeWin = !!on; save(); if (!on) hideWin(tradeWin); return state.tradeWin; });

/* ---------- distribution: tray, updates, language, feedback ---------- */
const tr = () => (state.lang ?? "tr") === "tr";
const L = (t, e) => (tr() ? t : e);
let tray = null;
function createTray() {
  const pic = nativeImage.createFromPath(path.join(__dirname, "tray.png"));
  tray = new Tray(mac.MAC ? pic.resize({ height: 18 }) : pic); // the Mac menu bar is 22 pt tall
  tray.setToolTip("9SKY Overlay");
  const menu = () => Menu.buildFromTemplate([
    { label: tr() ? "Göster / gizle" : "Show / hide", click: () => (win.isVisible() && !win.isMinimized() ? win.hide() : (win.restore(), win.show())) },
    { label: tr() ? "Güncellemeleri denetle" : "Check for updates", click: () => checkUpdates(true) },
    { label: tr() ? "Geri bildirim gönder" : "Send feedback", click: () => { win.show(); send("go-tab", "feedback"); } },
    { type: "separator" },
    { label: tr() ? "Çıkış" : "Quit", click: () => app.quit() },
  ]);
  tray.setContextMenu(menu());
  tray.on("click", () => (win.isVisible() && !win.isMinimized() ? win.hide() : (win.restore(), win.show())));
  tray.refresh = () => tray.setContextMenu(menu());
}

// Updates: the installed app checks ninthskygames.com/downloads/overlay on start and every 4 hours,
// downloads a new version in the background and installs it on restart (or when the app quits).
let updater = null, upd = { state: "idle" };
/*
 * A check or download that goes quiet (no answer, no progress) used to leave the screen on "searching…"
 * for good. A watchdog turns that into an error after a while, tries again in 10 minutes, and the bar
 * offers the installer from the site. Every step is written to update.log for bug reports.
 */
let updDog = null, updRetry = null;
const updLog = (m) => { try { const f = path.join(USER(), "update.log"); if (fs.existsSync(f) && fs.statSync(f).size > 256e3) fs.renameSync(f, f + ".old"); fs.appendFileSync(f, `${new Date().toISOString()} ${m}\n`); } catch {} };
function updSend(u) {
  upd = { ...upd, ...u };
  if (u.state) updLog(`${u.state}${u.version ? ` ${u.version}` : ""}${u.msg ? ` ${u.msg}` : ""}`);
  clearTimeout(updDog);
  const quiet = upd.state === "checking" ? 60e3 : upd.state === "downloading" ? 180e3 : 0;
  if (quiet) updDog = setTimeout(() => updSend({ state: "error", stalled: true, msg: tr() ? "Sunucudan yanıt gelmedi." : "No answer from the server." }), quiet);
  if (upd.state === "error" && state.autoUpdate !== false) { clearTimeout(updRetry); updRetry = setTimeout(() => checkUpdates(), 10 * 60e3); }
  send("update", upd);
}
function startUpdater() {
  if (!app.isPackaged) { upd = { state: "dev" }; return; }
  ({ autoUpdater: updater } = require("electron-updater"));
  updater.logger = { info: (m) => updLog(`info ${m}`), warn: (m) => updLog(`warn ${m}`), error: (m) => updLog(`error ${m}`), debug: () => {} };
  // Automatic updates can be switched off (Güncellemeler): then nothing is checked or downloaded
  // until the player presses the button, and an update found is downloaded only on their say.
  const auto = state.autoUpdate !== false;
  // electron-updater only fetches and runs; what may be fetched and run is decided here. Nothing is
  // downloaded before its signature is checked, and the file is checked again right before it runs.
  updater.autoDownload = false;
  updater.autoInstallOnAppQuit = false;
  updater.allowDowngrade = false;
  updater.allowPrerelease = false;
  updater.disableWebInstaller = true;
  // On a Mac the system's own updater (Squirrel) swaps the app and refuses anything not signed with our Developer ID.
  const install = updater.install?.bind(updater);
  if (install) updater.install = (...a) => { if (trusted && sec.sameFile(updater.installerPath, trusted)) return install(...a); updLog("install refused: not the signed file"); refuse(); return false; };
  // R2 doesn't answer multi-range requests: the "differential" try always failed before the full download.
  updater.disableDifferentialDownload = true;
  updater.on("checking-for-update", () => updSend({ state: "checking" }));
  updater.on("update-available", (i) => {
    const why = sec.untrusted(i);
    trusted = why ? null : i;
    if (why) { updLog(`refused ${i?.version}: ${why}`); return refuse(); }
    if (state.autoUpdate === false) return updSend({ state: "available", version: i.version, percent: 0 });
    downloadUpdate();
  });
  updater.on("download-progress", (p) => updSend({ state: "downloading", percent: Math.round(p.percent) }));
  // Install pressed while a newer version was still coming down: it installs as soon as that one is ready.
  updater.on("update-downloaded", (i) => {
    if (!trusted || i.version !== trusted.version || !sec.sameFile(i.downloadedFile, trusted)) { updLog("refused: the download is not the signed file"); trusted = null; return refuse(); }
    updater.autoInstallOnAppQuit = state.autoUpdate !== false; updater.addQuitHandler?.();
    updSend({ state: "ready", version: i.version }); if (installWhenReady) { installWhenReady = false; updLog(`install ${i.version} (newest)`); setImmediate(() => updater.quitAndInstall(true, true)); } });
  updater.on("update-not-available", () => updSend({ state: "latest", checked: Date.now() }));
  updater.on("error", (e) => updSend({ state: "error", msg: String(e?.message ?? e).slice(0, 200) }));
  if (!auto) return;
  checkUpdates();
  // Hourly: a download that waits for the player to press Install is swapped for any newer version meanwhile.
  setInterval(() => state.autoUpdate !== false && checkUpdates(), 3600e3);
}
// The release whose signature was checked (latest.yml's content), or null.
let trusted = null;
const refuse = () => { if (updater) updater.autoInstallOnAppQuit = false; updSend({ state: "error", msg: tr() ? "Bu güncelleme doğrulanamadı ve kurulmadı." : "This update couldn't be verified and was not installed." }); };
function downloadUpdate() {
  if (!updater || !trusted) return;
  updSend({ state: "downloading", version: trusted.version, percent: 0 });
  updater.downloadUpdate().catch((e) => updSend({ state: "error", msg: String(e?.message ?? e).slice(0, 200) }));
}
function checkUpdates(manual) {
  if (!updater) { if (manual) flash(tr() ? "Güncelleme denetimi yalnızca kurulu sürümde çalışır." : "Update checks only run in the installed app."); return; }
  updater.checkForUpdates().catch((e) => updSend({ state: "error", msg: String(e?.message ?? e).slice(0, 200) }));
}
// Error texts thrown by trade.mjs / importer.mjs follow the interface language too.
const setModLang = () => { mod?.trade.setLang(state.lang ?? "tr"); mod?.importer.setLang(state.lang ?? "tr"); };
ipcMain.handle("update-check", () => { checkUpdates(true); return upd; });
ipcMain.handle("update-download", () => { if (upd.state === "available") downloadUpdate(); return upd; });
ipcMain.handle("set-auto-update", (_e, on) => {
  state.autoUpdate = !!on; save();
  if (updater) { updater.autoInstallOnAppQuit = !!on && upd.state === "ready"; if (on) checkUpdates(); }
  return { autoUpdate: state.autoUpdate };
});
// Install now: the installer runs quietly and opens the new version when it's done.
// Install now: first ask the server again. A version downloaded hours ago may no longer be the newest; installing
// it made players step through every release one by one (0.9.11 installed while 0.9.13 was out). If a newer one is
// out, it downloads and installs right after; otherwise the downloaded one installs at once.
let installWhenReady = false;
const newer = (a, b) => { const p = (v) => String(v ?? "").split(/[.-]/).map((x) => Number(x) || 0); const x = p(a), y = p(b); for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0); return false; };
ipcMain.handle("update-install", async () => {
  if (upd.state !== "ready" || !updater) return true;
  const have = upd.version;
  let latest = null;
  try { const r = await Promise.race([updater.checkForUpdates(), new Promise((res) => setTimeout(() => res(null), 15000))]); latest = r?.updateInfo?.version ?? null; } catch {}
  if (latest && newer(latest, have)) {
    updLog(`install: ${have} is old, getting ${latest} first`);
    installWhenReady = true;
    if (state.autoUpdate === false) downloadUpdate(); // otherwise the check above has started it
    return true;
  }
  updLog("install now");
  setImmediate(() => updater.quitAndInstall(true, true));
  return true;
});
// When the in-app download keeps failing: the installer from the site (settings and builds stay).
ipcMain.handle("update-site", () => { shell.openExternal(`${SITE}/api/overlay/download`); return true; });

// Memory per process, with the window each renderer belongs to (SKY_EVAL tests and bug reports).
ipcMain.handle("mem", () => {
  const names = new Map(BrowserWindow.getAllWindows().map((w) => [w.webContents.getOSProcessId(), `${w.getTitle() || "?"}${w.isVisible() ? "" : " (hidden)"}`]));
  const procs = app.getAppMetrics().map((m) => ({ type: m.type, name: names.get(m.pid) ?? "", mb: Math.round(m.memory.workingSetSize / 1024), priv: Math.round((m.memory.privateBytes ?? 0) / 1024) }));
  const h = process.memoryUsage();
  return { procs, total: procs.reduce((t, p) => t + p.mb, 0), mainHeap: Math.round(h.heapUsed / 1048576), mainRss: Math.round(h.rss / 1048576) };
});
ipcMain.handle("app-info", () => ({ version: app.getVersion(), packaged: app.isPackaged, update: upd, lang: state.lang ?? "tr", autoUpdate: state.autoUpdate !== false, popupSecs: state.popupSecs ?? 12, autostart: app.getLoginItemSettings().openAtLogin, os: `${process.platform} ${require("node:os").release()}` }));
ipcMain.handle("set-lang", (_e, lang) => { state.lang = lang === "en" ? "en" : "tr"; save(); tray?.refresh(); setModLang(); send("state", snapshot()); if (trades) sendTrades(); mod.importer.siteBuilds().then(refreshGuideBuilds, () => {}); return state.lang; }); // guide coaching in the new language
// League (Settings): Hardcore, Standard or an event league price in their own market.
ipcMain.handle("leagues", async () => { try { await tradeInit(); } catch {} return mod.trade.leagues(); });
ipcMain.handle("set-league", async (_e, id) => { state.league = id || null; save(); mod.trade.setLeague(state.league); tradeInit.leagueSet = true; try { await tradeInit(); } catch {} return mod.trade.leagues(); });
ipcMain.handle("set-autostart", (_e, on) => { if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: !!on }); return app.getLoginItemSettings().openAtLogin; });
// Forget the pathofexile.com sign-in: its cookie lives only in the trade site window's own storage.
ipcMain.handle("poe-logout", async () => { if (siteWin && !siteWin.isDestroyed()) siteWin.destroy(); await session.fromPartition("persist:poe").clearStorageData(); return true; });

// Changelog for the Güncellemeler view: the site's copy (no deploy needed to add notes), else the bundled one.
ipcMain.handle("changelog", async () => {
  try { const r = await net.fetch(`${SITE}/downloads/overlay/changelog.json`, { cache: "no-store", signal: AbortSignal.timeout(4000) }); if (r.ok) return await r.json(); } catch {}
  return load(path.join(ROOT, "data/changelog.json"), { versions: [] });
});

// Feedback: a screenshot from a file or the clipboard (Win+Shift+S), sent with the form to the site.
let shot = null;
const MAX_SHOT = 5 * 1024 * 1024;
const shotView = () => (shot ? { name: shot.name, size: shot.buf.length, preview: `data:${shot.type};base64,${shot.buf.toString("base64")}` } : null);
ipcMain.handle("shot-pick", async () => {
  const r = await dialog.showOpenDialog(win, { properties: ["openFile"], filters: [{ name: "Image", extensions: ["png", "jpg", "jpeg", "webp"] }] });
  if (r.canceled || !r.filePaths[0]) return { ok: false };
  const buf = fs.readFileSync(r.filePaths[0]);
  if (buf.length > MAX_SHOT) return { ok: false, msg: tr() ? "Görsel 5 MB'den büyük." : "The image is larger than 5 MB." };
  const ext = path.extname(r.filePaths[0]).slice(1).toLowerCase();
  shot = { name: path.basename(r.filePaths[0]), buf, type: ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg" };
  return { ok: true, shot: shotView() };
});
ipcMain.handle("shot-paste", async () => {
  const img = await clipboard.readImage(); // a promise in this Electron, like readText
  if (img.isEmpty()) return { ok: false, msg: tr() ? "Panoda görsel yok. Önce Win+Shift+S ile ekran görüntüsü al." : "No image on the clipboard. Take one with Win+Shift+S first." };
  let buf = img.toPNG();
  if (buf.length > MAX_SHOT) buf = img.toJPEG(80);
  if (buf.length > MAX_SHOT) return { ok: false, msg: tr() ? "Görsel 5 MB'den büyük." : "The image is larger than 5 MB." };
  shot = { name: buf[0] === 0x89 ? "screenshot.png" : "screenshot.jpg", buf, type: buf[0] === 0x89 ? "image/png" : "image/jpeg" };
  return { ok: true, shot: shotView() };
});
ipcMain.handle("shot-clear", () => { shot = null; return true; });
ipcMain.handle("send-feedback", async (_e, f) => {
  const fd = new FormData();
  for (const k of ["name", "email", "kind", "message"]) fd.append(k, String(f?.[k] ?? "").trim());
  fd.append("version", app.getVersion()); fd.append("os", `${process.platform} ${require("node:os").release()}`); fd.append("lang", state.lang ?? "tr");
  if (shot) fd.append("screenshot", new Blob([shot.buf], { type: shot.type }), shot.name);
  try {
    const r = await net.fetch(`${SITE}/api/overlay/feedback`, { method: "POST", body: fd });
    const d = await r.json().catch(() => ({}));
    if (r.ok && d.ok) { shot = null; return { ok: true, id: d.id }; }
    return { ok: false, error: d.error ?? `http_${r.status}` };
  } catch { return { ok: false, error: "network" }; }
});

if (process.env.SKY_NOGPU) app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const imp = (f) => import(pathToFileURL(path.join(__dirname, f)).href);
  mod = { trades: await imp("trades.mjs"), chat: await imp("chat.mjs"), item: await imp("item.mjs"), l10n: await imp("l10n.mjs"), log: await imp("log.mjs"), trade: await imp("trade.mjs"), importer: await imp("importer.mjs"), mods: await imp("mods.mjs") };
  mod.importer.setSiteCache(path.join(USER(), "overlay-builds.json"));
  // Mod tiers, unique roll ranges, unique bases and the 9SKY guide builds' skill profiles (for "a set for …").
  try {
    const tags = load(path.join(ROOT, "data", "gem-tags.json"), {});
    // A guide's profile: the two skills of its final setup with the most supports (its damage skills);
    // leveling skills and utility gems (curses, heralds) would make every guide "fit" every set.
    const profiles = (list) => {
      const out = [];
      for (const x of list) {
        try {
          const last = mod.importer.parsePob(mod.importer.decodePob(x.code)).stages.at(-1);
          const main = [...(last?.gems ?? [])].sort((a, b) => (b.supports?.length ?? 0) - (a.supports?.length ?? 0)).slice(0, 2).map((g) => g.skill);
          const t = new Set(), w = new Set();
          for (const n of main) { const g = tags[n]; if (g) { g[0].forEach((k) => t.add(k)); g[1].forEach((k) => w.add(k)); } }
          if (main.length) out.push({ name: x.title.replace(/\s*(Build )?Rehberi.*$|\s*[:(].*$/i, ""), tags: t, weapons: w });
        } catch {}
      }
      return out;
    };
    mod.mods.setModData({ tiers: load(path.join(ROOT, "data", "mod-tiers.json"), {}), uniques: load(path.join(ROOT, "data", "unique-rolls.json"), {}), bases: load(path.join(ROOT, "data", "unique-bases.json"), {}), guides: profiles(siteList) });
    // The site's list has the guides published since this version: their profiles replace the shipped ones.
    mod.importer.siteBuilds().then((list) => { if (list?.length) { mod.mods.setModData({ guides: profiles(list) }); refreshGuideBuilds(list); } }, () => {});
  } catch (e) { console.error("mods data", e?.message); }
  try { mod.item.setGemTags(load(path.join(ROOT, "data", "gem-tags.json"), {}), load(path.join(ROOT, "data", "gems.json"), {})); } catch {}
  mod.l10n.setDir(path.join(ROOT, "data", "l10n"));
  mod.log.setLangs(mod.l10n.logStrings(), mod.l10n.charNames());  mod.trades.setWords(mod.l10n.logStrings());
  // Prices and searches: a separate session kept in memory, and no cookie is ever sent or kept.
  mod.trade.setFetcher((url, opts) => session.fromPartition("trade").fetch(url, { ...opts, credentials: "omit" }));
  mod.trade.setVersion(app.getVersion());
  state = { ...state, ...load(statePath(), {}) };
  // Characters saved before 1.0.3 carry the class in the game's language ("Cadı"): after the file is read, not before.
  state.cls = mod.log.className(state.cls); for (const c of Object.values(state.chars ?? {})) if (c) c.cls = mod.log.className(c.cls);
  delete state.poeAccount; // up to 0.9.24: the account name, no longer read
  // Before 0.7.7 every install started on Essence Drain Lich: ask once which build they play. The Lich's
  // ticks and worn items stay saved under it, so picking it again changes nothing.
  if (state.buildChosen == null) {
    state.buildChosen = false;
    if (state.build === "essence-drain-lich") { state.byBuild = { ...(state.byBuild ?? {}), [state.build]: { done: state.done, pinned: state.pinned, socketed: state.socketed } }; state.build = null; state.done = {}; state.pinned = {}; state.socketed = {}; }
  }
  state.lang ??= app.getLocale().toLowerCase().startsWith("tr") ? "tr" : "en";
  setModLang();
  createWindow();
  createTray();
  initTrades();
  await loadFeatureMains();
  startUpdater();
  win.webContents.on("did-finish-load", () => {
    send("state", snapshot()); startLog();
    // SKY_TRADES=<file>: feed these log lines as live events (trade window screenshots).
    if (process.env.SKY_TRADES) setTimeout(() => { for (const l of fs.readFileSync(process.env.SKY_TRADES, "utf8").split(/\r?\n/)) { const e = mod.log.parseLine(l); if (e) onLog(e, true); } }, 800);
    if (process.env.SKY_EVAL) setTimeout(async () => { console.log("EVAL", await win.webContents.executeJavaScript(process.env.SKY_EVAL).catch((e) => "ERR " + e.message)); }, 1500);
    if (process.env.SKY_SHOT) setTimeout(async () => { if (process.env.SKY_TAB) { await win.webContents.executeJavaScript(`go(${JSON.stringify(process.env.SKY_TAB)})`); await new Promise((r) => setTimeout(r, 1500)); } if (process.env.SKY_JS) { await win.webContents.executeJavaScript(process.env.SKY_JS).catch((e) => console.log("SKY_JS", e.message)); await new Promise((r) => setTimeout(r, 600)); } await win.webContents.executeJavaScript(`document.querySelector("main").scrollTop = ${Number(process.env.SKY_SCROLL ?? 0)}`); await new Promise((r) => setTimeout(r, 200)); fs.writeFileSync(process.env.SKY_SHOT, (await win.webContents.capturePage()).toPNG()); if (pop && !pop.isDestroyed() && process.env.SKY_POP) fs.writeFileSync(process.env.SKY_POP, (await pop.webContents.capturePage()).toPNG()); if (tradeWin && !tradeWin.isDestroyed() && process.env.SKY_TW) fs.writeFileSync(process.env.SKY_TW, (await tradeWin.webContents.capturePage()).toPNG()); app.quit(); }, Number(process.env.SKY_DELAY ?? 2500));
  });
  watchClipboard();
  globalShortcut.register("Control+Alt+H", () => (win.isVisible() ? win.hide() : win.showInactive()));
  globalShortcut.register("Control+Alt+T", toggleClickThrough);
  globalShortcut.register("Control+Alt+E", () => pinLast());
  // Gear setup on/off from the game: Ctrl+C then saves worn items without searching the market.
  globalShortcut.register("Control+Alt+G", toggleCapture);
  // The last copied item in the Fiyat view (filters, listings, hideout).
  globalShortcut.register("Control+Alt+D", async () => { if (!lastJudged) return flash(L("Önce oyunda bir eşyanın üstünde Ctrl+C yap.", "Press Ctrl+C on an item in game first.")); showMarket({ ...(await itemMarket()), auto: true }); });
});

// Two rings: a second ring fills the other slot; a third replaces the weaker one.
function toggleClickThrough() {
  state.clickThrough = !state.clickThrough;
  win.setIgnoreMouseEvents(state.clickThrough, { forward: true });
  save(); send("state", snapshot());
  flash(state.clickThrough ? L("Fare oyuna geçiyor: panele tıklanmaz. Geri almak için Ctrl+Alt+T.", "The mouse goes to the game: the panel ignores clicks. Ctrl+Alt+T to undo.") : L("Panel yeniden tıklanabilir.", "The panel takes clicks again."));
}
function pin(item, v) {
  // The item's own text is kept: its score is worked out again with the current reader and level (refreshPinned).
  const rec = { name: item.name || item.base, base: item.base, itemClass: item.itemClass, score: v.score, at: state.level, stats: item.stats, text: item.text, ...(/^Unique$/i.test(item.rarity) ? { unique: true, q: v.uniqueQ?.pct ?? null } : {}) };
  let slot = v.slot;
  if (slot === "ring") {
    const [a, b] = [state.pinned.ring, state.pinned.ring2];
    // The same copy again (same text) keeps its ring; a second copy of the same ring (2× Cracklecreep) goes to the free one.
    const same = (x) => x && x.text && x.text === rec.text;
    slot = same(a) ? "ring" : same(b) ? "ring2" : !a ? "ring" : !b ? "ring2" : a.name === rec.name ? "ring" : b.name === rec.name ? "ring2" : a.score <= b.score ? "ring" : "ring2";
  }
  state.pinned[slot] = rec;
  save(); send("state", snapshot());
}
function pinLast() {
  if (!lastJudged?.v?.slot) return flash(L("Önce eşyanın üstünde Ctrl+C yap.", "Press Ctrl+C on an item first."));
  pin(lastJudged.item, lastJudged.v);
  flash(L(`"${lastJudged.item.name || lastJudged.item.base}" takılı eşya olarak kaydedildi.`, `"${lastJudged.item.name || lastJudged.item.base}" saved as a worn item.`));
}

ipcMain.handle("toggle-step", (_e, key) => { state.done[key] = !state.done[key]; save(); return snapshot(); });
ipcMain.handle("toggle-gem", (_e, key) => { state.socketed = state.socketed ?? {}; state.socketed[key] = !state.socketed[key]; save(); return snapshot(); });
function toggleCapture() {
  state.capture = !state.capture; save(); send("state", snapshot());
  flash(state.capture ? L("Kayıt açık: karakter ekranında (I) taktığın her eşyada Ctrl+C yap, fiyat aranmaz. Bitince Ctrl+Alt+G.", "Gear setup ON: press Ctrl+C on every item you wear in the character screen (I); no price search. Ctrl+Alt+G when done.") : L("Kayıt kapandı: Ctrl+C yeniden fiyat arar.", "Gear setup is off: Ctrl+C prices items again."));
}
ipcMain.handle("capture", () => { toggleCapture(); return snapshot(); });
ipcMain.handle("click-through", () => { toggleClickThrough(); return snapshot(); });
// Each build keeps its own ticks, socketed gems and worn items; switching back restores them.
function switchBuild(id) {
  state.byBuild = state.byBuild ?? {};
  if (state.build) state.byBuild[state.build] = { done: state.done, pinned: state.pinned, socketed: state.socketed };
  state.buildChosen = true;
  const b = state.byBuild[id] ?? { done: {}, pinned: {}, socketed: {} };
  Object.assign(state, { build: id, done: b.done ?? {}, pinned: b.pinned ?? {}, socketed: b.socketed ?? {} });
  rememberChar(); // the build now belongs to the character being played
  save();
}
ipcMain.handle("set-build", (_e, id) => { switchBuild(id); rememberChar(); save(); return snapshot(); });
ipcMain.handle("skip-build", () => { state.buildChosen = true; save(); return snapshot(); });
// "Build'i bırak": no build for this character; the per-build progress stays saved for later.
ipcMain.handle("clear-build", () => { Object.assign(state, { build: null, buildChosen: true, done: {}, pinned: {}, socketed: {} }); rememberChar(); save(); return snapshot(); });
const userBuilds = () => path.join(USER(), "builds");
// A build id becomes a file and folder name: letters, digits and dashes only, so no id can point
// outside the builds folders ("../", drive letters, separators are refused).
const safeId = (id) => (typeof id === "string" && /^[a-z0-9][a-z0-9-]{0,79}$/i.test(id) ? id : null);
const userNative = (id) => { if (!safeId(id)) throw new Error("bad build id"); return path.join(USER(), "native", id); };
/*
 * 9SKY guide builds the player already added: rebuilt from the site's list when the guide's coaching changed
 * (guide.rev), in place, so progress (ticks, worn items: kept per build id) stays and the build isn't switched.
 */
async function refreshGuideBuilds(list) {
  let n = 0;
  for (const x of list) {
    const id = `9sky-${x.slug}`, file = path.join(userBuilds(), `${id}.json`);
    if (!x.guide?.rev || !fs.existsSync(file)) continue;
    let old; try { old = JSON.parse(fs.readFileSync(file, "utf8")); } catch { continue; }
    if (old.guideRev === x.guide.rev && old.guideLang === (state.lang ?? "tr") && old.name === guideName(x) && old.importerRev === mod.importer.IMPORTER_REV) continue;
    try {
      const r = await mod.importer.fromPob(x.code, { id, name: guideName(x), source: "9SKY rehberi", link: x.url, guide: x.guide });
      if (guideChoices(x)) r.build.choices = guideChoices(x);
      r.build.guideLang = state.lang ?? "tr";
      r.build.native = id;
      fs.writeFileSync(file, JSON.stringify(r.build, null, 1));
      // The game files too: a fix in them (e.g. importer rev 4, no empty ascendancy) reaches the next "Send to game".
      fs.rmSync(userNative(id), { recursive: true, force: true });
      fs.mkdirSync(userNative(id), { recursive: true });
      for (const f of r.native) fs.writeFileSync(path.join(userNative(id), f.file), JSON.stringify(f.data, null, 1));
      n++;
    } catch (e) { console.error("guide refresh", x.slug, e?.message); }
  }
  if (n) { send("state", snapshot()); flash(L(`${n} rehber build'i güncellendi: act act yapılacaklar, gem seçimleri ve unique önerileri.`, `${n} guide builds updated: act-by-act steps, gem picks and unique advice.`)); }
}
function saveImported({ build, native }) {
  if (!safeId(build.id)) throw new Error("bad build id");
  fs.mkdirSync(userBuilds(), { recursive: true });
  fs.writeFileSync(path.join(userBuilds(), `${build.id}.json`), JSON.stringify(build, null, 1));
  fs.rmSync(userNative(build.id), { recursive: true, force: true });
  fs.mkdirSync(userNative(build.id), { recursive: true });
  for (const n of native) fs.writeFileSync(path.join(userNative(build.id), n.file), JSON.stringify(n.data, null, 1));
  build.native = build.id;
  fs.writeFileSync(path.join(userBuilds(), `${build.id}.json`), JSON.stringify(build, null, 1));
  switchBuild(build.id);
  return { ok: true, msg: L(`"${build.name}" eklendi: ${build.treeStages.length} aşama, ${build.gems.length} gem grubu, ${build.slots.length} slot hedefi.`, `"${build.name}" added: ${build.treeStages.length} stages, ${build.gems.length} gem groups, ${build.slots.length} slot targets.`), snap: snapshot() };
}
ipcMain.handle("import-pob", async (_e, input, name) => {
  try { if (mod.importer.isMaxroll(input)) { const r = await mod.importer.fromMaxroll(input.trim()); if (name) r.build.name = name; return saveImported(r); } return saveImported(await mod.importer.fromPob(input, { name })); } catch (e) { return { ok: false, msg: e.message }; }
});
ipcMain.handle("import-native", (_e, files, name) => {
  try { return saveImported(mod.importer.fromNative(files, { name })); } catch (e) { return { ok: false, msg: L(`Dosya okunamadı: ${e.message}`, `Couldn't read the file: ${e.message}`) }; }
});
ipcMain.handle("site-builds", async () => (await mod.importer.siteBuilds()).map(({ code, ...x }) => x));
ipcMain.handle("add-site-build", async (_e, slug) => {
  const list = await mod.importer.siteBuilds();
  const x = list.find((b) => b.slug === slug);
  if (!x) return { ok: false, msg: L("Build bulunamadı.", "Build not found.") };
  try { const r = await mod.importer.fromPob(x.code, { id: `9sky-${slug}`, name: guideName(x), source: "9SKY rehberi", link: x.url, guide: x.guide ?? null }); if (guideChoices(x)) r.build.choices = guideChoices(x); r.build.guideLang = state.lang ?? "tr"; return saveImported(r); } catch (e) { return { ok: false, msg: e.message }; }
});
ipcMain.handle("delete-build", (_e, id) => {
  if (!safeId(id)) return snapshot();
  // A bundled build (app folder) can't be deleted from disk: it is hidden from the list instead.
  if (!fs.existsSync(path.join(userBuilds(), `${id}.json`))) state.hiddenBuilds = [...new Set([...(state.hiddenBuilds ?? []), id])];
  fs.rmSync(path.join(userBuilds(), `${id}.json`), { force: true });
  fs.rmSync(userNative(id), { recursive: true, force: true });
  if (state.byBuild) delete state.byBuild[id];
  if (state.build === id) { state.build = null; state.done = {}; state.pinned = {}; state.socketed = {}; }
  save();
  return snapshot();
});
ipcMain.handle("set-level", (_e, lvl) => { state.level = Math.max(1, Math.min(100, Number(lvl) || 1)); save(); return snapshot(); });
ipcMain.handle("pin-last", () => { pinLast(); return snapshot(); });
ipcMain.handle("unpin", (_e, slot) => { delete state.pinned[slot]; save(); return snapshot(); });
ipcMain.handle("pick-log", async () => {
  const r = await dialog.showOpenDialog(win, { title: L("PoE2 Client.txt dosyasını seç (oyun klasörü/logs)", "Pick PoE2's Client.txt (game folder/logs)"), filters: [{ name: "Client.txt", extensions: ["txt"] }], properties: ["openFile"] });
  if (!r.canceled && r.filePaths[0]) { state.logFile = r.filePaths[0]; save(); startLog(); }
  return snapshot();
});
// Links from our pages. A site we don't know (a link inside a shared build) is named and asked about first; anything
// that isn't a plain https address is refused, so a build file can't start a program or open a local file.
ipcMain.handle("open", async (_e, url) => {
  const rule = sec.linkRule(url);
  if (rule === "no") { flash(L("Bu bağlantı açılamaz.", "This link can't be opened.")); return false; }
  if (rule === "ask") {
    const host = new URL(url).hostname;
    const r = await dialog.showMessageBox(win, { type: "question", buttons: [L("Vazgeç", "Cancel"), L("Aç", "Open")], defaultId: 0, cancelId: 0, noLink: true, message: L(`${host} tarayıcında açılsın mı?`, `Open ${host} in your browser?`), detail: L("Bu adres 9SKY'a ait değil.", "This address doesn't belong to 9SKY.") });
    if (r.response !== 1) return false;
  }
  await shell.openExternal(new URL(url).href);
  return true;
});
// The game's own Build Planner (PoE2 1.0): .build files in Documents/My Games/Path of Exile 2/BuildPlanner
// show on the in-game passive tree (P) with a stage picker, gems by level and item notes.
const plannerDir = () => (mac.MAC ? path.join(mac.gameDir() ?? path.join(USER(), "game-files"), "BuildPlanner") : path.join(app.getPath("documents"), "My Games", "Path of Exile 2", "BuildPlanner"));
ipcMain.handle("install-native", () => {
  const b = builds()[state.build];
  const src = b?.native && [path.join(ROOT, "native", b.native), userNative(b.native)].find((d) => fs.existsSync(d));
  if (!src || !fs.existsSync(src)) return { ok: false, msg: L("Bu build için oyun dosyası yok.", "This build has no game files.") };
  if (mac.MAC && !mac.gameDir()) return { ok: false, msg: L("Oyunun klasörü bulunamadı. Path of Exile 2'yi bir kez açıp tekrar dene.", "The game's folder wasn't found. Start Path of Exile 2 once, then try again.") };
  fs.mkdirSync(plannerDir(), { recursive: true });
  const files = fs.readdirSync(src).filter((f) => f.endsWith(".build"));
  for (const f of files) fs.writeFileSync(path.join(plannerDir(), f), fs.readFileSync(path.join(src, f)));
  return { ok: true, msg: L(`${files.length} aşama oyuna eklendi. Oyunda P → Build Planner listesinden seç.`, `${files.length} stages added to the game. In game, pick one from P → Build Planner.`) };
});
// "Oyundan temizle": every Build Planner file the overlay wrote (9sky_*.build) leaves the game; the player's own
// builds and the overlay's builds stay.
// A plan the game has active for a character (poe2_production_Config.ini → active_builds) is kept: deleting it makes the
// game show "Failed to load build plan … Unrecognised build plan id" until another plan is picked. The game writes that
// line when it closes, so a plan picked in this session isn't known yet: the confirm text says so.
const activePlans = () => {
  try {
    const ini = fs.readFileSync(path.join(path.dirname(plannerDir()), "poe2_production_Config.ini"), "utf8");
    const m = /^active_builds=(.*)$/m.exec(ini);
    return new Set((m ? JSON.parse(m[1]) : []).map((x) => path.basename(String(x.path ?? "")).toLowerCase()));
  } catch { return new Set(); }
};
ipcMain.handle("clear-native", () => {
  let n = 0, kept = 0;
  const active = activePlans();
  try {
    for (const f of fs.readdirSync(plannerDir())) {
      if (!/^9sky_.*\.build$/i.test(f)) continue;
      if (active.has(f.toLowerCase())) { kept++; continue; }
      fs.rmSync(path.join(plannerDir(), f), { force: true }); n++;
    }
  } catch {}
  const keep = kept ? L(` ${kept} aşama oyunda seçili olduğu için kaldı.`, ` ${kept} stage(s) stayed because the game has them selected.`) : "";
  return { ok: true, n, msg: (n ? L(`Oyundan ${n} 9SKY aşaması silindi. Overlay'deki build'lerin duruyor.`, `${n} 9SKY stages removed from the game. Your builds in the overlay stay.`) : L("Silinecek 9SKY rehberi yok.", "No 9SKY guides to remove.")) + keep };
});
ipcMain.handle("native-status", () => {
  const b = builds()[state.build];
  if (!b?.native) return { has: false };
  const dir = plannerDir();
  const srcDir = [path.join(ROOT, "native", b.native), userNative(b.native)].find((d) => fs.existsSync(d));
  const want = srcDir ? fs.readdirSync(srcDir).filter((f) => f.endsWith(".build")) : [];
  return { has: true, total: want.length, installed: want.filter((f) => fs.existsSync(path.join(dir, f))).length };
});
// Folded: only the header bar stays (its height comes from the page). Unfolded: the size it had
// before folding (16:9 at first), kept on screen.
ipcMain.handle("collapse", (_e, on, headerH) => {
  const bnd = win.getBounds();
  const area = screen.getDisplayMatching(bnd).workArea;
  if (on) {
    state.fullBounds = bnd;
    const h = Math.max(28, Math.ceil(headerH ?? 40));
    win.setMinimumSize(MIN_W, h);
    win.setBounds({ ...bnd, height: h });
  } else {
    // Back to the size it had (16:9 by default), kept on screen.
    const full = state.fullBounds && state.fullBounds.height > MIN_H ? state.fullBounds : wideBounds(bnd);
    const h = Math.min(full.height, area.height - 16);
    const y = Math.min(Math.max(bnd.y, area.y), area.y + area.height - h);
    win.setMinimumSize(MIN_W, MIN_H);
    win.setBounds({ ...bnd, width: full.width, y, height: h });
  }
  state.collapsed = !!on;
  applyPin();
  state.bounds = win.getBounds(); save(); return snapshot();
});
ipcMain.handle("pin-window", () => { state.pinnedWin = !state.pinnedWin; applyPin(); save(); flash(state.pinnedWin ? L("Panel sol üst köşeye sabitlendi.", "Panel pinned to the top-left corner.") : L("Panel serbest: başlıktan sürükleyebilirsin.", "Panel unpinned: drag it by the header.")); return snapshot(); });
// "Markette ara" opens the search in the overlay's Market view (a new search tab, run at once) so the
// player never leaves the game; "Sitede aç" opens the very same search on the trade site.
async function marketIn(makeQuery, title) {
  try { await tradeInit(); showMarket({ model: mod.trade.queryToModel(makeQuery(), title), auto: true }); return { ok: true }; } catch (e) { return { ok: false, msg: e.message }; }
}
function showMarket(r) {
  if (win.isMinimized()) win.restore();
  win.showInactive();
  send("market:open", r);
}
async function tradeOpen(makeQuery) {
  try { await tradeInit(); shell.openExternal(mod.trade.siteUrl({ query: makeQuery(), sort: { price: "asc" } })); return { ok: true }; } catch (e) { return { ok: false, msg: e.message }; }
}
ipcMain.handle("trade-slot", (_e, key, site, title) => {
  const b = builds()[state.build];
  const s = b?.slots.find((x) => x.slot === key);
  if (!s) return { ok: false, msg: L("Slot bulunamadı.", "Slot not found.") };
  const st = s.stages.find((x) => (x.from ?? 1) <= state.level && state.level <= (x.to ?? 100)) ?? s.stages.at(-1);
  const q = () => mod.trade.slotQuery(s, st, state.level);
  return site ? tradeOpen(q) : marketIn(q, title ?? key);
});
ipcMain.handle("trade-unique", (_e, name, site) => (site ? tradeOpen : marketIn)(() => mod.trade.uniqueQuery(name), name));
/* ---------- Market view (src/features/market): Ctrl+Alt+D and "Fiyat" open the last copied item there ---------- */
ipcMain.handle("market:last-item", async () => (lastJudged ? itemMarket() : null));
// Item info's price line: the last copied item and its price.
ipcMain.handle("eval-item", () => (lastJudged ? { item: { name: lastJudged.item.name, base: lastJudged.item.base }, price: lastJudged.v.price ?? null, advice: lastJudged.v.advice ?? [] } : null));
/*
 * The official trade site in a window over the game, as it is: the player signs in there and uses the site's
 * own buttons (Live Search, whisper, travel to hideout). Nothing is read from the page, no script runs in it and
 * nothing is sent on the player's behalf; it names itself as the overlay. The sign-in stays in this window's
 * own storage (persist:poe), which no other request of the app uses.
 */
let siteWin = null;
function openTradeSite(url) {
  if (siteWin && !siteWin.isDestroyed()) { siteWin.loadURL(url).catch(() => {}); siteWin.show(); siteWin.focus(); return; }
  const a = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
  siteWin = new BrowserWindow({ width: Math.min(1240, a.width - 40), height: Math.min(860, a.height - 40), minWidth: 480, minHeight: 360, autoHideMenuBar: true, backgroundColor: "#0c0a08", webPreferences: { partition: "persist:poe", sandbox: true, contextIsolation: true, nodeIntegration: false } });
  mac.overGame(siteWin).setAlwaysOnTop(true, "screen-saver");
  // No address bar: the title names the site the page really comes from, so a password is never typed blind.
  const host = () => { try { return new URL(siteWin.webContents.getURL()).host; } catch { return ""; } };
  const title = () => { if (!siteWin.isDestroyed()) siteWin.setTitle(`${L("Trade sitesi", "Trade site")} · ${host()}`); };
  siteWin.on("page-title-updated", (e) => { e.preventDefault(); title(); });
  siteWin.webContents.on("did-navigate", title);
  siteWin.on("closed", () => { siteWin = null; });
  siteWin.loadURL(url).catch(() => {});
}
ipcMain.handle("poe-login", () => { openTradeSite("https://www.pathofexile.com/login"); return true; });
ipcMain.handle("whisper", async (_e, text) => {
  if (process.platform === "win32" && chat) { const r = await chat.send(text); if (r.ok) return { ok: true, msg: L("Whisper oyuna yazıldı.", "Whisper sent in game.") }; }
  lastClip = text; await clipboard.writeText(text); return { ok: true, msg: L("Whisper kopyalandı: oyunda Enter'a basıp Ctrl+V yap.", "Whisper copied: in game press Enter, then Ctrl+V.") }; });
ipcMain.handle("open-eval", async () => { if (lastJudged) showMarket({ ...(await itemMarket()), auto: true }); return true; });
ipcMain.handle("copy", async (_e, text) => { lastClip = text; await clipboard.writeText(text); return true; });
ipcMain.handle("quit", () => app.quit());
// The panel's ✕: quits, or with "close to tray" on (Settings) hides the panel; the tray icon brings it back.
ipcMain.handle("close-win", () => (state.closeToTray ? win.hide() : app.quit()));
ipcMain.handle("set-close-to-tray", (_e, on) => { state.closeToTray = !!on; save(); return snapshot(); });
ipcMain.handle("minimize", () => (mac.MAC ? win.hide() : win.minimize())); // a Mac panel has no Dock tile to go to: the menu bar icon or Ctrl+Alt+H brings it back
app.on("will-quit", () => { globalShortcut.unregisterAll(); chat?.stop(); });
