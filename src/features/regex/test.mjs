// Checks for the regex tool: node src/features/regex/test.mjs
// Every generated string must match items that carry the picked mods, must not match items that carry
// any other mod of the set, and must stay within the game's limit. Items are built from the same
// templates the game prints (numbers filled in), plus their header and property lines.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const G = require("./gen.js");
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../../..");
const D = JSON.parse(fs.readFileSync(path.join(ROOT, "data/regex.json"), "utf8"));
let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) pass++; else { fail++; if (fail <= 40) console.log("FAIL", msg); } };

// Deterministic random.
let seed = 7;
const rnd = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
const pick = (arr, k) => { const a = [...arr], out = []; while (out.length < k && a.length) out.push(a.splice(rnd(a.length), 1)[0]); return out; };
const fill = (l) => l.replace(/#\.#/g, () => `0.${1 + rnd(9)}`).replace(/#/g, () => String(1 + rnd(150)));
const lines = (m, lang) => (lang === "en" ? [...m.en, ...m.all] : [...m.tr, ...m.trAll]);
const item = (head, mods, lang) => [...head, ...mods.flatMap((m) => lines(m, lang))].map(fill).join("\n");

// atLeast: every number 0..2000 against every threshold.
for (const [n, max] of [[2], [5, 16], [13, 16], [16, 16], [10], [50], [55], [99], [100], [101], [120], [199], [250], [999], [75, 100], [82, 100]]) {
  const r = G.atLeast(n, max), re = new RegExp(`^: \\+${r}`);
  let bad = 0;
  for (let v = 0; v <= Math.min(max ?? 2000, 2000); v++) if (re.test(`: +${v}%`) !== v >= n) bad++;
  ok(!bad, `atLeast(${n}, ${max}) = ${r}: ${bad} wrong`);
}

for (const lang of ["en", "tr"]) {
  for (const mode of ["waystone", "flask", "item"]) {
    const classes = mode === "item" ? D.item.classes.map((c) => c.en) : [null];
    for (const cls of classes) {
      const S = G.set(D, mode, lang, cls);
      // Header lines in the game language: item class, "Rarity: Rare", a made-up rare name, item level.
      const ex = mode === "item" ? D.item.classes.find((c) => c.en === cls).extra : D[mode].extra, X = ex[lang];
      const head = [X[0], X[3], "Xyzzy Qwv", X[5].replace("#", "80")];
      const mods = S.list;
      // Per mod: its own token alone matches it and no other mod of the set (unless the generator warned).
      mods.forEach((m, i) => {
        const r = G.build(D, mode, { want: [G.keyOf(m)], cls }, lang);
        ok(r.str && G.matches(r.str, item(head, [m], lang)), `${lang} ${mode} ${cls ?? ""} want "${m.en[0]}" → ${r.str} misses its own mod`);
        if (!r.warn.length) for (const o of mods) if (o !== m) ok(!G.matches(r.str, item(head, [o], lang)), `${lang} ${mode} ${cls ?? ""} want "${m.en[0]}" → ${r.str} also hits "${o.en[0]}"`);
      });
      // Random selections: avoid A, want B.
      for (let t = 0; t < (mode === "item" ? 6 : 40); t++) {
        const avoid = pick(mods, 1 + rnd(mode === "waystone" ? 12 : 4)), rest = mods.filter((m) => !avoid.includes(m)), want = pick(rest, rnd(4));
        const all = mode !== "flask" && rnd(3) === 0;
        const sel = mode === "flask" ? { want: [...avoid, ...want].map(G.keyOf), both: rnd(2) === 0 } : { avoid: avoid.map(G.keyOf), want: want.map(G.keyOf), all, cls };
        const r = G.build(D, mode, sel, lang);
        ok(!r.over, `${lang} ${mode} over the limit: ${r.length}`);
        if (r.warn.length) continue; // overlap the player was warned about
        if (mode === "flask") {
          const picked = [...avoid, ...want], pre = picked.filter((m) => m.side === "prefix"), suf = picked.filter((m) => m.side !== "prefix");
          for (const m of mods) {
            const shouldAlone = picked.includes(m) && (!sel.both || !pre.length || !suf.length);
            ok(G.matches(r.str, item(head, [m], lang)) === shouldAlone, `${lang} flask ${r.str} on "${m.en[0]}" (picked ${picked.includes(m)}, both ${sel.both})`);
          }
          if (sel.both && pre.length && suf.length) ok(G.matches(r.str, item(head, [pre[0], suf[0]], lang)), `${lang} flask both ${r.str} misses prefix+suffix`);
          continue;
        }
        for (const m of avoid) ok(!G.matches(r.str, item(head, want.length ? [m, ...want] : [m], lang)), `${lang} ${mode} ${r.str} should hide an item with avoided "${m.en[0]}"`);
        const free = rest.filter((m) => !want.includes(m));
        if (want.length) {
          const got = all ? want : [want[0]];
          ok(G.matches(r.str, item(head, got, lang)), `${lang} ${mode} ${r.str} misses an item with wanted ${got.map((m) => `"${m.en[0]}"`).join(", ")}`);
          if (free.length) ok(!G.matches(r.str, item(head, [free[0]], lang)), `${lang} ${mode} ${r.str} hits an item without wanted mods ("${free[0].en[0]}")`);
          if (all && want.length > 1) ok(!G.matches(r.str, item(head, [want[0]], lang)), `${lang} ${mode} "all" ${r.str} hits an item with only one wanted mod`);
        } else if (free.length) ok(G.matches(r.str, item(head, [free[0]], lang)), `${lang} ${mode} ${r.str} hides an item without avoided mods ("${free[0].en[0]}")`);
      }
    }
  }
  // Numbers on waystones: tier / drop chance / pack size thresholds on the property lines.
  const N = Object.fromEntries(D.waystone.num.map((n) => [n.id, n]));
  const prop = (id, v) => (lang === "en" ? `${N[id].en}: ${id === "tier" ? v : `+${v}%`}` : `${N[id].tr}: ${id === "tier" ? v : `+%${v}`}`);
  for (let t = 0; t < 200; t++) {
    const want = { tier: 1 + rnd(16), drop: rnd(300), pack: rnd(60) }, have = { tier: 1 + rnd(16), drop: rnd(400), pack: rnd(80) };
    const r = G.build(D, "waystone", { num: want }, lang);
    const text = ["Item Class: Waystones", "Rarity: Rare", "Waystone (Tier 1)", prop("tier", have.tier), prop("drop", have.drop), prop("pack", have.pack), "Item Rarity: +10%", "Item Level: 79"].join("\n");
    const should = have.tier >= want.tier && have.drop >= want.drop && have.pack >= want.pack;
    ok(G.matches(r.str, text) === should, `${lang} waystone numbers ${r.str} on ${JSON.stringify(have)} (want ${JSON.stringify(want)})`);
  }
  // Item level on flasks.
  const il = D.flask.num[0];
  for (const [want, have] of [[81, 80], [81, 81], [81, 83], [75, 9], [82, 100]]) {
    const r = G.build(D, "flask", { num: { ilvl: want } }, lang);
    ok(G.matches(r.str, `Rarity: Magic\n${lang === "en" ? il.en : il.tr}: ${have}`) === have >= want, `${lang} flask ilvl ${r.str} on ${have}`);
  }
}
// The worst case still fits or is flagged: every waystone mod avoided.
for (const lang of ["en", "tr"]) {
  const S = G.set(D, "waystone", lang);
  const r = G.build(D, "waystone", { avoid: S.list.map(G.keyOf), num: { tier: 15, drop: 150, rarity: 50, pack: 30 } }, lang);
  console.log(`${lang}: every waystone mod avoided + 4 numbers = ${r.length} chars${r.over ? " (over, flagged)" : ""}`);
  ok(r.over === r.length > D.limit, "over flag");
}
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
