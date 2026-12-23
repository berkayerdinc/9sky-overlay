// What differs on macOS (PoE2 has a native Mac client since 1.0): where the game keeps its files, how we notice it is
// running, and windows that stay above a full-screen game. Everything else is the same app.
const fs = require("node:fs"), path = require("node:path"), os = require("node:os");
const MAC = process.platform === "darwin";
/**
 * Spread into a window that floats over the game. A normal window can't join a full-screen game's Space; a panel can, and it
 * takes clicks and typing without bringing our app to the front.
 */
const PANEL = MAC ? { type: "panel" } : {};
function overGame(w) {
  if (!MAC) return w;
  w.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
  return w;
}
/** A process list line that is the game: the native client, its Steam copy, or the Windows client under CrossOver. */
const isGame = (line) => /Path ?of ?Exile[^/]*(\.app\/Contents\/MacOS\/|\.exe\b)|\/MacOS\/Path ?of ?Exile/i.test(line);
/** Is the game running? (names and paths of running programs only) */
const running = (cb) => require("node:child_process").execFile("/bin/ps", ["-axo", "comm="], { maxBuffer: 4 << 20 }, (err, out) => cb(!err && String(out).split("\n").some(isGame)));
/** The game's own folder (filters, build plans): ~/Library/Application Support/Path of Exile 2, or null when it isn't there. */
function gameDir(home = os.homedir(), exists = fs.existsSync) {
  const d = path.join(home, "Library/Application Support/Path of Exile 2");
  return exists(d) ? d : null;
}
/*
 * Shortcuts: Control+Alt+letter on Windows is Control+Shift+letter on a Mac. Control+Option is what Mac window managers
 * (Rectangle and the like) use for nearly every letter. The app's code and settings keep the Windows form; it is turned at
 * the system's door here, and in what the pages show (preload.js).
 */
const accel = (a, on = MAC) => (on ? String(a).replace(/^Control\+Alt\+/, "Control+Shift+") : a);
function shortcuts(globalShortcut) {
  if (MAC) for (const k of ["register", "unregister", "isRegistered"]) { const f = globalShortcut[k].bind(globalShortcut); globalShortcut[k] = (a, ...r) => f(accel(a), ...r); }
}
module.exports = { accel, shortcuts, MAC, PANEL, overGame, running, isGame, gameDir };
