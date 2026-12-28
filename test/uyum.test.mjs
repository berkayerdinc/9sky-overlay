// The overlay against its own guides: every item a 9SKY guide wears, stage by stage, must not be refused by the card.
// 23 Dec 2026: 462 of 4,326 were (resistances read as damage types, "deals no Physical damage" for any build with one
// elemental skill, quarterstaves "not used", early gear held against endgame targets). Also a tester's Talisman and
// what the card says while the trade site makes us wait.
import assert from "node:assert";
import fs from "node:fs";
import zlib from "node:zlib";
const ROOT = new URL("../", import.meta.url), J = (f) => JSON.parse(fs.readFileSync(new URL(f, ROOT), "utf8"));
const I = await import("../src/item.mjs"), P = await import("../src/importer.mjs"), T = await import("../src/trade.mjs"), M = await import("../src/mods.mjs"), L = await import("../src/l10n.mjs");
I.setGemTags(J("data/gem-tags.json"), J("data/gems.json"));
const W = J("data/weapon-bases.json");
const baseIn = (s) => Object.keys(W).filter((b) => s.includes(b)).sort((a, b) => b.length - a.length)[0];
const SLOT = { Helmet: "Helmets", "Body Armour": "Body Armours", Gloves: "Gloves", Boots: "Boots", Belt: "Belts", Amulet: "Amulets", "Ring 1": "Rings", "Ring 2": "Rings" };
/** A PoB item → the text the game copies (planned ranges at their middle, weapon numbers worked out). */
function copyText(raw, slot) {
  const l = raw.split("\n").map((x) => x.trim()), rar = l[0].slice(8), named = /RARE|UNIQUE/.test(rar), base = named ? l[2] : l[1], wb = baseIn(base ?? ""), cls = SLOT[slot] ?? W[wb]?.[0];
  if (!cls) return null;
  const mods = l.slice(l.findIndex((x) => /^Implicits: /.test(x)) + 1).map((x) => x.replace(/\{[^}]*\}/g, "").replace(/\((-?[\d.]+)-(-?[\d.]+)\)/g, (_, a, b) => String(Math.round((+a + +b) / 2)))).filter((x) => x && !/^</.test(x));
  let props = "";
  if (!SLOT[slot] && W[wb].length > 3) {
    let [, lo, hi, aps] = W[wb], inc = 0, as = 0; const el = [];
    for (const x of mods) { let m; if ((m = x.match(/^Adds ([\d.]+) to ([\d.]+) (\w+) Damage$/i))) { if (/phys/i.test(m[3])) { lo += +m[1]; hi += +m[2]; } else el.push(`${m[3]} Damage: ${m[1]}-${m[2]}`); } if ((m = x.match(/^([\d.]+)% increased Physical Damage$/i))) inc += +m[1]; if ((m = x.match(/^([\d.]+)% increased Attack Speed$/i))) as += +m[1]; }
    const k = (1 + inc / 100) * (1 + Number(l.find((x) => /^Quality:/.test(x))?.match(/\d+/)?.[0] ?? 0) / 100);
    props = [`Physical Damage: ${Math.round(lo * k)}-${Math.round(hi * k)}`, ...el, `Attacks per Second: ${(aps * (1 + as / 100)).toFixed(2)}`].join("\n") + "\n--------\n";
  }
  return `Item Class: ${cls}\nRarity: ${rar[0] + rar.slice(1).toLowerCase()}\n${named ? `${l[1]}\n${base}` : base}\n--------\n${props}Item Level: 80\n--------\n${mods.join("\n")}`;
}
let guides = null;
try { guides = J("data/overlay-builds.json"); } catch { console.log("no guides in this copy: skipped"); }
if (guides) {
  let n = 0; const wrong = [], weak = [], bare = [];
  for (const x of guides) {
    const { build } = await P.fromPob(x.code, { id: x.slug, name: x.slug, guide: x.guide });
    const xml = zlib.inflateSync(Buffer.from(x.code.replace(/-/g, "+").replace(/_/g, "/"), "base64")).toString().replace(/&(apos|#39|#x27);/g, "'").replace(/&amp;/g, "&");
    const items = Object.fromEntries([...xml.matchAll(/<Item [^>]*?id="(\d+)"[^>]*>([\s\S]*?)<\/Item>/g)].map((m) => [m[1], m[2].trim()]));
    [...xml.matchAll(/<ItemSet ([^>]*)>([\s\S]*?)<\/ItemSet>/g)].forEach((s, i) => {
      // A PoB may list its item sets out of order: matched by title, as the importer does.
      const key = (t) => String(t ?? "").replace(/&#x27;|&apos;/g, "'").toLocaleLowerCase("tr").replace(/[^\p{L}\p{N}]+/gu, "");
      const st = x.guide?.stages?.find((g) => key(g.name) === key(s[1].match(/title="([^"]*)"/)?.[1])) ?? x.guide?.stages?.[i], lvl = st?.to && st.to < 100 ? st.to : st?.from ?? 90;
      for (const m of s[2].matchAll(/<Slot ([^>]*?)\/?>/g)) {
        const slot = m[1].match(/name="([^"]*)"/)?.[1] ?? "", raw = items[m[1].match(/itemId="(\d+)"/)?.[1]];
        if (!raw || /Flask|Charm|Socket|Jewel/i.test(slot)) continue;
        const text = copyText(raw, slot); if (!text) continue;
        const v = I.judge(I.parseItem(text), build, lvl, {}, "en"); n++;
        for (const l of v.lines) if (/^✗|don't use this weapon|uses no bow/.test(l)) wrong.push(`${x.slug} ${slot}: ${l}`);
        if (v.tone === "skip") weak.push(`${x.slug} ${slot}: ${v.title}`);
      }
    });
    for (const s of build.slots) if (/^(weapon|offhand)/.test(s.slot)) for (const st of s.stages) if (st.want.some((w) => w.stat === "dps" && !(w.target > 0))) bare.push(x.slug);
  }
  console.log(`${n} guide items: ${wrong.length} wrongly refused, ${weak.length} called weak`);
  assert.equal(wrong.length, 0, wrong.slice(0, 10).join("\n"));
  assert.ok(weak.length <= n * 0.005, weak.join("\n"));
  assert.equal(bare.length, 0);
}

const talisman = `Item Class: Talismans\nRarity: Rare\nAncestral Order\nAlpha Talisman\n--------\nQuality: +20% (augmented)\nPhysical Damage: 406-619 (augmented)\nFire Damage: 64-81 (augmented)\nCritical Hit Chance: 9.00%\nAttacks per Second: 1.25\n--------\nRequires: Level 75, 63 (augmented) Str, 46 (augmented) Int\n--------\nItem Level: 79\n--------\n36% increased Physical Damage (rune)\n--------\n+14% to Block chance (implicit)\n--------\n146% increased Physical Damage\nAdds 49 to 76 Physical Damage\nAdds 64 to 81 Fire Damage\n35% reduced Attribute Requirements\n+29 to Intelligence\n15% increased Cost Efficiency of Attacks`;
const g = guides?.find((x) => x.slug === "infernal-bear-shaman-druid");
if (g) {
  const { build } = await P.fromPob(g.code, { id: g.slug, name: g.slug, guide: g.guide }), v = I.judge(I.parseItem(talisman), build, 78, {}, "tr");
  assert.ok(v.lines.some((l) => /^✓ DPS: 73\d \(hedef (4[5-9]\d|5\d\d)\)/.test(l)), v.lines.join("\n")); // the guide's text: at least 500
  assert.ok(!v.lines.some((l) => /yapmıyor/.test(l)) && v.tone === "take", v.title);
  // The same base at 194 DPS is not "useful" beside it, even with skill levels.
  const low = I.judge(I.parseItem(talisman.replace("406-619", "90-138").replace("\nFire Damage: 64-81 (augmented)", "").replace("+29 to Intelligence", "+4 to Level of all Attack Skills")), build, 78, {}, "tr");
  assert.ok(low.tone === "skip" && low.score < v.score && low.lines.some((l) => /^✗ DPS: 143/.test(l)), low.lines.join("\n"));
}
// Two players, 23 Dec 2026: every wearable item can be saved as worn, target or not.
const boots = I.parseItem("Item Class: Boots\nRarity: Rare\nPhoenix Urge\nSecured Leggings\n--------\nItem Level: 54\n--------\n15% increased Movement Speed\n+30 to maximum Life"), sceptre = I.parseItem("Item Class: Sceptres\nRarity: Rare\nEagle Spell\nStoic Sceptre\n--------\nItem Level: 40\n--------\n19% increased Spirit");
const shieldBuild = { gems: [{ skill: "Unearth", from: 1, to: 100 }], slots: [{ slot: "weapon", label: "Silah", classes: ["Wands"], stages: [] }, { slot: "offhand", label: "Sol el", classes: ["Shields"], stages: [{ from: 1, to: 100, want: [{ stat: "res", target: 14, weight: 2 }], good: 1.4, ok: 0.7 }] }] };
assert.equal(I.judge(boots, shieldBuild, 40, {}, "en").slot, "boots");
assert.equal(I.judge(sceptre, shieldBuild, 40, {}, "en").slot, "offhand");
assert.equal(I.judge(sceptre, shieldBuild, 40, { weapon: { name: "x", itemClass: "Wands" } }, "en").slot, "offhand");
assert.equal(I.judge(I.parseItem("Item Class: Currency\nRarity: Currency\nDivine Orb\n--------\nStack Size: 1/10"), shieldBuild, 40, {}, "en").slot, undefined);
// Bear build with only Fire-tagged and plain attacks, no target set: its weapon's Physical Damage still counts.
const bare = { gems: [{ skill: "Walking Calamity", from: 1, to: 100 }, { skill: "Fury of the Mountain", from: 1, to: 100 }] };
assert.ok(I.judge(I.parseItem(talisman), bare, 78, {}, "en").lines.every((l) => !l.startsWith("✗")));
// A caster gets no Physical Damage from a wand, and "to fire" is not Fire.
assert.equal(M.hitLine("Adds 5 to 9 Physical Damage", { tags: new Set(["Spell"]) }, "Spears"), false);
assert.ok(!/\bfire\b/.test(M.noVerbFire("50% chance to fire an additional projectile")) && /\bfire\b/.test(M.noVerbFire("adds 5 to 9 fire damage")));

// "Gerektirdiği: Seviye 75, …" and every other language: the level is read, the line is not taken for a mod.
try { fs.accessSync(new URL("data/l10n/tr.json", ROOT)); L.setDir(new URL("data/l10n", ROOT).pathname); } catch { L.setDir(null); }
for (const c of ["tr", "de", "fr", "es", "pt", "ru", "ja", "ko", "th", "zh-Hant"]) {
  let d; try { d = J(`data/l10n/${c}.json`); } catch { continue; }
  const find = (en) => Object.entries(d.h).find(([, v]) => v === en)?.[0], req = find("Requires: "), lv = find("Level");
  const out = L.toEnglish(`${Object.keys(d.classes)[0]}\n--------\n${req}${lv} 75, 63 X\n--------\nfoo`, c);
  assert.match(out, /Requires: Level 75/, `${c}: ${out}`);
}

// The trade site's limit: how much is left, and what the card says while it waits.
const cache = J("test/fixtures/trade-cache.json"); T.setLang("en"); M.setModData({ tiers: J("data/mod-tiers.json"), uniques: J("data/unique-rolls.json"), bases: J("data/unique-bases.json"), guides: [] });
let asked = 0; T.setFetcher(async () => { asked++; throw new Error("offline"); }); await T.init((k) => cache[k] ?? null, () => {});
const heads = (o) => ({ status: 200, headers: new Headers(o) });
T._rate.sent = []; assert.equal(T.room(), 1); // the lists above were requests too
T._rate.learn("search", heads({ "x-rate-limit-ip": "30:300:600", "x-rate-limit-ip-state": "4:300:0" }));
assert.ok(T.room() > 0.7 && T.room() < 0.9, String(T.room()));
const junk = I.parseItem("Item Class: Belts\nRarity: Rare\nDire Clasp\nHeavy Belt\n--------\nItem Level: 80\n--------\n+12 to maximum Life\n+7% to Fire Resistance");
asked = 0; await T.price(junk).catch(() => {}); assert.equal(asked, 1, "a weak rare is searched too, however little is left");
const look = T.quickLook(junk), strong = T.quickLook(I.parseItem("Item Class: Amulets\nRarity: Rare\nGrim Locket\nBloodstone Amulet\n--------\nItem Level: 81\n--------\n+3 to Level of all Melee Skills\n+20 to Strength"));
assert.ok(look.weak && !strong.weak && /Melee/.test(strong.strong[0]), JSON.stringify([look, strong]));
assert.deepEqual(T.quickLook(I.parseItem(talisman)), { weak: false, strong: ["731 DPS"] });
assert.match(I.guidance(junk, { tone: "skip" }, { error: "x", look: strong }, [], "tr").join(" "), /sakla.*Melee/);
T._rate.learn("search", { status: 429, headers: new Headers({ "retry-after": "345" }) });
assert.equal(T.room(), 0);
await assert.rejects(T.price(I.parseItem(talisman)), (e) => e.retryAt > Date.now() + 340e3);
console.log("uyum ok");
