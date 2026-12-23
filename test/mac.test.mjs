// macOS: where the native client, its Steam copy and CrossOver keep Client.txt, which running programs are the game, and
// that each system updates only from its own signed file. (Checked in game by players; these are the rules alone.)
import assert from "node:assert";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url), mac = require("../src/mac.js"), S = require("../src/security.js"), L = await import("../src/log.mjs");
const files = { "/u/Library/Application Support/Steam/steamapps/libraryfolders.vdf": '"libraryfolders" { "0" { "path" "/Volumes/Oyun/SteamLibrary" } }' };
const io = { home: "/u", exists: (p) => p in files, read: (p) => files[p], list: (d) => (d.endsWith("Bottles") ? ["Steam"] : []) };
const p = L.macLogs(io);
for (const want of ["/u/Library/Application Support/Path of Exile 2/Cache/Logs/Client.txt", "/Volumes/Oyun/SteamLibrary/steamapps/common/Path of Exile 2/Cache/Logs/Client.txt", "/Users/Shared/SteamLibrary/steamapps/common/Path of Exile 2/Cache/Logs/Client.txt", "/u/Library/Application Support/CrossOver/Bottles/Steam/drive_c/Program Files (x86)/Steam/steamapps/common/Path of Exile 2/logs/Client.txt"]) assert.ok(p.includes(want), want);
assert.ok(!p.some((x) => /^[A-Z]:/.test(x)));
for (const l of ["/Applications/Path of Exile 2.app/Contents/MacOS/PathOfExile2", "/Users/a/Library/Application Support/Steam/steamapps/common/Path of Exile 2/Path of Exile 2.app/Contents/MacOS/Path of Exile", "C:\\Program Files\\PathOfExile_x64.exe", "/Applications/PoE.app/Contents/MacOS/PathOfExile"]) assert.ok(mac.isGame(l), l);
for (const l of ["/Applications/Safari.app/Contents/MacOS/Safari", "/usr/bin/less Path of Exile notes.txt", "/Applications/9SKY Overlay.app/Contents/MacOS/9SKY Overlay"]) assert.ok(!mac.isGame(l), l);
assert.equal(S.releaseFile("1.0.2", "darwin"), "9SKY-Overlay-1.0.2-mac.zip");
assert.equal(S.releaseFile("1.0.2", "win32"), "9SKY-Overlay-Setup-1.0.2.exe");
assert.equal(mac.gameDir("/yok"), null);
assert.equal(mac.accel("Control+Alt+H", true), "Control+Shift+H");
assert.equal(mac.accel("Control+Alt+H", false), "Control+Alt+H");
assert.equal(mac.accel("Escape", true), "Escape");
// No two of the app's own shortcuts meet after the change.
const fs = await import("node:fs"), used = [...fs.readFileSync(new URL("../src/main.js", import.meta.url), "utf8").matchAll(/register\("(Control\+Alt\+[A-Z])"/g)].map((m) => mac.accel(m[1], true));
assert.equal(new Set(used).size, used.length);
console.log("mac ok");
