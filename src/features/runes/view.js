// Rune Rewards: the Runic Remnant (Runes of Aldur / Expedition) offers a few rewards and you pick one.
// Type the offered names (comma separated) and the most valuable is marked; also runeforging costs
// and legacy runes. Prices: poe.ninja live, else the bundled snapshot.
(() => {
  const R = { art: {}, d: null, live: null, sec: "rewards", kind: "all", q: "", focus: false };
  const SITE = "https://ninthskygames.com";
  const KIND = { rune: "Rün", alloy: "Alloy", crest: "Crest", verisium: "Verisium", ore: "Ore" };
  const SLOT = { weapon: "Silah", armour: "Zırh", caster: "Büyü silahı", wand: "Asa", staff: "Staff", gloves: "Eldiven", "body armour": "Gövde zırhı", helmet: "Kask", boots: "Bot", buckler: "Buckler", targe: "Targe", "one hand mace": "Tek elli topuz", "two hand mace": "Çift elli topuz", bow: "Yay", sceptre: "Sceptre", quarterstaff: "Quarterstaff", spear: "Mızrak", talisman: "Talisman", crossbow: "Crossbow", "crest shield": "Crest Shield", "tower shield": "Tower Shield", sword: "Kılıç", "one hand sword": "Tek elli kılıç", "two hand sword": "Çift elli kılıç", trap: "Tuzak", focus: "Focus", dagger: "Hançer" };
  const load = async () => {
    if (!R.d) { R.d = await sky.call("runes:data"); if (tab === "runes") render(); }
    // Alloys, crests and ores have no picture in the bundled data; the exchange list (Ekonomi) has them.
    if (!R.artOk) { R.artOk = true; sky.call("economy:leagues").then((l) => sky.call("economy:list", window.ECO?.league ?? l?.[0], "verisium")).then((d) => { for (const x of d?.lines ?? []) if (x.art) R.art[x.name] = x.art; if (tab === "runes") render(); }).catch(() => {}); }
    if (!R.live) sky.call("runes:prices").then((p) => { if (p) { R.live = p; if (tab === "runes") render(); } });
  };
  const price = (n, snap) => R.live?.prices?.[n] ?? (snap != null ? { value: snap, snap: true } : null);
  const ex = () => R.live?.exPerDiv ?? null;
  const money = (v) => (v == null ? "—" : curText(fmtDiv(v, ex()), 18));
  const METAL = /Verisium/; // the metals' own picture is the quest item's
  const pic = (n, a, s) => (a || R.art[n] || METAL.test(n) ? rhImg(a ? `${SITE}${a}` : R.art[n] ?? `${SITE}/img/poe2/quest/verisium.webp`, s) : rhGyok({ crest: "shield-check-line", ore: "vip-diamond-fill" }[R.d.rewards.find((r) => r.n === n)?.k] ?? "asterisk", s));
  const yz = (p) => (S.state.lang === "en" ? `${Math.abs(Math.round(p))}%` : `%${Math.abs(Math.round(p))}`);
  const art = (a) => (a && a.startsWith("Art/") ? `/img/poe2/runes/${a.split("/").pop()}` : a);
  const norm = (s) => String(s ?? "").toLowerCase().replace(/[’']/g, "").trim();
  // Slots with the same lines collapse into one row ("Silah · Zırh · Büyü silahı").
  const fxRows = (list) => { const m = new Map(); for (const f of list) { const k = JSON.stringify([f.l, f.b]); const x = m.get(k); if (x) x.s.push(f.s); else m.set(k, { s: [f.s], l: f.l, b: f.b }); } return [...m.values()].map((f) => `<div><dt>${f.s.map((x) => esc(T(SLOT[x] ?? x))).join(", ")}</dt><dd>${f.l.map((l) => `<p>${esc(l)}</p>`).join("")}${f.b.map((l) => `<p class="rn-bag" data-ip="${T("Rün eşyanın bağlı soketindeyse")}"><b>Bonded</b> ${esc(l)}</p>`).join("")}</dd></div>`).join(""); };
  const parts = () => R.q.split(",").map(norm).filter(Boolean);
  const match = (s, q) => norm(s).includes(q);

  const NE = { alloy: "Eşyadaki rastgele bir modu garantili bir modla değiştirir.", crest: "Runeforging'de unique silah yükseltmenin malzemesi.", verisium: "Runeforging'in ana metali: Ward ekler, unique silahları yükseltir.", ore: "Runeforging malzemesi." };
  const val = (r) => price(r.n, r.p)?.value ?? -1;
  function rewardCard(r, i) {
    const p = price(r.n, r.p), ch = p?.change7d ?? r.ch, fx = fxRows(r.fx);
    return `<li class="${i === 0 ? "bir" : ""}"><span class="rn-im">${pic(r.n, r.a, 56)}</span><div class="rn-g1"><header><div><h3>${esc(r.n)}</h3><p class="y2 num">${T(KIND[r.k])}${r.lvl ? `, ${T("sv {l}+", { l: r.lvl })}` : ""}${r.uses ? `, ${T("{n} tarifte", { n: r.uses })}` : ""}</p></div><div class="rn-f num">${i === 0 ? `<span class="rh-br">${T("en değerli")}</span>` : ""}<b>${money(p?.value)}</b>${ch != null ? `<span class="yn1 ${ch > 0 ? "u" : ch < 0 ? "a" : ""}" data-ip="${T("7 günlük değişim")}">${ch ? I(ch > 0 ? "arrow-up-line" : "arrow-down-line", 16) : ""}${yz(ch)}<span class="y2">${T("7 gün")}</span></span>` : ""}</div></header>${NE[r.k] ? `<p class="rn-ne">${T(NE[r.k])}</p>` : ""}${fx ? `<dl>${fx}</dl>` : ""}</div></li>`;
  }
  const yok = (t) => `<p class="t18 rn-yok">${T(t)}</p>`;
  /** The offered rewards on the value road: cheap on the left, the one to take under the light. */
  function road(L) {
    const v = L.map(val), pos = v.filter((x) => x > 0), mn = Math.log10(Math.min(...pos, 1e9)), mx = Math.log10(Math.max(...pos, 1e-9)), n = L.length, ar = Math.min(17, 84 / Math.max(1, n - 1));
    let x = L.map((_, i) => (v[i] > 0 && mx > mn ? 8 + 84 * ((Math.log10(v[i]) - mn) / (mx - mn)) : v[i] > 0 ? 92 : 8));
    x[0] = 92; for (let i = 1; i < n; i++) x[i] = Math.min(x[i], x[i - 1] - ar); // names never touch
    if (x[n - 1] < 8) for (let i = n - 1, m = 8; i > 0; i--, m += ar) x[i] = Math.max(x[i], m);
    return `<div class="rn-yol" role="list" aria-label="${T("Değer")}"><i class="rn-cz"></i>${L.map((r, i) => `<div role="listitem" class="${i ? "" : "bir"}" style="left:${x[i].toFixed(1)}%"><span>${pic(r.n, r.a, i ? 48 : 76)}</span><u></u><b>${esc(r.n)}</b><em class="num">${money(val(r) < 0 ? null : val(r))}</em></div>`).join("")}</div>`;
  }
  function rewards() {
    const qs = parts(), all = R.d.rewards.filter((r) => R.kind === "all" || r.k === R.kind || (R.kind === "verisium" && r.k === "ore"));
    // Comma list = the offered rewards: one best match per name, ranked by value.
    if (qs.length > 1) {
      const picks = qs.map((q) => R.d.rewards.filter((r) => match(r.n, q)).sort((a, b) => (norm(a.n) === q ? -1 : norm(b.n) === q ? 1 : a.n.length - b.n.length))[0]).filter(Boolean);
      const uniq = [...new Map(picks.map((r) => [r.n, r])).values()].sort((a, b) => val(b) - val(a)), top = uniq[0], second = uniq[1];
      if (!uniq.length) return yok("Eşleşen ödül yok.");
      return `<section class="rn-sec"><p class="y2">${T("Bunu al")}</p><h2>${esc(top.n)}</h2><p class="rn-kac num"><b>${money(val(top) < 0 ? null : val(top))}</b>${second && val(second) > 0 ? `<span>${T("ikinciden {x}× değerli", { x: Math.round((val(top) / val(second)) * 10) / 10 })}</span>` : ""}</p>${uniq.length > 1 ? road(uniq) : ""}<p class="y2">${T("Değer tek başına karar değil: build'in bir rünü kullanacaksa onu al.")}</p></section><ul class="rn-gl">${uniq.map((r, i) => rewardCard(r, i)).join("")}</ul>`;
    }
    const list = all.filter((r) => !qs.length || match(r.n, qs[0]) || r.fx.some((f) => [...f.l, ...f.b].some((l) => match(l, qs[0])))).sort((a, b) => val(b) - val(a)), shown = list.slice(0, 45);
    return `${shown.length ? `<ul class="rn-gl">${shown.map((r) => rewardCard(r)).join("")}</ul>` : yok("Eşleşen ödül yok.")}${list.length > shown.length ? `<p class="y2 num rn-dip">${T("{n} ödül daha: aramayı daralt.", { n: list.length - shown.length })}</p>` : ""}`;
  }
  function forge() {
    const q = parts()[0], hep = R.d.forge.filter((f) => !q || match(f.u ?? "", q) || match(f.f, q) || match(f.t, q)), list = hep.slice(0, 60), art = (n) => R.d.rewards.find((r) => r.n === n);
    const cost = (c) => c.reduce((s, [n, k]) => { const p = price(n, art(n)?.p)?.value; return p == null ? s : s + p * k; }, 0);
    return list.length ? `<ul class="rn-fr">${list.map((f) => `<li><span class="rn-im">${f.ua ? rhImg(`${SITE}${f.ua}`, 56, "t-shirt-line") : esyaRes(f.f, 52, "t-shirt-line")}</span><div class="rn-fa"><p>${f.u ? `<b class="rn-u">${esc(f.u)}</b>${unvan()}` : `<b>${esc(f.f)}</b><span class="y2">${T("taban")}</span>`}</p><p class="iliski">${f.u ? `<span class="y2">${esc(f.f)}</span>` : ""}${OKK(18)}<span>${esc(f.t)}</span></p></div><ul class="rn-mz">${f.c.map(([n, k]) => `<li>${pic(n, art(n)?.a, 32)}<b class="num">${k}×</b><span>${esc(n)}</span></li>`).join("")}</ul><span class="rn-m num"><span class="y2">${T("maliyet")}</span><b>≈ ${money(cost(f.c) || null)}</b></span></li>`).join("")}</ul>${hep.length > list.length ? `<p class="y2 num rn-dip">${T("{n} tarif daha: bir unique ya da taban adı yazarak daralt.", { n: hep.length - list.length })}</p>` : ""}` : yok("Eşleşen tarif yok.");
  }
  function legacy() {
    const q = parts()[0], list = R.d.legacy.filter((l) => !q || match(l.u, q) || match(l.r, q) || l.sl.some((s) => [...s.l, ...s.b].some((x) => match(x, q)))), al = R.d.rewards.find((r) => r.n === "Aldur's Legacy");
    return list.length ? `<ul class="rn-gl">${list.slice(0, 45).map((l) => `<li><div class="rn-g1"><div class="iliski rn-lg"><span data-ip="Aldur's Legacy">${pic("Aldur's Legacy", al?.a, 44)}</span><span class="y2">+</span><span class="kay">${l.ua ? rhImg(`${SITE}${l.ua}`, 48, "t-shirt-line") : rhGyok("t-shirt-line", 48)}</span>${OKK(20)}<span>${rhImg(`${SITE}${art("Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp")}`, 44, "asterisk")}</span></div><header><div><h3>${esc(l.r)}</h3><p class="y2 num">Aldur's Legacy + <b class="rn-u">${esc(l.u)}</b>${l.lvl ? `, ${T("sv {l}+", { l: l.lvl })}` : ""}</p></div>${l.up != null ? `<div class="rn-f num"><span class="y2">unique</span><b>≈ ${money(l.up)}</b></div>` : ""}</header><dl>${fxRows(l.sl)}</dl></div></li>`).join("")}</ul>${list.length > 45 ? `<p class="y2 num rn-dip">${T("{n} rün daha: aramayı daralt.", { n: list.length - 45 })}</p>` : ""}` : yok("Eşleşen legacy rünü yok.");
  }
  const body = () => (R.sec === "forge" ? forge() : R.sec === "legacy" ? legacy() : rewards());
  // Typing re-renders only the list, so the search box keeps its focus.
  document.addEventListener("input", (e) => { if (e.target.id !== "rn-q") return; R.q = e.target.value; e.target.classList.toggle("uz", R.q.length > 34); const el = document.getElementById("rn-list"); if (el) { el.innerHTML = body(); el.scrollTop = 0; } });
  document.addEventListener("focusin", (e) => { if (e.target.id === "rn-q") R.focus = true; });
  document.addEventListener("focusout", (e) => { if (e.target.id === "rn-q") R.focus = false; });

  Object.assign(EN, {
    "Bunu al": "Take this one", "Değer": "Value", "Rün eşyanın bağlı soketindeyse": "When the rune sits in the item's bonded socket", "7 günlük değişim": "Change over 7 days", "7 gün": "7 days", "Sana ne sunuldu?": "What were you offered?", "Unique ya da taban adı": "Unique or base name", "Unique adı ya da etki": "Unique name or effect", "canlı fiyat, poe.ninja": "live price, poe.ninja",
    "Runic Remnant'a tıklayınca birkaç ödül sunulur, birini alırsın. Adlarını virgülle yaz, en değerlisini gösterelim: Greater Iron Rune, Prismatic Alloy. Runes of Aldur ve Expedition aynı ödülleri verir.": "A Runic Remnant offers a few rewards and you take one. Type their names with commas and we show the most valuable: Greater Iron Rune, Prismatic Alloy. Runes of Aldur and Expedition give the same rewards.",
    "Verisium ile taban zırhlara Ward eklenir, düşük seviyeli unique silahlar yükseltilir. Maliyet canlı fiyatlarla hesaplanır. Örnek arama: Brynhand's Mark": "Verisium adds Ward to base armours and upgrades low-level unique weapons. The cost uses live prices. Try: Brynhand's Mark",
    "Aldur's Legacy bir Kalguuran ya da Ezomyte unique'i yok edip onun gücünü taşıyan bir rün yapar; rün aynı türde bir eşyaya takılır. Örnek arama: Life": "Aldur's Legacy destroys a Kalguuran or Ezomyte unique and makes a rune carrying its power; the rune goes into an item of the same type. Try: Life",
    "{n} tarif daha: bir unique ya da taban adı yazarak daralt.": "{n} more recipes: type a unique or base name to narrow it down.", "{n} rün daha: aramayı daralt.": "{n} more runes: narrow the search.", "Yükleniyor…": "Loading…",
    "Rune Rewards": "Rune Rewards", "Runic Remnant ödülleri: hangisi daha değerli, runeforging ve legacy rünleri": "Runic Remnant rewards: which is worth more, runeforging and legacy runes",
    "Ödüller": "Rewards", "Runeforging": "Runeforging", "Legacy rünleri": "Legacy runes", "Tümü": "All", "Rün": "Rune",
    "ikinciden {x}× değerli": "{x}× the runner-up", "Değer tek başına karar değil: build'in bir rünü kullanacaksa onu al.": "Value isn't everything: if your build uses one of the runes, take that one.",
    "en değerli": "most valuable", "sv {l}+": "lv {l}+", "{n} tarifte": "in {n} recipes", "g": "d",
    "Eşyadaki rastgele bir modu garantili bir modla değiştirir.": "Replaces a random modifier on the item with a guaranteed one.",
    "Runeforging'de unique silah yükseltmenin malzemesi.": "A material for upgrading unique weapons with runeforging.",
    "Runeforging'in ana metali: Ward ekler, unique silahları yükseltir.": "Runeforging's main metal: adds Ward, upgrades unique weapons.", "Runeforging malzemesi.": "A runeforging material.",
    "Eşleşen ödül yok.": "No matching reward.", "{n} ödül daha: aramayı daralt.": "{n} more rewards: narrow the search.",
    "Eşya": "Item", "Yükseltme": "Upgrade", "Malzeme": "Materials", "maliyet": "cost", "taban": "base",
    "Girdi": "Input", "unique": "unique", "Eşleşen legacy rünü yok.": "No matching legacy rune.",
    "Silah": "Weapon", "Zırh": "Armour", "Büyü silahı": "Caster weapon", "Asa": "Wand", "Eldiven": "Gloves", "Gövde zırhı": "Body armour", "Kask": "Helmet", "Bot": "Boots",
    "Tek elli topuz": "One hand mace", "Çift elli topuz": "Two hand mace", "Yay": "Bow", "Mızrak": "Spear", "Kılıç": "Sword", "Tek elli kılıç": "One hand sword", "Çift elli kılıç": "Two hand sword", "Tuzak": "Trap", "Hançer": "Dagger",
  });
  FEATURES.runes = {
    nav: { icon: "ᚱ", label: "Rune Rewards", title: "Runic Remnant ödülleri: hangisi daha değerli, runeforging ve legacy rünleri" }, noBuild: true,
    alem: true, onOpen: load,
    view() {
      const h1 = `<h1>Rune Rewards</h1>`;
      if (!R.d) { load(); return `<div class="dolu"><div class="ygb">${h1}</div><div class="rn-ort"><p class="t18 rn-yok" role="status">${T("Yükleniyor…")}</p></div></div>`; }
      const n = { rewards: R.d.rewards.length, forge: R.d.forge.length, legacy: R.d.legacy.length };
      const ph = R.sec === "forge" ? "Unique ya da taban adı" : R.sec === "legacy" ? "Unique adı ya da etki" : "Sana ne sunuldu?";
      const sub = R.sec === "forge" ? "Verisium ile taban zırhlara Ward eklenir, düşük seviyeli unique silahlar yükseltilir. Maliyet canlı fiyatlarla hesaplanır. Örnek arama: Brynhand's Mark" : R.sec === "legacy" ? "Aldur's Legacy bir Kalguuran ya da Ezomyte unique'i yok edip onun gücünü taşıyan bir rün yapar; rün aynı türde bir eşyaya takılır. Örnek arama: Life" : "Runic Remnant'a tıklayınca birkaç ödül sunulur, birini alırsın. Adlarını virgülle yaz, en değerlisini gösterelim: Greater Iron Rune, Prismatic Alloy. Runes of Aldur ve Expedition aynı ödülleri verir.";
      if (R.focus) requestAnimationFrame(() => { const i = document.getElementById("rn-q"); if (i && document.activeElement !== i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } });
      return `<div class="dolu"><div class="ygb"><div>${h1}</div><span class="bos"></span><span class="y2 num rn-cf">${R.live ? T("canlı fiyat, poe.ninja") : T("fiyatlar {d} tarihli", { d: R.d.at })}<br>${esc(R.d.league)}</span></div>
        <div class="rn-ort"><div class="rn-ust"><div class="rn-sk" role="tablist" aria-label="Rune Rewards">${["rewards", "forge", "legacy"].map((s) => `<button role="tab" data-rn-sec="${s}" aria-selected="${R.sec === s}" tabindex="${R.sec === s ? 0 : -1}">${T({ rewards: "Ödüller", forge: "Runeforging", legacy: "Legacy rünleri" }[s])} <span class="num">${n[s]}</span></button>`).join("")}</div>
          <input id="rn-q" class="rn-q${R.q.length > 34 ? " uz" : ""}" value="${esc(R.q)}" placeholder="${esc(T(ph))}" aria-label="${esc(T(ph))}" autocomplete="off" spellcheck="false"><p class="y2">${T(sub)}</p>
          ${R.sec === "rewards" ? `<div class="cps">${["all", "rune", "alloy", "crest", "verisium"].map((k) => `<button class="cp" data-rn-kind="${k}" aria-pressed="${R.kind === k}">${T(k === "all" ? "Tümü" : KIND[k])}</button>`).join("")}</div>` : ""}</div>
          <div id="rn-list" class="rn-ls kyd keep-scroll">${body()}</div></div></div>`;
    },
    onClick(el) {
      if (el.dataset?.rnSec) { R.sec = el.dataset.rnSec; R.q = ""; render(); document.getElementById("rn-list").scrollTop = 0; return true; }
      if (el.dataset?.rnKind) { R.kind = el.dataset.rnKind; render(); return true; }
      return false;
    },
  };
})();
