// PoE2 Client.txt: the game's own log. Reading it is how every overlay (Exile UI, leveling
// trackers) follows zone and level; nothing else about the game is read.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { parseTradeLine } from "./trades.mjs";

const CANDIDATES = [
  "C:/Program Files (x86)/Grinding Gear Games/Path of Exile 2/logs/Client.txt",
  "C:/Program Files/Grinding Gear Games/Path of Exile 2/logs/Client.txt",
  "C:/Program Files (x86)/Steam/steamapps/common/Path of Exile 2/logs/Client.txt",
  "D:/SteamLibrary/steamapps/common/Path of Exile 2/logs/Client.txt",
  "E:/SteamLibrary/steamapps/common/Path of Exile 2/logs/Client.txt",
  "D:/Games/Path of Exile 2/logs/Client.txt",
];
/*
 * Where the game keeps Client.txt: the usual folders, every Steam library (steamapps/libraryfolders.vdf
 * lists libraries on other drives), the Epic launcher's install manifests and the common game folders on
 * drives C–H. The running game's own exe path (main.js, logFromExe) covers anything else.
 */
const LOG = "logs/Client.txt", GAME = "Path of Exile 2";
/** Library folders named in a Steam libraryfolders.vdf. */
export const steamLibraries = (vdf) => [...String(vdf).matchAll(/"path"\s+"([^"]+)"/g)].map((m) => m[1].replace(/\\\\/g, "/").replace(/\\/g, "/"));
/** Install folders of Path of Exile 2 in Epic manifests (JSON .item files). */
export const epicInstalls = (manifests) => manifests.map((t) => { try { const j = JSON.parse(t); return /Path of Exile 2/i.test(j.DisplayName ?? "") ? String(j.InstallLocation ?? "").replace(/\\/g, "/") : null; } catch { return null; } }).filter(Boolean);
/** The Korean client (Kakao Games, PathOfExile_KG.exe) writes the same log under its own name. */
export const logFromExe = (exe, exists = fs.existsSync) => { if (!exe) return null; const d = path.join(path.dirname(exe), "logs"), kg = path.join(d, "KakaoClient.txt"); return /_KG\.exe$/i.test(exe) && exists(kg) ? kg : path.join(d, "Client.txt"); };
/*
 * On a Mac: the native client's own folder, its Steam copy in any Steam library, and the Windows client under CrossOver.
 * The native client writes to Cache/Logs (found by the Exiled Exchange 2 project, pull request 1099, Dec 2026).
 */
export function macLogs({ home = os.homedir(), exists = fs.existsSync, read = (p) => fs.readFileSync(p, "utf8"), list = (d) => fs.readdirSync(d) } = {}) {
  const S = `${home}/Library/Application Support`, both = (d) => [`${d}/Cache/Logs/Client.txt`, `${d}/${LOG}`], out = both(`${S}/${GAME}`);
  const libs = [`${S}/Steam`, "/Users/Shared/SteamLibrary"];
  try { const vdf = `${S}/Steam/steamapps/libraryfolders.vdf`; if (exists(vdf)) libs.push(...steamLibraries(read(vdf))); } catch {}
  for (const l of libs) out.push(...both(`${l}/steamapps/common/${GAME}`));
  try { for (const b of list(`${S}/CrossOver/Bottles`)) for (const d of [`Program Files (x86)/Steam/steamapps/common/${GAME}`, `Program Files (x86)/Grinding Gear Games/${GAME}`]) out.push(`${S}/CrossOver/Bottles/${b}/drive_c/${d}/${LOG}`); } catch {}
  return [...new Set(out)];
}
export function logCandidates({ exists = fs.existsSync, read = (p) => fs.readFileSync(p, "utf8"), list = (d) => fs.readdirSync(d) } = {}) {
  const out = [...CANDIDATES];
  for (const steam of ["C:/Program Files (x86)/Steam", "C:/Program Files/Steam"]) {
    const vdf = `${steam}/steamapps/libraryfolders.vdf`;
    try { if (exists(vdf)) for (const lib of steamLibraries(read(vdf))) out.push(`${lib}/steamapps/common/${GAME}/${LOG}`); } catch {}
  }
  const epic = "C:/ProgramData/Epic/EpicGamesLauncher/Data/Manifests";
  try { if (exists(epic)) for (const dir of epicInstalls(list(epic).filter((f) => f.endsWith(".item")).map((f) => read(`${epic}/${f}`)))) out.push(`${dir}/${LOG}`); } catch {}
  for (const d of "CDEFGH") for (const dir of [`${GAME}`, `Games/${GAME}`, `SteamLibrary/steamapps/common/${GAME}`, `Steam/steamapps/common/${GAME}`, `Epic Games/PathOfExile2`, `Program Files/Epic Games/PathOfExile2`, `Grinding Gear Games/${GAME}`]) out.push(`${d}:/${dir}/${LOG}`);
  return [...new Set(out)];
}
export const findLog = (io) => (process.platform === "darwin" && !io ? macLogs() : logCandidates(io)).find((p) => (io?.exists ?? fs.existsSync)(p)) ?? null;

// Level-ups in other game languages ("Name (Lich) artık 31. seviyede"), from the client's own
// strings (l10n index.json → setLangs).
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
let LEVELS = [], CHARS = {};
/** A class or ascendancy as the log of this game language writes it ("Cadı", "Hexe") → its English name, the one the
 *  guides use. A Turkish client's Witch was told that an Infernalist build isn't hers (a player, 24 Dec 2026). */
export const className = (c) => (c == null ? c : CHARS[String(c).trim()] ?? c);
export function setLangs(log, chars) {
  CHARS = chars ?? CHARS;
  LEVELS = Object.values(log ?? {}).map((l) => l.level).filter(Boolean).map((t) => new RegExp(`\\] : ${esc(t).replace("\\{0\\}", "(?<name>.+?) \\((?<cls>[^)]+)\\)").replace("\\{1\\}", "(?<level>\\d+)")}`));
}

/*
 * Whose character is ours, from the log alone (PoE2 has no public character list; the account API needs
 * GGG's OAuth). Only our own client writes "Successfully allocated passive skill", right after we spend a
 * point. Level-ups of two names within 2 minutes of each other (a party levelling together) prove nothing
 * and are left out. An allocation is credited to a name only when that name alone levelled in the 2 minutes
 * before it. A name is ours when 2+ allocations were credited to it and they follow at least 30% of
 * its clean level-ups (we may bank points), or, in a log where nobody else ever levelled, after 1.
 * A friend's clean level-ups are hardly ever followed by our allocations, so it never passes.
 */
export function ownScorer() {
  const L = new Map(), A = new Map(), O = new Set(), W = 120e3, near = (a, b) => a == null || b == null || Math.abs(a - b) <= W;
  let recent = [], last = [];
  // A character just made (The Riverbank at area level 1): the first name that levels to 2–3 there, with nobody
  // having joined our area since, is ours at once; a new player may keep the first passive points unspent.
  let F = null;
  const forced = new Set();
  const add = (m, k) => m.set(k, (m.get(k) ?? 0) + 1);
  return {
    /** A name seen joining / leaving our area: someone else, never credited and never clouding our level-ups. */
    other(name) { O.add(name); if (F) F.party = true; },
    /** Entering The Riverbank at area level 1: a new character. */
    fresh() { F = { party: false, name: null }; },
    level(name, t, lvl) {
      if (F && lvl != null) {
        if (lvl > 3) F = null;
        else if (!F.party && !O.has(name) && (!F.name || F.name === name)) { F.name = name; forced.add(name); }
      }
      if (O.has(name)) return;
      const me = { name, t, clean: true };
      last = last.filter((x) => near(x.t, t));
      for (const x of last) if (x.name !== name) { if (x.clean) { x.clean = false; L.set(x.name, L.get(x.name) - 1); } me.clean = false; }
      if (me.clean) add(L, name); else L.set(name, L.get(name) ?? 0);
      last.push(me); recent.push(me);
    },
    /** One allocation; returns the name it was credited to, or null. */
    passive(t) {
      const names = new Set(recent.filter((x) => !O.has(x.name) && (t == null || x.t == null || t - x.t <= W)).map((x) => x.name));
      recent = [];
      if (names.size !== 1) return null;
      const [name] = names;
      add(A, name);
      return name;
    },
    isOwn(name) { if (forced.has(name) && !O.has(name)) return true; const a = A.get(name) ?? 0, l = L.get(name) ?? 0; return (a >= 2 && a / Math.max(1, l) >= 0.3) || (a >= 1 && L.size === 1); },
  };
}
const timeOf = (line) => { const m = /^(\d{4})\/(\d\d)\/(\d\d) (\d\d:\d\d:\d\d)/.exec(line); return m ? Date.parse(`${m[1]}-${m[2]}-${m[3]}T${m[4]}`) : null; };

/** One log line → an event, or null. */
export function parseLine(line) {
  const e = parseLineInner(line);
  if (e && (e.type === "level" || e.type === "passive")) e.t = timeOf(line);
  return e;
}
function parseLineInner(line) {
  let m = line.match(/Generating level (\d+) area "([^"]+)"/);
  if (m) return { type: "area", id: m[2], areaLevel: Number(m[1]) };
  m = line.match(/\] : (.+?) \(([^)]+)\) is now level (\d+)/); // "(Gemling Legionnaire)": classes can have spaces
  if (m) return { type: "level", name: m[1], cls: className(m[2]), level: Number(m[3]) };
  for (const re of LEVELS) { m = line.match(re); if (m) return { type: "level", name: m.groups.name, cls: className(m.groups.cls), level: Number(m.groups.level) }; }
  // Only the player's own client writes this, right after the player spends a passive point: the
  // level-up just before it was our character's (a party member's never is followed by it).
  if (/\] Successfully allocated passive skill/.test(line)) return { type: "passive" };
  // The game starting and closing: the session summary (features/sessions) opens when it closes.
  if (line.includes("***** LOG FILE OPENING")) return { type: "opened" };
  if (line.includes("] Closing game gracefully")) return { type: "closed" };
  // Logging in (character select → a character): the next area tells whether it's a new character.
  if (/Async connecting to \S*login\.pathofexile/i.test(line)) return { type: "login" };
  m = line.match(/\[SCENE\] Set Source \[(.+?)\]/);
  if (m && m[1] !== "(null)" && m[1] !== "(unknown)") return { type: "scene", name: m[1] };
  m = line.match(/\] : You have entered (.+?)\.$/);
  if (m) return { type: "scene", name: m[1] };
  return parseTradeLine(line); // whispers, players joining/leaving, trade accepted/cancelled
}

/**
 * Follow the log: the last 4 MB once (to know where the character is now), then every new line.
 * onEvent(event, live) — live=false while replaying the history.
 */
export function watchLog(file, onEvent) {
  let pos = 0;
  const read = (from, to, live) => {
    if (to <= from) return;
    const fd = fs.openSync(file, "r");
    const buf = Buffer.alloc(to - from);
    fs.readSync(fd, buf, 0, buf.length, from);
    fs.closeSync(fd);
    const lines = buf.toString("utf8").split(/\r?\n/);
    for (const l of lines) { const e = parseLine(l); if (e) onEvent(e, live); }
  };
  const size = fs.statSync(file).size;
  read(Math.max(0, size - 4 * 1024 * 1024), size, false);
  pos = size;
  const tick = () => {
    try {
      const s = fs.statSync(file).size;
      if (s < pos) pos = 0; // log was cleared
      if (s > pos) { read(pos, s, true); pos = s; }
    } catch {}
  };
  const t = setInterval(tick, 400);
  return () => clearInterval(t);
}

export const logDir = (file) => path.dirname(file);

/** Every trade-related line of the whole log (requests, players joining, accepted / cancelled trades), oldest first. */
export async function tradeEvents(file) {
  const out = [];
  const fd = await fs.promises.open(file, "r");
  try {
    const size = (await fd.stat()).size, chunk = 4 * 1024 * 1024;
    let rest = "";
    for (let pos = 0; pos < size; pos += chunk) {
      const buf = Buffer.alloc(Math.min(chunk, size - pos));
      await fd.read(buf, 0, buf.length, pos);
      const lines = (rest + buf.toString("utf8")).split(/\r?\n/);
      rest = lines.pop() ?? "";
      for (const l of lines) {
        if (!l.includes("] @") && !l.includes("] : ")) continue;
        const e = parseTradeLine(l);
        if (e && e.type !== "left") out.push(e);
      }
      await new Promise((r) => setImmediate(r));
    }
  } finally { await fd.close(); }
  return out;
}

/**
 * Our characters in the whole log (read in 4 MB pieces, off the main path): name → { cls, level, at }.
 * A name counts as ours only once our passive allocations point at it (see below); friends level up in the
 * same log but their allocations never show, so they stay out.
 */
/** score: the scorer to fill (main.js passes its live one so new lines continue the same count). */
export async function characters(file, score = ownScorer()) {
  const out = new Map(), others = new Set();
  const fd = await fs.promises.open(file, "r");
  try {
    const size = (await fd.stat()).size, chunk = 4 * 1024 * 1024;
    let rest = "";
    for (let pos = 0; pos < size; pos += chunk) {
      const buf = Buffer.alloc(Math.min(chunk, size - pos));
      await fd.read(buf, 0, buf.length, pos);
      const lines = (rest + buf.toString("utf8")).split(/\r?\n/);
      rest = lines.pop() ?? "";
      for (const l of lines) {
        if (l.includes('area "G1_1"')) { const g = parseLine(l); if (g?.areaLevel === 1) score.fresh(); continue; }
        if (!l.includes(") ") && !l.includes("allocated passive") && !l.includes(" the area.")) continue;
        const j = /\] : (.+?) has (?:joined|left) the area\.$/.exec(l);
        if (j) { others.add(j[1]); score.other(j[1]); continue; }
        const e = parseLine(l);
        if (e?.type === "level") { out.set(e.name, { cls: e.cls, level: e.level, at: l.slice(0, 19) }); score.level(e.name, e.t, e.level); }
        else if (e?.type === "passive") score.passive(e.t);
        else if (e?.type === "joined" || e?.type === "left") others.add(e.name);
      }
      await new Promise((r) => setImmediate(r));
    }
  } finally { await fd.close(); }
  // Party members level up in the same log: anyone seen joining or leaving our area is not one of ours.
  const list = [...out].filter(([name]) => score.isOwn(name) && !others.has(name)).map(([name, x]) => ({ name, ...x })).sort((a, b) => b.at.localeCompare(a.at));
  list.seen = new Set(out.keys()); // every name that levelled in the log, ours or not
  return list;
}
