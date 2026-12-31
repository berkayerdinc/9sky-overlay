// The Yol Haritası's rules, apart from how the page draws them: the road's stops, the gems and gear of a level, what
// changes on the way, the tasks in order and the four doors. The panel (yol-haritasi.js, sayfalar.js, ui.js) and 9SKY
// Vision (scripts/sync-core.mjs) read this one file, as they do kart.mjs. No page, Electron or files here.
//   b      the build       l, t  a level (l: the character's, t: the one looked at)
//   state  { level, lang, done, socketed, pinned, capture, act }: act is the act the character is in (7: endgame), or null
//   T(tr, params)  the page's translator. Texts come back plain, not escaped for HTML.

export const inR = (x, l) => (x.from ?? 1) <= l && l <= (x.to ?? 100);

/* ---------- words ---------- */

/** The Turkish "until" ending of a number, as it is read: 37'ye, 45'e, 60'a. */
export const eTr = (n) => `'${n % 10 ? ["", "e", "ye", "e", "e", "e", "ya", "ye", "e", "a"][n % 10] : { 10: "a", 20: "ye", 30: "a", 40: "a", 50: "ye", 60: "a", 70: "e", 80: "e", 90: "a", 100: "e" }[n] ?? "e"}`;
/** The Turkish "at" ending: 34'te, 40'ta, 45'te (the same as i18n.js, which every window has). */
export const atTr = (n) => `'${n % 10 ? ["", "de", "de", "te", "te", "te", "da", "de", "de", "da"][n % 10] : { 10: "da", 30: "da", 40: "ta", 60: "ta", 70: "te", 90: "da" }[n % 100] ?? "de"}`;
/** A slot's name as the object of a Turkish sentence. */
export const BEL = { Eldiven: "eldiveni", Kemer: "kemeri", Kask: "kaskı", Bot: "botu", Asa: "asayı", Focus: "focus'u", "Gövde zırhı": "gövde zırhını", "Gövde": "gövde zırhını", "Yüzük": "yüzüğü", "Yüzük 1": "birinci yüzüğü", "Yüzük 2": "ikinci yüzüğü", Kolye: "kolyeyi", Charm: "charm'ı", Silah: "silahı", "Sağ el": "sağ elini", "Sol el": "sol elini", "2. set sağ el": "2. setin sağ elini", "2. set sol el": "2. setin sol elini", "3. set sağ el": "3. setin sağ elini", "3. set sol el": "3. setin sol elini" };
export const SLOT_TR = { weapon: "Sağ el", offhand: "Sol el", weapon2: "2. set sağ el", offhand2: "2. set sol el", weapon3: "3. set sağ el", offhand3: "3. set sol el", wand: "Asa", focus: "Focus", staff: "Chiming Staff", body: "Gövde", helmet: "Kask", gloves: "Eldiven", boots: "Bot", ring: "Yüzük 1", ring2: "Yüzük 2", amulet: "Kolye", belt: "Kemer", jewel: "Jewel", flask: "Mana Flask", charm: "Charm" };
export const SLOT_ORDER = ["weapon", "offhand", "weapon2", "offhand2", "weapon3", "offhand3", "helmet", "body", "gloves", "boots", "belt", "amulet", "ring", "ring2", "flask", "charm"];
/** Short names of the stats a slot asks for (item.mjs STAT_TR has the longer ones, with the same keys). */
export const STAT_LBL = { dps: "DPS", attackAdds: "Attack Dmg", attackLevels: "+Attack / Melee", projectileLevels: "+Projectile", minionLevels: "+Minion", fireSpellLevels: "+Fire Spell", coldSpellLevels: "+Cold Spell", lightningSpellLevels: "+Lightning Spell", physSpellLevels: "+Physical Spell", fireDamage: "Fire Dmg", coldDamage: "Cold Dmg", lightningDamage: "Lightning Dmg", attackSpeed: "Attack Speed", critChance: "Crit", critDamage: "Crit Dmg", strength: "Str", dexterity: "Dex", chaosSpellLevels: "+Chaos Spell", spellLevels: "+tüm Spell", chaosLevels: "+Chaos beceri", moreSpellDamage: "more Spell Dmg", spellDamage: "Spell Dmg", chaosDamage: "Chaos Dmg", castSpeed: "Cast Speed", es: "ES", esFlat: "ES", esInc: "%ES", life: "Life", mana: "Mana", res: "direnç", allRes: "tüm direnç", chaosRes: "Chaos direnç", spirit: "Spirit", movementSpeed: "hareket", manaOnKill: "Kill'de Mana", decay: "Decay", intelligence: "Int", manaRegen: "Mana regen", witheredMagnitude: "Withered", skillDuration: "Süre", focusEs: "Focus ES", recovery: "Recovery", chargesUsed: "az şarj", charmDuration: "süre", critSpell: "Spell krit", fireRes: "Fire direnç", coldRes: "Cold direnç", lightningRes: "Lightning direnç", rarity: "Rarity" };
/** Ascendancy trials by order (the usual campaign point for each). */
export const TRIALS = [{ lv: 22, where: "Act 2 · Trial of the Sekhemas ya da Act 3 · Trial of Chaos" }, { lv: 38, where: "Act 3 sonu · ikinci deneme" }, { lv: 60, where: "Ana hikâye sonu · üçüncü deneme" }, { lv: 75, where: "Endgame · dördüncü deneme" }];

/* ---------- the build at a level ---------- */

/** The gem setups by level: every level where a gem or its supports change. */
export function setups(b) {
  const lv = [...new Set(b.gems.flatMap((g) => [g.from, (g.to ?? 100) + 1]))].filter((x) => x <= 100).sort((a, c) => a - c);
  const key = (g) => `${g.skill}|${g.supports.join(",")}`;
  const out = []; let prev = [];
  for (const l of lv) {
    const cur = b.gems.filter((g) => inR(g, l));
    if (!cur.length) continue;
    out.push({ level: l, gems: cur, prev, added: cur.filter((g) => !prev.some((p) => p.skill === g.skill)), removed: prev.filter((p) => !cur.some((g) => g.skill === p.skill)), changed: cur.filter((g) => prev.some((p) => p.skill === g.skill && key(p) !== key(g))) });
    prev = cur;
  }
  return out;
}
/** The tree stage of a level (from–to); builds made before stage ranges: the first stage at or above it. */
export function stageNow(b, l) { const st = b.treeStages ?? []; return st.find((s) => s.from != null && s.from <= l && l <= s.to) ?? st.find((s) => s.from == null && s.level >= l) ?? st.at(-1); }
/** The gems of a level, each skill with its supports once. */
export const yhGem = (b, l) => { const g = new Set(); return b.gems.filter((x) => inR(x, l) && !g.has(`${x.skill}|${x.supports}`) && g.add(`${x.skill}|${x.supports}`)); };
/** The keys a gem and its supports are ticked under (state.socketed). */
export const yhKeys = (g) => [`${g.skill}|*`, ...g.supports.map((s) => `${g.skill}|${s}`)];
/** What isn't socketed yet → [{ g, ana: the skill itself is missing, s: the missing supports }]. */
export const eksikGem = (b, l, socketed) => yhGem(b, l).map((g) => ({ g, ana: !socketed?.[`${g.skill}|*`], s: g.supports.filter((s) => !socketed?.[`${g.skill}|${s}`]) })).filter((x) => x.ana || x.s.length);
/** The road's stops: the build's tree stages; a build with hardly any stage (a single PoB) takes its gem changes. */
export function yhDurak(b) {
  let l = [...new Set((b.treeStages ?? []).map((s) => s.level))].filter((x) => x > 1).sort((a, c) => a - c);
  if (l.length < 3) l = [...new Set([...l, ...setups(b).map((x) => x.level)])].filter((x) => x > 1).sort((a, c) => a - c).filter((x, i, a) => !i || x - a[i - 1] > 2).slice(0, 14);
  if (l.length < 2) l = [...new Set([...l, 16, 31, 45, 54, 61, 65])].sort((a, c) => a - c);
  return l;
}
/** How far along the road a level is, 0–100. */
export function yolOran(b, l) {
  const D = [1, ...yhDurak(b)]; if (l >= D.at(-1)) return 100;
  let i = 0; while (D[i + 1] <= l) i++;
  return Math.round((i + (l - D[i]) / (D[i + 1] - D[i])) / (D.length - 1) * 1000) / 10;
}

/* ---------- gear ---------- */

/** A slot at a level: its stage, what is worn there and how good that is (tone: good, ok, bad, none = unknown). */
export function slotState(s, l, pinned, b) {
  const st = s.stages.find((x) => inR(x, l)) ?? s.stages.filter((x) => (x.to ?? 100) < l).at(-1) ?? s.stages[0];
  const P = pinned ?? {};
  // Two ring slots (Yüzük 1 / Yüzük 2), each judged with its own ring. Builds made before had one "ring" slot for both.
  const oneRing = s.slot === "ring" && !(b?.slots ?? []).some((x) => x.slot === "ring2");
  const worn = oneRing ? [P.ring, P.ring2].filter(Boolean) : P[s.slot] ? [P[s.slot]] : [];
  // A record saved before 0.7.2 has no text to score again: it counts as unknown until it is copied once more.
  const stale = worn.some((w) => w.stale);
  // A worn unique has no points against the slot's stat targets: the player chose it (often what the guide wants).
  const scored = worn.filter((w) => !w.unique && w.score != null), plain = worn.some((w) => !w.unique && w.score == null); // plain: worn, but the guide sets no target for it
  const score = scored.length && !stale ? Math.min(...scored.map((w) => w.score ?? 0)) : null;
  const tone = plain && !stale ? "ok" : worn.length && !scored.length && !stale ? "good" : score == null ? "none" : score >= st.good ? "good" : score >= st.ok ? "ok" : "bad";
  return { st, worn, score, tone, stale };
}
/*
 * Slots the build fills with a unique (build.gear, from its PoB: both rings, belt, flasks…), for "Ne takmalıyım" next to
 * the rare slot targets. Slot targets only come from rare items, so a build planned in uniques listed no slot at all, and
 * Solerai's Radiance (Radiant Grief leveling: in the PoB from 16, wearable from 45) showed nowhere until level 33.
 * Per slot: the unique planned at this level, else the next one; a slot with a rare target at this level keeps that row.
 * Builds made before importer rev 5 have no gear: their uniques' own slots stand in.
 */
export function gearRows(b, l, pinned) {
  const gear = b.gear ?? (b.uniques ?? []).filter((u) => u.slot).map((u) => ({ slot: u.slot, label: SLOT_TR[u.slot] ?? u.slot, name: u.name, from: u.from, to: u.to }));
  const rare = new Set(b.slots.filter((s) => s.stages.some((x) => inR(x, l))).map((s) => s.slot));
  const P = pinned ?? {}, out = [];
  for (const key of [...new Set(gear.map((g) => g.slot))]) {
    if (rare.has(key)) continue;
    const mine = gear.filter((g) => g.slot === key && (g.to ?? 100) >= l).sort((a, c) => a.from - c.from);
    // Flasks and charms have several slots under one key: every one planned now is listed. Nothing planned now: the next
    // one if its PoB stage starts within 12 levels (as "Yakında"), not a level-91 amulet at level 20.
    const now = mine.filter((x) => inR(x, l));
    const pick = now.length ? (key === "flask" || key === "charm" ? now : now.slice(0, 1)) : mine.filter((x) => x.from <= l + 12).slice(0, 1);
    for (const g of pick) {
      // The level it can be worn from: the guide's for this unique (its level requirement), else the PoB stage's.
      const u = (b.uniques ?? []).find((x) => x.name === g.name);
      const from = Math.max(g.from ?? 1, u?.from ?? 1);
      const w = P[key] ?? null, has = w?.name?.toLowerCase() === g.name.toLowerCase();
      out.push({ key, label: g.label, name: g.name, from, later: from > l, worn: w ? [w] : [], tone: has ? "good" : w && !w.stale ? (from > l ? "good" : "ok") : "none", stale: !!w?.stale });
    }
  }
  return out;
}
/** Gear at a level: rare targets and the uniques planned in the other slots, in the order they are worn. */
export function yhEsya(b, l, pinned) {
  const u = gearRows(b, l, pinned), uk = new Set(u.map((x) => x.key));
  const r = b.slots.filter((s) => s.stages.length && (s.stages.some((x) => inR(x, l)) || !uk.has(s.slot))).map((s) => ({ key: s.slot, ad: s.label, s, ...slotState(s, l, pinned, b) }));
  return [...r, ...u.map((x) => ({ ...x, ad: x.label, uq: true, st: null }))].sort((a, c) => SLOT_ORDER.indexOf(a.key) - SLOT_ORDER.indexOf(c.key)).map((x, i, a) => ({ ...x, id: `${x.key}${a.slice(0, i).filter((y) => y.key === x.key).length || ""}` }));
}
/** The worn record of a unique, if it is worn. */
export const giyili = (u, pinned) => Object.values(pinned ?? {}).find((p) => p?.name?.toLowerCase() === u.name.toLowerCase());
const SINIF_RES = { Staves: "staff", Staff: "staff", Quarterstaves: "quarterstaff", Wands: "wand", Wand: "wand", Bows: "bow", Crossbows: "crossbow", Spears: "spear", Sceptres: "sceptre", "One Hand Maces": "mace", "Two Hand Maces": "mace2", "One Hand Swords": "sword", "Two Hand Swords": "sword2", "One Hand Axes": "axe", "Two Hand Axes": "axe2", Daggers: "dagger", Claws: "claw", Flails: "flail", Talismans: "talisman", Quivers: "quiver", Foci: "focus", Focus: "focus", Shields: "shield", Bucklers: "buckler" };
/** The plain picture of a row's slot, by name (the panel: img/slot/<name>.webp). */
export const slotRes = (x) => x.s?.classes?.map((k) => SINIF_RES[k]).find(Boolean) ?? { ring2: "ring", weapon: "mace", offhand: "shield", weapon2: "mace", offhand2: "shield", weapon3: "mace", offhand3: "shield" }[x.key] ?? x.key;
/** The art address of a row: what is worn (when simdi), the planned unique, the base its stage names; null → slotRes. arts: name → address. */
export function esyaRes(x, b, simdi, arts = {}) {
  const taban = x.st?.note?.match(/: ([^:]+)$/)?.[1], un = (n) => (b?.uniques ?? []).find((u) => u.name === n)?.art;
  return (simdi && x.worn?.length ? arts[x.worn[0].name] ?? un(x.worn[0].name) : null) ?? (x.uq ? un(x.name) ?? arts[x.name] : null) ?? arts[taban] ?? null;
}
/** What changes on the way from level a to level c: new, updated and dropped gems, uniques to wear, slots whose target changes. */
export function yhFark(b, a, c, pinned) {
  const A = yhGem(b, a), B = yhGem(b, c), h = (l) => Object.fromEntries(yhEsya(b, l, pinned).filter((x) => !x.uq).map((x) => [x.key, x])), ha = h(a), hc = h(c);
  return { yeni: B.filter((g) => !A.some((x) => x.skill === g.skill)), gunc: B.filter((g) => A.some((x) => x.skill === g.skill) && !A.some((x) => x.skill === g.skill && x.supports.join() === g.supports.join())), giden: A.filter((g) => !B.some((x) => x.skill === g.skill)), uniq: (b.uniques ?? []).filter((u) => u.from > a && u.from <= c && (u.to ?? 100) >= c), slot: Object.values(hc).filter((x) => ha[x.key] && JSON.stringify(ha[x.key].st?.want) !== JSON.stringify(x.st?.want)) };
}

/* ---------- jewels, flasks, charms ---------- */

export const EK_TUR = ["jewel", "flask", "charm"];
/** What a level plans outside the slots → { s: its stage (null: none), sonra: the next stage that has any }. */
export function ekler(b, l) {
  const dolu = (b?.extras ?? []).filter((x) => EK_TUR.some((k) => x[k].length));
  return { s: dolu.find((x) => inR(x, l)) ?? null, sonra: dolu.find((x) => x.from > l) ?? null };
}
const ekSay = (s, T) => EK_TUR.map((k) => { const n = s[k].reduce((a, x) => a + x.n, 0); return n ? T(`{n} ${k}`, { n }) : ""; }).filter(Boolean).slice(0, 2).join(", "); // two kinds: the door has room for no more

/* ---------- the tasks, in order ---------- */

export const yhSay = (ek, T) => { const a = ek.filter((x) => x.ana).length, b = ek.reduce((t, x) => t + x.s.length, 0); return [a ? T("{n} gem", { n: a }) : "", b ? T("{n} destek", { n: b }) : ""].filter(Boolean).join(", "); };
/**
 * What to do at a level, first things first → [{ id, ad: the task, alt?: a line under it, k?: the key ticked in state.done,
 * dg?: its button (Turkish, for T), ... }]. id: gem (ek: eksikGem), asc, agac (url: the tree), zayif (zy: the weak rows
 * of yhEsya), tani (tell what is worn), act… (a campaign choice).
 */
export function yhIsler(b, l, state, T) {
  const done = state.done ?? {};
  let n = 0; // two campaign steps at a time
  return isler(b, l, state, T).filter((x) => !done[gecK(x)] && (!x.id.startsWith("act") || n++ < 2));
}
/**
 * A task put off with "Geç" is kept among the ticks as "skip:<task>", apart from what is really done. What it was about is in
 * the key: gems skipped at one setup come back with the next one, a weak slot when another one is weak too.
 */
export const gecK = (x) => `skip:${x.k ?? (x.ek ? `gem:${Math.max(...x.ek.map((e) => e.g.from ?? 1))}` : x.zy ? `zayif:${x.zy.map((y) => y.id).join("+")}` : x.id)}`;
/** The tasks of this level that were put off. */
export const gecilen = (b, l, state, T) => isler(b, l, state, T).filter((x) => state.done?.[gecK(x)]);
/** The Atlas tree is followed on the site: its planner, and the guide on earning and spending the points. */
export const atlasUrl = (lang) => (lang === "en" ? { agac: "https://ninthskygames.com/en/poe2/atlas-tree", rehber: "https://ninthskygames.com/en/poe2/guides/poe2-how-to-get-atlas-points" } : { agac: "https://ninthskygames.com/tr/poe2/atlas-agaci", rehber: "https://ninthskygames.com/tr/poe2/rehberler/poe2-atlas-puani-nasil-kazanilir" });
function isler(b, l, state, T) {
  const out = [], ek = eksikGem(b, l, state.socketed), done = state.done ?? {}, tr = state.lang !== "en";
  if (ek.length) out.push({ id: "gem", ad: T("Gem'leri tamamla"), ek });
  const ti = (b.ascendancyOrder ?? []).findIndex((a, i) => !done[`asc:${i}`] && l >= (TRIALS[i]?.lv ?? 99) - 4);
  if (ti >= 0) { const a = b.ascendancyOrder[ti]; out.push({ id: "asc", ad: `Ascendancy: ${a.name}`, alt: T(TRIALS[ti]?.where ?? "{n}. deneme", { n: a.trial }), k: `asc:${ti}`, dg: "Aldım" }); }
  const ts = stageNow(b, l);
  if (ts && !done[`tree:${ts.part}`]) out.push({ id: "agac", ad: T("Pasif ağacı ilerlet"), alt: `${T("Aşama {p}: sv {l}{ek} kadar {n} puan.", { p: ts.part, l: ts.to ?? ts.level, ek: eTr(ts.to ?? ts.level), n: ts.points })}${ts.notables?.length ? ` ${T("Hedef: {x}", { x: ts.notables.slice(0, 3).join(", ") })}` : ""}${ts.respec ? ` ${T("Respec: birkaç düğüm silah seti ağaçlarına taşınıyor.")}` : ""}`, k: `tree:${ts.part}`, dg: "Dağıttım", url: ts.url });
  const E = yhEsya(b, l, state.pinned), zy = E.filter((x) => x.tone === "bad"), bl = E.filter((x) => x.tone === "none").length;
  if (zy.length) {
    const n = zy.slice(0, 2).map((x) => T(x.ad)), son = tr ? BEL[n.at(-1)] ?? `${n.at(-1)} slotunu` : n.at(-1), t = T("{x} yükselt", { x: [...n.slice(0, -1), son].join(tr ? " ve " : " and ") });
    out.push({ id: "zayif", ad: t[0].toLocaleUpperCase(tr ? "tr" : "en") + t.slice(1), alt: `${T("Bu seviye için zayıf:")} ${zy.map((y) => T(y.ad)).join(", ")}`, zy });
  }
  if (bl) out.push({ id: "tani", ad: state.capture ? T("Şimdi taktıklarını kopyala") : T("Taktıklarını kaydet"), alt: `${T("{n} slot bilinmiyor.", { n: bl })} ${T("Oyunda I ile karakter ekranını aç, taktığın her eşyada bir kez Ctrl+C. Uygulama oyunun envanterini kendisi okuyamaz.")}` });
  const act = state.act; if (act && b.acts?.[act]) b.acts[act].map((x, i) => [x, `act${act}:${i}`]).filter(([, k]) => !done[k]).forEach(([x, k]) => out.push({ id: k, ad: x, k, dg: "Yaptım" }));
  if (act >= 7 && !done.atlas) { const u = atlasUrl(state.lang); out.push({ id: "atlas", ad: T("Atlas ağacını planla"), alt: T("Atlas puanını nereden kazanacağını ve önce neye harcayacağını sitedeki rehberde bul, ağacını planlayıcıda kur."), k: "atlas", dg: "Planladım", url: u.agac, url2: u.rehber }); }
  return out;
}

/* ---------- the four doors ---------- */

/**
 * The doors under the road for the level looked at → [{ key: gem | esya | uniq | not, title, answer, res }].
 * res, the door's picture: { gem: name }, { esya: a row of yhEsya, simdi: show what is worn }, { unique: a unique with art } or { icon: Remix name }.
 * dar: a narrow window, shorter answers.
 */
export function yhKonu(b, t, state, T, { dar = false } = {}) {
  const l = state.level, git = t !== l, G = yhGem(b, t), E = yhEsya(b, t, state.pinned), ek = git ? [] : eksikGem(b, l, state.socketed), zy = E.filter((x) => x.tone === "bad"), bl = E.filter((x) => x.tone === "none").length;
  const U = b.uniques ?? [], un = U.filter((u) => inR(u, t)), uy = U.filter((u) => u.from > t && u.from <= t + 12), eks = un.filter((u) => !giyili(u, state.pinned)), rem = b.reminders.filter((r) => inR(r, t)), r1 = E.find((x) => ["body", "helmet", "gloves"].includes(x.key)) ?? E[0], uq = eks[0] ?? un[0] ?? uy[0];
  return [
    { key: "gem", title: T("Gem'ler"), answer: git ? T("{n} gem", { n: G.length }) : !G.length ? T("Bu seviyede plan yok") : ek.length ? T("{x} eksik", { x: dar ? T("{n} parça", { n: ek.reduce((a, x) => a + x.s.length + (x.ana ? 1 : 0), 0) }) : yhSay(ek, T) }) : T("Hepsi takılı"), res: G[0] ? { gem: G[0].skill } : { icon: "vip-diamond-line" } },
    { key: "esya", title: T("Ne takmalıyım"), answer: !E.length ? T("Hedef yok") : git ? T("Sv {l} hedefleri", { l: t }) : zy.length ? T("{x} zayıf", { x: dar ? T("{n} slot", { n: zy.length }) : zy.slice(0, 2).map((x) => T(x.ad)).join(", ") }) : bl ? T(dar ? "{n} bilinmiyor" : "{n} slot bilinmiyor", { n: bl }) : T("Hepsi yerinde"), res: r1 ? { esya: r1, simdi: !git } : { icon: "t-shirt-line" } },
    { key: "uniq", title: T("Unique'ler"), answer: un.length && !eks.length && !git ? T("Hepsi takılı") : [eks.length ? T("{n} şimdi", { n: eks.length }) : "", uy.length ? T("{n} yakında", { n: uy.length }) : ""].filter(Boolean).join(", ") || T("Bu seviyede yok"), res: uq?.art ? { unique: uq } : { icon: "vip-diamond-line" } },
    ...(b.extras?.length ? [((x) => ({ key: "ek", title: T("Jewel ve flask"), answer: x.s ? ekSay(x.s, T) : T("Bu seviyede yok"), res: { icon: "flask-line", ek: x.s?.jewel[0] ?? x.s?.flask[0] ?? x.s?.charm[0] } }))(ekler(b, t))] : []),
    { key: "not", title: T("Unutma"), answer: rem.length ? T("{n} savaş notu", { n: rem.length }) : T("Not yok"), res: { icon: "sword-line" } },
  ];
}

/* ---------- English ---------- */

/** Every text this file gives T(), and the slot names a build carries, in English (Turkish is the key, as in i18n.js). */
export const YOL_EN = {
  "Atlas ağacını planla": "Plan your Atlas tree",
  "Atlas puanını nereden kazanacağını ve önce neye harcayacağını sitedeki rehberde bul, ağacını planlayıcıda kur.": "The guide on our site shows where Atlas points come from and what to spend them on first. Build your tree in the planner.",
  "Jewel ve flask": "Jewels & flasks",
  "{n} bilinmiyor": "{n} unknown",
  "{n} jewel": "{n} jewels",
  "{n} flask": "{n} flasks",
  "{n} charm": "{n} charms",
  "Fire direnç": "Fire res",
  "Cold direnç": "Cold res",
  "Lightning direnç": "Lightning res",
  "+tüm Spell": "+all Spells",
  "+Chaos beceri": "+Chaos skills",
  "direnç": "res",
  "tüm direnç": "all res",
  "Chaos direnç": "Chaos res",
  "hareket": "move speed",
  "Kill'de Mana": "Mana on Kill",
  "Süre": "Duration",
  "az şarj": "fewer charges",
  "süre": "duration",
  "Spell krit": "Spell crit",
  "Asa": "Wand",
  "Gövde": "Body",
  "Kask": "Helmet",
  "Eldiven": "Gloves",
  "Bot": "Boots",
  "Yüzük 1": "Ring 1",
  "Yüzük 2": "Ring 2",
  "Kolye": "Amulet",
  "Kemer": "Belt",
  "Act 2 · Trial of the Sekhemas ya da Act 3 · Trial of Chaos": "Act 2 · Trial of the Sekhemas or Act 3 · Trial of Chaos",
  "Act 3 sonu · ikinci deneme": "End of Act 3 · second trial",
  "Ana hikâye sonu · üçüncü deneme": "End of the main story · third trial",
  "Endgame · dördüncü deneme": "Endgame · fourth trial",
  "{n} gem": "{n} gems",
  "{n} destek": "{n} supports",
  "Gem'leri tamamla": "Finish your gems",
  "{n}. deneme": "Trial {n}",
  "Aldım": "Got it",
  "Pasif ağacı ilerlet": "Advance the passive tree",
  "Aşama {p}: sv {l}{ek} kadar {n} puan.": "Stage {p}: {n} points until lv {l}.",
  "Hedef: {x}": "Goal: {x}",
  "Respec: birkaç düğüm silah seti ağaçlarına taşınıyor.": "Respec: a few nodes move to the weapon set trees.",
  "Dağıttım": "Spent them",
  "{x} yükselt": "Upgrade {x}",
  "Bu seviye için zayıf:": "Weak for this level:",
  "Şimdi taktıklarını kopyala": "Now copy what you wear",
  "Taktıklarını kaydet": "Save what you wear",
  "{n} slot bilinmiyor.": "{n} slots unknown.",
  "Oyunda I ile karakter ekranını aç, taktığın her eşyada bir kez Ctrl+C. Uygulama oyunun envanterini kendisi okuyamaz.": "Open the character screen with I in game and press Ctrl+C once on every item you wear. The app can't read the game's inventory itself.",
  "Yaptım": "Done",
  "Gem'ler": "Gems",
  "Bu seviyede plan yok": "No plan at this level",
  "{x} eksik": "{x} missing",
  "{n} parça": "{n} pieces",
  "Hepsi takılı": "All in place",
  "Ne takmalıyım": "What to wear",
  "Hedef yok": "No targets",
  "Sv {l} hedefleri": "Targets at lv {l}",
  "{x} zayıf": "{x} weak",
  "{n} slot": "{n} slots",
  "{n} slot bilinmiyor": "{n} slots unknown",
  "Hepsi yerinde": "All good",
  "Unique'ler": "Uniques",
  "{n} şimdi": "{n} now",
  "{n} yakında": "{n} soon",
  "Bu seviyede yok": "None at this level",
  "Unutma": "Don't forget",
  "{n} savaş notu": "{n} combat notes",
  "Not yok": "No notes",
  "Silah": "Weapon",
  "Sol el": "Off-hand",
  "Gövde zırhı": "Body Armour",
  "Sağ el": "Main hand",
  "2. set sağ el": "Main hand (set 2)",
  "2. set sol el": "Off-hand (set 2)",
  "3. set sağ el": "Main hand (set 3)",
  "3. set sol el": "Off-hand (set 3)",
};
