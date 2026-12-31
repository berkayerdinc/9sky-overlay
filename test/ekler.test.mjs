// The jewels, flasks and charms of a build: read per stage, a jewel only when the stage holds its socket, and shown at the right level.
import assert from "node:assert/strict";
import { deflateSync } from "node:zlib";
import { fromPob } from "../src/importer.mjs";
import * as YOL from "../src/yol.mjs";

const SOK = "2491", UZAK = "11753"; // two jewel sockets of the tree
const item = (id, ...l) => `<Item id="${id}">${l.join("\n")}</Item>`;
const xml = `<?xml version="1.0"?><PathOfBuilding2><Build level="90" className="Duelist" ascendClassName="Master at Arms"/><Tree activeSpec="2">
<Spec title="Act 2" nodes="4"><Sockets><Socket nodeId="${SOK}" itemId="1"/></Sockets></Spec>
<Spec title="Endgame maps" nodes="4,${SOK}"><Sockets><Socket nodeId="${SOK}" itemId="1"/><Socket nodeId="${UZAK}" itemId="2"/></Sockets></Spec></Tree>
<Skills><SkillSet id="1" title="Act 2"/><SkillSet id="2" title="Endgame maps"/></Skills>
<Items>${item(1, "Rarity: UNIQUE", "Megalomaniac", "Diamond", "Limited to: 1", "Implicits: 2", "{enchant}Allocates High Alert", "{rune}Allocates Exploit", "If you're going to act like you're better", "Corrupted")}${item(2, "Rarity: RARE", "Dusk Curio", "Ruby", "Implicits: 0", "11% increased Damage with Swords")}
${item(3, "Rarity: MAGIC", "Full-bodied Ultimate Life Flask of the Plentiful", "Implicits: 0", "20% increased Charges")}${item(4, "Rarity: MAGIC", "Silver Charm", "Implicits: 0", "Used when you are affected by a Slow")}
<ItemSet id="1" title="Act 2"><Slot name="Flask 1" itemId="3"/></ItemSet><ItemSet id="2" title="Endgame maps"><Slot name="Flask 1" itemId="3"/><Slot name="Flask 2" itemId="3"/><Slot name="Charm 1" itemId="4"/></ItemSet></Items></PathOfBuilding2>`;
const { build: b } = await fromPob(deflateSync(Buffer.from(xml)).toString("base64").replace(/\+/g, "-").replace(/\//g, "_"));

const [a, e] = b.extras;
assert.equal(a.jewel.length, 0, "a socket the stage hasn't reached holds nothing yet");
assert.deepEqual(e.jewel.map((x) => x.name), ["Megalomaniac"], "the jewel in the socket the tree holds, not the other");
assert.deepEqual(e.jewel[0].mods, ["Allocates High Alert", "Allocates Exploit"], "what the enchants give, no flavour text");
assert.ok(e.jewel[0].at[0][0], "the big passive near the socket is named");
assert.equal(e.flask[0].base, "Ultimate Life Flask", "a magic flask's base is found in its name");
assert.equal(e.flask[0].n, 2, "two of the same are one row");
assert.equal(YOL.ekler(b, a.from).s, a);
assert.equal(YOL.ekler(b, 95).s, e);
assert.equal(YOL.ekler({ extras: [] }, 50).s, null);
const kapi = (l) => YOL.yhKonu(b, l, { level: l, pinned: {}, socketed: {} }, (s, p) => s.replace(/\{(\w+)\}/g, (_, k) => p?.[k] ?? "")).find((x) => x.key === "ek");
assert.equal(kapi(95).answer, "1 jewel, 2 flask");
console.log("jewels, flasks and charms");
