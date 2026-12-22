// Regex generator for the game's search boxes (stash, vendor, map device). Our own code.
// Works in the panel (classic script → window.RegexGen) and in Node (module.exports) for the build
// script and the tests. The search box: case-insensitive, `|` = or, a leading `!` = not, terms split by
// spaces are all required, a term with spaces goes in quotes.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.RegexGen = api;
})(typeof self !== "undefined" ? self : globalThis, () => {
  const LIMIT = 250;

  // Case folding for collision checks: Turkish dotted/dotless i all count as the same letter, so a
  // token never depends on how the game lowercases I/İ.
  const fold = (s) => String(s).toLocaleLowerCase("en").replace(/[ıİ]/g, "i").replace(/i̇/g, "i").replace(/\s+/g, " ");
  // A token is plain text: no digits (numbers change per item), no regex syntax, no quotes, no spaces at the ends.
  // At least 3 characters with 2 letters: shorter ones would also hit random rare names. "#" (a number
  // in the templates) may sit inside a token and becomes \d+ in the search string.
  const BAD = /[0-9()[\]{}.*+?^$|\\%"!:,\n-]/;
  const MIN = 3;
  const okToken = (t) => t.length >= MIN && !BAD.test(t) && t.trim() === t && !/^#|#$/.test(t) && !/#\S|\S#/.test(t) && (t.match(/\p{L}/gu) ?? []).length >= 2;
  const out = (t) => t.replace(/#/g, "\\d+");

  /**
   * A corpus: entries [{ owner, lines: [displayed lines], all: [every line] }] plus `extra` lines that
   * belong to no pickable entry (headers, properties). `owner` = entry index; extra = -1.
   */
  function corpus(entries, extra = []) {
    const parts = [], starts = [], owners = [];
    let pos = 0;
    const add = (text, owner) => { const t = fold(text) + "\u0001"; starts.push(pos); owners.push(owner); parts.push(t); pos += t.length; };
    entries.forEach((e, i) => (e.all ?? e.lines).forEach((l) => add(l, i)));
    extra.forEach((l) => add(l, -1));
    return { entries, text: parts.join(""), starts, owners, memo: new Map() };
  }
  const ownerAt = (c, p) => { let lo = 0, hi = c.starts.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (c.starts[m] <= p) lo = m; else hi = m - 1; } return c.owners[lo]; };
  /** The set of owners whose text contains `sub` (folded); -1 = some extra line. */
  function covers(c, sub) {
    const f = fold(sub);
    let s = c.memo.get(f);
    if (s) return s;
    s = new Set();
    for (let p = c.text.indexOf(f); p >= 0; p = c.text.indexOf(f, p + 1)) s.add(ownerAt(c, p));
    c.memo.set(f, s);
    return s;
  }
  const subsetOf = (s, allowed) => { for (const x of s) if (!allowed.has(x)) return false; return true; };

  /** Per start position in an entry's lines: the shortest token whose cover stays inside `allowed`. */
  function candidates(c, idx, allowed, maxLen = 28) {
    const res = [];
    for (const line of c.entries[idx].lines) {
      for (let i = 0; i < line.length; i++) {
        for (let j = i + 1; j <= Math.min(line.length, i + maxLen); j++) {
          const t = line.slice(i, j);
          // A bad character (or a leading space) stays in every longer token from here: next start.
          if (BAD.test(t[t.length - 1]) || t[0] === " " || t[0] === "#") break;
          if (!okToken(t)) continue;
          const cov = covers(c, t);
          if (subsetOf(cov, allowed)) { res.push({ t, o: out(t), cov }); break; }
        }
      }
    }
    return res;
  }
  const shortest = (list) => list.sort((a, b) => a.o.length - b.o.length || a.o.localeCompare(b.o))[0];

  /** The shortest token matching entry `idx` and nothing else in the corpus, or null. */
  function uniqueToken(c, idx) {
    const best = shortest(candidates(c, idx, new Set([idx])));
    return best ? best.o : null;
  }

  /**
   * Tokens that together match every picked entry and no other entry or extra line: greedy cover
   * (most new entries per character, counting the `|`), then drop any token the rest already covers.
   * An entry whose text sits inside another entry's text has no token of its own: it gets the token
   * that hits the fewest other entries, and comes back in `loose` with those (`also`).
   */
  function cover(c, picked) {
    const allowed = new Set(picked);
    let cands = [];
    for (const i of picked) cands.push(...candidates(c, i, allowed));
    const seen = new Set();
    cands = cands.filter((x) => { const k = fold(x.t); if (seen.has(k)) return false; seen.add(k); return true; });
    const left = new Set(picked), chosen = [];
    while (left.size) {
      let best = null, score = 0;
      for (const x of cands) {
        let n = 0; for (const o of x.cov) if (left.has(o)) n++;
        if (!n) continue;
        const sc = n / (x.o.length + 1);
        if (sc > score || (sc === score && x.o.length < best.o.length)) { best = x; score = sc; }
      }
      if (!best) break;
      chosen.push(best);
      for (const o of best.cov) left.delete(o);
    }
    for (let k = chosen.length - 1; k >= 0; k--) {
      const got = new Set(chosen.filter((_, j) => j !== k).flatMap((x) => [...x.cov]));
      if (picked.every((i) => got.has(i) || left.has(i))) chosen.splice(k, 1);
    }
    const loose = [];
    for (const i of [...left]) {
      if (!left.has(i)) continue;
      // Every entry is allowed except the extra lines (-1): fewest other entries, then shortest.
      const list = [];
      for (const line of c.entries[i].lines) for (let a = 0; a < line.length; a++) for (let b = a + MIN; b <= Math.min(line.length, a + 28); b++) {
        const t = line.slice(a, b);
        if (BAD.test(t[t.length - 1]) || t[0] === " " || t[0] === "#") break;
        if (!okToken(t)) continue;
        const cov = covers(c, t);
        list.push({ t, o: out(t), cov });
      }
      // Fewest hits outside the picks; a hit on a base/implicit line (-1) counts the most.
      const bad = (x) => [...x.cov].filter((k) => !allowed.has(k)).reduce((n, k) => n + (k === -1 ? 1000 : 1), 0);
      const best = list.sort((a, b) => bad(a) - bad(b) || a.o.length - b.o.length)[0];
      if (best) { chosen.push(best); for (const o of best.cov) left.delete(o); loose.push({ i, also: [...best.cov].filter((k) => k !== i && !allowed.has(k) && k !== -1), base: best.cov.has(-1) }); }
      else loose.push({ i, also: null });
    }
    return { tokens: chosen.map((x) => x.o), loose };
  }

  /**
   * Regex for whole numbers ≥ n. The caller anchors it on the left (": +"); no right anchor is needed:
   * an alternative can only match the start of a longer number, and a longer number is always ≥ n.
   * Numbers above `max` never occur, so alternatives that only cover them are dropped. null = all count.
   */
  function atLeast(n, max = Infinity) {
    n = Math.max(0, Math.floor(n));
    if (n <= 1) return null;
    const s = String(n), k = s.length;
    const range = (a, b) => (a === b ? String(a) : a === 0 && b === 9 ? "\\d" : b === a + 1 ? `[${a}${b}]` : `[${a}-${b}]`);
    const rep = (m) => (m <= 0 ? "" : m === 1 ? "\\d" : m === 2 ? "\\d\\d" : `\\d{${m}}`);
    if (n === 10 ** (k - 1)) return rep(k);
    // Trailing zeros fold into the first alternative: 50 → 5\d…, 120 → 1[2-9]\d…
    let j = k - 1; while (s[j] === "0") j--;
    const alts = [{ re: s.slice(0, j) + range(Number(s[j]), 9) + rep(k - j - 1), lo: n }];
    for (let i = j - 1; i >= 0; i--) {
      const d = Number(s[i]);
      if (d < 9) alts.push({ re: s.slice(0, i) + range(d + 1, 9) + rep(k - i - 1), lo: Number(s.slice(0, i) + String(d + 1) + "0".repeat(k - i - 1)) });
    }
    if (10 ** k <= max) alts.push({ re: rep(k + 1), lo: 10 ** k });
    const res = alts.filter((a) => a.lo <= max).map((a) => a.re);
    return res.length === 1 ? res[0] : `(${res.join("|")})`;
  }

  /** One search term: quoted when it has a space, `!` in front for "none of these". */
  const term = (alts, not = false) => { if (!alts.length) return ""; const body = (not ? "!" : "") + alts.join("|"); return /\s/.test(body) ? `"${body}"` : body; };
  const join = (terms) => terms.filter(Boolean).join(" ");

  /** A JS RegExp that behaves like the game for one term (tests): case-insensitive, `!` negates. */
  function termMatches(t, text) {
    let body = t.replace(/^"|"$/g, "");
    const not = body.startsWith("!");
    if (not) body = body.slice(1);
    const hit = new RegExp(body, "i").test(text) || new RegExp(body, "i").test(String(text).split("\n").map(fold).join("\n"));
    return not ? !hit : hit;
  }
  /** Split a search string into terms like the game: spaces outside quotes separate terms. */
  const terms = (s) => (String(s).match(/"[^"]*"|\S+/g) ?? []);
  const matches = (s, text) => terms(s).every((t) => termMatches(t, text));

  // ---------- a whole search string from the panel's picks ----------
  const keyOf = (m) => m.en.join("\n");
  const cache = new Map();
  /** The pickable mods of a mode in a game language (+ item class) and their corpus. */
  function set(data, mode, lang, cls) {
    const k = `${mode}|${lang}|${cls ?? ""}`;
    if (cache.has(k)) return cache.get(k);
    let mods, extra;
    if (mode === "item") {
      const C = data.item.classes.find((x) => x.en === cls) ?? data.item.classes[0];
      mods = C.mods.map((i) => data.item.mods[i]); extra = C.extra;
    } else ({ mods, extra } = data[mode]);
    const list = mods.filter((m) => (lang === "en" ? m.en : m.tr));
    const lines = (m) => (lang === "en" ? m.en : m.tr);
    const c = corpus(list.map((m) => ({ lines: lines(m), all: [...lines(m), ...(lang === "en" ? m.all : m.trAll)] })), lang === "en" ? extra.en : extra.tr);
    const r = { list, c, index: new Map(list.map((m, i) => [keyOf(m), i])), missing: mods.length - list.length };
    cache.set(k, r);
    return r;
  }
  /**
   * sel: { avoid: [key], want: [key], all: bool (every wanted mod, not any), both: bool (flasks: a
   * wanted prefix AND a wanted suffix), num: { id: min }, cls (item class), free: "own text" }.
   * → { str, length, over, warn: [{ mod, also: [mods] | null }], skipped: [mod keys not in this language] }
   */
  function build(data, mode, sel, lang) {
    const S = set(data, mode, lang, sel.cls), warn = [], skipped = [];
    const idx = (keys) => (keys ?? []).map((k) => { const i = S.index.get(k); if (i == null) skipped.push(k); return i; }).filter((i) => i != null);
    const tokens = (ids) => {
      if (!ids.length) return [];
      const r = cover(S.c, ids);
      for (const l of r.loose) warn.push({ mod: S.list[l.i], also: l.also && l.also.map((k) => S.list[k]), base: !!l.base });
      return r.tokens;
    };
    const terms = [];
    const avoid = idx(sel.avoid), want = idx(sel.want);
    if (avoid.length) terms.push(term(tokens(avoid), true));
    if (want.length) {
      if (mode === "flask" && sel.both !== false) {
        const pre = want.filter((i) => S.list[i].side === "prefix"), suf = want.filter((i) => S.list[i].side !== "prefix");
        if (pre.length) terms.push(term(tokens(pre)));
        if (suf.length) terms.push(term(tokens(suf)));
      } else if (sel.all) for (const i of want) terms.push(term(tokens([i])));
      else terms.push(term(tokens(want)));
    }
    const nums = mode === "item" ? data.item.num : data[mode].num;
    for (const n of nums) {
      const v = Number(sel.num?.[n.id] ?? 0), pre = n.re[lang];
      if (!v || !pre) continue;
      const r = atLeast(v, n.max);
      if (r) terms.push(term([pre + r]));
    }
    if (sel.free && String(sel.free).trim()) terms.push(String(sel.free).trim());
    const str = join(terms);
    return { str, length: str.length, over: str.length > LIMIT, warn, skipped, missing: S.missing };
  }

  return { LIMIT, fold, keyOf, set, build, okToken, corpus, covers, uniqueToken, cover, atLeast, term, join, terms, matches };
});
