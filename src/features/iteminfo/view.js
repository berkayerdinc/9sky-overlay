// Eşya bilgisi: the last Ctrl+C item in full, with its picture, its 9SKY page and a trade search.
(() => {
  let I = null, P = null, busy = false;
  const SITE = "https://ninthskygames.com";
  const lang = () => (S?.state?.lang === "en" ? "en" : "tr");
  // Site path codes from data/site-items.json: u/<class>/<slug>, b/<class>/<slug>, c/<group>/<slug>.
  const siteUrl = (d) => {
    const L = lang(), it = L === "en" ? "items" : "esyalar";
    if (!d.site) return `${SITE}/${L}/poe2/${L === "en" ? "search" : "ara"}?q=${encodeURIComponent(d.rarity === "Unique" ? d.name : d.base)}`;
    const [k, a, b] = d.site.split("/");
    return k === "u" ? `${SITE}/${L}/poe2/${it}/${a}/${b}` : k === "b" ? `${SITE}/${L}/poe2/${it}/${a}/${L === "en" ? "base" : "taban"}/${b}` : `${SITE}/${L}/poe2/currency/${a}/${b}`;
  };
  const load = async () => { const d = await sky.call("iteminfo:get"); if (d) I = d; P = await sky.call("eval-item").catch(() => null); if (tab === "iteminfo") render(); };
  sky.on("judged", () => load());

  Object.assign(EN, {
    "Eşya bilgisi": "Item info", "Son Ctrl+C eşyasının tüm bilgileri, resmi ve sitedeki sayfası": "Everything about the last Ctrl+C item, its picture and its page on our site",
    "Oyunda bir eşyanın üstüne gel ve <b>Ctrl+C</b> yap: taban, gereksinimler, implicit ve explicit modlar, item level ve eşyanın resmi burada çıkar.": "Hover an item in game and press <b>Ctrl+C</b>: its base, requirements, implicit and explicit modifiers, item level and picture show here.",
    "Sitede aç": "Open on site", "Trade'de ara": "Search on trade", "Fiyat sekmesi": "Price tab", "Market'te aç": "Open in Market", "Sitede ara": "Search on site",
    "Taban": "Base", "Eşya sınıfı": "Item class", "Nadirlik": "Rarity", "Gereksinim": "Requirements", "Seviye": "Level", "Gem seviyesi": "Gem level", "Soketler": "Sockets",
    "Implicit": "Implicit", "Explicit": "Explicit", "Rün / augment": "Runes / augments", "Enchant": "Enchant", "Not": "Note",
    "açılmamış": "unrevealed", "desecrated": "desecrated", "fractured": "fractured", "crafted": "crafted",
    "Tahmini değer": "Estimated value", "Fiyat aranıyor…": "Looking up the price…",
    "Açılmamış Desecrated mod var: Well of Souls sekmesinde bu türün seçeneklerine bak.": "It has an unrevealed Desecrated modifier: check this type's options in the Well of Souls tab.",
    "Sayfası sitede yok; site araması açılır.": "No page on our site; the site search opens.", "Trade aranıyor…": "Searching trade…",
    "Modlar": "Modifiers", "Sayfası": "Its page", "Son kopyaladığın eşya burada açılır": "The last item you copied opens here", "Eşya bilgileri": "Item details", "augmented": "augmented", "Rünle ya da kaliteyle artmış": "Raised by a rune or quality", "Var": "Yes", "Well of Souls'u aç": "Open Well of Souls",
    "Normal": "Normal", "Magic": "Magic", "Rare": "Rare", "Unique": "Unique",
  });
  const RAR = { Normal: "Normal", Magic: "Magic", Rare: "Rare", Unique: "Unique", Currency: "Currency", Gem: "Gem" };
  const BASLIK = { Unique: "Unique", Magic: "Magic", Rare: "Rare", Currency: "Currency", Gem: "Gem" };
  /** The item as the game draws it: header, picture, then every block of the copied text. */
  function pencere() {
    const k = BASLIK[I.rarity] ?? (/gem/i.test(I.itemClass ?? "") ? "Gem" : /currency|stackable/i.test(I.itemClass ?? "") ? "Currency" : "White"), ayri = `<i class="os" style="background-image:url(alem/poe/ItemsSeparator${k}.webp)"></i>`, iki = I.name && I.name !== I.base;
    const bas = `<div class="oh iio r-${k}${iki ? "" : " tek"}" style="background-image:url(alem/poe/ItemsHeader${k}Left.webp),url(alem/poe/ItemsHeader${k}Right.webp),url(alem/poe/ItemsHeader${k}Middle.webp)">${iki ? `<b>${esc(I.name)}</b>` : ""}<b>${esc(I.base)}</b></div>`;
    const et = (t) => (t ? `<span class="iik ${t}">${T(t === "unrevealed" ? "açılmamış" : t)}</span>` : ""), mod = (L, c, ad) => (L.length ? `<div class="iib"><span class="iih">${T(ad)}</span>${L.map((l) => `<p class="${c}">${l}</p>`).join("")}</div>` : "");
    const B = [
      I.props.length ? `<div class="iib">${I.props.map((l) => { const [a, ...b] = l.replace(/\s\(augmented\)$/, "").split(": "), g = /\(augmented\)$/.test(l); return `<p>${esc(a)}${b.length ? `: <span class="${g ? "mavi" : "ak"}"${g ? ` data-ip="${T("Rünle ya da kaliteyle artmış")}"` : ""}>${esc(b.join(": "))}</span>` : ""}</p>`; }).join("")}</div>` : "",
      gerek() ? `<div class="iib"><p>${T("Gereksinim")}: ${gerek("ak")}</p></div>` : "",
      mod(I.enchant.map(esc), "ench", "Enchant"), mod(I.rune.map(esc), "rune", "Rün / augment"), mod(I.implicit.map(esc), "imp", "Implicit"), mod(I.explicit.map((m) => `<span class="m-${m.k ?? ""}">${esc(m.t)}</span>${et(m.k)}`), "", "Explicit"),
      I.flavour.length ? `<div class="iib"><p class="flv">${I.flavour.map(esc).join("<br>")}</p></div>` : "", I.flags.length ? `<div class="iib">${I.flags.map((f) => `<p class="${/Corrupted/i.test(f) ? "cor" : "byr"}">${esc(f)}</p>`).join("")}</div>` : "",
    ].filter(Boolean);
    return `<article class="op iip">${bas}<div class="iig">${I.art ? `<img class="iia" src="${esc(I.art)}" alt="">` : ""}${B.join(ayri)}</div></article>`;
  }
  const gerek = (c) => [I.req.level ? `${T("Seviye")} <b class="${c}">${I.req.level}</b>` : "", ...["str", "dex", "int"].filter((k) => I.req[k]).map((k) => `<b class="${c}">${I.req[k]}</b> ${k[0].toUpperCase() + k.slice(1)}`)].filter(Boolean).join(", ");
  SAYFALAR_ALEM.iteminfo = {
    ciz() {
      sfKur("iteminfo", `<div class="yan iis" data-sf="iteminfo"><section class="sah"><div class="adb"></div></section><section class="yor"><div class="govde kyd" tabindex="-1"></div></section></div>`);
      const A = $("#main .adb"), g = $("#main .govde");
      if (!I) { sfYaz(A, `<h1>${T("Eşya bilgisi")}</h1><p class="y2">${T("Son kopyaladığın eşya burada açılır")}</p>`); sfYaz(g, `<p class="iiy">${T("Oyunda bir eşyanın üstüne gel ve <b>Ctrl+C</b> yap: taban, gereksinimler, implicit ve explicit modlar, item level ve eşyanın resmi burada çıkar.")}</p>${tuslar("Ctrl+C", "by")}`); return this.yer(); }
      const p = P?.item && P.item.name === I.name && P.item.base === I.base ? P.price : null, rr = `<span class="nad ${String(I.rarity ?? "").toLowerCase()}">${/^(Rare|Unique|Magic)$/.test(I.rarity) ? simge("vip-diamond-fill", 14) : ""}${esc(T(RAR[I.rarity] ?? I.rarity ?? ""))}</span>`, iki = I.name && I.name !== I.base;
      sfYaz(A, `<h1 class="${uzun(esc(iki ? I.name : I.base))}">${esc(iki ? I.name : I.base)}</h1><p class="y2">${iki ? `${esc(I.base)} · ` : ""}${rr}</p>
        ${p?.text && !p.error ? `<div class="iif"><p class="y2">${T("Tahmini değer")}</p><p class="fyt num">${curText(esc(p.text), 32)}</p></div>` : p?.error ? `<p class="y2 iif">${esc(p.error)}</p>` : ""}${p && P.advice?.length ? `<ul class="nd">${P.advice.map((x) => `<li><span class="not">${simge("arrow-right-line")}</span><span>${esc(x)}</span></li>`).join("")}</ul>` : ""}
        <div class="sat"><button class="dg ana" id="ii-site">${T(I.site ? "Sitede aç" : "Sitede ara")}${simge("external-link-line", 18)}</button><button class="dg" id="ii-trade"${busy ? " disabled" : ""}>${busy ? T("Trade aranıyor…") : T("Trade'de ara")}</button><button class="dg yalin" data-tab="market">${T("Market'te aç")}</button></div>`);
      const kv = [["Taban", esc(I.base)], ["Eşya sınıfı", esc(I.itemClass)], ["Nadirlik", rr], I.itemLevel ? ["Item level", `<b class="num">${I.itemLevel}</b>`] : null, gerek() ? ["Gereksinim", gerek("num")] : null, I.gemLevel ? ["Gem seviyesi", `<b class="num">${I.gemLevel}</b>`] : null, I.sockets ? ["Soketler", esc(I.sockets)] : null, I.corrupted ? ["Corrupted", `<span class="drm zayif">${simge("alert-fill", 16)}${T("Var")}</span>`] : null, I.notes.length ? ["Not", esc(I.notes.join(" · "))] : null, ["Sayfası", I.site ? `<span class="iiu">${esc(siteUrl(I).replace(/^https:\/\//, ""))}</span>` : T("Sayfası sitede yok; site araması açılır.")]].filter(Boolean);
      const ac = I.explicit.some((m) => m.k === "unrevealed") || /unrevealed/i.test(I.flags.join(" "));
      sfYaz(g, `<div class="iid">${pencere()}<section><h2>${T("Eşya bilgileri")}</h2><dl class="bdl">${kv.map(([k, v]) => `<div><dt>${T(k)}</dt><dd>${v}</dd></div>`).join("")}</dl>${ac ? `<div class="uyr1">${simge("alert-fill", 18)}<span>${T("Açılmamış Desecrated mod var: Well of Souls sekmesinde bu türün seçeneklerine bak.")}<br><button class="dg yalin sola" data-tab="wells">${T("Well of Souls'u aç")}</button></span></div>` : ""}</section></div>`);
      this.yer();
    },
    yer() { SAYFALAR_ALEM.build.yer(); },
  };
  FEATURES.iteminfo = {
    nav: { icon: "ℹ", label: "Eşya bilgisi", title: "Son Ctrl+C eşyasının tüm bilgileri, resmi ve sitedeki sayfası" }, noBuild: true,
    onOpen: load,
    async onClick(el) {
      if (el.id === "ii-site" && I) { sky.call("open", siteUrl(I)); return true; }
      if (el.id === "ii-trade" && I) {
        // Uniques: the existing unique search; other items: the price search's trade link, else the Fiyat tab.
        if (I.rarity === "Unique") { busy = true; render(); const r = await sky.call("trade-unique", I.name); busy = false; render(); if (r?.msg) flash(r.msg); return true; }
        const url = P?.price?.url; if (url) sky.call("open", url); else sky.call("open-eval");
        return true;
      }
      return false;
    },
  };
})();
