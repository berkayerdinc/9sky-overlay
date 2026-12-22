/*
 * Inline listbox and focus keeper shared by Crafting, Ekonomi, Loot filtresi and Market (this folder loads first).
 * LISTE.kutu(key, [[id, text, html before, note]], current, set, { cls, ad, ara, yazi }) returns the closed or open box.
 * It opens where there is room (upwards when the space below is short) and stays inside its scroll box. Keyboard as in a
 * native list: Enter / Space / arrows open it, letters jump, more than 7 options get a search field, Esc closes.
 */
window.LISTE = (() => {
  const D = {}; let ac = null, q = "", ix = 0, yz = "", yt = null;
  const kat = (x) => String(x ?? "").toLocaleLowerCase("tr").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i");
  const secili = (d) => d.sec.findIndex((o) => String(o[0] ?? "") === String(d.deger ?? ""));
  const arali = (d) => d.ara ?? d.sec.length > 7;
  function liste(k) {
    const l = D[k]?.sec ?? [], s = kat(q.trim());
    if (!s) return l;
    const a = l.filter((o) => kat(o[1]).startsWith(s)), b = l.filter((o) => !a.includes(o) && kat(o[1]).split(/[\s/(-]+/).some((w) => w.startsWith(s)));
    return [...a, ...b, ...l.filter((o) => !a.includes(o) && !b.includes(o) && kat(o[1]).includes(s))];
  }
  const kok = (k) => (k == null ? null : document.querySelector(`[data-lk="${CSS.escape(k)}"]`));
  const satirlar = (k) => { const d = D[k], l = liste(k); return l.map((o, i) => `<li role="option" data-lv="${i}" class="${i === ix ? "im" : ""}" aria-selected="${String(o[0] ?? "") === String(d.deger ?? "")}">${o[2] ?? ""}<span>${esc(o[1])}</span>${o[3] ? `<small>${esc(o[3])}</small>` : ""}${I("check-line", 18)}</li>`).join("") || `<p>${T("Sonuç yok")}</p>`; };
  function cizim(k) {
    const d = D[k], on = ac === k, o = d.sec[secili(d)] ?? d.sec[0] ?? ["", "—"];
    return `<div class="acl ls ${d.cls ?? ""}${on ? " lsa" : ""}" data-lk="${esc(k)}"><button type="button" data-lb aria-haspopup="listbox" aria-expanded="${on}" aria-label="${esc(d.ad ? `${d.ad}: ${o[1]}` : o[1])}"><span>${d.yazi ?? `${o[2] ?? ""}${esc(o[1])}`}</span>${I("arrow-down-s-line", 18)}</button>${on ? `<div class="lsk">${arali(d) ? `<input class="lsq" value="${esc(q)}" placeholder="${T("Yaz ve ara…")}" aria-label="${T("Yaz ve ara…")}" autocomplete="off" spellcheck="false">` : ""}<ul role="listbox" class="kyd">${satirlar(k)}</ul></div>` : ""}</div>`;
  }
  function yer() {
    const a = kok(ac), u = a?.querySelector(".lsk"); if (!u) return;
    const b = a.firstElementChild.getBoundingClientRect(), r0 = a.getBoundingClientRect(); let ust = 60, alt = innerHeight - 8, sol = 8, sag = innerWidth - 8;
    for (let k = a.parentElement; k && k !== document.body; k = k.parentElement) if (/auto|scroll|hidden|clip/.test(getComputedStyle(k).overflowY)) { const r = k.getBoundingClientRect(); ust = Math.max(ust, r.top + 4); alt = Math.min(alt, r.bottom - 4); sol = Math.max(sol, r.left + 4); sag = Math.min(sag, r.right - 4); }
    u.style.cssText = `width:max-content;min-width:${Math.round(b.width)}px;max-width:${Math.round(Math.min(380, sag - sol))}px`;
    const h = Math.min(u.scrollHeight, 340), as = alt - b.bottom - 6, yu = b.top - ust - 6, yk = as < h && yu > as, w = u.offsetWidth;
    u.style.maxHeight = `${Math.round(Math.max(110, Math.min(340, yk ? yu : as)))}px`;
    u.style[yk ? "bottom" : "top"] = `${Math.round(b.height + 6)}px`;
    u.style.left = `${Math.round(Math.max(sol, Math.min(sag - w, a.classList.contains("sagda") ? b.right - w : b.left)) - r0.left)}px`;
    gorun();
  }
  const gorun = () => { const l = kok(ac)?.querySelector("ul"), m = l?.querySelector(".im"); if (!m) return; const y = m.offsetTop, h = m.offsetHeight; if (y < l.scrollTop + 4) l.scrollTop = y - 6; else if (y + h > l.scrollTop + l.clientHeight - 4) l.scrollTop = y + h - l.clientHeight + 6; };
  const ciz = (k) => { const e = kok(k); if (e) e.outerHTML = cizim(k); };
  const odakla = (e, gor = false) => e?.focus({ preventScroll: true, focusVisible: gor });
  const ac_ = (k, harf = "") => { const eski = ac; ac = k; q = harf; ix = harf ? 0 : Math.max(0, secili(D[k])); if (eski != null && eski !== k) ciz(eski); ciz(k); yer(); const e = kok(k), g = e.querySelector(".lsq"); odakla(g ?? e.firstElementChild); g?.setSelectionRange(g.value.length, g.value.length); };
  const kapat = (odak) => { const k = ac; if (k == null) return; ac = null; ciz(k); if (odak) odakla(kok(k)?.firstElementChild, true); };
  function sec(i) { const k = ac, o = liste(k)[i]; if (!o) return; ac = null; ciz(k); D[k].kur(String(o[0] ?? ""), o); queueMicrotask(() => odakla(kok(k)?.firstElementChild)); }
  const git = (i) => { ix = i; kok(ac).querySelectorAll("li").forEach((x, j) => x.classList.toggle("im", j === i)); gorun(); };
  document.addEventListener("click", (e) => {
    const a = e.target.closest?.("[data-lk]"), li = e.target.closest?.("[data-lv]");
    if (!a) return kapat();
    if (li) return sec(+li.dataset.lv);
    if (e.target.closest("[data-lb]")) return ac === a.dataset.lk ? kapat() : ac_(a.dataset.lk);
  });
  document.addEventListener("input", (e) => { if (!e.target.matches?.(".lsq")) return; q = e.target.value; ix = 0; kok(ac).querySelector("ul").innerHTML = satirlar(ac); yer(); });
  document.addEventListener("keydown", (e) => {
    const a = e.target.closest?.("[data-lk]"); if (!a) return;
    const k = a.dataset.lk, harf = /^\S$/.test(e.key) && !e.ctrlKey && !e.altKey && !e.metaKey, dur = () => { e.preventDefault(); e.stopPropagation(); };
    if (ac !== k) { if (e.key === "ArrowDown" || e.key === "ArrowUp") { dur(); ac_(k); } else if (harf) { dur(); ac_(k, arali(D[k]) ? e.key : ""); if (!arali(D[k])) ara(e.key); } return; }
    const n = liste(k).length, girdi = e.target.matches(".lsq");
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { dur(); if (n) git((ix + (e.key === "ArrowDown" ? 1 : -1) + n) % n); }
    else if ((e.key === "Home" || e.key === "End") && !girdi) { dur(); if (n) git(e.key === "Home" ? 0 : n - 1); }
    else if (e.key === "Enter" || (e.key === " " && !girdi)) { dur(); sec(ix); }
    else if (e.key === "Escape") { dur(); kapat(true); }
    else if (e.key === "Tab") kapat(true);
    else if (harf && !girdi) { dur(); ara(e.key); }
  }, true);
  const ara = (h) => { clearTimeout(yt); yz += h; yt = setTimeout(() => (yz = ""), 900); const i = liste(ac).findIndex((o) => kat(o[1]).startsWith(kat(yz))); if (i >= 0) git(i); };
  addEventListener("resize", yer);
  /** A redraw keeps the focus (and the caret) where it was; deger: also what was typed but not used yet. */
  function odak(deger = false) {
    const e = document.activeElement; if (!e || !e.closest?.("#syg") || e.closest("[data-lk]")) return;
    const s = e.id ? `#${CSS.escape(e.id)}` : e.tagName.toLowerCase() + Object.entries(e.dataset).map(([k, v]) => `[data-${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}="${CSS.escape(v)}"]`).join("");
    if (!e.id && !Object.keys(e.dataset).length) return;
    const gor = e.matches(":focus-visible"), v = e.value, a = e.selectionStart, b = e.selectionEnd;
    queueMicrotask(() => { if (document.activeElement && document.activeElement !== document.body) return; const n = document.querySelector(`#syg ${s}`); if (!n) return; if (deger && n.tagName === "INPUT") n.value = v; odakla(n, gor); if (a != null) try { n.setSelectionRange(a, b); } catch {} });
  }
  return {
    odak,
    kutu(k, sec, deger, kur, o = {}) { D[k] = { ...o, sec, deger, kur }; if (ac === k) queueMicrotask(() => { yer(); const g = kok(k)?.querySelector(".lsq"); if (document.activeElement === document.body) odakla(g ?? kok(k)?.firstElementChild); }); return cizim(k); },
  };
})();

// Crafting simulator: class → base → item level, then the basic orbs on the class's real mod pools
// (data/pools.js, built from the site's data by build-data.mjs). Rules as in the site's Mod hesaplayıcı
// (9sky-web lib/crafting.ts): magic 1+1, rare 3+3 affixes, one mod per mod group, tiers up to the item
// level and from the Greater/Perfect minimum level. The game files carry no spawn weights (only can/can't
// roll), so every eligible tier is equally likely; the next-Exalted odds use the same rule.
(() => {
  const SITE = "https://ninthskygames.com";
  const LS = "craft1";
  const MIN = { transmute: [0, 44, 70], augment: [0, 44, 70], regal: [0, 35, 50], exalt: [0, 35, 50], chaos: [0, 35, 50] };
  const ORBS = [ // action, name, icon keys per tier (Normal, Greater, Perfect)
    ["transmute", ["Orb of Transmutation", "Greater Orb of Transmutation", "Perfect Orb of Transmutation"], ["transmutation"]],
    ["augment", ["Orb of Augmentation", "Greater Orb of Augmentation", "Perfect Orb of Augmentation"], ["augmentation"]],
    ["regal", ["Regal Orb", "Greater Regal Orb", "Perfect Regal Orb"], ["regal", "greater-regal", "perfect-regal"]],
    ["alchemy", ["Orb of Alchemy"], ["alchemy"]],
    ["exalt", ["Exalted Orb", "Greater Exalted Orb", "Perfect Exalted Orb"], ["exalted", "greater-exalted", "perfect-exalted"]],
    ["chaos", ["Chaos Orb", "Greater Chaos Orb", "Perfect Chaos Orb"], ["chaos", "greater-chaos", "perfect-chaos"]],
    ["annul", ["Orb of Annulment"], ["annulment"]],
    ["divine", ["Divine Orb"], ["divine"]],
    ["vaal", ["Vaal Orb"], ["vaal"]],
  ];
  const TIERS = ["Normal", "Greater", "Perfect"];
  const saved = (() => { try { return JSON.parse(localStorage.getItem(LS)) ?? {}; } catch { return {}; } })();
  const TG = "craft-targets1";
  const C = { chance: {}, targets: (() => { try { return JSON.parse(localStorage.getItem(TG)) ?? {}; } catch { return {}; } })(), last: null, imported: null, cls: saved.cls ?? "Body Armour", base: saved.base ?? null, ilvl: saved.ilvl ?? 82, tier: 0, item: null, hist: [], spent: {}, all: false, loading: false }; let uid = 0;
  const D = () => window.CRAFT_DATA;
  const cls = () => D().find((c) => c.id === C.cls) ?? D()[0];
  const baseRow = () => { const c = cls(); return c.bases.find((b) => b[0] === C.base) ?? c.bases[c.bases.length - 1]; };
  const prof = () => baseRow()[2];
  const okP = (mask) => mask == null || (mask >> prof()) & 1;
  const fam = (side, fi) => cls()[side][fi];
  // tiers this base can roll, best first → T1 = the best tier of the mod on this base
  const tiersOf = (side, fi) => fam(side, fi).tiers.filter((t) => okP(t[2]));
  // By level and text, not identity: an item copied for the history (before a step) has its own tier arrays.
  const tierNo = (side, fi, t) => { const l = tiersOf(side, fi); return l.length - l.findIndex((x) => x[0] === t[0] && x[1] === t[1]); };
  const save = () => localStorage.setItem(LS, JSON.stringify({ cls: C.cls, base: C.base, ilvl: C.ilvl }));
  const newItem = () => ({ rarity: "normal", mods: [], base: rollText(baseRow()[3]), imp: [], corrupt: false, sockets: 0 });
  const clone = (it) => JSON.parse(JSON.stringify(it));
  const rnd = (n) => Math.floor(Math.random() * n);
  const rollText = (text) => text.replace(/\((-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)\)/g, (_, a, b) => {
    const dg = Math.max(a.split(".")[1]?.length ?? 0, b.split(".")[1]?.length ?? 0), [lo, hi] = [Number(a), Number(b)].sort((x, y) => x - y), st = 10 ** -dg;
    return (lo + rnd(Math.round((hi - lo) / st + 1)) * st).toFixed(dg);
  });
  const LIMIT = { magic: 1, rare: 3 };

  /* ---------- engine ---------- */
  function options(it, rarity, minLvl) {
    const taken = new Set(it.mods.flatMap((m) => fam(m.side, m.fi).g)), out = [];
    for (const side of ["pre", "suf"]) {
      if (it.mods.filter((m) => m.side === side).length >= LIMIT[rarity]) continue;
      cls()[side].forEach((f, fi) => {
        if (f.g.some((g) => taken.has(g))) return;
        for (const t of f.tiers) if (okP(t[2]) && t[0] <= C.ilvl && t[0] >= minLvl) out.push({ side, fi, t });
      });
    }
    return out;
  }
  // Each mod keeps the orb that brought it (a, and its Greater/Perfect step k) and an id the history points at.
  const add = (it, rarity, minLvl, a) => { const o = options(it, rarity, minLvl); if (!o.length) return null; const p = o[rnd(o.length)], m = { id: ++uid, side: p.side, fi: p.fi, t: p.t, text: rollText(p.t[1]), a, k: tierOf(a) }; it.mods.push(m); return m; };
  const removeOne = (it) => it.mods.splice(rnd(it.mods.length), 1)[0];
  const minOf = (a) => MIN[a]?.[C.tier] ?? 0;
  const tierOf = (a) => (MIN[a] ? C.tier : 0);
  /** null when the orb can be used, else the reason. */
  function why(a) {
    const it = C.item, r = it.rarity, n = it.mods.length;
    if (it.corrupt) return T("Bozulmuş (corrupted) eşya değiştirilemez.");
    const need = { transmute: r === "normal" ? null : T("Yalnızca Normal eşyada."), augment: r !== "magic" ? T("Yalnızca Magic eşyada.") : n >= 2 ? T("Magic eşya dolu (1 prefix + 1 suffix).") : null,
      regal: r !== "magic" ? T("Yalnızca Magic eşyada.") : null, alchemy: r === "rare" ? T("Yalnızca Normal ya da Magic eşyada.") : null,
      exalt: r !== "rare" ? T("Yalnızca Rare eşyada.") : n >= 6 ? T("Rare eşya dolu (3 prefix + 3 suffix).") : null,
      chaos: r !== "rare" ? T("Yalnızca Rare eşyada.") : !n ? T("Eşyada mod yok.") : null, annul: r === "normal" ? T("Normal eşyada mod yok.") : !n ? T("Eşyada mod yok.") : null,
      divine: !n ? T("Eşyada mod yok.") : null, vaal: null }[a];
    if (need) return need;
    if (["transmute", "augment", "regal", "exalt"].includes(a) && !options(it, a === "transmute" ? "magic" : a === "regal" || a === "exalt" ? "rare" : "magic", minOf(a)).length)
      return C.ilvl < minOf(a) ? T("Eşya seviyesi bu orb'un en düşük mod seviyesinin ({n}) altında.", { n: minOf(a) }) : T("Bu eşyaya eklenebilecek mod kalmadı.");
    return null;
  }
  function use(a) {
    const r = why(a); if (r) return flash(r);
    const before = clone(C.item), it = C.item, mn = minOf(a);
    const names = ORBS.find((o) => o[0] === a)[1], name = names[tierOf(a)] ?? names[0];
    // What the orb did: mods it brought (ids), mods it took, values it changed [id, old, new], the rarity step, Vaal's result.
    const h = { name, a, t: tierOf(a), before, art: [], eks: [], deg: [], rr: null, imp: "", not: "" };
    const al = (rar, m = mn) => { const x = add(it, rar, m, a); if (x) h.art.push(x.id); return x; };
    const yeniden = () => it.mods.forEach((m) => { const e = m.text; m.text = rollText(m.t[1]); if (m.text !== e) h.deg.push([m.id, e, m.text]); });
    if (a === "transmute") { it.rarity = "magic"; al("magic"); }
    if (a === "augment") al("magic");
    if (a === "regal") { it.rarity = "rare"; al("rare"); }
    if (a === "exalt") al("rare");
    if (a === "alchemy") { h.eks = it.mods; it.rarity = "rare"; it.mods = []; for (let i = 0; i < 4; i++) al("rare", 0); }
    if (a === "chaos") { const x = removeOne(it); if (al("rare")) h.eks = [x]; else { it.mods.push(x); h.not = T("yeni mod yok"); } }
    if (a === "annul") h.eks = [removeOne(it)];
    if (a === "divine") { yeniden(); if (!h.deg.length) h.not = T("değişiklik yok"); }
    if (a === "vaal") {
      it.corrupt = true;
      const k = rnd(4), pool = cls().vaal.filter((v) => okP(v[1]));
      if (k === 1 && pool.length) { const v = pool[rnd(pool.length)]; it.imp.push(rollText(v[0])); h.imp = it.imp[it.imp.length - 1]; }
      else if (k === 2 && it.mods.length) { yeniden(); h.not = T("mod değerleri yeniden atıldı"); }
      else if (k === 3) { it.sockets++; h.not = T("+1 rune soketi"); }
      else h.not = T("değişiklik yok");
    }
    if (before.rarity !== it.rarity) h.rr = [before.rarity, it.rarity];
    h.judge = C.last = judgeStep(before, it, a); h.after = clone(it);
    C.hist.push(h); C.basa = true;
    C.spent[name] = (C.spent[name] ?? 0) + 1;
    render();
  }
  const reset = () => { C.item = newItem(); C.hist = []; C.spent = {}; C.last = null; C.imported = null; };
  const back = (i) => { const h = C.hist[i]; if (!h) return; C.item = h.before; C.last = C.hist[i - 1]?.judge ?? null; for (const x of C.hist.splice(i)) { C.spent[x.name]--; if (!C.spent[x.name]) delete C.spent[x.name]; } render(); };

  /* ---------- odds of the next added mod ---------- */
  function nextOrb() {
    const it = C.item, r = it.rarity;
    if (it.corrupt) return null;
    if (r === "rare") return it.mods.length < 6 ? ["exalt", "rare"] : null;
    if (r === "magic") return it.mods.length < 2 ? ["augment", "magic"] : ["regal", "rare"];
    return ["transmute", "magic"];
  }
  function odds() {
    const n = nextOrb(); if (!n) return null;
    const o = options(C.item, n[1], minOf(n[0])); if (!o.length) return { a: n[0], rows: [] };
    const by = new Map();
    for (const x of o) { const k = x.side + x.fi; const e = by.get(k) ?? { side: x.side, fi: x.fi, n: 0, best: null }; e.n++; if (!e.best || x.t[0] > e.best[0]) e.best = x.t; by.set(k, e); }
    return { a: n[0], total: o.length, rows: [...by.values()].map((e) => ({ ...e, p: e.n / o.length, top: tierNo(e.side, e.fi, e.best) })).sort((x, y) => y.p - x.p || x.top - y.top) };
  }
  const pct = (p) => (p >= 0.1 ? (p * 100).toFixed(0) : p >= 0.01 ? (p * 100).toFixed(1) : (p * 100).toFixed(2)); const pctS = (p) => (S.state.lang === "en" ? `${pct(p)}%` : `%${pct(p).replace(".", ",")}`);


  /* ---------- craft guide: targets, the next step, what each step did ---------- */
  // Testers: "craft'ı hiçbir eşya için bilmiyoruz, waystone dahil; en iyi tier'ı yakaladığımızı, eşyanın çöp mü
  // değerli mi olduğunu anlamak istiyoruz". Targets are mod families (side:type) the player wants; by default the
  // ones the build's slot for this class asks for (else the usual valuable stats). Every number here comes from the
  // simulator's own pools: each eligible tier equally likely (mod weights aren't published).
  const isWay = () => C.cls === "Waystone";
  const famKey = (side, fi) => `${side}:${fam(side, fi).t}`;
  const WANT_RE = { life: /maximum Life/, es: /maximum Energy Shield/, esFlat: /maximum Energy Shield/, esInc: /increased Energy Shield/, spirit: /Spirit/, mana: /maximum Mana/,
    res: /Resistance/, allRes: /all Elemental Resistances/, fireRes: /Fire Resistance/, coldRes: /Cold Resistance/, lightningRes: /Lightning Resistance/, chaosRes: /Chaos Resistance/,
    spellLevels: /Level of all Spell/, chaosSpellLevels: /Level of all (Chaos )?Spell/, chaosLevels: /Level of all Chaos/, castSpeed: /Cast Speed/, spellDamage: /increased Spell Damage/,
    chaosDamage: /increased Chaos Damage/, critSpell: /Critical Hit Chance for Spells/, movementSpeed: /Movement Speed/, intelligence: /Intelligence/, rarity: /Rarity of Items/, manaRegen: /Mana Regeneration/ };
  const GENERIC_RE = /maximum Life|maximum Energy Shield|Resistance|Level of all|Movement Speed|Spirit|Attack Speed|Cast Speed|increased Physical Damage|Adds \d|Critical/;
  // Waystones: what a mod gives (the reward lines under it) and whether the player marked it deadly (Ctrl+C card marks).
  const REWARD_RE = [[/(\d+)% more Rarity of Items found/, "rarity"], [/(\d+)% more Waystones found/, "waystones"], [/(\d+)% more Pack size/, "pack"], [/(\d+)% more Magic and Rare Monsters/, "magicRare"], [/(\d+)% more Gold/, "gold"], [/(\d+)% more Experience/, "xp"]];
  const REWARD_LBL = { rarity: "Rarity", waystones: "Waystone", pack: "Pack size", magicRare: "Magic/Rare", gold: "Gold", xp: "XP" };
  const keyOfLine = (t) => String(t).replace(/\((-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)\)/g, "#").replace(/(?<![\w#])[-+]?\d+(?:\.\d+)?/g, "#").replace(/[+-]#/g, "#").replace(/\s+/g, " ").trim();
  // The player's own marks from the Ctrl+C card (iyi / dikkat / ölümcül), per mod line.
  const tagOf = (l) => S.state.mapTags?.[keyOfLine(l)] ?? null;
  const deadly = (m) => m.text.split("\n").some((l) => tagOf(l) === "deadly");
  function autoTargets() {
    const c = cls(), out = {};
    if (isWay()) return out; // waystones: every mod carries rewards; graded by rewards and danger instead
    const slot = (S.build?.slots ?? []).find((x) => (x.classes ?? []).some((k) => c.name.toLowerCase().includes(String(k).toLowerCase().replace(/s$/, "")) || String(k).toLowerCase().includes(c.id.toLowerCase())));
    const want = slot ? (slot.stages.find((x) => (x.from ?? 1) <= S.state.level && S.state.level <= (x.to ?? 100)) ?? slot.stages.at(-1))?.want ?? [] : [];
    const res = want.map((w) => WANT_RE[w.stat]).filter(Boolean);
    for (const side of ["pre", "suf"]) c[side].forEach((f, fi) => { const top = f.tiers.at(-1)[1]; if (res.length ? res.some((r) => r.test(top)) : GENERIC_RE.test(top)) out[famKey(side, fi)] = 1; });
    return out;
  }
  const targets = () => (C.targets[C.cls] ??= autoTargets());
  const isT = (side, fi) => !!targets()[famKey(side, fi)];
  const saveTargets = () => localStorage.setItem(TG, JSON.stringify(C.targets));
  function grade(it) {
    if (isWay()) {
      const r = {}; let danger = 0;
      for (const m of it.mods) { if (deadly(m)) danger++; for (const l of m.text.split("\n")) for (const [re, k] of REWARD_RE) { const x = re.exec(l); if (x) r[k] = (r[k] ?? 0) + Number(x[1]); } }
      const score = Object.values(r).reduce((a, b) => a + b, 0) - danger * 60;
      return { way: true, rewards: r, danger, score, n: it.mods.length };
    }
    // "Top" = the upper third of the tiers this mod has on this base (T3 of 3 is its weakest, T3 of 10 is high).
    const tm = it.mods.filter((m) => isT(m.side, m.fi)).map((m) => { const n = tiersOf(m.side, m.fi).length, tier = tierNo(m.side, m.fi, m.t); return { m, tier, n, top: tier <= Math.max(1, Math.ceil(n / 3)) }; });
    const score = tm.reduce((a, x) => a + 1 + 3 * (1 - (x.tier - 1) / Math.max(1, x.n)), 0);
    const max = LIMIT[it.rarity] ?? 0, open = { pre: max - it.mods.filter((m) => m.side === "pre").length, suf: max - it.mods.filter((m) => m.side === "suf").length };
    const junk = it.mods.length - tm.length, good = tm.filter((x) => x.top).length;
    return { tm, score, open, junk, good, full: it.rarity === "rare" && it.mods.length >= 6 };
  }
  /** How the item stands now: a word the player understands (çöp / idare eder / iyi / satılık). */
  function standing(it) {
    const g = grade(it);
    if (g.way) {
      const sum = Object.entries(g.rewards).map(([k, v]) => `+${v}% ${REWARD_LBL[k]}`).join(", ");
      if (g.danger) return ["warn", T("Ölümcül işaretlediğin bir mod var. Build'ine güveniyorsan girebilirsin; değiştirmek istersen Chaos kullanabilirsin.") + (sum ? ` ${T("Ödüller")}: ${sum}` : "")];
      if (sum) return [it.rarity === "rare" && g.n >= 5 ? "good" : "ok", `${T("Ödüller")}: ${sum}${it.rarity === "rare" && g.n >= 5 ? ` · ${T("dolu ve güvenli: oynamaya hazır.")}` : ""}`];
      if (it.rarity === "rare" && g.n >= 5) return ["good", T("Dolu ve güvenli: oynamaya hazır.")];
      return ["ok", it.rarity === "normal" ? T("Normal waystone: ödül yok. Mod ekledikçe ödül artar.") : T("Mod ekledikçe ödül artar; her mod biraz zorluk da getirir.")];
    }
    if (it.rarity === "normal") return ["ok", T("Temiz taban: craft'a hazır.")];
    if (g.good >= 3 || (g.good >= 2 && it.rarity === "rare" && g.junk === 0)) return ["good", T("İyi eşya: {n} hedef mod üst tier'larda. Markette fiyatına bak, satılabilir.", { n: g.good })];
    if (g.full && g.tm.length <= 1) return ["bad", T("Çöp: dolu ve hedef modu {n}. Tabanı sat ya da Chaos ile şansını dene.", { n: g.tm.length })];
    if (it.rarity === "magic" && it.mods.length >= 2 && !g.tm.length) return ["bad", T("Hedef mod yok: yeni bir tabanla baştan başla, bu taban için orb harcama.")];
    return ["ok", T("{a} hedef mod, {b} boş yer.", { a: g.tm.length, b: Math.max(0, g.open.pre) + Math.max(0, g.open.suf) })];
  }
  /** What one orb did: the best tier caught, better, worse or no different. */
  function judgeStep(before, after, a) {
    const g0 = grade(before), g1 = grade(after), out = [];
    let tone = g1.score > g0.score ? "good" : g1.score < g0.score ? "bad" : "same";
    if (g1.way) {
      const d = Object.entries(g1.rewards).map(([k, v]) => [k, v - (g0.rewards[k] ?? 0)]).filter(([, v]) => v);
      if (g1.danger > g0.danger) { tone = "bad"; out.push(T("Ölümcül işaretli bir mod geldi")); }
      if (d.length) out.push(d.map(([k, v]) => `${v > 0 ? "+" : ""}${v}% ${REWARD_LBL[k]}`).join(", "));
    } else {
      const was = new Set(before.mods.map((m) => m.side + m.fi)), now = new Set(after.mods.map((m) => m.side + m.fi));
      const gelen = g1.tm.filter((x) => !was.has(x.m.side + x.m.fi)), wasted = after.mods.filter((m) => !was.has(m.side + m.fi) && !isT(m.side, m.fi));
      if (gelen.some((x) => x.tier === 1)) out.push(T("En iyi tier'ı yakaladın"));
      if (gelen.some((x) => x.tier > 1)) out.push(T("Hedef mod geldi"));
      if (g0.tm.some((x) => !now.has(x.m.side + x.m.fi))) out.push(T("Hedef mod gitti"));
      if (wasted.length) out.push(T("Hedef olmayan mod geldi"));
      // An open slot filled by a mod nobody wants: the item can hold one target less.
      if (tone === "same" && wasted.length && after.mods.length > before.mods.length) tone = "waste";
      if (a === "divine") { const d = g1.score - g0.score; out.push(d ? T("Roll'lar değişti") : T("Roll'lar değişti, tier'lar aynı")); }
    }
    const word = { good: T("Değerlendi"), bad: T("Kötüleşti"), same: T("Farksız"), waste: T("Yer harcandı") }[tone];
    return { tone, word, lines: out, standing: standing(after) };
  }
  /** Chance that orb `a` adds a target (or, on waystones, a mod not marked deadly), and that it is the best tier. */
  function chance(it, a) {
    const rar = a === "transmute" || a === "augment" ? "magic" : "rare";
    const o = options(it, rar, minOf(a));
    if (!o.length) return null;
    const good = (x) => (isWay() ? !deadly({ text: x.t[1] }) : isT(x.side, x.fi));
    const hit = o.filter(good);
    return { p: hit.length / o.length, top: hit.filter((x) => tierNo(x.side, x.fi, x.t) === 1).length / o.length };
  }
  function chaosChance(it) {
    if (!it.mods.length) return null;
    let p = 0;
    for (let i = 0; i < it.mods.length; i++) {
      const x = clone(it); const gone = x.mods.splice(i, 1)[0];
      if (isWay() ? !deadly(gone) : isT(gone.side, gone.fi)) continue; // a win only when it removes the deadly mod / keeps every target
      const o = options(x, "rare", minOf("chaos"));
      if (o.length) p += o.filter((y) => (isWay() ? !deadly({ text: y.t[1] }) : isT(y.side, y.fi))).length / o.length / it.mods.length;
    }
    return p;
  }
  /** The next step in plain words with its odds: ana (what to do now), opt (choices, with what each does). */
  function plan() {
    const it = C.item, g = grade(it), ana = [], opt = [];
    const st = (a, text, c, ad) => ana.push({ a, text, c, ad }), op = (a, text, c, ico) => opt.push({ a, text, c, ico });
    if (it.corrupt) return { ana: [{ ad: T("Corrupted: artık değiştirilemez."), text: T("Geri al ile Vaal'dan önceye dönebilirsin."), ik: "information-line" }], opt };
    if (!isWay() && !Object.keys(targets()).length) return { ana: [{ ad: T("Önce hedef mod seç"), text: T("Listede istediğin mod'un yıldızına bas."), ik: "star-line" }], opt };
    if (it.rarity === "normal") {
      st("transmute", T("Magic yapar, 1 mod gelir."), chance(it, "transmute"));
      op("alchemy", T("Alchemy: doğrudan 4 mod'lu Rare (hızlı ama kontrolsüz)."));
      const ch = C.chance[baseRow()[0]];
      if (ch === undefined) { C.chance[baseRow()[0]] = null; sky.call("craft:chance", baseRow()[0]).then((r) => { C.chance[baseRow()[0]] = r ?? { list: [] }; if (tab === "crafting") render(); }); }
      if (ch?.list?.length) op("chance", T("Orb of Chance: bu taban unique olabilir: {l}. Tutmazsa eşya yok olur.", { l: ch.list.map((u) => `<b class="unq">${esc(u.name)}</b>${u.div != null ? ` (${curText(esc(valueFmt(u.div, ch.exaltPerDiv)), 16)})` : ""}`).join(", ") }), undefined, curIco("chance", 28));
    } else if (it.rarity === "magic") {
      const hasT = isWay() || g.tm.length;
      if (it.mods.length < 2) st("augment", T("Magic eşyaya 2. mod'u ekler."), chance(it, "augment"));
      if (!hasT && it.mods.length >= 2) ana.push({ ad: T("Yeni bir tabanla baştan başla"), text: T("Hedef mod yok: bu tabana orb harcama."), ik: "refresh-line" });
      else if (ana.length) op("regal", T("Regal: Rare yap, 3. mod gelir."), chance(it, "regal"));
      else st("regal", T("Rare yapar, 3. mod gelir."), chance(it, "regal"));
    } else if (it.rarity === "rare") {
      const room = Math.max(0, g.way ? 6 - g.n : g.open.pre) + Math.max(0, g.way ? 0 : g.open.suf);
      const bad = g.way ? g.danger : g.junk;
      if (room > 0) st("exalt", T("Boş yere mod ekler ({n} yer).", { n: room }), chance(it, "exalt"));
      else if (g.way) ana.push({ ad: T("Waystone hazır"), text: bad ? T("Ölümcül işaretli mod'la girmek senin kararın.") : T("Oynayabilirsin."), ik: "checkbox-circle-fill" });
      else ana.push(bad ? { ad: T("Altı mod da dolu"), text: T("Chaos ya da Annulment ile yer aç, ya da böyle bırak."), ik: "information-line" } : { ad: T("Eşya hazır"), text: T("Bütün mod'lar hedef: eşya hazır."), ik: "checkbox-circle-fill" });
      if (bad) {
        op("annul", g.way ? T("Annulment: rastgele bir mod siler; ölümcül olanı silme şansı {p}. İyi bir mod da silinebilir.", { p: pctS(bad / it.mods.length) }) : T("Annulment: rastgele bir mod siler; hedef olmayanı silme şansı {p}. Hedef mod'un gitme riski de var.", { p: pctS(bad / it.mods.length) }));
        op("chaos", g.way ? T("Ölümcül mod'u değiştirmek istersen Chaos kullanabilirsin: bir mod'u silip yenisini ekler.") : T("Chaos: bir mod'u silip yenisini ekler; hedef mod da gidebilir."), { p: chaosChance(it) ?? 0, top: 0 });
      }
      if (it.mods.length) op("divine", T("Divine: tier'lar aynı kalır, sadece sayılar yeniden atılır."));
      op("vaal", T("Vaal: corrupt eder; sonuç rastgele ve geri dönüşü yok (implicit, soket ya da hiçbir şey)."));
    }
    return { ana, opt };
  }
  /* Ctrl+C item → this simulator: its class (by base), item level, rarity and each explicit mod matched to a family and tier. */
  function importItem(d) {
    if (!d) return flash(T("Önce oyunda bir eşyanın üstünde Ctrl+C yap."));
    if (/^Unique$/i.test(d.rarity)) return flash(T("Unique eşyalar craft edilemez."));
    const c = D().find((x) => x.bases.some((b) => b[0] === d.base));
    if (!c) return flash(T("Bu eşya türü simülatörde yok: {b}", { b: d.base }));
    Object.assign(C, { cls: c.id, base: d.base, ilvl: d.itemLevel || C.ilvl }); save();
    const it = newItem(); it.rarity = /^Rare$/i.test(d.rarity) ? "rare" : /^Magic$/i.test(d.rarity) ? "magic" : "normal"; it.corrupt = !!d.corrupted;
    const lines = (d.mods ?? []).filter((l) => !/\((implicit|rune|added rune|enchant)\)$/.test(l) && !/^Waystone Tier: \d+$/.test(l) && !/^(Can be used in|Place into|Right click|Waystones can only)/.test(l)).map((l) => l.replace(/ \((crafted|fractured|desecrated|augmented)\)$/, ""));
    const used = new Set();
    // A tier's text → a regex for the copied line: each "(a-b)" range becomes a number, the rest is literal.
    const lineRe = (t) => new RegExp("^" + t.split(/\((?:-?\d+(?:\.\d+)?)-(?:-?\d+(?:\.\d+)?)\)/).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("([-+]?\\d+(?:\\.\\d+)?)") + "$");
    const inRange = (t, vals) => { let i = 0, ok = true; t.replace(/\((-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)\)/g, (_, a, b) => { const v = Math.abs(Number(vals[i++])), lo = Math.min(Math.abs(a), Math.abs(b)), hi = Math.max(Math.abs(a), Math.abs(b)); if (!(v >= lo - 1e-9 && v <= hi + 1e-9)) ok = false; }); return ok; };
    for (const side of ["pre", "suf"]) c[side].forEach((f, fi) => {
      if (it.mods.some((m) => m.side === side && m.fi === fi)) return;
      for (const t of f.tiers.filter((x) => okP(x[2])).slice().reverse()) {
        // A waystone's fixed reward lines ("15% more Waystones found in Area") may be missing from older copies: only its rolled lines must match.
        const tl = t[1].split("\n"), got = [], vals = [], wayC = c.id === "Waystone";
        let ok = true;
        for (const l of tl) { const re = lineRe(l); const k = lines.findIndex((x, j) => !used.has(j) && !got.includes(j) && re.test(x)); if (k < 0) { if (wayC && !/\(-?\d/.test(l) && got.length) continue; ok = false; break; } got.push(k); vals.push(...(re.exec(lines[k]).slice(1))); }
        if (!ok || !got.length || !inRange(t[1].split("\n").filter((l) => /\(-?\d/.test(l)).join("\n"), vals)) continue;
        got.forEach((j) => used.add(j));
        it.mods.push({ id: ++uid, side, fi, t, text: tl.map((l) => { const j = got.find((g) => lineRe(l).test(lines[g])); return j != null ? lines[j] : l; }).join("\n") });
        break;
      }
    });
    C.item = it; C.hist = []; C.spent = {}; C.last = null;
    C.imported = { name: d.name || d.base, unknown: lines.length - used.size };
    render();
  }

  /* ---------- view: orbs on top, the item as a game window, the next step, what every orb did ---------- */
  const adOf = (a, t = 0) => { const n = ORBS.find((o) => o[0] === a)[1]; return n[t] ?? n[0]; };
  const icoOf = (a, t = 0, s = 26) => { const k = ORBS.find((o) => o[0] === a)[2]; return curIco(k[t] ?? k[0], s); };
  const KISA = { transmute: "Transmute", augment: "Augment", regal: "Regal", alchemy: "Alchemy", exalt: "Exalted", chaos: "Chaos", annul: "Annulment", divine: "Divine", vaal: "Vaal" };
  const NE = { transmute: "Magic yapar, 1 mod ekler", augment: "Magic eşyaya 2. mod'u ekler", regal: "Rare yapar, 1 mod ekler", alchemy: "Rare yapar, 4 mod verir", exalt: "Boş yere 1 mod ekler", chaos: "1 mod siler, yerine 1 mod ekler", annul: "Rastgele 1 mod siler", divine: "Mod'lar kalır, sayıları yeniden atılır", vaal: "Corrupt eder: sonuç rastgele, geri dönüşü yok" };
  const RAR = { normal: "Normal", magic: "Magic", rare: "Rare" }, FR = { normal: "White", magic: "Magic", rare: "Rare" };
  const tek = (x) => esc(x).replace(/\n/g, ", "), artOf = (b) => `${SITE}/img/poe2/${b[4].includes("/") ? "" : "bases/"}${esc(b[4])}.webp`;
  const ps = (m, t = m.t) => `<span class="ct num" data-ip="${m.side === "pre" ? "Prefix" : "Suffix"}, tier ${tierNo(m.side, m.fi, t)}">${m.side === "pre" ? "P" : "S"} T${tierNo(m.side, m.fi, t)}</span>`;
  const yildiz = (side, fi) => { const on = isT(side, fi); return `<button class="yv hy" data-cr-tgt="${side}:${fi}" aria-pressed="${on}" aria-label="${T("Hedef mod")}" data-ip="${T(on ? "Hedef mod" : "Hedefe ekle")}">${I(on ? "star-fill" : "star-line", 16)}</button>`; };
  // A waystone line says what it gives and what the player marked on the Ctrl+C card; other mods are one line.
  const metin = (text) => (isWay() ? text.split("\n").map((l) => { const tg = tagOf(l); return `<span class="wl${tg ? ` ${tg}` : REWARD_RE.some(([re]) => re.test(l)) ? " odl" : ""}">${esc(l)}${tg ? `<small>${tg === "deadly" ? I("skull-fill", 13) : ""}${T(TAG_LBL[tg])}</small>` : ""}</span>`; }).join("") : tek(text));
  const TAG_LBL = { good: "iyi", warn: "dikkat", deadly: "ölümcül" };
  const kaynak = (m) => (m.a ? `<span class="ck" data-ip="${esc(T("{o} getirdi", { o: adOf(m.a, m.k) }))}">${icoOf(m.a, m.k)}</span>` : `<span class="ck" data-ip="${T("Yüklenen eşyada vardı")}">${I("vip-diamond-line", 15)}</span>`);
  function satir(m, h) {
    const y = h?.art.includes(m.id), d = h?.deg.find((x) => x[0] === m.id);
    return `<li class="cm${y ? " yeni" : d ? " degis" : ""}">${kaynak(m)}<span class="cx">${d ? `<s>${tek(d[1])}</s>` : ""}${metin(m.text)}${y ? `<em>${T("geldi")}</em>` : d ? `<em>${T("değişti")}</em>` : ""}</span>${isWay() ? "<span></span>" : yildiz(m.side, m.fi)}${ps(m)}</li>`;
  }
  const gitti = (m, h) => `<li class="cm git"><span class="ck">${icoOf(h.a, h.t)}</span><span class="cx"><s>${tek(m.text)}</s><em>${T("gitti")}</em></span><span></span>${ps(m)}</li>`;
  function bolum(side, ad, h) {
    const n = LIMIT[C.item.rarity] ?? 0, l = C.item.mods.filter((m) => m.side === side), g = (h?.eks ?? []).filter((m) => m.side === side);
    return n ? `<p class="cb">${ad} <b class="num">${l.length} / ${n}</b></p><ul>${g.map((m) => gitti(m, h)).join("")}${l.map((m) => satir(m, h)).join("")}${Array.from({ length: Math.max(0, n - l.length) }, () => `<li class="cm yok"><span></span><span class="cx">${T("boş")}</span></li>`).join("")}</ul>` : "";
  }
  function esya() {
    const it = C.item, b = baseRow(), h = C.hist.at(-1), f = FR[it.rarity], [ton, yazi] = standing(it);
    return `<div class="cw ${it.rarity}${it.corrupt ? " cor" : ""}"><div class="oh" style="--l:url(poe/ItemsHeader${f}Left.webp);--m:url(poe/ItemsHeader${f}Middle.webp);--r:url(poe/ItemsHeader${f}Right.webp)"><b>${esc(b[0])}</b></div>
      <div class="cw1${b[4] ? "" : " rsz"}">${b[4] ? `<img class="oi" src="${artOf(b)}" alt="" data-ys="vip-diamond-line" width="70">` : ""}<p>${T(RAR[it.rarity])}, ${T("eşya seviyesi {n}", { n: `<b class="num">${C.ilvl}</b>` })}</p>${it.base ? `<p class="ci">${tek(it.base)}</p>` : ""}${it.imp.map((x) => `<p class="ci k">${tek(x)}<em>${T("Vaal ekledi")}</em></p>`).join("")}${it.sockets ? `<p class="ci k">${T("Rune soketi +{n}", { n: it.sockets })}<em>${T("Vaal ekledi")}</em></p>` : ""}${it.corrupt ? `<p class="cc">Corrupted</p>` : ""}</div>
      <div class="cw2">${it.rarity === "normal" ? `<p class="cb">${T("Normal eşya: mod yok. Transmutation ya da Alchemy ile başla.")}</p>` : bolum("pre", "Prefix", h) + bolum("suf", "Suffix", h)}</div></div>
      <p class="cdr ${{ good: "iyi", bad: "zayif", warn: "idare" }[ton] ?? ""}">${esc(yazi)}</p>${C.imported ? `<p class="cyk">${T("Ctrl+C eşyan yüklendi: {n}", { n: `<b>${esc(C.imported.name)}</b>` })}${C.imported.unknown ? ` <span class="tnm" tabindex="0" data-ip="${T("{n} satır tanınmadı", { n: C.imported.unknown })}|${esc(T("Bu satırlar 1.0 mod havuzunda bulunamadı; yer kaplıyor olabilirler, boş yer sayısı eksik görünebilir."))}">${I("alert-fill", 16)}${T("{n} satır tanınmadı", { n: C.imported.unknown })}</span>` : ""}</p>` : ""}`;
  }
  function orbs(p) {
    const on = p.ana[0]?.a;
    return `<div class="obs" role="group" aria-label="${T("Orb'lar")}">${ORBS.map(([a]) => { const w = why(a), t = tierOf(a), n = C.hist.filter((h) => h.a === a).length; return `<button data-cr-use="${a}" class="${on === a ? "on" : ""}"${w ? ' aria-disabled="true"' : ""} data-ip="${esc(adOf(a, t))}|${esc(T(NE[a]))}${w ? `|${esc(w)}` : ""}">${icoOf(a, t, 42)}<span>${KISA[a]}</span>${n ? `<i class="num">${n}</i>` : ""}</button>`; }).join("")}</div>
      <div class="ob2"><span class="sec" role="group" aria-label="${T("Orb seviyesi")}">${TIERS.map((t, i) => `<button data-cr-tier="${i}" aria-pressed="${C.tier === i}">${t}</button>`).join("")}</span><span class="y2">${C.tier ? T("Gelen mod en az sv {a} (Transmute, Augment: sv {b})", { a: MIN.exalt[C.tier], b: MIN.transmute[C.tier] }) : T("Greater ve Perfect düşük tier'ları eler")}</span><span class="bos"></span><button class="dg" data-cr-undo${C.hist.length ? "" : " disabled"}>${I("arrow-go-back-line", 18)}${T("Geri al")}</button><button class="dg yalin" data-cr-reset${C.hist.length || C.imported ? "" : " disabled"}>${T("Baştan başla")}</button></div>`;
  }
  const sansY = (c) => (c == null ? "" : `<span class="sny num">${T(isWay() ? "Güvenli mod şansı" : "Hedef şansı")} <b>${pctS(c.p)}</b>${c.top && !isWay() ? `, T1 <b>${pctS(c.top)}</b>` : ""}</span>`);
  function siradaki(p) {
    const o = odds(), x = p.ana[0] ?? {}, rows = o?.rows ?? [], l = C.all ? rows : rows.slice(0, 10);
    const bas = `<div class="snb">${x.a ? icoOf(x.a, tierOf(x.a), 40) : `<span class="sni">${I(x.ik ?? "information-line", 26)}</span>`}<div><h2>${x.a ? T("Sıradaki: {o}", { o: esc(adOf(x.a, tierOf(x.a))) }) : esc(x.ad)}</h2><p class="y2">${x.text} ${sansY(x.c)}</p></div></div>`;
    const hdf = isWay() ? `<p class="hdl y2">${T("Waystone: her mod ödül (Rarity, Waystone, Pack size) ve zorluk getirir. Ctrl+C kartında ölümcül işaretlediğin mod'lar burada da kırmızı.")}</p>` : `<p class="hdl num">${I("star-fill", 16)}<span>${T("{n} hedef mod", { n: Object.keys(targets()).length })}</span><button class="lk" data-cr-tauto>${T("Build'e göre seç")}</button><button class="lk" data-cr-tclear>${T("Temizle")}</button></p>`;
    const adO = o ? esc(adOf(o.a, tierOf(o.a))) : "";
    const list = !o ? "" : !rows.length ? `<p class="y2">${T("{o} ile eklenebilecek mod yok.", { o: adO })}</p>` : `<h3 class="snh">${T("{o} ile gelebilecek mod'lar", { o: adO })}</h3><ul class="snl${isWay() ? " way" : ""}">${l.map((e) => `<li>${isWay() ? "" : yildiz(e.side, e.fi)}<span>${isWay() ? metin(e.best[1]) : tek(e.best[1])}<i><u style="width:${Math.max(2, e.p * 100 / rows[0].p)}%"></u></i></span>${ps(e, e.best)}<b class="num">${pctS(e.p)}</b></li>`).join("")}</ul>${rows.length > 10 ? `<button class="lk" data-cr-all>${C.all ? T("Daha az göster") : T("Tümünü göster ({n})", { n: rows.length })}</button>` : ""}`;
    const ist = p.opt.length ? `<h3 class="snh">${T("İstersen")}</h3><ul class="ist">${p.opt.map((y) => `<li>${y.ico ?? icoOf(y.a, tierOf(y.a), 28)}<span>${y.text}${sansY(y.c)}</span></li>`).join("")}</ul>` : "";
    return `${bas}${hdf}${o ? list + ist : ist}<p class="y2 dip">${T("Deneme yeridir, oyundaki eşyan değişmez. Mod ağırlıkları yayımlanmadığı için uygun tier'lar eşit şanslı sayılır.")}</p>`;
  }
  const YRG = { good: "iyi", bad: "zayif", waste: "idare", same: "" };
  function gecmis() {
    const sp = Object.entries(C.spent), H = C.hist, artOfMod = (h, id) => h.after.mods.find((m) => m.id === id);
    return `<div class="gcb"><h2>${T("Ne oldu")}</h2>${H.length ? `<span class="y2 num">${H.length === 1 ? T("1 orb") : T("{n} orb", { n: H.length })}</span>` : ""}</div>${H.length ? `<p class="hrc num" aria-label="${T("Harcanan")}">${sp.map(([n, k]) => { const h = H.find((x) => x.name === n); return `<span data-ip="${esc(n)}">${icoOf(h.a, h.t, 22)}<b>×${k}</b></span>`; }).join("")}</p>
      <ol class="gcl">${H.map((h, i) => `<li${i === H.length - 1 ? ' class="yeni0"' : ""}><span class="gi0">${icoOf(h.a, h.t, 36)}</span><div><p class="gb0"><b>${esc(h.name)}</b><button class="yv" data-cr-back="${i}" aria-label="${esc(h.name)}: ${T("Bu adımdan önceki hâline dön")}" data-ip="${T("Bu adımdan önceki hâline dön")}">${I("arrow-go-back-line", 16)}</button></p>${h.rr ? `<p class="gr0">${RAR[h.rr[0]]} ${I("arrow-right-line", 14)} <b class="r-${h.rr[1]}">${RAR[h.rr[1]]}</b></p>` : ""}${h.eks.map((m) => `<p class="ge"><i>−</i><span>${tek(m.text)}</span></p>`).join("")}${h.art.map((id) => { const m = artOfMod(h, id); return m ? `<p class="ga"><i>+</i><span>${tek(m.text)} <span class="num y2">T${tierNo(m.side, m.fi, m.t)}</span></span></p>` : ""; }).join("")}${h.deg.map(([, e, y]) => `<p class="gd"><i>~</i><span><s>${tek(e)}</s> ${tek(y)}</span></p>`).join("")}${h.imp ? `<p class="gk"><i>+</i><span>${tek(h.imp)}</span></p>` : ""}${h.not ? `<p class="${h.a === "vaal" ? "gk" : "y2"}"><i></i><span>${esc(h.not)}</span></p>` : ""}<p class="gsn ${h.a === "vaal" ? "cor" : YRG[h.judge.tone]}">${h.a === "vaal" ? "Corrupted" : [h.judge.word, ...h.judge.lines].map(esc).join(". ")}</p></div></li>`).reverse().join("")}</ol>` : `<p class="y2" style="margin-top:8px">${T("Bir orb'a bas. Ne eklediği, neyi sildiği ve neyin yerine koyduğu burada satır satır yazar.")}</p>`}`;
  }
  function view() {
    if (!D()) { load(); return `<div class="dolu"><div class="ygb"><h1>Crafting</h1></div><div class="crx crb"><div role="status"><p class="t18">${T("Mod havuzları yükleniyor…")}</p><div class="gs gzr"><i></i></div></div></div></div>`; }
    if (!D().some((c) => c.id === C.cls)) C.cls = D()[0].id;
    C.item ??= newItem();
    LISTE.odak();
    if (C.basa) { C.basa = false; queueMicrotask(() => { const x = document.getElementById("cr3"); if (x) x.scrollTop = 0; }); }
    const c = cls(), p = plan();
    return `<div class="dolu"><div class="ygb"><h1>Crafting</h1><span class="bos"></span>
        ${LISTE.kutu("cr:cls", D().map((x) => [x.id, x.name]), C.cls, (v) => setup({ cls: v, base: null }), { ad: T("Eşya sınıfı") })}
        ${LISTE.kutu("cr:base", c.bases.slice().reverse().map((b) => [b[0], b[0], b[4] ? `<img src="${artOf(b)}" alt="" width="28" height="28" loading="lazy">` : "", T("sv {n}", { n: b[1] })]), baseRow()[0], (v) => setup({ base: v }), { ad: "Base", yazi: esc(baseRow()[0]) })}
        <div class="svi"><label for="cr-ilvl">${T("Eşya sv")}</label><input id="cr-ilvl" class="num" inputmode="numeric" maxlength="3" value="${C.ilvl}">${LISTE.kutu("cr:lv", [45, 65, 75, 82].map((n) => [n, T("sv {n}", { n })]), C.ilvl, (v) => setup({ ilvl: Number(v) }), { ad: T("Eşya seviyesi"), yazi: "", cls: "sagda" })}</div>
        <button class="dg" data-cr-import data-ip="${T("Son Ctrl+C eşyasını yükle")}">${T("Son Ctrl+C eşyası")}</button></div>
      <div class="crx"><div class="cr0">${orbs(p)}</div><section class="cr1 kyd keep-scroll" id="cr1" aria-live="polite">${esya()}</section><section class="cr2 kyd keep-scroll" id="cr2">${siradaki(p)}</section><section class="cr3 kyd keep-scroll" id="cr3" aria-label="${T("Ne oldu")}">${gecmis()}</section></div></div>`;
  }
  function load() {
    if (C.loading) return; C.loading = true;
    const s = document.createElement("script"); s.src = "features/crafting/data/pools.js"; s.onload = () => { if (tab === "crafting") render(); }; document.body.appendChild(s);
  }
  const setup = (k) => { Object.assign(C, k); reset(); save(); render(); };

  document.addEventListener("change", (e) => { if (e.target.id === "cr-ilvl") { const n = Math.max(1, Math.min(100, Math.round(Number(e.target.value) || 1))); if (n === C.ilvl) e.target.value = n; else setup({ ilvl: n }); } });

  Object.assign(EN, {
    "Yaz ve ara…": "Type to search…", "Sonuç yok": "No matches", "Orb'lar": "Orbs", "Orb seviyesi": "Orb tier", "geldi": "new", "gitti": "gone", "değişti": "changed", "boş": "open", "Hedefe ekle": "Make it a target",
    "{o} getirdi": "Brought by {o}", "Yüklenen eşyada vardı": "Was on the loaded item", "Vaal ekledi": "added by Vaal", "Eşya sv": "Item lv", "Son Ctrl+C eşyası": "Last Ctrl+C item", "Baştan başla": "Start over",
    "Magic yapar, 1 mod ekler": "Makes it Magic, adds 1 mod", "Magic eşyaya 2. mod'u ekler": "Adds the 2nd mod to a Magic item", "Rare yapar, 1 mod ekler": "Makes it Rare, adds 1 mod", "Rare yapar, 4 mod verir": "Makes it Rare with 4 mods", "Boş yere 1 mod ekler": "Adds 1 mod to an open slot",
    "1 mod siler, yerine 1 mod ekler": "Removes 1 mod and adds 1 in its place", "Rastgele 1 mod siler": "Removes 1 random mod", "Mod'lar kalır, sayıları yeniden atılır": "The mods stay, their numbers are rerolled", "Corrupt eder: sonuç rastgele, geri dönüşü yok": "Corrupts it: random result, no way back",
    "Gelen mod en az sv {a} (Transmute, Augment: sv {b})": "The new mod is lv {a}+ (Transmute, Augment: lv {b}+)", "Greater ve Perfect düşük tier'ları eler": "Greater and Perfect rule out the low tiers",
    "Sıradaki: {o}": "Next: {o}", "{n} hedef mod": "{n} target mods", "Build'e göre seç": "Pick from the build", "Temizle": "Clear", "{o} ile gelebilecek mod'lar": "Mods {o} can bring", "Ne oldu": "What happened", "1 orb": "1 orb", "{n} orb": "{n} orbs",
    "Bir orb'a bas. Ne eklediği, neyi sildiği ve neyin yerine koyduğu burada satır satır yazar.": "Press an orb. What it added, removed and replaced is written here line by line.",
    "Deneme yeridir, oyundaki eşyan değişmez. Mod ağırlıkları yayımlanmadığı için uygun tier'lar eşit şanslı sayılır.": "This is a place to try things: your item in game doesn't change. Mod weights aren't published, so eligible tiers count as equally likely.",
    "Geri al ile Vaal'dan önceye dönebilirsin.": "Undo takes you back to before the Vaal Orb.", "Önce hedef mod seç": "Pick target mods first", "Listede istediğin mod'un yıldızına bas.": "Press the star of the mods you want in the list.",
    "Magic yapar, 1 mod gelir.": "Makes it Magic, 1 mod rolls.", "Magic eşyaya 2. mod'u ekler.": "Adds the 2nd mod to the Magic item.", "Rare yapar, 3. mod gelir.": "Makes it Rare, a 3rd mod rolls.", "Boş yere mod ekler ({n} yer).": "Adds a mod to an open slot ({n} open).",
    "Yeni bir tabanla baştan başla": "Start over on a new base", "Hedef mod yok: bu tabana orb harcama.": "No target mod: don't spend orbs on this base.", "Waystone hazır": "Waystone ready", "Oynayabilirsin.": "You can run it.", "Ölümcül işaretli mod'la girmek senin kararın.": "Running it with the deadly-marked mod is your call.",
    "Altı mod da dolu": "All six mods are filled", "Chaos ya da Annulment ile yer aç, ya da böyle bırak.": "Make room with Chaos or Annulment, or leave it as it is.", "Eşya hazır": "The item is done",
    "Hedef mod geldi": "Target mod rolled", "Hedef mod gitti": "Target mod lost", "Hedef olmayan mod geldi": "A mod that isn't a target rolled", "Ölümcül işaretli bir mod geldi": "A mod you marked deadly rolled", "Roll'lar değişti": "Rolls changed", "Roll'lar değişti, tier'lar aynı": "Rolls changed, tiers the same",
    "Crafting": "Crafting", "Crafting simülatörü: orb'ları gerçek mod havuzunda dene": "Crafting simulator: try orbs on the real mod pools",
    "Yalnızca Normal eşyada.": "Normal items only.", "Yalnızca Magic eşyada.": "Magic items only.", "Yalnızca Rare eşyada.": "Rare items only.", "Yalnızca Normal ya da Magic eşyada.": "Normal or Magic items only.",
    "Magic eşya dolu (1 prefix + 1 suffix).": "The Magic item is full (1 prefix + 1 suffix).", "Rare eşya dolu (3 prefix + 3 suffix).": "The Rare item is full (3 prefixes + 3 suffixes).",
    "Eşyada mod yok.": "The item has no modifiers.", "Normal eşyada mod yok.": "A Normal item has no modifiers.", "Bozulmuş (corrupted) eşya değiştirilemez.": "A corrupted item can't be modified.",
    "Eşya seviyesi bu orb'un en düşük mod seviyesinin ({n}) altında.": "The item level is below this orb's minimum modifier level ({n}).", "Bu eşyaya eklenebilecek mod kalmadı.": "No modifier left that can be added to this item.",
     "yeni mod yok": "no new modifier", "mod değerleri yeniden atıldı": "modifier values rerolled",
    "+1 rune soketi": "+1 rune socket", "değişiklik yok": "no change", "Bozulmuş": "Corrupted", "eşya seviyesi {n}": "item level {n}", "Rune soketi +{n}": "Rune sockets +{n}",
    "Prefix": "Prefix", "Suffix": "Suffix", "Normal eşya: mod yok. Transmutation ya da Alchemy ile başla.": "Normal item: no modifiers. Start with Transmutation or Alchemy.",
      "Greater": "Greater", "Perfect": "Perfect",
    "Ölümcül işaretlediğin bir mod var. Build'ine güveniyorsan girebilirsin; değiştirmek istersen Chaos kullanabilirsin.": "A mod you marked deadly is on it. If you trust your build you can run it; to change it you can use Chaos.", "Dolu ve güvenli: oynamaya hazır.": "Full and safe: ready to run.",
    "Normal waystone: ödül yok. Mod ekledikçe ödül artar.": "Normal waystone: no rewards. Each mod adds rewards.", "Mod ekledikçe ödül artar; her mod biraz zorluk da getirir.": "Each mod adds rewards, and some difficulty.",
    "Temiz taban: craft'a hazır.": "Clean base: ready to craft.", "İyi eşya: {n} hedef mod üst tier'larda. Markette fiyatına bak, satılabilir.": "Good item: {n} target mods in their top tiers. Check its price in Market, it can sell.",
    "Çöp: dolu ve hedef modu {n}. Tabanı sat ya da Chaos ile şansını dene.": "Bricked: full with {n} target mods. Sell the base or try your luck with Chaos.", "Hedef mod yok: yeni bir tabanla baştan başla, bu taban için orb harcama.": "No target mod: start over on a new base, don't spend orbs on this one.",
    "{a} hedef mod, {b} boş yer.": "{a} target mods, {b} open slots.", "En iyi tier'ı yakaladın": "You hit the best tier",
    "Değerlendi": "Improved", "Yer harcandı": "Slot wasted", "Kötüleşti": "Got worse", "Farksız": "No change", "Hedef şansı": "Target chance", "Corrupted: artık değiştirilemez.": "Corrupted: it can't be changed any more.",
 "Regal: Rare yap, 3. mod gelir.": "Regal: make it Rare, a 3rd mod rolls.",
 "Ctrl+C eşyan yüklendi: {n}": "Your Ctrl+C item is loaded: {n}", "{n} satır tanınmadı": "{n} lines not recognised",
 "Waystone: her mod ödül (Rarity, Waystone, Pack size) ve zorluk getirir. Ctrl+C kartında ölümcül işaretlediğin mod'lar burada da kırmızı.": "Waystone: every mod brings rewards (Rarity, Waystones, Pack size) and difficulty. Mods you marked deadly on the Ctrl+C card are red here too.",
 "Son Ctrl+C eşyasını yükle": "Load the last Ctrl+C item", "Önce oyunda bir eşyanın üstünde Ctrl+C yap.": "Press Ctrl+C on an item in game first.", "Unique eşyalar craft edilemez.": "Unique items can't be crafted.",
 "Bu satırlar 1.0 mod havuzunda bulunamadı; yer kaplıyor olabilirler, boş yer sayısı eksik görünebilir.": "These lines aren't in the 1.0 mod pool; they may take slots, so the open slots shown can be too many.",
 "İstersen": "If you want", "Bütün mod'lar hedef: eşya hazır.": "Every mod is a target: the item is done.",
 "Annulment: rastgele bir mod siler; ölümcül olanı silme şansı {p}. İyi bir mod da silinebilir.": "Annulment: removes a random mod; chance it hits the deadly one {p}. A good one can go too.",
 "Annulment: rastgele bir mod siler; hedef olmayanı silme şansı {p}. Hedef mod'un gitme riski de var.": "Annulment: removes a random mod; chance it removes a non-target {p}. A target mod can go too.",
 "Ölümcül mod'u değiştirmek istersen Chaos kullanabilirsin: bir mod'u silip yenisini ekler.": "To change the deadly mod you can use Chaos: it removes one mod and adds a new one.", "Chaos: bir mod'u silip yenisini ekler; hedef mod da gidebilir.": "Chaos: removes one mod and adds a new one; a target mod can go too.",
 "Divine: tier'lar aynı kalır, sadece sayılar yeniden atılır.": "Divine: tiers stay, only the numbers are rerolled.", "Vaal: corrupt eder; sonuç rastgele ve geri dönüşü yok (implicit, soket ya da hiçbir şey).": "Vaal: corrupts it; random result and no way back (implicit, socket or nothing).",
 "Alchemy: doğrudan 4 mod'lu Rare (hızlı ama kontrolsüz).": "Alchemy: a Rare with 4 mods at once (fast, no control).",
 "Orb of Chance: bu taban unique olabilir: {l}. Tutmazsa eşya yok olur.": "Orb of Chance: this base can become a unique: {l}. If it fails, the item is destroyed.",
 "iyi": "good", "dikkat": "warning", "ölümcül": "deadly",
 "Bu eşya türü simülatörde yok: {b}": "This item type isn't in the simulator: {b}", "Hedef mod": "Target mod",
 "Ödüller": "Rewards", "Güvenli mod şansı": "Safe mod chance", "dolu ve güvenli: oynamaya hazır.": "full and safe: ready to run.",
 "Geri al": "Undo", "Sıfırla": "Reset",
 "{o} ile eklenebilecek mod yok.": "No modifier can be added with {o}.",
 "Daha az göster": "Show less", "Tümünü göster ({n})": "Show all ({n})", "Harcanan": "Spent", "Geçmiş": "History",
 "Bu adımdan önceki hâline dön": "Go back to before this step",
 "sv {n}": "lv {n}", "Mod havuzları yükleniyor…": "Loading mod pools…", "Eşya sınıfı": "Item class", "Base": "Base", "Eşya seviyesi": "Item level",
  });

  // "Craft" on the Ctrl+C card: the panel opens here with that item loaded.
  sky.on("craft:load", (d) => { const go2 = () => { importItem(d); }; if (D()) go2(); else { load(); const w = setInterval(() => { if (D()) { clearInterval(w); go2(); } }, 100); } });
  FEATURES.crafting = {
    nav: { icon: "⚒", label: "Crafting", title: "Crafting simülatörü: orb'ları gerçek mod havuzunda dene" },
    noBuild: true, alem: true,
    view,
    onOpen() { if (!D()) load(); },
    onClick(t) {
      const d = t.dataset ?? {};
      if (d.crUse) return use(d.crUse), true;
      if (d.crTgt) { const [side, fi] = d.crTgt.split(":"), k = famKey(side, Number(fi)), m = targets(); if (m[k]) delete m[k]; else m[k] = 1; saveTargets(); render(); return true; }
      if (t.hasAttribute?.("data-cr-tauto")) { C.targets[C.cls] = autoTargets(); saveTargets(); render(); return true; }
      if (t.hasAttribute?.("data-cr-tclear")) { C.targets[C.cls] = {}; saveTargets(); render(); return true; }
      if (t.hasAttribute?.("data-cr-import")) { sky.call("craft:last").then(importItem); return true; }
      if (d.crTier != null) { C.tier = Number(d.crTier); render(); return true; }
      if (t.hasAttribute?.("data-cr-undo")) { back(C.hist.length - 1); return true; }
      if (t.hasAttribute?.("data-cr-reset")) { reset(); render(); return true; }
      if (d.crBack != null) { back(Number(d.crBack)); return true; }
      if (t.hasAttribute?.("data-cr-all")) { C.all = !C.all; render(); return true; }
      return false;
    },
  };
})();
