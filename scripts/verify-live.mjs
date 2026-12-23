// Is what players download still ours? Reads the live latest.yml, checks its signature, downloads the installer
// it names and compares it byte for byte with the signed hash. Exit 1 when anything is off.
// usage: npm run verify-live
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const yaml = require("js-yaml");
const { untrusted } = require("../src/security.js");
const BASE = "https://ninthskygames.com/downloads/overlay/";
const get = async (f) => { const r = await fetch(`${BASE}${f}`, { cache: "no-store" }); if (!r.ok) throw new Error(`${f}: ${r.status}`); return r; };
const info = yaml.load(await (await get("latest.yml")).text());
const why = untrusted(info, undefined, "win32");
if (why) { console.error(`NOT OURS: latest.yml ${info?.version}: ${why}`); process.exit(1); }
const buf = Buffer.from(await (await get(encodeURIComponent(info.files[0].url))).arrayBuffer());
if (buf.length !== info.files[0].size || createHash("sha512").update(buf).digest("base64") !== info.files[0].sha512) { console.error(`NOT OURS: ${info.files[0].url} differs from the signed file`); process.exit(1); }
console.log(`live ${info.version}: signature and installer are ours`);
