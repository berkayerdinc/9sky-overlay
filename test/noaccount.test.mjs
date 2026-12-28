// The overlay never acts with the player's pathofexile.com account: no travel or whisper request, no live
// socket, no sign-in on a price check, no script or disguise in the trade site window. See trade.mjs listingUrl.
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
const files = []; const walk = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (/\.(m?js|html)$/.test(f.name)) files.push(p); } };
walk(new URL("../src", import.meta.url).pathname);
const bad = [/trade2?\/whisper|\$\{BASE\}\/whisper/, /hideout_token|whisper_token/, /wss:\/\/|new WebSocket/, /trade2?\/live/, /POESESSID/, /my-account/, /setUserAgent|userAgentFallback/, /X-Requested-With/];
for (const p of files) { const t = fs.readFileSync(p, "utf8"); for (const r of bad) assert.ok(!r.test(t), `${r} in ${p}`); }
const main = fs.readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
// Price checks have a jar of their own for the visitor cookie; it is never the one the player signs in to.
assert.match(main, /setFetcher\(tradeFetch\)/);
const jar = main.slice(main.indexOf("function tradeFetch"), main.indexOf("let siteWin = null;"));
assert.match(jar, /session\.fromPartition\("trade"\)/); assert.ok(!/persist:poe|cookies\.(get|set)/.test(jar));
// The signed-in storage is used by the window itself, by "sign out" and by the lock-down rules, never for a request.
for (const p of files) assert.ok(!/persist:poe"\)[^;]*\.fetch/.test(fs.readFileSync(p, "utf8")), p);
assert.ok(!/siteWin\.webContents\.(executeJavaScript|insertText|sendInputEvent|session)/.test(main));
// Every request to the site names the app and carries no sign-in of the player's.
const T = await import("../src/trade.mjs"), sent = [];
T.setVersion("1.2.3");
T.setFetcher(async (url, opts) => { sent.push([url, opts]); return { status: 200, ok: true, headers: { get: () => null }, json: async () => ({ result: [] }) }; });
await T.fetchFull("Q", ["A"]);
assert.match(sent[0][1].headers["User-Agent"], /^9SKY-Overlay\/1\.2\.3 /);
assert.ok(!Object.keys(sent[0][1].headers).some((k) => /cookie|authorization|origin|referer/i.test(k)));
console.log("noaccount ok");
