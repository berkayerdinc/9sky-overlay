// Loot filter core (pure, no Electron): PoE2 1.0 `.filter` text → blocks, an item → the block that
// decides it, edits that touch only the lines they change, and the economy audit's tier moves.
// Syntax: GGG's "About Item Filters" page (pathofexile.com/item-filter/about) + NeverSink's PoE2 filter.
// The text is kept as lines with their own line ends, so writing back with no edits gives the same bytes.

/* ---------- text ---------- */
/** Bytes → text that encodes back to the same bytes (UTF-8, BOM kept; Latin-1 when the file isn't UTF-8). */
export function decode(buf) {
  const t = buf.toString("utf8");
  return Buffer.from(t, "utf8").equals(buf) ? { text: t, enc: "utf8" } : { text: buf.toString("latin1"), enc: "latin1" };
}
export const encode = (text, enc = "utf8") => Buffer.from(text, enc);
/** Lines with their own ends ("\r\n", "\n" or "" on the last). */
export function splitLines(text) {
  const out = [];
  const re = /\r\n|\n|\r/g;
  let at = 0, m;
  while ((m = re.exec(text))) { out.push({ s: text.slice(at, m.index), eol: m[0] }); at = m.index + m[0].length; }
  out.push({ s: text.slice(at), eol: "" });
  return out;
}
export const joinLines = (lines) => lines.map((l) => l.s + l.eol).join("");

/** One line → { ind, words: [{ v, q }], comment } (quoted values kept as one word; `#` outside quotes starts a comment). */
export function tokenize(s) {
  const ind = s.match(/^\s*/)[0];
  const words = [];
  let i = ind.length, comment = null;
  while (i < s.length) {
    const c = s[i];
    if (c === " " || c === "\t") { i++; continue; }
    if (c === "#") { comment = s.slice(i); break; }
    if (c === '"') { const j = s.indexOf('"', i + 1); const e = j < 0 ? s.length : j; words.push({ v: s.slice(i + 1, e), q: true }); i = e + 1; continue; }
    let j = i;
    while (j < s.length && !/[\s#"]/.test(s[j])) j++;
    words.push({ v: s.slice(i, j), q: false });
    i = j;
  }
  return { ind, words, comment };
}

/* ---------- syntax ---------- */
export const BLOCK = /^(Show|Hide|Minimal)$/;
const OPS = ["==", "!=", "<=", ">=", "<", ">", "=", "!"];
// Conditions by value kind (GGG's list; PoE1-only ones parse too, they never match a PoE2 item).
const NUM = new Set(["AreaLevel", "ItemLevel", "DropLevel", "Quality", "StackSize", "GemLevel", "WaystoneTier", "MapTier", "UnidentifiedItemTier", "Width", "Height",
  "BaseArmour", "BaseEvasion", "BaseEnergyShield", "BaseWard", "BaseDefencePercentile", "CorruptedMods", "EnchantmentPassiveNum", "MemoryStrands", "LinkedSockets",
  "HasSearingExarchImplicit", "HasEaterOfWorldsImplicit"]);
const BOOL = new Set(["Corrupted", "Identified", "Mirrored", "TwiceCorrupted", "AnyEnchantment", "HasImplicitMod", "FracturedItem", "SynthesisedItem", "Replica",
  "AlwaysShow", "IsVaalUnique", "HasVaalUniqueMod", "AlternateQuality", "BlightedMap", "UberBlightedMap", "ElderItem", "ShaperItem", "ElderMap", "ShapedMap",
  "Scourged", "Fated", "Foulborn", "Exceptional", "Imbued", "Vestigial", "ZanaMemory", "MirageMap", "HasCruciblePassiveTree"]);
const STR = new Set(["Class", "BaseType", "HasExplicitMod", "HasEnchantment", "EnchantmentPassiveNode", "ArchnemesisMod", "HasInfluence", "TransfiguredGem"]);
const SOCK = new Set(["Sockets", "SocketGroup"]);
export const CONDITIONS = new Set([...NUM, ...BOOL, ...STR, ...SOCK, "Rarity"]);
export const ACTIONS = new Set(["SetTextColor", "SetBorderColor", "SetBackgroundColor", "SetFontSize", "PlayAlertSound", "PlayAlertSoundPositional", "CustomAlertSound",
  "CustomAlertSoundOptional", "DisableDropSound", "EnableDropSound", "DisableDropSoundIfAlertSound", "EnableDropSoundIfAlertSound", "MinimapIcon", "PlayEffect"]);
export const RARITY = ["Normal", "Magic", "Rare", "Unique"];

function parseCond(key, words) {
  let op = "=", vals = words.map((w) => w.v);
  if (vals.length && OPS.includes(vals[0])) { op = vals[0]; vals = vals.slice(1); }
  else if (vals.length && !words[0].q) { const m = vals[0].match(/^(==|!=|<=|>=|<|>|=|!)(.+)$/); if (m && !STR.has(key)) { op = m[1]; vals = [m[2], ...vals.slice(1)]; } }
  const c = { key, op, vals };
  // HasExplicitMod / HasEnchantment: an optional count before the names (">=2 "of Haast" …", glued or not).
  if (key === "HasExplicitMod" || key === "HasEnchantment") {
    const w0 = words[0]?.q ? null : words[0]?.v ?? "";
    const glued = w0 && w0.match(/^(==|!=|<=|>=|<|>|=|!)?(\d+)$/);
    if (glued) { c.count = { op: glued[1] ?? "=", n: Number(glued[2]) }; c.op = "="; c.vals = words.slice(1).map((w) => w.v); }
    else if (OPS.includes(w0) && /^\d+$/.test(words[1]?.v ?? "") && !words[1].q) { c.count = { op: w0, n: Number(words[1].v) }; c.op = "="; c.vals = words.slice(2).map((w) => w.v); }
  }
  return c;
}

/**
 * Text → { lines, blocks, eol, warnings }. A block: { kind, line (header index), end (first line after it),
 * header comment, conds [{ key, op, vals, line }], acts [{ key, args, line }], cont, last (last content line) }.
 */
export function parse(text) {
  const lines = splitLines(text);
  const eol = lines.find((l) => l.eol)?.eol ?? "\n";
  const blocks = [], warnings = [];
  let cur = null;
  const close = (i) => { if (cur) { cur.end = i; blocks.push(cur); cur = null; } };
  for (let i = 0; i < lines.length; i++) {
    const s = lines[i].s.replace(/^\uFEFF/, "");
    const t = tokenize(s);
    if (!t.words.length) continue;
    const kw = t.words[0].v;
    if (BLOCK.test(kw)) { close(i); cur = { kind: kw, line: i, comment: t.comment, conds: [], acts: [], cont: false, last: i, ind: null }; continue; }
    if (kw === "Import") { close(i); continue; }
    if (!cur) { warnings.push({ line: i, msg: `outside a block: ${kw}` }); continue; }
    cur.last = i;
    cur.ind ??= t.ind;
    if (kw === "Continue") { cur.cont = true; continue; }
    if (CONDITIONS.has(kw)) { cur.conds.push({ ...parseCond(kw, t.words.slice(1)), line: i }); continue; }
    if (ACTIONS.has(kw)) { cur.acts.push({ key: kw, args: t.words.slice(1).map((w) => w.v), quoted: t.words.slice(1).map((w) => w.q), line: i }); continue; }
    warnings.push({ line: i, msg: `unknown keyword: ${kw}` });
  }
  close(lines.length);
  return { lines, blocks, eol, warnings };
}

/* ---------- the copied item → what the filter sees ---------- */
/**
 * parseItem() output (+ its raw text) → filter facts. A fact the copy doesn't show is undefined, and a
 * condition on it is "unknown" (neither match nor miss). `known` = every BaseType the filter names (to
 * find a magic item's real base inside its affixed name).
 */
export function itemFacts(item, { areaLevel, known } = {}) {
  const raw = String(item.rawText ?? item.text ?? "").replace(/\r/g, "");
  const num = (re) => { const m = raw.match(re); return m ? Number(m[1].replace(/[,.\s]/g, "")) : undefined; };
  let rarity = item.rarity;
  if (!RARITY.includes(rarity)) rarity = "Normal"; // Currency / Gem / Quest items count as Normal
  let base = item.base || item.name || "";
  if (item.rarity === "Magic" && known) {
    let best = "";
    for (const b of known) if (b.length > best.length && base.includes(b)) best = b;
    if (best) base = best;
  }
  if (/^Superior /.test(base) && known && !known.has(base)) base = base.slice(9);
  const sock = raw.match(/^Sockets: (.+)$/m);
  const mods = item.mods ?? [];
  const advanced = /\{ .*Modifier/.test(raw);
  const modNames = [...raw.matchAll(/\{ (?:Prefix|Suffix) Modifier "([^"]+)"/g)].map((m) => m[1]);
  const corrupted = !!item.corrupted;
  return {
    Class: item.itemClass || undefined,
    BaseType: base || undefined,
    Rarity: rarity,
    ItemLevel: item.itemLevel ?? undefined,
    AreaLevel: areaLevel ?? undefined,
    Quality: num(/^Quality: \+?(\d+)%/m) ?? (/^Quality:/m.test(raw) ? undefined : 0),
    StackSize: num(/^Stack Size: ([\d,.\s]+)\//m) ?? 1,
    GemLevel: /Gem/i.test(item.itemClass ?? "") ? item.gemLevel ?? undefined : undefined,
    WaystoneTier: /Waystone/i.test(item.itemClass ?? "") ? num(/^Waystone Tier: (\d+)/m) : 0,
    Sockets: sock ? (sock[1].match(/S/g) ?? []).length : 0,
    UnidentifiedItemTier: num(/^(?:Unidentified )?Item Tier: (\d+)/m),
    Corrupted: corrupted,
    TwiceCorrupted: corrupted ? (/^Twice Corrupted$/m.test(raw) ? true : undefined) : false,
    Identified: !item.unidentified,
    Mirrored: /^Mirrored$/m.test(raw),
    AnyEnchantment: mods.some((m) => /\(enchant\)$/.test(m)),
    HasImplicitMod: mods.some((m) => /\(implicit\)$/.test(m)),
    FracturedItem: mods.some((m) => /\(fractured\)$/.test(m)),
    modNames: advanced ? modNames : item.unidentified || (item.rarity !== "Magic" && item.rarity !== "Rare") ? [] : undefined,
  };
}

/* ---------- matching ---------- */
const cmp = (op, a, b) => (op === "<" ? a < b : op === ">" ? a > b : op === "<=" ? a <= b : op === ">=" ? a >= b : op === "!" || op === "!=" ? a !== b : a === b);
const lc = (s) => String(s).toLowerCase();

/** One condition → { ok: true | false | null (the copy doesn't tell), have } */
export function testCond(c, f) {
  const k = c.key;
  if (k === "HasExplicitMod") {
    if (f.modNames === undefined) return { ok: null, have: undefined };
    const n = f.modNames.filter((m) => c.vals.some((v) => lc(m).includes(lc(v)))).length;
    const want = c.count ?? { op: ">=", n: 1 };
    return { ok: cmp(want.op, n, want.n), have: n };
  }
  const have = f[k];
  if (have === undefined) return { ok: null, have };
  if (STR.has(k)) {
    const h = lc(have);
    const hit = c.vals.find((v) => (c.op === "==" ? h === lc(v) : h.includes(lc(v))));
    return { ok: c.op === "!" || c.op === "!=" ? !hit : !!hit, have, hit };
  }
  if (BOOL.has(k)) return { ok: c.vals.some((v) => (lc(v) === "true") === have) !== (c.op === "!" || c.op === "!="), have };
  if (k === "Rarity") {
    const h = RARITY.indexOf(have);
    const vs = c.vals.map((v) => RARITY.findIndex((r) => lc(r) === lc(v))).filter((x) => x >= 0);
    if (!vs.length) return { ok: false, have };
    return { ok: c.op === "!" || c.op === "!=" ? !vs.includes(h) : vs.some((v) => cmp(c.op === "==" ? "=" : c.op, h, v)), have };
  }
  if (SOCK.has(k)) {
    if (k === "SocketGroup" || c.vals.some((v) => /[A-Za-z]/.test(v))) return { ok: null, have };
    return { ok: c.vals.some((v) => cmp(c.op === "==" ? "=" : c.op, have, Number(v))), have };
  }
  if (NUM.has(k)) return { ok: c.op === "!" || c.op === "!=" ? c.vals.every((v) => have !== Number(v)) : c.vals.some((v) => cmp(c.op === "==" ? "=" : c.op, have, Number(v))), have };
  return { ok: null, have };
}
export function testBlock(b, f) {
  const res = b.conds.map((c) => ({ c, ...testCond(c, f) }));
  const ok = res.some((r) => r.ok === false) ? false : res.some((r) => r.ok === null) ? null : true;
  return { ok, res };
}

/**
 * The item through the filter, top to bottom: `chain` = the blocks that apply (Continue blocks, then the one
 * that decides), `maybe` = blocks above the decider that might match (a condition the copy can't show),
 * `next` = the following blocks that would match if the decider weren't there. `look` = the merged actions.
 */
export function match(parsed, f, { next = 3 } = {}) {
  const chain = [], maybe = [], after = [];
  let decider = null;
  for (const b of parsed.blocks) {
    const t = testBlock(b, f);
    if (decider) { if (t.ok !== false && after.length < next) after.push({ b, t }); if (after.length >= next) break; continue; }
    if (t.ok === null) { maybe.push({ b, t }); continue; }
    if (!t.ok) continue;
    chain.push({ b, t });
    if (!b.cont) decider = { b, t };
  }
  // A Continue block that matched and nothing after it: that block decides.
  if (!decider && chain.length) decider = chain[chain.length - 1];
  const look = {};
  for (const { b } of chain) for (const a of b.acts) look[a.key] = a.args;
  return { decider, chain, maybe, next: after, look, shown: decider ? decider.b.kind !== "Hide" : true };
}

/* ---------- edits (only the touched lines change) ---------- */
const q = (v) => (/^[A-Za-z0-9_.+-]+$/.test(v) && !/\s/.test(v) ? v : `"${v}"`);
const lineOf = (ind, words, comment) => `${ind}${words.join(" ")}${comment ? ` ${comment}` : ""}`;
function blockAt(parsed, line) {
  const b = parsed.blocks.find((x) => x.line === line);
  if (!b) throw new Error(`no block at line ${line + 1}`);
  return b;
}
/** Show ↔ Hide (↔ Minimal): the header's first word only. */
export function setKind(parsed, line, kind) {
  const b = blockAt(parsed, line);
  const l = parsed.lines[b.line];
  l.s = l.s.replace(/^(\uFEFF?\s*)(Show|Hide|Minimal)\b/, `$1${kind}`);
  return joinLines(parsed.lines);
}
/** Set (args = [..]), or remove (args = null), an action line; a new one goes after the block's last content line. */
export function setAction(parsed, line, key, args) {
  const b = blockAt(parsed, line);
  const a = b.acts.filter((x) => x.key === key);
  const lines = parsed.lines;
  const words = args && [key, ...args.map((v) => (key.startsWith("Custom") ? `"${v}"` : String(v)))];
  if (a.length) {
    const last = a[a.length - 1];
    // Duplicates: the game uses the last one; drop the earlier copies.
    const drop = new Set(a.slice(0, -1).map((x) => x.line));
    if (words) { const t = tokenize(lines[last.line].s); lines[last.line].s = lineOf(t.ind, words, t.comment); } else drop.add(last.line);
    return joinLines(lines.filter((_, i) => !drop.has(i)));
  }
  if (!words) return joinLines(lines);
  const ind = b.ind ?? "\t";
  const at = b.last;
  const eol = lines[at].eol || parsed.eol;
  lines.splice(at + 1, 0, { s: lineOf(ind, words), eol: lines[at].eol ? lines[at].eol : "" });
  if (!lines[at].eol) lines[at].eol = eol;
  return joinLines(lines);
}
/** A new block just for this base, right above `line`: same kind and actions, own BaseType (and Rarity for uniques). */
export function addRuleAbove(parsed, line, f, tag = "9SKY") {
  const b = blockAt(parsed, line);
  const ind = b.ind ?? "\t";
  const eol = parsed.eol;
  const body = [`${b.kind} # ${tag}: ${f.BaseType}`];
  if (f.Class) body.push(`${ind}Class == ${q(f.Class)}`);
  body.push(`${ind}BaseType == "${f.BaseType}"`);
  if (f.Rarity === "Unique") body.push(`${ind}Rarity Unique`);
  for (const a of b.acts) body.push(parsed.lines[a.line].s.replace(/^\s*/, ind).replace(/\s+#.*$/, ""));
  const ins = [...body, ""].map((s) => ({ s, eol }));
  parsed.lines.splice(b.line, 0, ...ins);
  return { text: joinLines(parsed.lines), line: b.line };
}
/** Move a BaseType value from one block's `BaseType ==` list to another's (sorted in). An emptied block is commented out. */
export function moveBase(parsed, fromLine, toLine, name) {
  const from = blockAt(parsed, fromLine), to = blockAt(parsed, toLine);
  const fc = from.conds.find((c) => c.key === "BaseType"), tc = to.conds.find((c) => c.key === "BaseType");
  if (!fc || !tc) throw new Error("no BaseType line");
  const L = parsed.lines;
  const rewrite = (c, vals) => {
    const t = tokenize(L[c.line].s);
    const op = t.words[1] && !t.words[1].q && OPS.includes(t.words[1].v) ? [t.words[1].v] : [];
    L[c.line].s = lineOf(t.ind, ["BaseType", ...op, ...vals.map((v) => `"${v}"`)], t.comment);
  };
  const fv = fc.vals.filter((v) => v !== name);
  if (!tc.vals.includes(name)) rewrite(tc, [...tc.vals, name].sort((a, b) => a.localeCompare(b, "en")));
  if (fv.length) rewrite(fc, fv);
  else for (let i = from.line; i <= from.last; i++) if (L[i].s.trim() && !/^\s*#/.test(L[i].s)) L[i].s = `#${L[i].s}`;
  return joinLines(L);
}

/* ---------- economy audit ---------- */
/** NeverSink's block header tags: "# %H8 $type->currency $tier->a !currency_a". */
export const tagsOf = (b) => ({ type: b.comment?.match(/\$type->(\S+)/)?.[1] ?? null, tier: b.comment?.match(/\$tier->(\S+)/)?.[1] ?? null });
/**
 * Tier groups: Show blocks with a `BaseType ==` list, grouped by NeverSink's $type (or, in other filters,
 * by the block's Class line). Groups with fewer than two tiers have nothing to move between.
 */
export function tierGroups(parsed) {
  const groups = new Map();
  for (const b of parsed.blocks) {
    if (b.kind === "Hide") continue;
    const bt = b.conds.find((c) => c.key === "BaseType" && c.op === "==");
    // Only plain price tiers: a block gated by area level, stack size, quality… sorts by something else.
    if (!bt || b.conds.some((c) => !["BaseType", "Class", "Rarity"].includes(c.key))) continue;
    const { type, tier } = tagsOf(b);
    const cls = b.conds.find((c) => c.key === "Class");
    const key = type ?? (cls ? `class:${cls.vals.join("|")}` : null);
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ line: b.line, tier: tier ?? `L${b.line + 1}`, bases: bt.vals });
  }
  return [...groups].map(([type, tiers]) => ({ type, tiers })).filter((g) => g.tiers.length >= 2);
}
const median = (a) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
/**
 * prices: Map(lower-case name → value in Divine). A base is suggested for another tier when its price is
 * more than `factor` × off its own tier's median and another tier's median is nearer (log scale).
 */
export function audit(parsed, prices, { factor = 3, minPriced = 2 } = {}) {
  const out = [];
  for (const g of tierGroups(parsed)) {
    const tiers = g.tiers.map((t) => ({ ...t, priced: t.bases.map((n) => ({ n, p: prices.get(n.toLowerCase()) })).filter((x) => x.p > 0) }));
    // Reference tiers: enough priced bases, and medians falling from the top of the file down (tiers run
    // best first): the longest such run is kept, so an odd special tier doesn't steer the others.
    const cand = tiers.filter((t) => t.priced.length >= minPriced).map((t) => ({ ...t, med: median(t.priced.map((x) => x.p)) }));
    const run = cand.map(() => 1), prev = cand.map(() => -1);
    for (let i = 0; i < cand.length; i++) for (let j = 0; j < i; j++) if (cand[i].med <= cand[j].med && run[j] + 1 > run[i]) { run[i] = run[j] + 1; prev[i] = j; }
    const ref = [];
    for (let i = run.indexOf(Math.max(0, ...run)); i >= 0; i = prev[i]) ref.unshift(cand[i]);
    if (ref.length < 2) continue;
    for (const t of tiers) for (const { n, p } of t.priced) {
      const own = ref.find((r) => r.line === t.line);
      if (!own) continue; // its tier isn't a reference: nothing to measure it against
      const dist = (r) => Math.abs(Math.log(p / r.med));
      const best = ref.reduce((a, r) => (dist(r) < dist(a) ? r : a));
      if (best.line === t.line) continue;
      if (dist(own) < Math.log(factor)) continue;
      if (dist(own) - dist(best) < Math.log(2)) continue;
      out.push({ id: `${g.type}|${n}`, type: g.type, name: n, price: p, from: { line: t.line, tier: t.tier, med: own.med }, to: { line: best.line, tier: best.tier, med: best.med }, up: best.med > own.med });
    }
  }
  return out.sort((a, b) => b.price - a.price);
}
/** Apply audit moves (re-parsing between them: lines shift when a block empties). */
export function applyMoves(text, moves) {
  for (const m of moves) {
    const p = parse(text);
    const groups = tierGroups(p);
    const g = groups.find((x) => x.type === m.type);
    const from = g?.tiers.find((t) => t.tier === m.from.tier && t.bases.includes(m.name));
    const to = g?.tiers.find((t) => t.tier === m.to.tier);
    if (!from || !to) continue;
    text = moveBase(p, from.line, to.line, m.name);
  }
  return text;
}
