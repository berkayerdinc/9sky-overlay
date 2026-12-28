// What the Ctrl+C card says about an item, apart from how it is drawn: the verdict, the meaning of each line, the
// value rows, the price route, potential and advice. The card (popup.js), the Items page (sayfalar.js), main.js and
// 9SKY Vision (scripts/sync-core.mjs) all read this one file, so the PC and the phone say the same thing.
// No DOM, Electron or fs here. What a function needs comes in:
//   T(tr, params)  the page's translator        L(tr, en)  picks one of two texts
//   ctx            { item, trade, mods (the three modules), L, lang, build, ... }: each function lists its own

/* ---------- the card's words ---------- */

/** A verdict line → [meaning (a key of IK), text]. */
export function satir(l) {
  let s = String(l), k = "bil";
  if (/^✓/.test(s)) k = "iyi"; else if (/^✗/.test(s)) k = "kotu"; else if (/^→/.test(s)) k = "yap";
  s = s.replace(/^[✓✗✔→]\s*/, "");
  if (k === "bil" || k === "iyi") {
    if (/daha zayıf|kullanmıyor|gerekli bir unique değil|rehberinde yok|düşer|Weaker than|doesn't use|Not in this build|you lose/i.test(s)) k = "kotu";
    else if (/kesin değil|Not clearly|İki elli:|Two-handed:|kayıtlı değil|couldn't compare|Spirit'in \d+ düşer|You lose \d+ Spirit|onu bulana kadar|until you find it/.test(s)) k = "uyar";
    else if (/daha iyi|Better than/.test(s)) k = "ust";
    else if (/Şu an tak|Build kullanıyor|kullandığı|kaydedildi|Wear it now|Build uses|Saved as worn/.test(s)) k = "iyi";
    else if (/^Eksik:|istiyor|Seviye \d+–\d+ arası|şimdilik sakla|^Missing:|Requires level|For levels \d+–\d+|keep it for now/.test(s)) k = "uyar";
  }
  return [k, s];
}
/** Meaning → [style class, Remix icon]: the shape says the same as the colour. */
export const IK = { ust: ["iyi", "arrow-up-line"], iyi: ["iyi", "check-line"], kotu: ["zayif", "arrow-down-line"], uyar: ["idare", "alert-fill"], bil: ["not", "information-line"], yap: ["yap", "arrow-right-line"], pot: ["pot", "sparkling-line"] };
/** A line that compares the item with the worn one (shown first). */
export const isCmp = (l) => /Taktığından|than what you wear|from what you wear/.test(l);
/** The card's lines in order: comparison first, six at most, then what to do and the potential. → [[meaning, text]] */
export function satirlar(v) {
  const l = v.lines ?? [];
  return [...[...l.filter(isCmp), ...l.filter((x) => !isCmp(x))].slice(0, 6).map(satir), ...(v.advice ?? []).map((x) => ["yap", x]), ...(v.potential ?? []).map((x) => ["pot", x])];
}

/** One or two words on top, what to do with it → [text, long (smaller type), colour key: tak sat ucuz kotu dikkat dusuk]. */
export function karar(v, T) {
  const p = v.price, d = p?.value?.exact?.div ?? p?.median ?? null, m = v.mapMods ?? [];
  if (m.length) { const n = m.filter((x) => x.tag === "deadly").length; return [n ? (n > 1 ? T("{n} ölümcül mod", { n }) : T("1 ölümcül mod")) : T(m.some((x) => x.tag === "warn") ? "Dikkatli gir" : "Girebilirsin"), 1, n ? "kotu" : m.some((x) => x.tag === "warn") ? "dikkat" : "tak"]; }
  if (v.uncut) { const u = v.uncut; if (p?.kind === "ninja" && p.value >= 0.5) return [T("Ucuza harcama"), 1, "ucuz"]; return u.act === "cut" ? [T("{g} yap", { g: u.gem }), 1, "tak"] : u.act === "up" ? [T("Gem yükselt"), 1, "tak"] : u.act === "miss" ? [T("Support yap"), 1, "tak"] : [T("Lazım değil"), 1, "dusuk"]; }
  if (p?.kind === "ninja" || (!v.lines?.length && !v.advice?.length)) return ["", 0];
  // Good for the build but above the player's level: it can't be worn yet.
  if (/^(take|ok)$/.test(v.tone) && (v.lines ?? []).some((l) => /şimdilik sakla|keep it for now/.test(l))) return [T("Sakla"), 0, "dikkat"];
  if (v.kayit) return [T("Kaydedildi"), 0, "tak"];
  if (v.rightBase) return [T("Doğru taban"), 0, "dikkat"];
  if (v.tone === "take" && v.noWorn) return [T("Build'ine uygun"), 1, "tak"];
  if (v.tone === "take") return [T(/Gem|Currency/i.test(v.rarity ?? "") ? "Kullan" : "Tak"), 0, "tak"];
  if (p?.value?.floor) return [T("Ucuza verme"), 1, "ucuz"];
  if (v.tone === "ok") return /^(Tak|Wear)$/.test(v.title ?? "") ? [T("Tak"), 0, "tak"] : [T("İşe yarar"), 0, "dikkat"];
  if (d != null && d >= 0.3 && /^(high|medium)$/.test(p.reliability ?? "")) return [T("Sat"), 0, "sat"];
  if (d != null && p.reliability === "high") return [T("Değeri düşük"), 1, "dusuk"];
  return v.tone === "skip" ? [T("Takma"), 0, "kotu"] : [T("Fiyatına bak"), 1];
}

/** What the price was compared with, in one sentence ("" when there is nothing to say). */
export const NEYE = (p, T) => p.foil ? T("Foil unique: yalnızca foil ilanlarla karşılaştırıldı.") : p.byHand ? T("Senin seçtiğin satırlara göre.") : p.basis === "rolls" ? T("Rolları buna yakın (±%15) ilanlara göre.") : p.basis === "near" ? T("Rollarının çoğu buna yakın ilanlara göre (hepsi birebir değil).") : p.basis === "name" ? T("Bu rollara yakın ilan az: aynı unique'in bütün kopyalarına göre. İyi roll'lu olan çok daha pahalı olabilir.") : p.basis === "similar" && p.min ? T("Güçlü mod'larından biri eksik olan eşyalara göre: seninki daha pahalıya gidebilir.") : p.basis === "similar" ? T("Birebir aynısı az: aynı mod'ların çoğu, roll'ları biraz düşük ya da yüksek eşyalara göre.") : p.basis === "core" ? T("Bu kadar güçlü ilan yok: fiyat daha zayıf eşyalardan geliyor, seninki daha pahalı olabilir.") : p.basis === "floor" && p.unique ? T("Bu roll'larla ilan yok: diğer kopyaların fiyatı yalnızca alt sınır. Seninki çok daha değerli olabilir.") : p.basis === "floor" ? T("Bu mod'larla ilan yok: aynı tabanın mod'suz fiyatı. Senin eşyan bundan pahalı.") : p.basis === "base" ? T("Aramaya uygun mod'u yok: yalnızca aynı türdeki eşyalara göre. Gerçek değeri farklı olabilir.") : p.missing?.length && !p.unique ? (p.missing.length === 1 ? T("1 mod aramaya girmedi: fiyat eksik olabilir.") : T("{n} mod aramaya girmedi: fiyat eksik olabilir.", { n: p.missing.length })) : "";

/**
 * The value table of a priced item (trade.mjs valueOf) as rows, amounts in divine:
 *   { key: "exact" | "similar" | "avg", label, div (null = none on sale), note, tone: "good" | "weak" | "", low?, high? }
 *   { key: "sell", label, quick, patient (null = none), chaos: chaos per divine when sellers ask chaos, else null }
 * chaos: { perDiv, share, note } when most sellers ask chaos; the asks then read as whole chaos (chaosAsk).
 */
export function deger(p, T) {
  const v = p?.value; if (!v) return null;
  const rows = [v.exact
    ? { key: "exact", label: T("Kesin"), div: v.exact.div, note: T(v.exact.n === 1 ? "1 birebir ilan" : "{n} birebir ilan", { n: v.exact.n }), tone: v.exact.n >= 3 ? "good" : "" }
    : { key: "exact", label: T("Kesin"), div: null, note: T("birebir aynısı satılmıyor"), tone: "" }];
  if (v.similar) rows.push({ key: "similar", label: T("Benzerlere göre"), div: v.similar.div, note: v.floor && p.unique ? T("bu roll'lara sahip olmayan kopyalar: alt sınır") : T("{n} ilan", { n: v.similar.n }), tone: v.similar.basis === "floor" ? "weak" : "" });
  if (v.avg) rows.push({ key: "avg", label: T("Ortalama"), div: v.avg.div, note: T("aralık"), low: v.avg.low, high: v.avg.high, tone: "" });
  // Most sellers ask chaos: the ask in whole chaos, as it is listed in the game (under 1 chaos it stays in divine / exalted).
  const u = v.unit?.cur === "chaos" && v.sell && v.sell.quick * v.unit.perDiv >= 1 ? v.unit : null;
  if (v.sell && !v.floor) rows.push({ key: "sell", label: T("Önerilen satış"), quick: v.sell.quick, patient: v.sell.patient || null, chaos: u?.perDiv ?? null });
  return { rows, chaos: u ? { perDiv: u.perDiv, share: u.share, note: T("Benzer eşyaların satıcılarının %{p}'i chaos istiyor: ilanını chaos ile gir.", { p: u.share }) } : null };
}
export const chaosAsk = (div, perDiv) => Math.max(1, Math.round(div * perDiv));

/* ---------- price ---------- */

/** Currency-like items: priced by poe.ninja's exchange, never by a trade search (item.mjs isMoney, the same rule). */
export const EXCHANGE_CLASS = /Currency|Stackable|Augment|Rune|Soul Core|Omen|Essence|Catalyst|Fragment|Idol|Splinter|Distilled|Liquid|Talisman Core|Uncut/i;
export const isMoney = (item) => /^Currency$/i.test(item.rarity ?? "") || EXCHANGE_CLASS.test(item.itemClass ?? "");
const white = (item) => /^Normal$/i.test(item.rarity) && !isMoney(item) && !/Gem/i.test(item.itemClass);
/** Where an item's price comes from. → { via: "none" | "off", price } (said at once) or { via: "ninja" | "trade" }. */
export function priceRoute(item, { L, autoPrice = true }) {
  // A white base has no market price of its own, but may have potential (an Orb of Chance target, a craft base).
  if (white(item)) return { via: "none", price: { note: L("Beyaz tabanın kendi piyasa fiyatı aranmaz.", "A white base has no market price of its own.") } };
  if (isMoney(item)) return { via: "ninja" };
  // Automatic trade-site price off (Ayarlar): no search; poe.ninja items (no trade request) still get theirs.
  if (autoPrice === false) return { via: "off", price: { error: L("Otomatik fiyat kapalı. Fiyat için Markette ara ya da Ctrl+Alt+D.", "Automatic price is off. Use Markette ara or Ctrl+Alt+D for a price.") } };
  return { via: "trade" };
}
/** The poe.ninja price of a currency-like item, with the copied stack's size. Trade data must be ready (trade.init). */
export async function ninjaPriceOf(item, { trade, L }) {
  const n = await trade.ninjaPrice(item.name || item.base);
  if (!n) throw new Error(L("poe.ninja'da fiyatı yok", "No price on poe.ninja"));
  const c = await trade.ninjaPrice("Chaos Orb").catch(() => null);
  return { kind: "ninja", ...n, name: item.name || item.base, exaltPerDiv: trade.exaltPerDiv?.() ?? null, chaosPerDiv: c?.value ? 1 / c.value : null, stack: Number((item.text?.match(/^Stack Size: ([\d,. ]+)\//m) ?? [])[1]?.replace(/\D/g, "")) || 1 };
}
/**
 * What the Currency Exchange (Ange) gives for the copied item: one, and the whole stack when there are more.
 * → [{ count, label, amounts: [{ cur: "divine" | "exalted" | "chaos", n }] }], the amounts worth the same, the one to
 * quote first. Less than one of a currency can't be asked for, so it is left out; the item's own currency too.
 */
export function takas(p, T) {
  if (p?.kind !== "ninja" || !(p.value > 0)) return [];
  const self = String(p.name ?? "").toLowerCase(), round = (x) => (x < 100 ? Math.round(x * 10) / 10 : Math.round(x));
  const at = (count) => {
    const d = p.value * count, all = [["divine", d], ["exalted", p.exaltPerDiv ? d * p.exaltPerDiv : 0], ["chaos", p.chaosPerDiv ? d * p.chaosPerDiv : 0]];
    return all.filter(([cur, n]) => n >= 1 && self !== `${cur} orb`).map(([cur, n]) => ({ cur, n: round(n) }));
  };
  return [1, ...(p.stack > 1 ? [p.stack] : [])].map((count) => ({ count, label: count > 1 ? T("Elindeki {n} adet", { n: count }) : T("1 adet"), amounts: at(count) })).filter((r) => r.amounts.length);
}
/** A price as text ("3.2 div"; a stack: "0.02 ex · 7× = 0.14 ex"). */
export function fmtPrice(p, { trade, L }) {
  if (p.kind === "ninja") {
    // A stack: the unit price and what the whole stack is worth ("0.02 ex · 7× = 0.14 ex").
    const each = trade.fmt(p.value, p.exaltPerDiv);
    return p.stack > 1 ? L(`${each} · ${p.stack} adet = ${trade.fmt(p.value * p.stack, p.exaltPerDiv)}`, `${each} · ${p.stack}× = ${trade.fmt(p.value * p.stack, p.exaltPerDiv)}`) : each;
  }
  return p.median == null ? (p.total ? L("Fiyatı okunamadı", "Couldn't read the price") : L("Benzer ilan yok", "No similar listings")) : `${trade.fmt(p.median, p.exaltPerDiv)}${p.min ? "+" : ""}`; // a floor or its two best lines only: worth more than this
}

/* ---------- the item ---------- */

/** A waystone's mod lines with the player's marks (mapTags: mod key → good / warn / deadly); null for other items. */
export function mapCheck(item, mapTags, { mods }) {
  if (!/Waystone/i.test(item.itemClass ?? "")) return null;
  const lines = (item.mods ?? []).filter((l) => /[a-z]/i.test(l) && !/^(Revives Available|(Monster )?Pack Size|Rare Monsters|Magic Monsters|Monster Rarity|Monster Effectiveness|(Map )?Item Rarity|Waystone Drop Chance|Gold Found|Can be used in|Waystones can only|Corrupted|Unidentified)/.test(l));
  return lines.map((line) => { const key = mods.keyOf(line.replace(/ \(\w+\)$/, "")); return { line, key, tag: mapTags?.[key] ?? null }; });
}
/** A weapon's DPS as it is now and at 20% quality (how the trade site lists it); null for other items. */
export function weaponOf(item, { trade }) {
  const P = trade.propsOf(item);
  return P.aps && P.dps ? { dps: P.dpsNow, pdps: P.pdpsNow, edps: P.edpsNow, dps20: P.q20 ? P.dps : null, pdps20: P.q20 ? P.pdps : null, aps: P.aps, crit: P.crit ?? null, quality: P.quality ?? 0 } : null;
}
/**
 * The verdict of a copied item, before its price: judge() plus what the card shows with it.
 * ctx: { item, trade, mods, L, lang, build (null = none picked), level, pinned, done (with socketed), mapTags, artOf(name) }
 */
export function buildVerdict(item, ctx) {
  const { L, lang, build = null, level, pinned, done, mapTags, artOf = () => null } = ctx;
  ctx.mods.setModData({ player: build ? ctx.item.buildProfile(build, level) : null }); // the price search ticks lines this build uses
  // Every copied item gets a price; build advice only where the build has a say.
  const v = ctx.item.judge(item, build, level, pinned, lang, done) ?? { tone: "info", title: item.rarity === "Unique" ? "Unique" : item.itemClass || L("Eşya", "Item"), lines: [] };
  v.rarity ??= item.rarity; v.name ??= item.name; v.base ??= item.base; v.itemClass ??= item.itemClass;
  v.art = artOf(item.rarity === "Unique" ? item.name : item.base) ?? artOf(item.name);
  v.mapMods = mapCheck(item, mapTags, ctx);
  v.craftable = !/^Unique$/i.test(item.rarity) && !isMoney(item) && !/Gem|Currency|Stackable|Rune|Soul Core|Omen|Essence|Catalyst|Fragment|Splinter|Tablet|Relic|Charm|Flask/i.test(item.itemClass ?? "");
  try { const w = weaponOf(item, ctx); if (w) v.weapon = w; } catch {}
  return v;
}

/* ---------- who uses it, potential, advice ---------- */

/**
 * Which builds use an item (uniques and gems by name): every 9SKY guide (siteList: { title, code }) and the player's
 * own builds, so "this build doesn't use it" can say "but these do, keep it". → Map(name in lower case → Set(build))
 */
export function usersIndex(siteList, builds, importer) {
  const idx = new Map();
  const add = (k, who) => { k = String(k ?? "").toLowerCase(); if (!k) return; const s = idx.get(k) ?? new Set(); s.add(who); idx.set(k, s); };
  const short = (s) => String(s).replace(/\s*(Build )?Rehberi.*$|\s*[:(].*$/i, "");
  for (const x of siteList ?? []) {
    try { for (const st of importer.parsePob(importer.decodePob(x.code)).stages) { for (const g of st.gems) [g.skill, ...g.supports].forEach((n) => add(n, short(x.title))); for (const s of st.slots) if (s.item.rarity === "Unique") add(s.item.name, short(x.title)); } } catch {}
  }
  for (const b of Object.values(builds ?? {})) { for (const g of b.gems ?? []) [g.skill, ...(g.supports ?? [])].forEach((n) => add(n, short(b.name))); for (const u of b.uniques ?? []) add(u.name, short(b.name)); }
  return idx;
}
/** The builds that use `name`, without the one being played (current: its name). */
export const usersOf = (idx, name, current) => [...(idx.get(String(name ?? "").toLowerCase()) ?? [])].filter((n) => !current || !current.startsWith(n));

/** Why the loot filter shows an item big, as a sentence; null when it says nothing. */
export function filterWhyText(fw, L) {
  if (!fw || fw.kind !== "Show") return null;
  const s = `${fw.type ?? ""} ${fw.tier ?? ""}`.toLowerCase();
  const raw = [fw.type, fw.tier].filter(Boolean).join(" → ");
  if (/chanc/.test(s)) return L("Loot filtren bunu Orb of Chance tabanı olarak öne çıkarıyor: değerli bir unique'e dönüşebilir.", "Your loot filter highlights it as an Orb of Chance base: it can become a valuable unique.");
  if (/craft|ilvl|\bbase|exotic|special/.test(s)) return L(`Loot filtren bunu değerli bir taban olarak öne çıkarıyor (${raw}).`, `Your loot filter highlights it as a valuable base (${raw}).`);
  if (fw.big && raw) return L(`Loot filtren bunu büyük yazı ya da sesle öne çıkarıyor (kural: ${raw}).`, `Your loot filter highlights it with a big label or sound (rule: ${raw}).`);
  return null;
}
/**
 * Potential, apart from the market price and the build fit: what an Orb of Chance can make of a white base, a set of
 * mods some build wants, free affixes on a good rare, a high item level, and why the player's loot filter highlights
 * the item. "Your build doesn't use it" never means "it's worthless".
 * ctx: { trade, mods, L, ready() (trade.init), filterWhy(item)? (the loot filter's rule; PC only) }
 */
export async function potentialOf(item, v, { trade, mods, L, ready, filterWhy }) {
  const out = [], p = v.price, model = p?.model;
  const fw = filterWhyText(filterWhy?.(item), L);
  if (fw) out.push(fw);
  if (/^Normal$/i.test(item.rarity) && !item.corrupted && mods) {
    const names = mods.chanceTargets(item.base);
    if (names.length) {
      try { await ready?.(); } catch {}
      const priced = (await Promise.all(names.map(async (n) => [n, await trade.ninjaUnique(n).catch(() => null)]))).sort((a, b) => (b[1] ?? -1) - (a[1] ?? -1));
      const chance = await trade.ninjaPrice("Orb of Chance").catch(() => null);
      const xp = trade.exaltPerDiv?.() ?? null;
      const list = priced.map(([n, d]) => (d != null ? `${n} (≈ ${trade.fmt(d, xp)})` : n)).join(", ");
      out.push(L(`Orb of Chance ile bu taban şunlardan birine dönüşebilir: ${list}. Başarısız olursa eşya yok olur (Omen of Chance bunu bir kez önler); başarı oranını GGG açıklamıyor.${chance?.value ? ` Bir Orb of Chance ≈ ${trade.fmt(chance.value, xp)}.` : ""}`,
        `An Orb of Chance can turn this base into one of: ${list}. On a failure the item is destroyed (an Omen of Chance prevents that once); GGG doesn't publish the odds.${chance?.value ? ` One Orb of Chance ≈ ${trade.fmt(chance.value, xp)}.` : ""}`));
    }
  }
  if (model?.set && v.tone !== "take" && v.tone !== "ok") out.push(L(`Senin build'ine uymasa da ${model.set.names.slice(0, 2).join(", ")} gibi build'ler için uyumlu bir mod seti var: satış potansiyeli taşır.`, `It doesn't fit your build, but its mods are a set for builds like ${model.set.names.slice(0, 2).join(", ")}: it can sell.`));
  const af = model?.affixes;
  if (af?.sure && /^(Rare|Magic)$/i.test(item.rarity) && (af.openP || af.openS)) {
    // Free slots are always worth knowing (an Exalted Orb or an Essence fills one); with good mods already, the item is a crafting candidate.
    const good = model.stats[0].rows.filter((r) => r.on && !r.pseudo && r.tier != null).length >= 2;
    out.push(L(`Boş yuva: ${af.openP} prefix, ${af.openS} suffix.${good ? " İyi mod'ları olan bu eşya craft ile daha da değerlenebilir." : ""}`, `Free slots: ${af.openP} prefix, ${af.openS} suffix.${good ? " With good mods already, crafting can add value." : ""}`));
  }
  // Room for more rune sockets (an Artificer's Orb adds one): worth knowing before selling or crafting.
  const maxS = mods?.maxSockets?.(item) ?? 0, hasS = trade.propsOf(item).sockets ?? 0;
  if (!item.corrupted && maxS > hasS) out.push(L(`${maxS - hasS} rün yuvası daha alabilir (Artificer's Orb ile; en fazla ${maxS}).`, `It can take ${maxS - hasS} more rune socket${maxS - hasS > 1 ? "s" : ""} (with an Artificer's Orb; at most ${maxS}).`));
  if (/^(Normal|Magic)$/i.test(item.rarity) && (item.itemLevel ?? 0) >= 81 && mods?.poolOf(item.itemClass)) out.push(L(`Item level ${item.itemLevel}: en üst tier mod'lar çıkabilir; craft tabanı olarak değer taşıyabilir.`, `Item level ${item.itemLevel}: the top mod tiers can roll; it can be worth something as a crafting base.`));
  return out;
}
/**
 * How a unique is valued (testers didn't know): its roll quality with the best and weakest roll, what every copy sells
 * for (poe.ninja) against copies rolled like this one (the trade price), and who uses it (this build, other 9SKY
 * guides). The trade search is the one already made; poe.ninja is a cached bulk list.
 * ctx: { item, trade, build, ready(), usersOf(name) }
 */
export async function uniqueEval(item, v, ctx) {
  const { trade, build: b, ready, usersOf } = ctx;
  const q = ctx.item.uniqueQuality(item);
  const rank = q?.lines.slice().sort((a, b) => a.q - b.q) ?? [];
  const pick = (x) => (x ? { line: x.line, pct: Math.round(x.q * 100) } : null);
  let all = null;
  try { await ready?.(); all = await Promise.race([trade.ninjaUnique(item.name), new Promise((r) => setTimeout(() => r(null), 8000))]); } catch {}
  const p = v.price, close = p && !p.error && (p.basis === "rolls" || p.basis === "near") && p.median != null ? p.median : null;
  const inBuild = !!(b?.uniques ?? []).find((u) => u.name.toLowerCase() === item.name.toLowerCase());
  return { pct: q?.pct ?? null, best: rank.length > 1 ? pick(rank.at(-1)) : null, worst: rank.length > 1 ? pick(rank[0]) : null, n: rank.length,
    all, close, factor: all && close ? Math.round((close / all) * 10) / 10 : null, basis: p?.basis ?? null, exaltPerDiv: p?.exaltPerDiv ?? trade.exaltPerDiv?.() ?? null,
    build: inBuild ? b.name : null, users: usersOf(item.name).slice(0, 4), corrupted: !!item.corrupted, foil: !!p?.foil };
}
/** Fills v.potential, v.uniqueEval and v.advice; again after the price is in. ctx: potentialOf + uniqueEval + { lang } */
export async function advise(item, v, ctx) {
  try { v.potential = await potentialOf(item, v, ctx); } catch (e) { console.error("potential", e?.message); v.potential = []; }
  if (/^Unique$/i.test(item.rarity) && item.name) try { v.uniqueEval = await uniqueEval(item, v, ctx); } catch (e) { console.error("unique eval", e?.message); }
  const p = v.price;
  const unpriced = white(item);
  const price = unpriced ? { value: null, potential: !!v.potential?.length } : p && !p.error ? { value: p.kind === "ninja" ? p.value : p.median, text: p.text, exaltPerDiv: p.exaltPerDiv, sure: (p.kind === "ninja" || ((p.basis === "exact" || p.basis === "rolls") && (p.reliability === "high" || p.reliability === "medium"))), basis: p.basis, missing: p.missing?.length ?? 0, potential: !!v.potential?.length } : unpriced && v.potential?.length ? { value: null, potential: true } : p;
  v.advice = ctx.item.guidance(item, v, price, item.rarity === "Unique" || /Gem/i.test(item.itemClass) ? ctx.usersOf(item.name) : [], ctx.lang);
}

/* ---------- English ---------- */

/** The card's words in English (Turkish is the key, as in i18n.js): everything T() is given here and in the card. */
export const KART_EN = {
  "Currency Exchange değeri": "Currency Exchange value",
  "1 adet": "1 piece",
  "Elindeki {n} adet": "Your {n}",
  "ya da": "or",
  "Son saatin ortalaması: Ange'nin verdiği oran biraz farklı olabilir. Takas ayrıca altın ister.": "The last hour's average: Ange's rate can differ a little. The exchange also costs gold.",
  "toplam": "total",
  "Tak": "Wear it",
  "Build'ine uygun": "Fits your build",
  "Kullan": "Use it",
  "Sakla": "Keep it",
  "İşe yarar": "Useful",
  "Takma": "Don't wear it",
  "Kaydedildi": "Saved",
  "Doğru taban": "Right base",
  "Sat": "Sell it",
  "Ucuza verme": "Don't undersell",
  "Fiyatına bak": "Check its price",
  "Değeri düşük": "Low value",
  "{n} ölümcül mod": "{n} deadly mods",
  "1 ölümcül mod": "1 deadly mod",
  "Dikkatli gir": "Go in carefully",
  "Girebilirsin": "Safe to run",
  "Canlı fiyat aranıyor": "Looking up live prices",
  "Senin eşyan en az": "Yours is worth at least",
  "Güvenilir": "Reliable",
  "Orta güvenilir": "Fairly reliable",
  "Az güvenilir": "Not very reliable",
  "{a} ilan, {b} satıcı": "{a} listings, {b} sellers",
  "Hızlı": "Quick",
  "Sabırlı": "Patient",
  "Kesin": "Exact",
  "En ucuz ilanlar": "Cheapest listings",
  "sv {n}": "ilvl {n}",
  "kalite {n}": "quality {n}",
  "Benzer ilan yok": "No similar listings",
  "Bu, değersiz demek değil. En az önemsediğin satırın işaretini kaldır, yeniden fiyatla.": "That doesn't mean it's worthless. Untick the line you care about least and price it again.",
  "sonra": "to go",
  "Path of Exile'ın resmi trade sitesi seni 10 dakika engellemesin diye kısa bir ara": "A short pause so Path of Exile's official trade site doesn't block you for 10 minutes",
  "Path of Exile'ın resmi trade sitesi aramalarını geçici olarak engelledi": "Path of Exile's official trade site is refusing your searches for now",
  "Beklemek zorunda değilsin: aynı arama resmi trade sitesinin kendi penceresinde, oyunun üstünde açılır. Beklersen fiyat buraya kendisi gelir.": "You don't have to wait: the same search opens on the official trade site, over the game. If you do wait, the price appears here by itself.",
  "Süre dolunca fiyatı kendisi gelir, bir şey yapma.": "The price comes by itself when the time is up, nothing to do.",
  "Canlı ilanları hemen gör": "See live listings now",
  "Fiyat şimdi aranıyor.": "Looking up the price now.",
  "7 günde": "in 7 days",
  "Saatte {n} divine değerinde el değiştiriyor.": "{n} divine worth changes hands per hour.",
  "Mod'a tıkla, işaretle: bir dahaki waystone'da işaretli gelir.": "Click a mod to mark it: it comes marked on the next waystone.",
  "Ölümcül": "Deadly",
  "Dikkat": "Careful",
  "İyi": "Good",
  "İşaretle": "Mark",
  "Fiziksel DPS": "Physical",
  "Toplam DPS": "Total DPS",
  "Yakın kopyalar": "Copies with close rolls",
  "En iyi roll": "Best roll",
  "En zayıf": "Weakest",
  "Eski eşyan": "Your worn item",
  "Kapat": "Close",
  "poe.ninja fiyatı": "poe.ninja price",
  "Ucuza harcama": "Don't waste it",
  "{g} yap": "Cut {g}",
  "Gem yükselt": "Raise a gem",
  "Support yap": "Cut a support",
  "Lazım değil": "Not needed",
  "Foil unique: yalnızca foil ilanlarla karşılaştırıldı.": "Foil unique: compared with foil listings only.",
  "Senin seçtiğin satırlara göre.": "From the lines you picked.",
  "Rolları buna yakın (±%15) ilanlara göre.": "Based on listings with comparable rolls (±15%).",
  "Rollarının çoğu buna yakın ilanlara göre (hepsi birebir değil).": "Based on listings with most rolls comparable (not all).",
  "Bu rollara yakın ilan az: aynı unique'in bütün kopyalarına göre. İyi roll'lu olan çok daha pahalı olabilir.": "Few listings near these rolls: based on every copy of this unique. A well-rolled one can cost far more.",
  "Güçlü mod'larından biri eksik olan eşyalara göre: seninki daha pahalıya gidebilir.": "From items without one of its strong mods: yours can sell for more.",
  "Birebir aynısı az: aynı mod'ların çoğu, roll'ları biraz düşük ya da yüksek eşyalara göre.": "Few exact matches: based on items with most of the same mods at somewhat lower or higher rolls.",
  "Bu kadar güçlü ilan yok: fiyat daha zayıf eşyalardan geliyor, seninki daha pahalı olabilir.": "Nothing this strong is listed: the price comes from weaker items, yours may be worth more.",
  "Bu roll'larla ilan yok: diğer kopyaların fiyatı yalnızca alt sınır. Seninki çok daha değerli olabilir.": "Nothing listed with these rolls: the other copies' price is only a floor. Yours can be worth far more.",
  "Bu mod'larla ilan yok: aynı tabanın mod'suz fiyatı. Senin eşyan bundan pahalı.": "Nothing listed with these mods: the bare base price. Your item is worth more.",
  "Aramaya uygun mod'u yok: yalnızca aynı türdeki eşyalara göre. Gerçek değeri farklı olabilir.": "No mod worth searching: compared with items of the same kind only. Its real value may differ.",
  "1 mod aramaya girmedi: fiyat eksik olabilir.": "1 mod wasn't searched: the price may be off.",
  "{n} mod aramaya girmedi: fiyat eksik olabilir.": "{n} mods weren't searched: the price may be off.",
  "1 birebir ilan": "1 exact listing",
  "{n} birebir ilan": "{n} exact listings",
  "birebir aynısı satılmıyor": "no exact copy listed",
  "Benzerlere göre": "From similar items",
  "bu roll'lara sahip olmayan kopyalar: alt sınır": "copies without these rolls: the floor",
  "{n} ilan": "{n} listings",
  "Ortalama": "Average",
  "aralık": "range",
  "Önerilen satış": "Suggested ask",
  "Benzer eşyaların satıcılarının %{p}'i chaos istiyor: ilanını chaos ile gir.": "{p}% of sellers of similar items ask chaos: list yours in chaos.",
};
