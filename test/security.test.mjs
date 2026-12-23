// Updates only from us, links only to the web, one chat line at a time.
import assert from "node:assert";
import { createHash, generateKeyPairSync, sign } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
const S = createRequire(import.meta.url)("../src/security.js");

const mine = generateKeyPairSync("ed25519"), other = generateKeyPairSync("ed25519");
const keys = { a: mine.publicKey.export({ type: "spki", format: "der" }).toString("base64") };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sky-sec-"));
const file = path.join(dir, "x.exe"), body = Buffer.alloc(3e6, 7); fs.writeFileSync(file, body);
const sha512 = createHash("sha512").update(body).digest("base64"), url = "9SKY-Overlay-Setup-1.2.3.exe";
const make = (o = {}, k = mine.privateKey) => { const u = { version: "1.2.3", file: url, size: body.length, sha512 }; return { version: "1.2.3", files: [{ url, sha512, size: body.length }], path: url, sha512, sky: { key: "a", sig: sign(null, Buffer.from(S.updateText(u)), k).toString("base64") }, ...o }; };
assert.equal(S.untrusted(make(), keys, "win32"), null);
const bad = {
  unsigned: make({ sky: undefined }), "someone else's key": make({}, other.privateKey), "unknown key id": make({ sky: { ...make().sky, key: "z" } }), "prototype key": make({ sky: { ...make().sky, key: "constructor" } }),
  "other version": make({ version: "1.2.4" }), "other hash": make({ files: [{ url, size: body.length, sha512: Buffer.alloc(64).toString("base64") }], sha512: Buffer.alloc(64).toString("base64") }),
  "hashes differ": make({ sha512: Buffer.alloc(64).toString("base64") }), "other size": make({ files: [{ url, sha512, size: 1 }] }), "other host": make({ files: [{ url: "https://evil.example/x.exe", sha512, size: body.length }] }),
  "two files": make({ files: [make().files[0], make().files[0]] }), "web installer": make({ packages: { x64: {} } }), "odd version": make({ version: "1.2.3-x" }), empty: {}, nothing: null,
};
for (const [k, v] of Object.entries(bad)) assert.ok(S.untrusted(v, keys, "win32"), `accepted: ${k}`);
assert.ok(S.sameFile(file, make()));
fs.appendFileSync(file, "x"); assert.ok(!S.sameFile(file, make())); body[5] = 1; fs.writeFileSync(file, body); assert.ok(!S.sameFile(file, make())); assert.ok(!S.sameFile(path.join(dir, "none"), make()));
fs.rmSync(dir, { recursive: true });
// The apps' real keys are two different valid ones.
const real = JSON.parse(fs.readFileSync(new URL("../src/update-keys.json", import.meta.url), "utf8")); assert.equal(new Set(Object.values(real)).size, 2);

for (const u of ["https://ninthskygames.com/tr", "https://www.pathofexile.com/trade2", "https://pobb.in/x", "https://discord.gg/juEWx3DKsn", "https://github.com/berkayerdinc/9sky-overlay", "https://buymeacoffee.com/berkayerdinc"]) assert.equal(S.linkRule(u), "open", u);
for (const u of ["https://example.com/a", "https://ninthskygames.com.example.com/", "https://notpobb.in/", "https://github.com/", "https://github.com/berkayerdinc", "https://github.com/berkayerdinc/other", "https://github.com/berkayerdinc/9sky-overlay/releases", "https://github.com/berkayerdinc/9sky-overlay-x", "https://gist.github.com/berkayerdinc/9sky-overlay",
  "https://buymeacoffee.com/", "https://buymeacoffee.com/someone", "https://buymeacoffee.com/berkayerdinc/membership", "https://buymeacoffee.com/berkayerdinc?x=1", "https://buymeacoffee.com/berkayerdinc2", "https://www.buymeacoffee.com/berkayerdinc", "https://buymeacoffee.com.example.com/berkayerdinc", "https://buymeacoffee.co/berkayerdinc", "https://www-buymeacoffee.com/berkayerdinc"]) assert.equal(S.linkRule(u), "ask", u);
for (const u of ["http://ninthskygames.com", "http://buymeacoffee.com/berkayerdinc", "https://buymeacoffee.com@example.com/berkayerdinc", "file:///C:/Windows/System32/calc.exe", "\\\\host\\share\\x.exe", "ms-settings:", "javascript:alert(1)", "https://ninthskygames.com@example.com/", "https://poe.ninja:8443/", "", null]) assert.equal(S.linkRule(u), "no", String(u));
assert.equal(S.chatLine("@A hi\n/leave\r\u0000x"), "@A hi /leave x"); assert.equal(S.chatLine("a".repeat(900)).length, 500);

const src = process.platform === "win32" ? "C:\\app\\src" : "/app/src";
const base = process.platform === "win32" ? "file:///C:/app/src/" : "file:///app/src/";
assert.ok(S.ownPage(`${base}ui.html`, src)); for (const u of ["https://www.pathofexile.com/", "file:///app/src2/ui.html", "file:///other/ui.html", "", undefined]) assert.ok(!S.ownPage(u, src), String(u));
// No inline script and no loose policy in any window.
const html = []; const walk = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (f.name.endsWith(".html")) html.push(p); } }; walk(new URL("../src", import.meta.url).pathname);
for (const p of html) { const t = fs.readFileSync(p, "utf8"); assert.ok(!/<script>|\son\w+="/.test(t), `inline script: ${p}`); assert.ok(/default-src 'none'; script-src 'self';/.test(t), `policy: ${p}`); }
// The firewall question on Windows: the switch and the policy only work together, and before the app is ready.
const lock = S.lockDown.toString(); assert.ok(lock.indexOf('"WebRtcHideLocalIpsWithMdns"') > 0 && lock.indexOf('"WebRtcHideLocalIpsWithMdns"') < lock.indexOf("whenReady") && lock.includes('setWebRTCIPHandlingPolicy("disable_non_proxied_udp")'));
console.log("security ok");
