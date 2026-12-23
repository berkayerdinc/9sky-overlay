// What keeps outside influence away from the app: signed updates, windows that stay on their own pages,
// links that only open the web, and calls accepted from our own pages only. No Electron import at the
// top, so test/security.test.mjs can run the checks in plain Node.
const crypto = require("node:crypto");
const fs = require("node:fs");
const KEYS = require("./update-keys.json");

/* ---------- updates ---------- */
/** The exact bytes that are signed: a changed version, file name, size or hash breaks the signature. */
const updateText = (u) => JSON.stringify(["9sky-overlay", String(u.version), String(u.file), Number(u.size), String(u.sha512)]);
/** The file an installed app updates from: the installer on Windows, the zipped app on a Mac (people download the .dmg). */
const releaseFile = (version, platform = process.platform) => (platform === "darwin" ? `9SKY-Overlay-${version}-mac.zip` : `9SKY-Overlay-Setup-${version}.exe`);
/** null when `info` (latest.yml) is a release signed by us, else the reason it isn't. */
function untrusted(info, keys = KEYS, platform = process.platform) {
  try {
    if (!/^\d+\.\d+\.\d+$/.test(info?.version ?? "")) return "version";
    if (info.packages || !Array.isArray(info.files) || info.files.length !== 1) return "files";
    const f = info.files[0];
    if (f.url !== releaseFile(info.version, platform) || info.path !== f.url) return "file name";
    if (Buffer.from(String(f.sha512), "base64").length !== 64 || info.sha512 !== f.sha512) return "hash";
    const key = Object.hasOwn(keys, info.sky?.key) ? keys[info.sky.key] : null;
    if (!key || typeof info.sky.sig !== "string") return "no signature";
    const pub = crypto.createPublicKey({ key: Buffer.from(key, "base64"), format: "der", type: "spki" });
    const text = updateText({ version: info.version, file: f.url, size: f.size, sha512: f.sha512 });
    return crypto.verify(null, Buffer.from(text), pub, Buffer.from(info.sky.sig, "base64")) ? null : "signature";
  } catch (e) { return `unreadable: ${e?.message}`; }
}
/** Is this file on disk the signed one? Read again right before it runs. */
function sameFile(file, info) {
  try {
    const h = crypto.createHash("sha512"), fd = fs.openSync(file, "r"), buf = Buffer.alloc(1 << 20);
    let size = 0;
    try { for (let n; (n = fs.readSync(fd, buf, 0, buf.length, null)) > 0; size += n) h.update(buf.subarray(0, n)); } finally { fs.closeSync(fd); }
    return size === Number(info.files[0].size) && h.digest("base64") === info.files[0].sha512;
  } catch { return false; }
}

/* ---------- links ---------- */
const KNOWN = ["ninthskygames.com", "pathofexile.com", "pathofexile2.com", "poe.ninja", "pobb.in", "maxroll.gg", "discord.gg", "youtube.com", "youtu.be"];
const EXACT = ["https://github.com/berkayerdinc/9sky-overlay", "https://buymeacoffee.com/berkayerdinc"];
/** "open" (a site we know), "ask" (another https site, e.g. a link inside a shared build) or "no" (files, programs, anything else). */
function linkRule(url) {
  let u; try { u = new URL(String(url)); } catch { return "no"; }
  if (u.protocol !== "https:" || u.username || u.password || (u.port && u.port !== "443")) return "no";
  // On GitHub only the app's own repository and on Buy Me a Coffee only the support page open without a question.
  if (EXACT.includes(u.href)) return "open";
  return KNOWN.some((h) => u.hostname === h || u.hostname.endsWith(`.${h}`)) ? "open" : "ask";
}

/* ---------- windows and calls ---------- */
const { pathToFileURL } = require("node:url");
const ownPage = (url, srcDir) => String(url ?? "").toLowerCase().startsWith(`${pathToFileURL(srcDir).href.toLowerCase()}/`);
/** Called once, before anything registers a handler or opens a window. */
function lockDown({ app, ipcMain, session, srcDir }) {
  if (app.isPackaged) {
    // Test hooks and debugging are for development only.
    for (const k of Object.keys(process.env)) if (k.startsWith("SKY_")) delete process.env[k];
    if (["remote-debugging-port", "remote-debugging-pipe", "remote-debugging-address", "load-extension"].some((s) => app.commandLine.hasSwitch(s))) app.exit(1);
  }
  // No page needs peer connections. Without these two, a site that tries one (the trade site does) makes the app
  // listen on the local network, and Windows asks the player for a firewall permission.
  app.commandLine.appendSwitch("disable-features", "WebRtcHideLocalIpsWithMdns");
  const handle = ipcMain.handle.bind(ipcMain);
  ipcMain.handle = (ch, fn) => handle(ch, (e, ...a) => {
    const f = e.senderFrame;
    if (!f || f.parent || !ownPage(f.url, srcDir)) throw new Error("refused");
    return fn(e, ...a);
  });
  app.on("web-contents-created", (_e, wc) => {
    wc.setWebRTCIPHandlingPolicy("disable_non_proxied_udp"); // goes with the switch above: no local address reaches a page
    const own = () => ownPage(wc.getURL(), srcDir);
    const guard = (e, url) => { const to = url ?? e.url; if (own() ? to !== wc.getURL() : !/^https:\/\//i.test(to)) e.preventDefault(); };
    wc.on("will-navigate", guard);
    wc.on("will-redirect", guard);
    wc.on("will-attach-webview", (e) => e.preventDefault());
    // The trade site window follows its links in place; our own pages open nothing.
    wc.setWindowOpenHandler(({ url }) => { if (!own() && /^https:\/\//i.test(url)) wc.loadURL(url).catch(() => {}); return { action: "deny" }; });
    if (app.isPackaged) wc.on("devtools-opened", () => wc.closeDevTools());
  });
  app.whenReady().then(() => {
    session.defaultSession.setPermissionRequestHandler((_wc, _p, cb) => cb(false));
    session.defaultSession.setPermissionCheckHandler(() => false);
    // The trade site window: no devices, files, notifications or other programs.
    const NO = new Set(["media", "geolocation", "notifications", "midi", "midiSysex", "hid", "serial", "usb", "bluetooth", "display-capture", "clipboard-read", "openExternal", "fileSystem", "pointerLock", "keyboardLock", "window-management"]);
    const poe = session.fromPartition("persist:poe");
    poe.setPermissionRequestHandler((_wc, p, cb) => cb(!NO.has(p)));
    poe.setPermissionCheckHandler((_wc, p) => !NO.has(p));
    poe.on("will-download", (e) => e.preventDefault()); // nothing is ever downloaded there
  });
}

/** One chat line for the game: no line breaks or control characters (each would send another line), at most 500 characters. */
const chatLine = (s) => String(s ?? "").replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, " ").trimStart().slice(0, 500);

module.exports = { releaseFile, updateText, untrusted, sameFile, linkRule, lockDown, ownPage, chatLine };
