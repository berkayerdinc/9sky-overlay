// Own-character detection on made-up Client.txt logs (party, banked points, new characters). node test/chars.test.mjs
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
const { characters } = await import("../src/log.mjs");
const SP = fs.mkdtempSync(path.join(os.tmpdir(), "sky-chars-"));
const EXPECT = { "party-simultaneous": "", "party-banked-after-friend": "", "solo-then-party": "Me", "new-char": "Fresh", "friend-levels-we-bank": "Me", "solo-late-allocator": "Me", "friend-new-one-alloc": "Me", "own-new-char-old-log": "Neu,Old", "audit-friend-trap": "Me", "duo-with-join": "Me" };
let fail = 0;
let t = Date.parse("2026-12-16T10:00:00");
const ts = () => { const d = new Date(t); const p = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}/${p(d.getMonth()+1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())} 123 abc [INFO Client 1]`; };
const lv = (n, c, l) => `${ts()} : ${n} (${c}) is now level ${l}`;
const al = () => `${ts()} Successfully allocated passive skill id: x, name: y`;
function run(name, build) { const L = []; build(L, (s) => { t += s * 1000; }); fs.writeFileSync(`${SP}/c-${name}.txt`, L.join("\n") + "\n"); return characters(`${SP}/c-${name}.txt`).then((r) => { const got = r.map((x) => x.name).sort().join(","), want = EXPECT[name].split(",").filter(Boolean).sort().join(","); if (got !== want) fail++; console.log(got === want ? "ok  " : "FAIL", name.padEnd(28), got || "(none)", got === want ? "" : `(want ${want || "none"})`); }); }
// 1. Party, same XP: we and the friend level within seconds, we allocate right away (sometimes after friend's line).
await run("party-simultaneous", (L, w) => { for (let i = 2; i < 40; i++) { w(200); const meFirst = i % 2; if (meFirst) { L.push(lv("Me", "Ranger", i)); w(3); L.push(lv("Friend", "Warrior", i)); } else { L.push(lv("Friend", "Warrior", i)); w(3); L.push(lv("Me", "Ranger", i)); } w(10); L.push(al()); } });
// 2. Party, we bank points and spend them right after the friend's level-ups.
await run("party-banked-after-friend", (L, w) => { for (let i = 2; i < 30; i++) { w(200); L.push(lv("Me", "Ranger", i)); w(100); L.push(lv("Friend", "Warrior", i)); w(20); L.push(al()); } });
// 3. Solo then party: solo history makes Me ours, Friend never.
await run("solo-then-party", (L, w) => { for (let i = 2; i < 10; i++) { w(300); L.push(lv("Me", "Ranger", i)); w(15); L.push(al()); } for (let i = 10; i < 40; i++) { w(200); L.push(lv("Friend", "Warrior", i)); w(2); L.push(lv("Me", "Ranger", i)); w(10); L.push(al()); } });
// 4. New character, one level-up, one allocation.
await run("new-char", (L, w) => { w(10); L.push(lv("Fresh", "Witch", 2)); w(30); L.push(al()); });
// 5. Friend levels alone a lot while we bank; we spend some later (>2 min after nothing).
await run("friend-levels-we-bank", (L, w) => { for (let i = 2; i < 30; i++) { w(200); L.push(lv("Friend", "Warrior", i)); if (i % 10 === 0) { w(30); L.push(al()); } } for (let i = 5; i < 12; i++) { w(300); L.push(lv("Me", "Ranger", i)); w(20); L.push(al()); } });
// 6. We play solo but allocate late (3+ min after level-up) mostly.
await run("solo-late-allocator", (L, w) => { for (let i = 2; i < 40; i++) { w(100); L.push(lv("Me", "Ranger", i)); w(i % 3 ? 400 : 30); L.push(al()); } });
// 7. Friend's new character levels once alone, we spend a banked point right after (the tester's trap).
await run("friend-new-one-alloc", (L, w) => { for (let i = 20; i < 25; i++) { w(300); L.push(lv("Me", "Ranger", i)); w(20); L.push(al()); } w(500); L.push(lv("Friend", "Warrior", 2)); w(20); L.push(al()); });
// 8. Our new character in an old log: two level-ups with allocations.
await run("own-new-char-old-log", (L, w) => { for (let i = 20; i < 25; i++) { w(300); L.push(lv("Old", "Ranger", i)); w(20); L.push(al()); } w(500); L.push(lv("Neu", "Witch", 2)); w(20); L.push(al()); w(200); L.push(lv("Neu", "Witch", 3)); w(20); L.push(al()); });
// 9. Audit trap: solo 6 levels, then the friend levels alone 8 times (no join line), 2 banked spends right after his.
await run("audit-friend-trap", (L, w) => { for (let i = 2; i < 8; i++) { w(300); L.push(lv("Me", "Ranger", i)); w(15); L.push(al()); } for (let i = 2; i < 10; i++) { w(300); L.push(lv("Friend", "Warrior", i)); if (i % 4 === 0) { w(30); L.push(al()); } } });
// 10. Duo levelling together, the friend joined our area once.
await run("duo-with-join", (L, w) => { L.push(`${"2026/12/16 09:59:00 1 a [INFO Client 1]"} : Friend has joined the area.`); for (let i = 2; i < 20; i++) { w(200); L.push(lv("Me", "Ranger", i)); w(5); L.push(lv("Friend", "Warrior", i)); w(10); L.push(al()); } });

if (fail) { console.error(`${fail} failed`); process.exit(1); }
