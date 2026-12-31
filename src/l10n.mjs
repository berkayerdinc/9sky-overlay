// Items copied (Ctrl+C) in a non-English game client → the English text the item reader (item.mjs)
// understands. Tables: data/l10n/<code>.json (labels, item classes, names, mod texts). They ship with the
// installer and are not in the source repository; without them the app reads English copies only.
import fs from "node:fs";
import path from "node:path";

let DIR = null, INDEX = null;
const cache = new Map();
export const setDir = (d) => { DIR = d; };
const load = (f) => JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8"));
const index = () => { try { return (INDEX ??= load("index.json")); } catch { return (INDEX = { itemClass: {} }); } };
const data = (code) => { if (!cache.has(code)) cache.set(code, load(`${code}.json`)); return cache.get(code); };

export const LANG_NAMES = { tr: "Türkçe", de: "Deutsch", fr: "Français", es: "Español", pt: "Português", ru: "Русский", ja: "日本語", ko: "한국어", th: "ไทย", "zh-Hant": "繁體中文" };

/** Client log strings per game language (level-ups, whisper prefixes) for log.mjs and trades.mjs. */
export const logStrings = () => index().log ?? {};
export const charNames = () => index().chars ?? {};

/** The game language of a copied item: "en", a table code, "unknown" (an item we can't read) or null (not an item). */
export function detect(text) {
  const first = String(text).replace(/\r/g, "").split("\n").find((l) => l.trim()) ?? "";
  if (first.startsWith("Item Class:")) return "en";
  for (const [code, label] of Object.entries(index().itemClass)) if (first.startsWith(label)) return code;
  return /\n-{8}\n/.test(text) && /:\s/.test(first) ? "unknown" : null;
}

const plain = (s) => String(s).replace(/\[([^\]|]+)\|([^\]]+)\]/g, "$2").replace(/\[([^\]]+)\]/g, "$1");
const NUM = /[+-]?\d+(?:[.,]\d+)?/g;
const key = (s) => plain(s).replace(NUM, "#").replace(/[+-]#/g, "#").replace(/\s+/g, " ").trim();
const TAGS = new Set(["implicit", "rune", "enchant", "crafted", "fractured", "desecrated", "augmented"]);

/** A mod line → { out: English line, tag } or null when the table doesn't know it. */
function stat(d, line) {
  let body = line, tag = null;
  const m = line.match(/^(.*?)\s*\(([^()]+)\)$/);
  if (m && !d.stats[key(line)]) { body = m[1]; tag = m[2]; }
  // "… — Unscalable Value" ends a line in the detailed copy, in the game's language.
  if (!d.stats[key(body)] && body.includes(" — ")) body = body.replace(/ — [^—]+$/, "");
  const e = d.stats[key(body)];
  if (!e) return null;
  const [tpl, ord] = e, nums = plain(body).match(NUM) ?? [], val = {};
  ord.forEach((idx, j) => { if (idx >= 0) val[idx] = nums[j]; });
  const out = tpl.replace(/\{(\d+)(?::([^}]*))?\}/g, (_, i, spec) => {
    let v = String(val[i] ?? "0").replace(",", ".");
    if (spec?.includes("+")) { if (!/^[+-]/.test(v)) v = `+${v}`; } else v = v.replace(/^\+/, "");
    return v;
  });
  return { out, tag };
}

/** The detailed copy (what 1.0 writes on Ctrl+C) in any language: rolls lose their ranges, "{ … }" headers say their kind in English. */
const detailed = (text, words) => String(text).replace(/\r/g, "").split("\n").map((l) => {
  const h = l.trim().match(/^\{\s*(.+?)\s*\}$/);
  if (h) return `{ ${words.find(([w]) => h[1].includes(w))?.[1] ?? "Modifier"} }`;
  return l.replace(/(\d+(?:[.,]\d+)?)\(-?\d+(?:[.,]\d+)?(?:-\d+(?:[.,]\d+)?)?\)/g, "$1");
}).join("\n");

/** The English Ctrl+C text for an item copied in game language `code`. */
export function toEnglish(text, code) {
  const d = data(code);
  // Labels in the tables carry the game's markup ("[Physical|Physischer] Schaden"), the copy doesn't:
  // both sides plain, so "Physischer Schaden: 20-40" → "Physical Damage: 20-40".
  const H = (d.hPlain ??= Object.fromEntries(Object.entries(d.h).flatMap(([k, v]) => [[k, plain(v)], [plain(k), plain(v)]])));
  // The first line's label comes from the index: in Korean, Japanese, Thai and Chinese the same word is also the game's "item
  // classes", which won in the table, so no item of theirs was ever read (a Korean player, 30 Dec 2026).
  const cls = (index().itemClass[code] ?? "").replace(/[:：]\s*$/, "").trim(); if (cls) H[cls] = "Item Class";
  const modWords = Object.entries(H).filter(([, en]) => /^(Implicit|Unique|Prefix|Suffix|Rune|Augment|Fractured|Desecrated|Crafted|Corruption|Enchant)\w* Modifier$/.test(en)).sort((a, b) => b[0].length - a[0].length);
  text = detailed(text, modWords);
  const levelWords = Object.entries(H).filter(([, en]) => en === "Level").map(([loc]) => loc);
  const reqWords = Object.entries(H).filter(([, en]) => en.trim() === "Requires:").map(([loc]) => loc.trim());
  const blocks = String(text).replace(/\r/g, "").split(/\n-{4,}\n/).map((b) => b.split("\n"));
  const head = blocks[0];
  let rarity = "Normal";
  const out = [[]];
  const names = [];
  for (const raw of head) {
    const l = raw.trim(); if (!l) continue;
    const i = l.indexOf(": ");
    const label = i > 0 ? H[l.slice(0, i)] : null;
    if (label === "Item Class") out[0].push(`Item Class: ${d.classes[l.slice(i + 2)] ?? l.slice(i + 2)}`);
    else if (label === "Rarity") { rarity = H[l.slice(i + 2)] ?? l.slice(i + 2); out[0].push(`Rarity: ${rarity}`); }
    else names.push(l);
  }
  // Names: a unique's name and base, a rare's own name (kept) and base, a magic item's base inside its name.
  const base = (l) => d.names[l] ?? Object.keys(d.names).filter((k) => l.includes(k)).sort((a, b) => b.length - a.length).map((k) => d.names[k])[0] ?? l;
  if (/^Unique$/i.test(rarity)) out[0].push(...names.map((l) => d.names[l] ?? l));
  else if (/^Rare$/i.test(rarity)) out[0].push(names[0] ?? "", ...names.slice(1).map(base));
  else out[0].push(...names.map(base));
  // The rest: labels ("Gerektirir: Seviye 45" → "Requires: Level 45"), single words ("Bozulmuş"), mods.
  const modBlocks = [];
  for (const b of blocks.slice(1)) {
    const o = [];
    let mods = 0;
    for (const raw of b) {
      const l = raw.trim(); if (!l) continue;
      if (/^\{ .+ \}$/.test(l)) { o.push(l); continue; }
      if (H[l]) { o.push(H[l]); continue; }
      const s = stat(d, l);
      if (s) { mods++; const t = s.tag ? (H[s.tag] ?? s.tag).toLowerCase() : null; o.push({ line: s.out, tag: t && TAGS.has(t) ? t : s.tag ? "?" : null }); continue; }
      // The label with its own colon ("Gerektirdiği: ", "Prérequis : ", "装備条件：") is its own table entry.
      const i = l.indexOf(": "), req = reqWords.some((w) => l.startsWith(w));
      const label = req ? "Requires" : i > 0 ? H[l.slice(0, i)] : null;
      if (label === "Requires") {
        const lv = levelWords.map((w) => l.match(new RegExp(`${w}\\s*(\\d+)|(\\d+)\\s*${w}`))).find(Boolean);
        o.push(lv ? `Requires: Level ${lv[1] ?? lv[2]}` : "Requires:");
      } else if (label) o.push(`${label}: ${l.slice(i + 2).replace(/(\d),(\d)/g, "$1.$2")}`); // "Attacks per Second: 1,20" → 1.20
      else o.push(l);
    }
    out.push(o);
    if (mods) modBlocks.push(o);
  }
  // A tag we can't name: the first of two mod blocks holds the implicits.
  for (const o of modBlocks) for (const x of o) if (typeof x === "object" && x.tag === "?") x.tag = modBlocks.length > 1 && o === modBlocks[0] ? "implicit" : null;
  return out.map((b) => b.map((x) => (typeof x === "object" ? (x.tag ? `${x.line} (${x.tag})` : x.line) : x)).join("\n")).join("\n--------\n");
}
