// Loot filter tests: node src/features/filter/test.mjs [folder with .filter files, e.g. NeverSink's PoE2 release]
// Round-trip (parse + write, no edits = same bytes), parser warnings, matching, edits, audit moves.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { parseItem } from "../../item.mjs";
import * as F from "./core.mjs";

let fails = 0, passes = 0;
const ok = (cond, msg) => { if (cond) passes++; else { fails++; console.log("FAIL", msg); } };

/* ---------- a small hand-written filter (CRLF, tabs, comments, Continue, no final line end) ---------- */
const HAND = [
  "# 9SKY test filter",
  "Hide # hide low wisdom",
  "\tBaseType == \"Scroll of Wisdom\"",
  "\tAreaLevel >= 60",
  "",
  "Show # all currency gets a border, then continues",
  "\tClass \"Currency\"",
  "\tSetBorderColor 200 200 200",
  "\tContinue",
  "",
  "Show # $type->currency $tier->a",
  "\tClass == \"Stackable Currency\"",
  "\tBaseType == \"Divine Orb\" \"Exalted Orb\"",
  "\tSetFontSize 45",
  "\tSetTextColor 255 0 0 255 # red",
  "\tPlayAlertSound 1 300",
  "\tMinimapIcon 0 Red Star",
  "",
  "Show # $type->currency $tier->b",
  "\tClass == \"Stackable Currency\"",
  "\tBaseType == \"Chaos Orb\" \"Orb of Alchemy\" \"Regal Orb\"",
  "\tSetFontSize 40",
  "",
  "Show # $type->currency $tier->c",
  "\tClass == \"Stackable Currency\"",
  "\tBaseType == \"Orb of Transmutation\" \"Orb of Augmentation\" \"Scroll of Wisdom\"",
  "\tSetFontSize 35",
  "",
  "Show",
  "\tRarity >= Rare",
  "\tItemLevel >= 80",
  "\tClass \"Rings\" \"Amulets\"",
  "\tPlayEffect Yellow",
  "",
  "Hide",
  "\tRarity Normal Magic",
  "\tAreaLevel >= 65",
  "\tClass \"Rings\"",
  "",
  "Show",
  "\tHasExplicitMod >=1 \"Hellion's\"",
  "\tSetTextColor 0 255 0",
  "",
  "Show # catch-all",
  "\tSetFontSize 30",
].join("\r\n");

const items = {
  chaos: "Item Class: Stackable Currency\nRarity: Currency\nChaos Orb\n--------\nStack Size: 7/20\n--------\nRemoves a random modifier and augments a Rare item with a new random modifier",
  divine: "Item Class: Stackable Currency\nRarity: Currency\nDivine Orb\n--------\nStack Size: 1/20",
  wisdom: "Item Class: Stackable Currency\nRarity: Currency\nScroll of Wisdom\n--------\nStack Size: 3/40",
  ring: "Item Class: Rings\nRarity: Rare\nDoom Loop\nRuby Ring\n--------\nItem Level: 82\n--------\n+25% to Fire Resistance (implicit)\n--------\n+40 to maximum Life",
  magicRing: "Item Class: Rings\nRarity: Magic\nGlowing Ruby Ring of the Whelpling\n--------\nItem Level: 70\n--------\n+25% to Fire Resistance (implicit)\n--------\n+5 to maximum Life",
  wand: "Item Class: Wands\nRarity: Rare\nWrath Bane\nWithered Wand\n--------\nItem Level: 24\n--------\n+27 to maximum Mana",
  waystone: "Item Class: Waystones\nRarity: Normal\nWaystone (Tier 15)\n--------\nWaystone Tier: 15\n--------\nItem Level: 79",
};
const facts = (k, o = {}) => { const it = parseItem(items[k]); it.rawText = items[k]; return F.itemFacts(it, o); };

{
  const buf = Buffer.from(HAND, "utf8");
  const { text } = F.decode(buf);
  const p = F.parse(text);
  ok(F.encode(F.joinLines(p.lines)).equals(buf), "hand: round-trip bytes");
  ok(p.blocks.length === 9, `hand: 9 blocks (got ${p.blocks.length})`);
  ok(p.warnings.length === 0, `hand: no warnings ${JSON.stringify(p.warnings)}`);
  ok(p.eol === "\r\n", "hand: CRLF detected");
  // Chaos Orb: Continue block (border) then tier b.
  let m = F.match(p, facts("chaos", { areaLevel: 70 }));
  ok(m.decider?.b.line === 18, `chaos → tier b (line ${m.decider?.b.line + 1})`);
  ok(m.chain.length === 2 && m.chain[0].b.cont, "chaos: Continue block in the chain");
  ok(m.look.SetBorderColor?.join(" ") === "200 200 200" && m.look.SetFontSize?.[0] === "40", "chaos: merged look");
  // Wisdom at area 70 → hidden by block 1; at area 10 → tier c.
  m = F.match(p, facts("wisdom", { areaLevel: 70 }));
  ok(m.decider?.b.line === 1 && !m.shown, "wisdom@70 hidden");
  m = F.match(p, facts("wisdom", { areaLevel: 10 }));
  ok(m.decider?.b.line === 23 && m.shown, "wisdom@10 → tier c");
  ok(m.next.some((x) => x.b.comment === "# catch-all"), "wisdom: catch-all listed as next");
  // Rare ilvl82 ring → PlayEffect block; magic ring at area 70 → Hide; Class without == is a substring.
  m = F.match(p, facts("ring", { areaLevel: 82 }));
  ok(m.decider?.b.line === 28, `rare ring → line 29 (got ${m.decider?.b.line + 1})`);
  m = F.match(p, facts("magicRing", { areaLevel: 70 }));
  ok(m.decider?.b.line === 34 && !m.shown, "magic ring hidden");
  // Magic base from affixed name, using the bases the filter knows.
  ok(F.itemFacts(Object.assign(parseItem(items.magicRing), { rawText: items.magicRing }), { known: new Set(["Ruby Ring", "Ring"]) }).BaseType === "Ruby Ring", "magic base resolved");
  // Rare wand: HasExplicitMod unknown on a normal copy → "maybe", catch-all decides.
  m = F.match(p, facts("wand", { areaLevel: 24 }));
  ok(m.maybe.length === 1 && m.decider?.b.comment === "# catch-all", "wand: HasExplicitMod is unknown → maybe");
  // Edits: font size change touches one line; new action appended with block indentation + CRLF.
  let t2 = F.setAction(F.parse(text), 18, "SetFontSize", [44]);
  ok(t2 === text.replace("\tSetFontSize 40", "\tSetFontSize 44"), "edit: one line changed");
  t2 = F.setAction(F.parse(text), 18, "PlayEffect", ["Blue", "Temp"]);
  ok(t2.includes("\tSetFontSize 40\r\n\tPlayEffect Blue Temp\r\n"), "edit: action appended");
  t2 = F.setAction(F.parse(text), 10, "SetTextColor", [1, 2, 3, 255]);
  ok(t2.includes("\tSetTextColor 1 2 3 255 # red\r\n"), "edit: trailing comment kept");
  t2 = F.setAction(F.parse(text), 10, "PlayAlertSound", null);
  ok(!t2.includes("PlayAlertSound") && t2.split("\r\n").length === text.split("\r\n").length - 1, "edit: action removed");
  t2 = F.setAction(F.parse(text), 43, "PlayEffect", ["Red"]);
  ok(t2.endsWith("\tSetFontSize 30\r\n\tPlayEffect Red"), "edit: append at EOF without final newline");
  t2 = F.setKind(F.parse(text), 18, "Hide");
  ok(t2 === text.replace("Show # $type->currency $tier->b", "Hide # $type->currency $tier->b"), "edit: Show→Hide header only");
  // Own rule above the matched block → it decides now.
  const r = F.addRuleAbove(F.parse(text), 18, facts("chaos"));
  m = F.match(F.parse(r.text), facts("chaos", { areaLevel: 70 }));
  ok(m.decider?.b.line === 18 && m.decider.b.comment?.includes("9SKY: Chaos Orb"), "own rule decides");
  // Economy audit: Chaos Orb priced like tier a → move up; emptied tier is commented out.
  const prices = new Map([["divine orb", 1], ["exalted orb", 0.8], ["chaos orb", 0.9], ["orb of alchemy", 0.01], ["regal orb", 0.01], ["orb of transmutation", 0.0005], ["orb of augmentation", 0.0008], ["scroll of wisdom", 0.0002]]);
  const sug = F.audit(p, prices);
  ok(sug.length === 1 && sug[0].name === "Chaos Orb" && sug[0].to.tier === "a", `audit: Chaos Orb → a ${JSON.stringify(sug.map((s) => [s.name, s.from.tier, s.to.tier]))}`);
  const t3 = F.applyMoves(text, sug);
  ok(t3.includes('BaseType == "Chaos Orb" "Divine Orb" "Exalted Orb"') && t3.includes('BaseType == "Orb of Alchemy" "Regal Orb"'), "audit: moved");
  ok(F.match(F.parse(t3), facts("chaos", { areaLevel: 70 })).decider.b.comment.includes("$tier->a"), "audit: chaos now tier a");
  ok(F.joinLines(F.parse(t3).lines) === t3, "audit: still round-trips");
}

/* ---------- real filters ---------- */
const dir = process.argv[2];
if (dir) {
  const files = [];
  const walk = (d) => { for (const n of readdirSync(d)) { const f = join(d, n); if (statSync(f).isDirectory()) walk(f); else if (/\.(filter|ruthlessfilter)$/.test(n)) files.push(f); } };
  walk(dir);
  let totalBlocks = 0, totalWarn = 0, ms = 0;
  for (const f of files) {
    const buf = readFileSync(f);
    const t0 = performance.now();
    const { text, enc } = F.decode(buf);
    const p = F.parse(text);
    ms = Math.max(ms, performance.now() - t0);
    ok(F.encode(F.joinLines(p.lines), enc).equals(buf), `round-trip ${f}`);
    totalBlocks += p.blocks.length; totalWarn += p.warnings.length;
    if (p.warnings.length) console.log(f, p.warnings.slice(0, 5));
  }
  console.log(`${files.length} filters, ${totalBlocks} blocks, ${totalWarn} warnings, slowest parse ${ms.toFixed(1)} ms`);
  ok(files.length > 0 && totalWarn === 0, "real filters parse without warnings");
  // Matching on NeverSink REGULAR.
  const reg = files.find((f) => /1-REGULAR\.filter$/.test(f) && !/STYLE/.test(f));
  if (reg) {
    const p = F.parse(F.decode(readFileSync(reg)).text);
    const known = new Set(p.blocks.flatMap((b) => b.conds.filter((c) => c.key === "BaseType").flatMap((c) => c.vals)));
    const show = (k, area) => { const m = F.match(p, facts(k, { areaLevel: area, known })); return { line: m.decider?.b.line + 1, kind: m.decider?.b.kind, comment: m.decider?.b.comment, chain: m.chain.length, maybe: m.maybe.length, next: m.next.map((x) => x.b.line + 1) }; };
    for (const [k, a] of [["chaos", 70], ["divine", 70], ["wisdom", 70], ["wisdom", 5], ["ring", 82], ["magicRing", 70], ["wand", 24], ["waystone", 79]]) console.log(`  ${k}@${a}:`, JSON.stringify(show(k, a)));
    ok(/\$type->currency \$tier->b/.test(show("chaos", 70).comment), "NeverSink: Chaos Orb → currency tier b");
    ok(/\$type->currency \$tier->s/.test(show("divine", 70).comment), "NeverSink: Divine Orb → currency tier s");
    ok(show("waystone", 79).kind === "Show", "NeverSink: T15 waystone shown");
    const g = F.tierGroups(p);
    console.log("  tier groups:", g.length, g.slice(0, 6).map((x) => `${x.type}(${x.tiers.map((t) => t.tier).join(",")})`).join(" "));
    // An edit + an unchanged write elsewhere: only the edited line differs.
    const text = F.joinLines(p.lines);
    const cb = p.blocks.find((b) => /\$type->currency \$tier->b/.test(b.comment ?? ""));
    const t2 = F.setAction(F.parse(text), cb.line, "SetFontSize", [41]);
    const a = text.split("\n"), b = t2.split("\n");
    ok(a.length === b.length && a.filter((x, i) => x !== b[i]).length === 1, "NeverSink: edit changes exactly one line");
  }
}
console.log(`\n${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
