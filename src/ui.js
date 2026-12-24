// 9SKY Overlay panel. Everything is derived from the snapshot main sends (level, area, build, done…).
// The one switch for everything that says the code is open: the Yenilikler window's part and GitHub in Hakkında.
const ACIK_KAYNAK = true;
let S = null, tab = localStorage.getItem("tab3") || "roadmap", last = null, native = null;
if (tab === "price") tab = "market"; // the Fiyat tab became part of Market (0.7.6)
// App info (version, update state, autostart), the changelog and the feedback form's draft.
let INFO = null, CL = null, TH = null, TH_DAYS = 30, LEAGUES = null;
const loadTrades = async () => { TH = await sky.call("trade-history", TH_DAYS); if (tab === "trades") render(); };
const FB = { name: localStorage.getItem("fbname") ?? "", email: localStorage.getItem("fbemail") ?? "", kind: "bug", message: "", shot: null, busy: false, error: "", sent: null };
const loadInfo = async () => { INFO = await sky.call("app-info"); render(); LEAGUES = await sky.call("leagues").catch(() => null); render(); };
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const inR = (x, l) => (x.from ?? 1) <= l && l <= (x.to ?? 100);
const actOf = () => (S.area ? S.area.act : S.state.level >= 66 ? 7 : null);
const sock = () => S.state.socketed ?? {};
const ico = (name, cls = "i") => { const u = S.build?.icons?.[name]; return u ? `<img class="${cls}" src="${esc(u)}" alt="">` : ""; };
const TITLES = { trades: "Ticaret", updates: "Güncellemeler", feedback: "Geri bildirim", security: "Güvenlik", price: "Fiyat", market: "Market", roadmap: "Yol Haritası", guide: "Ana Hikâye Rehberi", build: "Build", items: "Eşya", route: "Act Rotası", set: "Ayarlar" };
const SLOT_TR = { wand: "Asa", focus: "Focus", staff: "Chiming Staff", body: "Gövde", helmet: "Kask", gloves: "Eldiven", boots: "Bot", ring: "Yüzük 1", ring2: "Yüzük 2", amulet: "Kolye", belt: "Kemer", jewel: "Jewel", flask: "Mana Flask", charm: "Charm" };

const STAT_LBL = { dps: "DPS", attackAdds: "Attack Dmg", attackLevels: "+Attack / Melee", projectileLevels: "+Projectile", minionLevels: "+Minion", fireSpellLevels: "+Fire Spell", coldSpellLevels: "+Cold Spell", lightningSpellLevels: "+Lightning Spell", physSpellLevels: "+Physical Spell", fireDamage: "Fire Dmg", coldDamage: "Cold Dmg", lightningDamage: "Lightning Dmg", attackSpeed: "Attack Speed", critChance: "Crit", critDamage: "Crit Dmg", strength: "Str", dexterity: "Dex", chaosSpellLevels: "+Chaos Spell", spellLevels: "+tüm Spell", chaosLevels: "+Chaos beceri", moreSpellDamage: "more Spell Dmg", spellDamage: "Spell Dmg", chaosDamage: "Chaos Dmg", castSpeed: "Cast Speed", es: "ES", esFlat: "ES", esInc: "%ES", life: "Life", mana: "Mana", res: "direnç", allRes: "tüm direnç", chaosRes: "Chaos direnç", spirit: "Spirit", movementSpeed: "hareket", manaOnKill: "Kill'de Mana", decay: "Decay", intelligence: "Int", manaRegen: "Mana regen", witheredMagnitude: "Withered", skillDuration: "Süre", focusEs: "Focus ES", recovery: "Recovery", chargesUsed: "az şarj", charmDuration: "süre", critSpell: "Spell krit" };
// Language: quest-journal steps carry an English original (text_en); PoB-imported unique notes are generated Turkish.
const stepText = (s) => (S.state.lang === "en" && s.text_en) || s.text;
const whyT = (s) => (S.state.lang === "en" ? String(s ?? "").replace(/^(.+): build'in planladığı unique\.$/, (_, l) => T("{slot}: build'in planladığı unique.", { slot: T(l) })) : s);
const applyStatic = () => { document.documentElement.lang = S.state.lang === "en" ? "en" : "tr"; };

/** The shell around every page (kabuk.js): title bar, menus, notices, the folded strip, the character's world. */
const header = () => { if (S) kabukCiz(); };

/** A verdict line → its meaning colour (green good, red bad, yellow caution, blue info, grey note). */
const lineCls = (l) => {
  const s = String(l);
  if (/^✓/.test(s) || /daha iyi|Şu an tak|Build kullanıyor|kaydedildi|gem'i Contagion|Better than|Wear it now|Build uses|Saved as worn|→ /.test(s) && /^✓/.test(s)) return ["c-good", s.replace(/^✓\s*/, "")];
  if (/^✗/.test(s)) return ["c-bad", s.replace(/^✗\s*/, "")];
  if (/daha zayıf|kullanmıyor|gerekli bir unique değil|Weaker than|doesn't use/.test(s)) return ["c-bad", s];
  if (/daha iyi|Şu an tak|Build kullanıyor|kaydedildi|Better than|Wear it now|Build uses|Saved as worn/.test(s)) return ["c-good", s.replace(/^✔\s*/, "")];
  if (/kesin değil|Not clearly|İki elli:|Two-handed:|kayıtlı değil|couldn't compare|Spirit'in \d+ düşer|You lose \d+ Spirit|onu bulana kadar|until you find it/.test(s)) return ["c-warn", s];
  if (/^Eksik:|istiyor|Seviye \d+–\d+ arası|şimdilik sakla|^Missing:|Requires level|For levels \d+–\d+|keep it for now/.test(s)) return ["c-warn", s];
  if (/^→/.test(s)) return ["c-info", s.replace(/^→\s*/, "")];
  if (/farksız|No different/.test(s)) return ["c-dim", s];
  return ["c-dim", s];
};
const priceCls = (p) => (!p || p.error ? "none" : !p.total || p.low == null ? "none" : p.total < 5 || (!p.unique && p.match < p.of) ? "thin" : "ok");
const priceNote = (p) => T(priceCls(p) === "ok" ? "güvenilir" : priceCls(p) === "thin" ? "az ilan / kısmi eşleşme: tahmini" : "benzer ilan yok");

/* ---------- gem setups by level ---------- */
function setups(b) {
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
const supDiff = (g, prev) => { const p = prev.find((x) => x.skill === g.skill); return p ? { add: g.supports.filter((s) => !p.supports.includes(s)), rem: p.supports.filter((s) => !g.supports.includes(s)) } : { add: g.supports, rem: [] }; };
const missing = (cur) => cur.flatMap((g) => [...(sock()[`${g.skill}|*`] ? [] : [g.skill]), ...g.supports.filter((s) => !sock()[`${g.skill}|${s}`]).map((s) => `${s} → ${g.skill}`)]);

/* ---------- campaign ---------- */
// Where each campaign choice happens, and its label (choices come from the build's 9SKY guide).
const CHOICE_ZONE = { altar: /Valley of the Titans/i, venom: /Venom Crypts/i, tattoo: /Eye of Hinekora/i, sharkfin: /Whakapanu/i, tribal: /Ngakanu|Tribal/i, solitary: /Abandoned Prison/i, pillars: /Pillar/i };
const CHOICE_LABEL = { altar: "Valley of the Titans sunağı", venom: "Venom Draught", tattoo: "Dövmeler", sharkfin: "Shark Fin", tribal: "Tribal Medicine", solitary: "Solitary Confinement", pillars: "Pillar'lar" };
function actChoices(act) {
  const list = Object.entries(S.build?.choices ?? {}).sort((a, b) => a[1].act - b[1].act);
  return list.length ? `<h3>${esc(S.build.name)} · ${T("ana hikâye seçimleri")}</h3><div class="box">${list.map(([k, c]) => `<div class="pickrow${c.act === act ? " now" : c.act < act ? " past" : ""}"><b>Act ${c.act} · ${esc(T(CHOICE_LABEL[k]))}</b><span>${esc(c.text.replace(/^Act \d+ → /, ""))}</span></div>`).join("")}</div>` : "";
}
// Every zone of the current act in order: the one you are in open, earlier ones dimmed.
function actOverview(act) {
  const zones = S.route.filter((x) => x.act === act && !x.town);
  if (!zones.length) return "";
  const at = zones.findIndex((x) => x.id === S.state.areaId);
  const row = (r, i) => {
    const items = [...r.bosses.map((b) => `<li class="kill">${T("Öldür:")} <b>${esc(b)}</b></li>`), ...r.rewards.map((w) => `<li class="rw">${esc(w.from)} → <span class="badge">${esc(T(w.reward))}</span></li>`), ...(r.steps ?? []).map((s) => `<li class="${s.main ? "obj" : "obj opt"}">${esc(stepText(s))}</li>`)];
    const pick = Object.entries(S.build?.choices ?? {}).filter(([k]) => CHOICE_ZONE[k]?.test(r.name)).map(([k]) => `<span class="badge gold">${esc(T(CHOICE_LABEL[k]))}</span>`).join("");
    return `<details class="zrow${i === at ? " now" : at >= 0 && i < at ? " past" : ""}"${i === at ? " open" : ""}><summary><span class="zn">${i + 1}. ${esc(r.name)}</span>${pick}${r.rewards.length ? `<span class="badge">${T("ödül")}</span>` : ""}<span class="note">${T("sv {l}", { l: r.level })}</span></summary>${items.length ? `<ul class="steps">${items.join("")}</ul>` : `<div class="note">${T("Geç, waypoint'i al.")}</div>`}</details>`;
  };
  return `<h3>Act ${act} · ${T("tüm bölgeler")}</h3><div class="box zones">${zones.map(row).join("")}</div>`;
}
function zoneGuide() {
  const st = S.state, r = S.route.find((x) => x.id === st.areaId);
  if (!r) {
    if (S.area?.act >= 7 || /Map|Atlas/i.test(st.areaName ?? "")) return `<div class="box hl"><div class="zone"><b>${esc(T(st.areaName ?? "Endgame"))}</b>${st.areaLevel ? `<span class="badge gold">${T("Bölge {l}", { l: st.areaLevel })}</span>` : ""}</div><div class="note">${T("Endgame: Atlas haritaları. Build sekmesinden son kurulumu ve ağacın son aşamasını kontrol et.")}</div></div>`;
    return `<div class="box hl"><div class="zone"><b>${esc(T(st.areaName ?? "Bölge bekleniyor"))}</b></div><div class="note">${T("Oyunda bir bölgeye girince rehber otomatik açılır.")}</div></div>`;
  }
  const i = S.route.indexOf(r);
  const next = S.route.slice(i + 1).find((x) => x.act === r.act && !x.town);
  const diff = (st.areaLevel ?? r.level) - st.level;
  const steps = [];
  if (r.town) steps.push(`<li>${T("Kasaba: satıcılara bak, gem'lerini kontrol et")}${r.waypoint ? T(", waypoint burada") : ""}.</li>`);
  for (const b of r.bosses) steps.push(`<li class="kill">${T("Öldür:")} <b>${esc(b)}</b></li>`);
  const here = Object.entries(S.build?.choices ?? {}).filter(([k]) => CHOICE_ZONE[k]?.test(r.name));
  for (const w of r.rewards) if (!(here.length && /Seçmeli/.test(w.reward))) steps.push(`<li class="rw">${esc(w.from)} → <span class="badge">${esc(T(w.reward))}</span>${w.points ? ` <span class="badge">${T("+{n} pasif", { n: w.points })}</span>` : ""}</li>`);
  if (r.note) steps.push(`<li class="rw"><span class="badge">${esc(T(r.note))}</span></li>`);
  if (r.waypoint && !r.town) steps.push(`<li>${T("Waypoint'i al.")}</li>`);
  for (const s of r.steps ?? []) steps.push(`<li class="${s.main ? "obj" : "obj opt"}">${esc(stepText(s))} <span class="note">· ${esc(s.quest)}${s.main ? "" : T(" (yan görev)")}</span></li>`);
  // The build's own pick at this stop (from its 9SKY guide).
  for (const [k, c] of here) steps.push(`<li class="pick"><b>${T("Build seçimi")} · ${esc(T(CHOICE_LABEL[k]))}:</b> ${esc(c.text.replace(/^Act \d+ → [^·]+· /, ""))}</li>`);
  if (next) steps.push(`<li class="go">${T("Sonra")} → <span class="next">${esc(next.name)}</span> <span class="note">(${T("sv {l}", { l: next.level })})</span></li>`);
  return `<div class="box hl"><div class="zone"><b>${esc(r.name)}</b><span>${diff !== 0 ? `<span class="badge ${diff > 2 ? "red" : diff >= -2 ? "yellow" : ""}" title="${T(diff > 2 ? "Bölge senden yüksek: dikkat" : diff >= -2 ? "Seviyene uygun" : "Bölge senden düşük: rahat")}">${diff > 0 ? "+" : ""}${diff}</span>` : ""} <span class="badge blue">Act ${r.act}</span></span></div><ul class="steps">${steps.join("")}</ul></div>`;
}

/* ---------- items ---------- */
function itemCard(v) {
  if (!v) return `<div class="box note">${T("Oyunda bir eşyanın üstüne gel ve <b>Ctrl+C</b> yap: build'e göre değerlendirme, takılı eşyanla karşılaştırma ve trade fiyatı burada çıkar.")}</div>`;
  const rc = `r-${String(v.rarity ?? "normal").toLowerCase()}`;
  const cmp = v.compare?.length ? `<table class="cmp"><tr><th>Stat</th><th>${T("Takılı")}</th><th>${T("Bu")}</th><th>${T("Fark")}</th></tr>${v.compare.map((c) => `<tr><td>${esc(c.label)}</td><td>${c.worn}</td><td>${c.now}</td><td class="${c.diff > 0 ? "plus" : c.diff < 0 ? "minus" : ""}">${c.diff > 0 ? "+" : ""}${c.diff}</td></tr>`).join("")}</table>` : "";
  const p = v.price;
  const price = p ? (p.error ? `<div class="price note">${esc(p.error)}</div>` : `<div class="price ${priceCls(p)}"><div class="row" style="justify-content:space-between"><span class="note">${T("Tahmini değer")}</span><span class="v">${curText(esc(p.text), 18)}</span></div><div class="note"><span class="${priceCls(p) === "ok" ? "c-good" : priceCls(p) === "thin" ? "c-warn" : "c-bad"}">${priceNote(p)}</span> · ${T("{n} ilan", { n: p.total ?? 0 })}${p.sellers ? ` · ${T("{n} satıcı", { n: p.sellers })}` : ""}</div>${p.url ? `<div class="row" style="margin-top:4px"><button class="btn" data-open="${esc(p.url)}">${T("Trade'de aç")}</button></div>` : ""}</div>`) : v.slot || v.rarity === "Unique" ? `<div class="price note">${T("Fiyat aranıyor…")}</div>` : "";
  return `<div class="item ${rc}"><div class="ih">${v.name && v.name !== v.base ? `<div class="n">${esc(v.name)}</div>` : ""}<div class="b">${esc(v.base ?? v.title)}</div></div>
    <div class="verdict v-${v.tone}">${esc(v.title)}</div>
    <div class="lines">${v.lines.map((l) => { const [c, t] = lineCls(l); return `<div class="ln ${c}">${esc(t)}</div>`; }).join("")}</div>
    ${cmp ? `<div class="lines">${v.worn ? `<div class="note">${T("Takılı:")} ${esc(v.worn)}</div>` : ""}${cmp}</div>` : ""}
    ${price}
    ${adviceBox(v.advice)}
    ${v.slot && !S.state.capture ? `<div class="lines"><button class="btn" id="pin">${T("Bunu taktım, kaydet")}</button></div>` : ""}</div>`;
}

// The stage the player's level is in (from–to); builds made before stage ranges: the first stage at or above it.
/** " · Set 2": the weapon set a gem is used from at this level, only when the build says so ("Set 1" stood on every gem before). */
const setAd = (g, l) => { const s = g.sets ? g.sets.find((x) => x.from <= l && l <= x.to)?.set : g.set; return s ? `Set ${esc(String(s))}` : ""; };
function stageNow(b, l) { const st = b.treeStages ?? []; return st.find((s) => s.from != null && s.from <= l && l <= s.to) ?? st.find((s) => s.from == null && s.level >= l) ?? st.at(-1); }
function checks(prefix, items) { return items.map((t, i) => { const k = `${prefix}:${i}`, d = S.state.done[k]; return `<label class="check${d ? " done" : ""}"><input type="checkbox" data-k="${k}"${d ? " checked" : ""}><span>${esc(t)}</span></label>`; }).join(""); }


/* ---------- Yol Haritası: where am I, what to do, wear and buy, what comes next ---------- */
// Ascendancy trials by order (the usual campaign point for each).
const TRIALS = [{ lv: 22, where: "Act 2 · Trial of the Sekhemas ya da Act 3 · Trial of Chaos" }, { lv: 38, where: "Act 3 sonu · ikinci deneme" }, { lv: 60, where: "Ana hikâye sonu · üçüncü deneme" }, { lv: 75, where: "Endgame · dördüncü deneme" }];
function slotState(s, l) {
  const st = s.stages.find((x) => inR(x, l)) ?? s.stages.filter((x) => (x.to ?? 100) < l).at(-1) ?? s.stages[0];
  const P = S.state.pinned;
  // Two ring slots (Yüzük 1 / Yüzük 2), each judged with its own ring. Builds made before had one "ring" slot for both.
  const oneRing = s.slot === "ring" && !(S.build?.slots ?? []).some((x) => x.slot === "ring2");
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
const SLOT_ORDER = ["weapon", "offhand", "weapon2", "offhand2", "helmet", "body", "gloves", "boots", "belt", "amulet", "ring", "ring2", "flask", "charm"];
function gearRows(b, l) {
  const gear = b.gear ?? (b.uniques ?? []).filter((u) => u.slot).map((u) => ({ slot: u.slot, label: SLOT_TR[u.slot] ?? u.slot, name: u.name, from: u.from, to: u.to }));
  const rare = new Set(b.slots.filter((s) => s.stages.some((x) => inR(x, l))).map((s) => s.slot));
  const P = S.state.pinned ?? {}, out = [];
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
/* ---------- shared bits (Item info, Trades): login line, advice box ---------- */
const ago = (iso) => { const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000)); return m < 60 ? T("{n} dk", { n: m }) : m < 1440 ? T("{n} sa", { n: Math.round(m / 60) }) : T("{n} g", { n: Math.round(m / 1440) }); };
// Same as trade.fmt: cheap amounts keep two significant digits instead of reading "0 ex".
const sig2 = (x) => Number(x.toPrecision(2));
const fmtDiv = (div, exPer) => (div == null ? "?" : div >= 1 ? `${Math.round(div * 10) / 10} div` : exPer ? (div * exPer >= 1 ? `${Math.round(div * exPer * 10) / 10} ex` : `${sig2(div * exPer)} ex`) : `${div >= 0.01 ? Math.round(div * 1000) / 1000 : sig2(div)} div`);
// What the player can do with the item: a direction (keep, sell on trade, vendor), never a verdict.
const adviceBox = (list) => (list?.length ? `<div class="advice"><div class="h">${T("Ne yapabilirsin")}</div>${list.map((s) => `<div class="ln">${esc(s)}</div>`).join("")}</div>` : "");

// Feature modules: src/features/<name>/view.js registers FEATURES[<tab>] = { nav: { icon, label, title },
// view() → html, onOpen?(), onClick?(el, event) → true when handled, noBuild?: true (works without a build).
// main lists the modules ("features"); their view.js / view.css load at start and the menu lists them.
const FEATURES = {};
async function loadFeatures() {
  const list = await sky.call("features");
  for (const f of list) {
    // A feature's styles join the layer of the earlier markup, so they never reach the shell or the road.
    if (f.css) { const l = document.createElement("style"); l.textContent = `@import url("features/${f.name}/view.css") layer(${f.name === "tour" || f.name === "wheel" ? "kabuk" : "taban"});`; document.head.appendChild(l); }
    await new Promise((res) => { const s = document.createElement("script"); s.src = `features/${f.name}/view.js`; s.onload = res; s.onerror = res; document.body.appendChild(s); });
  }
  render();
}

// Pages that still have their earlier markup; the others are in sayfalar.js (SAYFALAR_ALEM) and yol-haritasi.js.
const views = {
  trades() {
    const H = TH;
    if (!H) return `<div class="box note">${T("Yükleniyor…")}</div>`;
    const days = TH_DAYS;
    const since = days ? Date.now() - days * 864e5 : 0;
    const rows = H.history.filter((h) => Date.parse(h.t) >= since);
    const L = S.state.lang === "en" ? "en-GB" : "tr-TR";
    const num = (n) => (Math.round(n * 100) / 100).toLocaleString(L);
    const cards = Object.entries(H.summary).sort((a, b) => (b[1].sold + b[1].bought) - (a[1].sold + a[1].bought));
    const byDay = {};
    // Grouped by the player's own calendar day (history times are UTC).
    const localDay = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
    for (const h of rows) (byDay[localDay(h.t)] ??= []).push(h);
    const dayName = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString(L, { weekday: "long", day: "numeric", month: "long" });
    return `<div class="box hl"><div class="row" style="justify-content:space-between"><div><b style="font-size:16px">${T("Ticaret takibi")}</b><div class="note">${T("Fısıltıyla gelen ve trade penceresinde biten takaslar oyunun kaydından otomatik eklenir (overlay kapalıyken yapılanlar da açılınca eklenir); trade penceresindeki Tamamlandı butonu da kaydeder. Hideout'a gidip merchant sandığından anında satın alma / Merchant's Tab satışları oyunun kaydına yazılmadığı için takip edilemez.")}</div></div>
        <div class="row">${[[7, T("7 gün")], [30, T("30 gün")], [0, T("Tümü")]].map(([d, l]) => `<button class="chip${days === d ? " on" : ""}" data-thdays="${d}">${l}</button>`).join("")}</div></div></div>
      ${cards.length ? `<div class="tsum">${cards.map(([c, s]) => `<div class="box tcard"><div class="row" style="justify-content:space-between"><b>${curIco(c, 22)} ${esc(c[0].toUpperCase() + c.slice(1))}</b><span class="note">${T("{a} satış · {b} alış", { a: s.sold, b: s.bought })}</span></div>
          <div class="tnums"><div><span class="note">${T("Kazanç")}</span><b class="c-good">${num(s.earned)}</b></div><div><span class="note">${T("Harcama")}</span><b class="c-bad">${num(s.spent)}</b></div><div><span class="note">${T("Kâr")}</span><b class="${s.profit >= 0 ? "c-good" : "c-bad"}">${s.profit >= 0 ? "+" : ""}${num(s.profit)}</b></div></div></div>`).join("")}</div>` : ""}
      <h3>${T("Geçmiş")}</h3>
      ${rows.length ? Object.entries(byDay).map(([d, list]) => `<div class="box"><div class="row" style="justify-content:space-between;margin-bottom:4px"><b>${dayName(d)}</b><span class="note">${T("{n} takas", { n: list.length })}</span></div><table class="lst thist"><tr><th></th><th>${T("Eşya")}</th><th>${T("Oyuncu")}</th><th>${T("Fiyat")}</th><th>${T("Saat")}</th></tr>${list.map((h) => `<tr><td><span class="badge ${h.dir === "sold" ? "" : "red"}">${h.dir === "sold" ? T("Satış") : T("Alış")}</span></td><td>${esc(h.item)}</td><td class="note">${esc(h.name)}</td><td><b>${num(h.amount)} ${curIco(h.currency) || esc(h.currency)}</b></td><td class="note">${new Date(h.t).toLocaleTimeString(L, { hour: "2-digit", minute: "2-digit" })}</td></tr>`).join("")}</table></div>`).join("") : `<div class="box note">${T("Bu dönemde kayıtlı takas yok. Biri senden bir şey satın alınca ya da sen bir satıcıdan alınca burada görünür.")}</div>`}
      <div class="row" style="margin-top:6px"><button class="btn" id="thexport"${H.history.length ? "" : " disabled"}>${T("CSV olarak indir")}</button>${H.history.length ? `<a class="c-bad" id="thclear" style="margin-left:auto">${T("Geçmişi temizle")}</a>` : ""}</div>`;
  },
  feedback() {
    const f = FB;
    const kinds = [["bug", T("Hata")], ["idea", T("Öneri")], ["other", T("Diğer")]];
    const inp = "width:100%;background:var(--kuyu);border:1px solid var(--frame2);color:var(--txt);border-radius:4px;padding:8px 10px;font:14px var(--sans)";
    if (f.sent) return `<div class="box hl"><b style="font-size:16px">${T("Teşekkürler, mesajın bize ulaştı.")}</b><div class="note" style="margin-top:4px">${T("Kayıt numarası: {id}. Gerekirse e-postayla dönüş yapacağız.", { id: esc(f.sent) })}</div><div class="row" style="margin-top:10px"><button class="btn" id="fbnew">${T("Yeni mesaj yaz")}</button></div></div>`;
    return `<div class="box"><div class="note" style="margin-bottom:10px">${T("Bir hata mı buldun, bir fikrin mi var? Yaz, ekran görüntüsü ekle; doğrudan bize gelir.")}</div>
        <div class="fbgrid"><label>${T("Ad soyad")}<input id="fbname" maxlength="80" value="${esc(f.name)}" style="${inp}"></label><label>${T("E-posta")}<input id="fbemail" type="email" maxlength="120" value="${esc(f.email)}" style="${inp}"></label></div>
        <div class="row" style="margin:10px 0">${kinds.map(([k, l]) => `<button class="chip${f.kind === k ? " on" : ""}" data-fbkind="${k}">${l}</button>`).join("")}</div>
        <label>${T("Mesajın")}<textarea id="fbmsg" rows="6" maxlength="4000" placeholder="${T("Ne oldu, ne bekliyordun? Hata ise hangi sekmede ve ne yaparken oldu?")}" style="${inp};resize:vertical">${esc(f.message)}</textarea></label>
        <div class="row" style="margin-top:10px"><button class="btn" id="fbpick">${T("Ekran görüntüsü seç")}</button><button class="btn" id="fbpaste">${T("Panodan yapıştır")}</button><span class="note">${T("Win+Shift+S ile ekranın bir kısmını kopyalayıp yapıştırabilirsin. En fazla 5 MB.")}</span></div>
        ${f.shot ? `<div class="shot"><img src="${f.shot.preview}" alt=""><div><div>${esc(f.shot.name)} · ${Math.round(f.shot.size / 1024)} KB</div><a class="c-bad" id="fbclear">${T("Kaldır")}</a></div></div>` : ""}
        <div class="note" style="margin-top:10px">${T("Gönderince adın, e-postan, mesajın, ekran görüntüsü, uygulama ve Windows sürümün 9SKY'ye iletilir. Yalnızca sana dönüş yapmak ve uygulamayı düzeltmek için kullanılır.")}</div>
        ${f.error ? `<div class="note c-bad" style="margin-top:6px">${esc(f.error)}</div>` : ""}
        <div class="row" style="margin-top:10px"><button class="btn pri" id="fbsend"${f.busy ? " disabled" : ""}>${f.busy ? T("Gönderiliyor…") : T("Gönder")}</button></div></div>`;
  },
  security() {
    const L = S.state.lang === "en" ? "en" : "tr";
    const sec = [
      [T("Şifren bizde değil"), T("Trade için giriş, pathofexile.com'un kendi giriş sayfasında yapılır; bu sayfa uygulamanın içinde ayrı bir pencerede açılır. Şifreni biz görmeyiz ve kaydetmeyiz.")],
      [T("Oturum yalnızca senin bilgisayarında"), T("Giriş isteğe bağlıdır. Oturum çerezi o pencerenin yerel deposunda, senin bilgisayarında durur ve yalnızca o pencerede açtığın sitede kullanılır. Fiyat sorguları ve Market aramaları bu çerezi göndermez. Ayarlar'daki \"Trade oturumunu kapat\" ile istediğin an silebilirsin.")],
      [T("Neyi okuyoruz?"), T("Oyunun log dosyasını (Client.txt: bölge, seviye ve trade fısıltıları) ve oyunda bir eşyanın üstünde Ctrl+C yaptığında kopyalanan eşya metnini. Loot filtre dosyanı ve oyunun Build Planner klasörünü yalnızca o özellikleri kullandığında okur ve yazarız. Oyunun belleğine dokunmayız. Oyuna yalnızca sen bir butona ya da kendi kurduğun sohbet kısayoluna bastığında tek bir sohbet satırı yazarız (ör. /invite).")],
      [T("Nereye ne gidiyor?"), T("Trade aramaları pathofexile.com'a, currency fiyatları poe.ninja'ya gider; rehber verisi ve görseller ninthskygames.com'dan gelir. Geri bildirim formu yalnızca sen Gönder'e basınca gönderilir.")],
      [T("Reklam ve takip yok"), T("Uygulamada reklam, takip kodu ya da kullanım analitiği yok.")],
      [T("Resmî değildir, GGG onayı yoktur"), T("9SKY Overlay bağımsız bir hayran aracıdır; Grinding Gear Games ile bağlantılı değildir ve onların onayını ya da iznini taşımaz. Her buton ya da kısayol oyuna tek bir sohbet satırı yazar; otomatik alım satım, tıklama ya da zamanlı komut yok. Hideout'a gitmek resmî sitede senin tıklamanla olur. Fiyatlar trade sitesinin belgelenmemiş aramasından gelir. Hiçbir üçüncü parti araç için sıfır risk sözü verilemez.")],
      [T("Güncellemeler güvenli kaynaktan"), T("Yeni sürümler yalnızca ninthskygames.com'dan iner. Bizden geldiği doğrulanmayan hiçbir güncelleme kurulmaz.")],
      [T("Verilerini silmek"), T("Uygulamayı Windows Ayarlar → Uygulamalar'dan kaldırabilirsin. Build'lerin ve ayarların %APPDATA%\\9SKY Overlay klasöründe durur; tamamen silmek için bu klasörü de sil.")],
    ];
    return `<div class="box hl"><b style="font-size:16px">${T("Hesabın ve verilerin")}</b><div class="note" style="margin-top:4px">${T("9SKY Overlay ücretsiz, Grinding Gear Games ile bağlantısı olmayan bir topluluk aracıdır.")}</div></div>
      ${sec.map(([h, b]) => `<div class="box sec"><b>${h}</b><div>${b}</div></div>`).join("")}
      <div class="note">${T("Ayrıntılar sitede:")} <a data-open="https://ninthskygames.com/${L}/overlay/${L === "en" ? "security" : "guvenlik"}">ninthskygames.com</a></div>`;
  },
  guide() {
    const b = S.build, l = S.state.level;
    const cur = b ? b.gems.filter((g) => inR(g, l)) : [];
    const miss = missing(cur);
    const nx = b ? setups(b).find((x) => x.level > l) : null;
    const act = actOf();
    return `<div class="legend"><span><i style="background:var(--good)"></i>${T("tamam / iyi")}</span><span><i style="background:var(--bad)"></i>${T("eksik / kötü")}</span><span><i style="background:var(--mid)"></i>${T("dikkat")}</span><span><i style="background:var(--info)"></i>${T("bilgi / yön")}</span></div>${zoneGuide()}
      ${last ? `<h3>${T("Son eşya")}</h3>${itemCard(last)}` : ""}
      ${b ? `<h3>Build</h3><div class="box">${miss.length ? `<div><span class="badge red">${T("{n} eksik gem", { n: miss.length })}</span> <a data-tab="build">${T("göster")}</a></div>` : `<div><span class="badge">${T("✓ Gem'lerin tamam")}</span></div>`}
        ${nx ? `<div class="note c-info" style="margin-top:4px">→ ${T("Seviye {l}", { l: nx.level })}: ${[...nx.added.map((g) => `+${esc(g.skill)}`), ...nx.changed.map((g) => `↻${esc(g.skill)}`), ...nx.removed.map((g) => `−${esc(g.skill)}`)].join(" ")}</div>` : ""}
        ${b.reminders.filter((r) => inR(r, l)).slice(0, 2).map((r) => `<div class="note c-warn">! ${esc(r.text)}</div>`).join("")}</div>` : ""}
      ${act && act < 7 ? actChoices(act) + actOverview(act) : ""}
      ${b && act && b.acts[act] ? `<h3>${act >= 7 ? "Endgame" : `Act ${act}`} ${T("build adımları")}</h3><div class="box">${checks(`act${act}`, b.acts[act])}</div>` : ""}`;
  },
  route() {
    const act = actOf() ?? 1;
    const acts = [1, 2, 3, 4, 5, 6];
    const sel = Number(localStorage.getItem("routeAct")) || act;
    return `<div class="row" style="margin-bottom:6px">${acts.map((a) => `<button class="btn${a === sel ? " pri" : ""}" data-act="${a}">Act ${a}</button>`).join("")}</div>
      ${S.route.filter((r) => r.act === sel).map((r) => `<div class="box${r.id === S.state.areaId ? " hl" : ""}"><div class="zone"><b style="font-size:13.5px">${esc(r.name)}</b><span class="note">${T("sv {l}", { l: r.level })}${r.town ? ` · ${T("kasaba")}` : ""}${r.waypoint ? " · WP" : ""}</span></div>${r.bosses.length ? `<div style="color:var(--txt)">⚔ ${r.bosses.map(esc).join(", ")}</div>` : ""}${r.rewards.map((w) => `<span class="badge">${esc(T(w.reward))}</span> `).join("")}${r.note ? `<div class="note">${esc(T(r.note))}</div>` : ""}</div>`).join("")}
      <h3>${T("Act {n} görevleri", { n: sel })}</h3>${S.quests.filter((q) => q.act === sel).map((q) => `<div class="box"><span class="set">${T(q.type === "main" ? "ana" : "yan")}</span><b style="font-family:var(--serif)">${esc(q.name)}</b><div class="note">${esc(q.summary)}</div>${q.rewards.length ? q.rewards.map((x) => `<span class="badge gem">${esc(x)}</span> `).join("") : ""}</div>`).join("")}`;
  },
};

function render() {
  if (!S) return;
  applyStatic();
  header();
  if (S.state.collapsed) return; // only the strip is on screen
  const top = $("#syg")?.scrollTop ?? 0, once = $("#syg")?.dataset.t;
  // Inner scroll areas marked .keep-scroll (the Market's filter panel) keep their place across redraws,
  // so opening a dropdown or ticking a filter doesn't throw the panel back to the top.
  const keep = [...document.querySelectorAll(".keep-scroll[id]")].map((el) => [el.id, el.scrollTop]);
  const f = FEATURES[tab];
  // First start (after the tour) or an install from before 0.7.7: pick a build first.
  // Only tabs that need a build give way to it; Market, Trades, Economy and the rest open without one.
  const free = f?.noBuild || ["route", "guide", "market", "trades", "updates", "feedback", "security"].includes(tab);
  const welcome = !S.state.build && !S.state.buildChosen && localStorage.getItem("tour-done-1") && !free;
  if ((welcome || tab === "pick" || tab === "set" || !S.build) && !siteList) loadSite();
  // The road is also the page without a build: it says how to start.
  const t = welcome && tab !== "roadmap" ? "pick" : S.build || free || ["set", "pick", "roadmap", "items"].includes(tab) ? tab : "pick";
  yenilikler();
  if (t === "roadmap") { yolHaritasi(); return; }
  $("#app").classList.remove("acik", "kapali", "bosd", "b1", "b2", "b3");
  if (SAYFALAR_ALEM[t]) { SAYFALAR_ALEM[t].ciz(); return; }
  if (!FEATURES[t] && !views[t]) return; // a feature page whose module is still loading
  $("#main").innerHTML = sayfaKabi(t, FEATURES[t] ? FEATURES[t].view() : views[t]());
  bantTablo();
  $("#syg").dataset.t = t; if (once === t) $("#syg").scrollTop = top;
  for (const [id, y] of keep) { const el = document.getElementById(id); if (el) el.scrollTop = y; }
}
const go = (t) => { tab = t; localStorage.setItem("tab3", t); if ($("#syg")) $("#syg").scrollTop = 0; menuKapat(); render(); if (t === "build" || t === "roadmap") refreshNative(); if (t === "set") loadSite(); if (t === "updates" || t === "set") loadInfo(); if (t === "trades") loadTrades(); if (t === "updates" && !CL) sky.call("changelog").then((c) => { CL = c; render(); }); FEATURES[t]?.onOpen?.(); };
let snfSec = null; // the class picked on the start road: its builds come first
let siteList = null, ownBuild = false; // ownBuild: the picker opens with its PoB field
let siteLoading = false;
async function loadSite() {
  if (siteList || siteLoading) return;
  siteLoading = true;
  try { siteList = await sky.call("site-builds"); } catch { siteList = []; } finally { siteLoading = false; }
  render();
}
async function busy(btn, fn) { const t = btn?.innerHTML; if (btn) { btn.disabled = true; btn.textContent = "…"; } try { return await fn(); } finally { if (btn) { btn.disabled = false; btn.innerHTML = t; } } }
async function refreshNative() { native = await sky.call("native-status"); if (tab === "build" || tab === "roadmap") { const n = $("#nstat"); if (n) n.textContent = native?.has ? T("{a}/{b} aşama oyunda", { a: native.installed, b: native.total }) : ""; if (S?.build) bpGovde(); } }

document.addEventListener("click", async (e) => {
  const t = e.target.closest("button, a, input") ?? e.target, tid = t.dataset?.id ?? t.id;
  if (t.dataset?.gr != null) return menuAc(t, e.detail === 0);
  if (tid === "charbtn" || tid === "ccswap") { await charMenu(); return; }
  if (!e.target.closest?.("#nav, #charmenu")) menuKapat();
  if (t.dataset?.t && t.closest("#nav")) return go(t.dataset.t);
  if (t.dataset?.sv) { S = await sky.call("set-level", S.state.level + Number(t.dataset.sv)); $("#lvl").value = S.state.level; render(); return; }
  if (tid === "haberx") { haberKapali = `${INFO?.update?.state}|${INFO?.update?.version}`; header(); return; }
  if (tid === "sinirx") { sinirBasla(0); return; }
  if (await yhTikla(t)) return;
  if (await sfTikla(t)) return;
  if (t.dataset.tab) return go(t.dataset.tab);
  for (const f of Object.values(FEATURES)) if (f.onClick && (await f.onClick(t, e))) return;
  if (t.dataset.k) { S = await sky.call("toggle-step", t.dataset.k); render(); }
  if (t.dataset.g) { S = await sky.call("toggle-gem", t.dataset.g); render(); }
  if (t.dataset.b) { S = await sky.call("set-build", t.dataset.b); if (tab === "pick") { go("build"); return; } render(); }
  if (tid === "pkown") { ownBuild = true; go("pick"); return; }
  if (tid === "pkskip") { S = await sky.call(S.state.build ? "clear-build" : "skip-build"); if (tab === "pick") { go("route"); return; } render(); }
  if (t.dataset.unpin) { S = await sky.call("unpin", t.dataset.unpin); render(); }
  if (t.dataset.act) { localStorage.setItem("routeAct", t.dataset.act); render(); }
  if (t.dataset.open) sky.call("open", t.dataset.open);
  if (t.dataset.tradeSlot || t.dataset.tradeUnique) { const site = !!t.dataset.site; const r = await busy(t, () => (t.dataset.tradeSlot ? sky.call("trade-slot", t.dataset.tradeSlot, site, t.dataset.title) : sky.call("trade-unique", t.dataset.tradeUnique, site))); if (r) flash(r.msg); }
  if (tid === "poelogin") sky.call("poe-login");
  if (tid === "pin") { S = await sky.call("pin-last"); render(); }
  if (tid === "capture") { S = await sky.call("capture"); render(); }
  if (tid === "native") { const r = await sky.call("install-native"); flash(r.msg); refreshNative(); }
  if (tid === "native-clear") { if (!(await sor({ h: T("Oyundaki 9SKY rehberleri silinsin mi?"), p: [T("Overlay'deki build'lerin ve ilerlemen kalır."), T("Oyunda seçili planın silinirse oyun \"Failed to load build plan\" uyarısı verir: P → Build Planner'dan başka bir plan seç ya da build'i tekrar gönder.")], ok: T("Oyundan temizle") }))) return; const r = await sky.call("clear-native"); flash(r.msg); refreshNative(); }
  if (tid === "ct") { S = await sky.call("click-through"); render(); }
  if (tid === "pinwin") { S = await sky.call("pin-window"); render(); }
  if (tid === "fold") { menuKapat(); S = await sky.call("collapse", !S.state.collapsed, SERIT_H); render(); }
  if (tid === "pick") { S = await sky.call("pick-log"); if (S.state.logFile) YH.logYok = false; render(); }
  if (tid === "addpob") { const r = await busy(t, () => sky.call("import-pob", $("#pobin").value, $("#pobname").value)); flash(r.msg); if (r.ok) { S = r.snap; PS.ekle = false; PS.sec = null; loadSite(); if (tab === "pick") { go("build"); return; } render(); } }
  if (t.dataset.site) { const r = await busy(t, () => sky.call("add-site-build", t.dataset.site)); flash(r.msg); if (r.ok) { S = r.snap; loadSite(); if (tab === "pick") { go("build"); return; } render(); } }
  if (tid === "pob") { await sky.call("copy", S.build.pob); flash(T("PoB kodu kopyalandı")); }
  if (tid === "guidebtn") sky.call("open", S.build.guide);
  if (tid === "x") sky.call("close-win");
  if (tid === "min") sky.call("minimize");
  if (t.dataset.thdays != null) { TH_DAYS = Number(t.dataset.thdays); await loadTrades(); }
  if (tid === "thexport") { const r = await sky.call("trade-export"); if (r.msg) flash(r.msg); }
  if (tid === "thclear") { if (await sor({ h: T("Ticaret geçmişinin tamamı silinsin mi?"), p: [T("{n} kayıt silinir. Bu geri alınamaz.", { n: TH?.history?.length ?? 0 })], ok: T("Geçmişi temizle") })) { await sky.call("trade-clear"); await loadTrades(); } }
  if (tid === "updnow" || tid === "updinstall") sky.call("update-install");
  if (tid === "updsite") sky.call("update-site");
  if (tid === "charaskx") { await sky.call("char-ask-close"); return; }
  if (t.closest?.("[data-char]")) { const n = t.closest("[data-char]").dataset.char; menuKapat(); S = await sky.call("set-char", n); render(); flash(n ? T("Karakter: {n}", { n }) : T("Yeni karakter: hangi build'i oynadığını seç.")); return; }
  if (t.dataset?.league !== undefined && t.closest?.("[data-league]")) { LEAGUES = await sky.call("set-league", t.dataset.league); render(); flash(T("Fiyat ligi: {l}", { l: LEAGUES.current ?? "?" })); return; }
  if (tid === "upddl") { INFO = { ...INFO, update: await sky.call("update-download") }; render(); }
  if (tid === "updcheck") { INFO = { ...INFO, update: await sky.call("update-check") }; render(); }
  if (t.dataset.lang) { await sky.call("set-lang", t.dataset.lang); }
  if (t.dataset.popsecs != null) { INFO = { ...INFO, popupSecs: await sky.call("set-popup-secs", Number(t.dataset.popsecs)) }; render(); }
  if (tid === "poelogout") { await sky.call("poe-logout"); flash(T("Trade oturumu kapatıldı.")); render(); }
  if (t.dataset.fbkind) { fbKeep(); FB.kind = t.dataset.fbkind; render(); }
  if (tid === "fbpick" || tid === "fbpaste") { fbKeep(); const r = await sky.call(tid === "fbpick" ? "shot-pick" : "shot-paste"); if (r.ok) FB.shot = r.shot; else if (r.msg) flash(r.msg); render(); }
  if (tid === "fbclear") { await sky.call("shot-clear"); FB.shot = null; render(); }
  if (tid === "fbnew") { FB.sent = null; FB.message = ""; render(); }
  if (tid === "fbsend") sendFeedback();
});
// .build files dropped anywhere on the panel.
document.addEventListener("dragover", (e) => { e.preventDefault(); $("#drop")?.style.setProperty("border-color", "var(--isik)"); });
document.addEventListener("drop", async (e) => {
  e.preventDefault();
  $("#drop")?.style.removeProperty("border-color");
  buildDosya(e.dataTransfer?.files);
});
document.addEventListener("change", async (e) => { if (e.target.id !== "lvl") return; S = await sky.call("set-level", e.target.value); e.target.value = S.state.level; render(); });

// Feedback form: keep what was typed across re-renders, check it, send it through main.
function fbKeep() { if (!$("#fbname")) return; FB.name = $("#fbname").value; FB.email = $("#fbemail").value; FB.message = $("#fbmsg").value; }
async function sendFeedback() {
  fbKeep();
  const err = !FB.name.trim() ? T("Adını yaz.") : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(FB.email.trim()) ? T("Geçerli bir e-posta yaz.") : FB.message.trim().length < 10 ? T("Mesajın en az 10 karakter olmalı.") : "";
  FB.error = err;
  if (err) return render();
  FB.busy = true; render();
  localStorage.setItem("fbname", FB.name.trim()); localStorage.setItem("fbemail", FB.email.trim());
  const r = await sky.call("send-feedback", { name: FB.name, email: FB.email, kind: FB.kind, message: FB.message });
  FB.busy = false;
  if (r.ok) { FB.sent = r.id ?? "—"; FB.shot = null; FB.message = ""; FB.error = ""; }
  else FB.error = r.error === "rate_limited" ? T("Kısa sürede çok mesaj gönderildi; biraz sonra tekrar dene.") : r.error === "network" ? T("Gönderilemedi: internet bağlantını kontrol et.") : T("Gönderilemedi ({e}). Biraz sonra tekrar dene.", { e: r.error });
  render();
}

let refolded = false;
sky.on("state", async (d) => {
  S = d; epIzle(); render();
  // A window folded by an older version kept a taller size; fold it again to the header bar.
  if (!refolded && S.state.collapsed) { refolded = true; S = await sky.call("collapse", true, SERIT_H); render(); }
});
sky.on("judged", (v) => { last = v; epIzle(v); if (!EP.kay) EP.sec = null; if (tab === "guide" || tab === "items") render(); });
sky.on("go-tab", (t) => go(t));
sky.on("trade-history", () => { if (tab === "trades") loadTrades(); });
sky.on("update", (u) => { INFO = { ...INFO, update: u }; header(); if (S && !S.state.collapsed && (tab === "updates" || tab === "set")) render(); });
loadInfo();
sky.on("flash", flash);
sky.on("need-log", (need) => { YH.logYok = need !== false; if (need === false) { render(); flash(T("Client.txt bulundu: oyunun klasöründen okunuyor.")); return; } if (tab === "roadmap") return render(); AY.b = "uyg"; tab = "set"; render(); flash(T("Client.txt bulunamadı: Ayarlar → Client.txt seç")); });
refreshNative();
loadFeatures();
