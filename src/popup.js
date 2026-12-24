  // The Ctrl+C card. No snapshot here: main sends the language, the character's world and the worn item's picture
  // with each verdict. Everything it knows is on the card, nothing is folded.
  let S = { state: { lang: "tr" } };
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  Object.assign(EN, {
    "Tak": "Wear it", "Build'ine uygun": "Fits your build", "Kullan": "Use it", "Sakla": "Keep it", "İşe yarar": "Useful", "Takma": "Don't wear it", "Kaydedildi": "Saved", "Doğru taban": "Right base", "Sat": "Sell it", "Ucuza verme": "Don't undersell", "Fiyatına bak": "Check its price", "Değeri düşük": "Low value",
    "{n} ölümcül mod": "{n} deadly mods", "1 ölümcül mod": "1 deadly mod", "Dikkatli gir": "Go in carefully", "Girebilirsin": "Safe to run", "Canlı fiyat aranıyor": "Looking up live prices",
    "Senin eşyan en az": "Yours is worth at least", "Güvenilir": "Reliable", "Orta güvenilir": "Fairly reliable", "Az güvenilir": "Not reliable", "{a} ilan, {b} satıcı": "{a} listings, {b} sellers", "Hızlı": "Quick", "Sabırlı": "Patient",
    "Kesin": "Exact", "En ucuz ilanlar": "Cheapest listings", "sv {n}": "ilvl {n}", "kalite {n}": "quality {n}", "Benzer ilan yok": "No similar listing", "Bu, değersiz demek değil. En az önemsediğin satırın işaretini kaldır, yeniden fiyatla.": "That doesn't mean it's worthless. Untick the line you care about least and price it again.",
    "sonra": "to go", "Trade sitesinin istek sınırı doldu": "The trade site's request limit is reached", "Süre dolunca fiyatı kendisi gelir, bir şey yapma. Kart kapanırsa Eşyalar sayfasında görürsün.": "The price comes by itself when the time is up, nothing to do. If the card closes, find it on the Items page.", "Fiyat şimdi aranıyor.": "Looking up the price now.",
    "7 günde": "in 7 days", "Saatte {n} divine değerinde el değiştiriyor.": "{n} divine worth changes hands per hour.", "Mod'a tıkla, işaretle: bir dahaki waystone'da işaretli gelir.": "Click a mod to mark it: it comes marked on the next waystone.",
    "Ölümcül": "Deadly", "Dikkat": "Careful", "İyi": "Good", "İşaretle": "Mark", "Fiziksel DPS": "Physical", "Toplam DPS": "Total DPS", "Yakın kopyalar": "Copies with close rolls", "En iyi roll": "Best roll", "En zayıf": "Weakest", "Eski eşyan": "Your worn item", "Kapat": "Close", "poe.ninja fiyatı": "poe.ninja price",
  });
  const en = () => S.state.lang === "en", yz = (n) => (en() ? `${n}%` : `%${n}`), num = (n, d = 1) => Number(n).toLocaleString(en() ? "en-GB" : "tr-TR", { maximumFractionDigits: d });
  const ago = (iso) => { const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000)); return m < 60 ? T("{n} dk", { n: m }) : m < 1440 ? T("{n} sa", { n: Math.round(m / 60) }) : T("{n} g", { n: Math.round(m / 1440) }); };
  const para = (div, p, s = 18) => { const t = valueFmt(div, p.exaltPerDiv); return curText(esc(en() ? t : t.replace(".", ",")), s); };

  /** A verdict line → [meaning, icon, text]: the shape says the same as the colour. */
  const satir = (l) => {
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
  };
  const IK = { ust: ["iyi", "arrow-up-line"], iyi: ["iyi", "check-line"], kotu: ["zayif", "arrow-down-line"], uyar: ["idare", "alert-fill"], bil: ["not", "information-line"], yap: ["yap", "arrow-right-line"], pot: ["pot", "sparkling-line"] };
  const isCmp = (l) => /Taktığından|than what you wear|from what you wear/.test(l);

  /** One or two words on top: what to do with it. */
  function karar(v) {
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
  const NEYE = (p) => p.foil ? T("Foil unique: yalnızca foil ilanlarla karşılaştırıldı.") : p.byHand ? T("Senin seçtiğin satırlara göre.") : p.basis === "rolls" ? T("Rolları buna yakın (±%15) ilanlara göre.") : p.basis === "near" ? T("Rollarının çoğu buna yakın ilanlara göre (hepsi birebir değil).") : p.basis === "name" ? T("Bu rollara yakın ilan az: aynı unique'in bütün kopyalarına göre. İyi roll'lu olan çok daha pahalı olabilir.") : p.basis === "similar" && p.min ? T("Güçlü mod'larından biri eksik olan eşyalara göre: seninki daha pahalıya gidebilir.") : p.basis === "similar" ? T("Birebir aynısı az: aynı mod'ların çoğu, roll'ları biraz düşük ya da yüksek eşyalara göre.") : p.basis === "core" ? T("Bu mod'larla ilan yok: aynı tabanda en önemli 2 mod'u taşıyan eşyalara göre.") : p.basis === "floor" && p.unique ? T("Bu roll'larla ilan yok: diğer kopyaların fiyatı yalnızca alt sınır. Seninki çok daha değerli olabilir.") : p.basis === "floor" ? T("Bu mod'larla ilan yok: aynı tabanın mod'suz fiyatı. Senin eşyan bundan pahalı.") : p.basis === "base" ? T("Aramaya uygun mod'u yok: yalnızca aynı türdeki eşyalara göre. Gerçek değeri farklı olabilir.") : p.missing?.length && !p.unique ? (p.missing.length === 1 ? T("1 mod aramaya girmedi: fiyat eksik olabilir.") : T("{n} mod aramaya girmedi: fiyat eksik olabilir.", { n: p.missing.length })) : "";

  const bos = (w, h = 12) => `<span class="bs" style="width:${w}px;height:${h}px"></span>`;
  const sat = (ad, deg, not = "", c = "") => `<div><dt>${ad}</dt><dd><b class="${c}">${deg}</b></dd><dd class="ac">${not}</dd></div>`;
  function deger(p) {
    const v = p.value; if (!v) return "";
    const m = (d) => para(d, p), o = [];
    o.push(v.exact ? sat(T("Kesin"), m(v.exact.div), T(v.exact.n === 1 ? "1 birebir ilan" : "{n} birebir ilan", { n: v.exact.n }), v.exact.n >= 3 ? "ys" : "") : sat(T("Kesin"), "—", T("birebir aynısı satılmıyor")));
    if (v.similar) o.push(sat(T("Benzerlere göre"), m(v.similar.div), v.floor && p.unique ? T("bu roll'lara sahip olmayan kopyalar: alt sınır") : T("{n} ilan", { n: v.similar.n }), v.similar.basis === "floor" ? "yk" : ""));
    if (v.avg) o.push(sat(T("Ortalama"), m(v.avg.div), `${T("aralık")} ${m(v.avg.low)} – ${m(v.avg.high)}`));
    // Most sellers ask chaos: the ask in whole chaos, as it is listed in the game.
    const u = v.unit?.cur === "chaos" && v.sell && v.sell.quick * v.unit.perDiv >= 1 ? v.unit : null, a = (d) => (u ? curText(esc(`${Math.max(1, Math.round(d * u.perDiv))} chaos`), 18) : m(d));
    if (v.sell && !v.floor) o.push(`<div class="on"><dt>${T("Önerilen satış")}</dt><dd><span>${T("Hızlı")}</span><b class="ys">${a(v.sell.quick)}</b></dd>${v.sell.patient ? `<dd><span>${T("Sabırlı")}</span><b>${a(v.sell.patient)}</b></dd>` : "<dd></dd>"}</div>`);
    return `<dl class="dgr num">${o.join("")}</dl>${u ? `<p class="p2 krl">${curIco("chaos", 18)}${T("Benzer eşyaların satıcılarının %{p}'i chaos istiyor: ilanını chaos ile gir.", { p: u.share })}</p>` : ""}`;
  }
  const sure = (n) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`; // 345 → 5:45
  let sinir = null, aranan = null; // rate-limit countdown; the stat lines as the player ticks them
  function fiyat(v) {
    const p = v.price;
    if (!p || ariyor) return `<section class="g"><div class="fy2">${bos(96, 40)}<span class="sg">${T("Canlı fiyat aranıyor")}</span></div><div class="gs gzr" role="progressbar" aria-label="${T("Canlı fiyat aranıyor")}"><i></i></div></section>`;
    if (p.error) {
      if (sinir != null) return `<section class="g"><div class="fy2"><b class="num" id="sn">${sure(sinir)}</b><i>${T("sonra")}</i><span class="sg">${T("Trade sitesinin istek sınırı doldu")}</span></div><div class="gs"><i id="snb" style="width:${Math.min(100, sinir / sinirTam * 100)}%"></i></div><p class="y2 p">${T(sinir ? "Süre dolunca fiyatı kendisi gelir, bir şey yapma. Kart kapanırsa Eşyalar sayfasında görürsün." : "Fiyat şimdi aranıyor.")}</p></section>`;
      return `<section class="g"><p class="uyr">${I("alert-fill", 20)}<span>${esc(p.error)}</span></p></section>`;
    }
    if (p.note) return `<section class="g"><p class="y2 p">${esc(p.note)}</p></section>`;
    const say = String(p.text ?? "").replace(/\+$/, "").match(/^([\d.,]+)\s*(\w+)/), buyuk = say ? `<b class="num">${esc(en() ? say[1] : say[1].replace(".", ","))}</b>${curIco({ div: "divine", ex: "exalted" }[say[2]] ?? say[2], 44) || `<i>${esc(say[2])}</i>`}` : `<i>${esc(p.text)}</i>`;
    if (p.kind === "ninja") return `<section class="g"><div class="fy2"><span class="thm">${T("poe.ninja fiyatı")}</span>${buyuk}${p.change7d != null ? `<span class="sg num"><span class="gvn ${p.change7d >= 0 ? "" : "g3"}">${I(p.change7d >= 0 ? "arrow-up-line" : "arrow-down-line", 16)}${yz(Math.abs(Math.round(p.change7d)))}</span> ${T("7 günde")}</span>` : ""}</div>${p.volume ? `<p class="y2 p num">${T("Saatte {n} divine değerinde el değiştiriyor.", { n: num(Math.round(p.volume), 0) })}</p>` : ""}</section>`;
    if (!p.total || p.low == null) return `<section class="g"><div class="fy2 yok">${I("search-line", 26)}<i>${T("Benzer ilan yok")}</i></div><p class="y2 p">${T("Bu, değersiz demek değil. En az önemsediğin satırın işaretini kaldır, yeniden fiyatla.")}</p></section>`;
    const g = { high: [1, "Güvenilir", "checkbox-circle-fill"], medium: [2, "Orta güvenilir", "alert-fill"] }[p.reliability] ?? [3, "Az güvenilir", "spam-fill"], n = NEYE(p);
    const sell = !p.value && p.sell?.div ? `<dl class="dgr num">${sat(T("Satmak istersen"), para(p.sell.div, p), "", "ys")}</dl><p class="p2 y2">${p.sell.from === "recent" ? T("Son 3 günde listelenen {n} ilanın en ucuzu: bu fiyata hızlı satılır.", { n: p.sell.n }) : T("Son 3 günde benzer ilan yok: tahmini değer. Satılmazsa biraz düşür.")}</p>` : "";
    return `<section class="g"><div class="fy2"><span class="thm">${T(p.value?.floor ? "Senin eşyan en az" : "Senin eşyanın değeri")}</span>${buyuk}<span class="sg num"><span class="gvn g${g[0]}">${I(g[2], 16)}${T(g[1])}</span><br>${p.sellers ? T("{a} ilan, {b} satıcı", { a: p.total, b: p.sellers }) : T("{n} ilan", { n: p.total })}</span></div>${deger(p)}${sell}${n ? `<p class="p2 y2">${n}</p>` : ""}</section>
    ${p.listings?.length ? `<section class="g"><h2>${T("En ucuz ilanlar")}</h2><ul>${p.listings.slice(0, 4).map((l) => `<li class="ilr num"><b>${num(l.amount, 2)} ${curIco(l.currency, 18) || esc(l.currency)}</b><span>${l.ilvl ? T("sv {n}", { n: l.ilvl }) : ""}</span><span>${l.quality ? T("kalite {n}", { n: yz(l.quality) }) : ""}</span><span>${ago(l.indexed)}</span></li>`).join("")}</ul></section>` : ""}`;
  }
  /** How a unique is valued: its rolls, every copy against close ones, and who plays it. */
  function unik(u) {
    if (!u) return "";
    const o = [], m = (d) => para(d, u);
    if (u.pct != null && u.best && u.worst) o.push(sat(T("En iyi roll"), yz(u.best.pct), esc(u.best.line), "ys"), sat(T("En zayıf"), yz(u.worst.pct), esc(u.worst.line)));
    if (u.all != null) o.push(sat(T("Tüm kopyalar"), m(u.all), "poe.ninja"));
    if (u.close != null) o.push(sat(T("Yakın kopyalar"), m(u.close), u.factor ? `×${num(u.factor)}` : T("trade ilanları"), u.factor >= 1.3 ? "ys" : ""));
    const kim = [u.build ? T("Bu build kullanıyor ({b}).", { b: esc(u.build) }) : "", u.users?.length ? T("9SKY rehberlerinde: {l}.", { l: u.users.map(esc).join(", ") }) : ""].filter(Boolean).join(" ") || T("9SKY rehberlerinden hiçbiri kullanmıyor: değeri piyasadan gelir.");
    const not = [u.pct == null ? T("Roll'ları sabit ya da aralığı bilinmiyor: bütün kopyalar aynı sayılır.") : "", u.factor != null ? (u.factor >= 1.3 ? T("Roll'ları fiyatını tüm kopyaların ×{f} katına çıkarıyor.", { f: num(u.factor) }) : u.factor <= 0.8 ? T("Roll'ları ortalamanın altında: tüm kopyaların fiyatından ucuza gider.") : T("Roll'ları fiyatı pek değiştirmiyor: bu unique'te fiyatı çoğunlukla adı belirliyor.")) : "", u.corrupted ? T("Corrupted: yalnızca corrupted kopyalarla karşılaştırıldı.") : ""].filter(Boolean);
    return `<section class="g"><h2>${T("Roll kalitesi")}${u.pct != null ? ` <span class="num">${yz(u.pct)}</span>` : ""}</h2>${o.length ? `<dl class="dgr num">${o.join("")}</dl>` : ""}<p class="p2 y2">${[...not, kim].join(" ")}</p></section>`;
  }
  /** The stat lines the price search used; each can be ticked, then priced again. */
  function statlar(v) {
    const p = v.price, L = ((p?.picks ?? p?.model)?.stats ?? []).flatMap((g) => g.rows ?? []).filter((r) => (r.why || p?.byHand) && !r.absorbed).slice(0, 14);
    if (!L.length || ariyor) return "";
    aranan ??= Object.fromEntries(L.map((r) => [r.id, !!r.on]));
    const ac = (r) => aranan[r.id] ?? !!r.on, deg = L.some((r) => ac(r) !== !!r.on), n = L.filter(ac).length;
    return `<section class="g"><h2>${T("Aranan statlar")} <span class="num">${n} / ${L.length}</span></h2><div class="stl2">${p.model?.dpsWhy ? `<p class="p2 y2">${esc(p.model.dpsWhy)}: ${T("silah DPS'i ile aranır")}</p>` : ""}${L.map((r) => { const w = String(r.why ?? ""), k = w.match(/^(T\d+)\b/)?.[1] ?? w.match(/^roll (%?\d+%?)$/i)?.[1] ?? (/^toplam|^total/i.test(w) ? T("toplam") : ""); return `<button role="checkbox" aria-checked="${ac(r)}" data-st="${esc(r.id)}"><span class="tk">${I("check-line", 13)}</span><span class="ad3">${esc(String(r.text).replace(/ \((implicit|rune|crafted|enchant|fractured|desecrated)\)$/, ""))}${k || !w ? "" : `<small>${esc(w)}</small>`}</span><em class="num">${esc(k)}</em></button>`; }).join("")}</div>${deg ? `<button class="dg yfy" id="brep"${n ? "" : " disabled"}>${I("refresh-line", 18)}${T("Yeniden fiyatla")}</button>` : ""}</section>`;
  }
  const WT = { deadly: ["zayif", "Ölümcül", "skull-fill"], warn: ["idare", "Dikkat", "alert-fill"], good: ["iyi", "İyi", "checkbox-circle-fill"], none: ["yok", "İşaretle", "add-line"] };
  const harita = (v) => { const m = v.mapMods ?? []; return m.length ? `<section class="g mml">${[...m].sort((a, b) => (b.tag === "deadly") - (a.tag === "deadly")).map((x) => { const w = WT[x.tag] ?? WT.none; return `<button data-mapkey="${esc(x.key)}"><span class="drm ${w[0]}">${I(w[2], 16)}${T(w[1])}</span>${esc(x.line)}</button>`; }).join("")}<p class="p2 y2">${T("Mod'a tıkla, işaretle: bir dahaki waystone'da işaretli gelir.")}</p></section>` : ""; };
  const silah = (w) => (w ? `<section class="g"><div class="dps1 num"><div><b>${num(w.dps)}</b>${T("Toplam DPS")}</div><div><b>${num(w.pdps ?? 0)}</b>${T("Fiziksel")}</div><div><b>${num(w.edps ?? 0)}</b>${T("Elemental")}</div></div><p class="p2 y2">${[w.dps20 ? T("%20 kalitede: {t} toplam, {p} fiziksel. Trade sitesi silahları %20 kaliteye göre listeler.", { t: num(w.dps20), p: num(w.pdps20 ?? 0) }) : "", [T("Saniyede {a} saldırı", { a: num(w.aps, 2) }), w.crit != null ? T("Kritik %{c}", { c: num(w.crit) }) : "", w.quality ? T("Kalite %{q}", { q: w.quality }) : ""].filter(Boolean).join(", ")].filter(Boolean).join(" ")}</p></section>` : "");

  let sinirTam = 60, V = null, ariyor = false, tik = null, fitT = null, lastH = 0;
  function ciz() {
    const v = V, p = v.price, [k, uzun, renk = ""] = karar(v), ninja = p?.kind === "ninja", ek = String(v.title ?? "").match(/·\s*([^·]+)$/)?.[1], gem = !!v.uncut;
    const nd = [...(v.lines ?? []).filter(isCmp), ...(v.lines ?? []).filter((l) => !isCmp(l))].slice(0, 6).map(satir), L = [...nd, ...(v.advice ?? []).map((x) => ["yap", x]), ...(v.potential ?? []).map((x) => ["pot", x])];
    const ad = gem ? v.title : v.name || v.base || v.title, rs = alemResim(), rr = /^(Rare|Unique|Magic)$/.test(v.rarity ?? "") ? `<span class="nad ${v.rarity.toLowerCase()}">${I("vip-diamond-fill", 14)}${v.rarity}</span>` : "";
    const giy = v.slot ? (ana) => `<button class="dg${ana && !v.pinnedNow ? " ana" : ""}" id="bpin">${v.pinnedNow ? I("check-line", 18) + T("Kaydedildi") : T("Bunu giyiyorum")}</button>` : null, ara = ninja ? null : (ana) => `<button class="dg${ana ? " ana" : ""}" id="bmkt">${T("Markette ara")}</button>`;
    const once = v.tone === "take" || k === T("Tak") ? [giy, ara] : [ara, giy], ust = once.filter(Boolean), alt = [v.craftable && !/^Unique$/i.test(v.rarity ?? "") ? `<button class="dg yalin" id="bcraft">${I("hammer-line", 16)}Craft</button>` : "", ninja ? "" : `<button class="dg yalin" id="bsite">${I("external-link-line", 16)}Poe2Trade</button>`, `<button class="dg yalin" id="bpage">${I("external-link-line", 16)}9SKY</button>`].join("");
    const el = document.getElementById("v"), y = el.querySelector(".kic")?.scrollTop ?? 0;
    el.innerHTML = `<header class="pb2">${rs ? `<img class="rs" src="${rs}" alt="">` : ""}<p class="ad">${esc(ad)}</p><p class="tb">${v.base && v.base !== ad && !gem ? esc(v.base) : ""}${rr}${ek && k ? `<span class="num">${esc(en() ? ek : ek.replace(/(\d)\.(\d)/, "$1,$2"))}</span>` : ""}</p>${k ? `<h1 class="${uzun || k.length > 9 ? "uz " : ""}${k.length > 17 ? "cu " : ""}k-${renk}">${esc(k)}</h1>` : ""}${v.art ? `<div class="es"><img src="${esc(v.art)}" alt=""></div>` : ""}<button class="yv" id="bclose" aria-label="${T("Kapat")}">${I("close-line", 18)}</button></header>
      <div class="kic">${L.length ? `<ul class="nd2">${L.map(([c, m], i) => `<li class="${IK[c][0]}${i && /yap|pot/.test(c) && L[i - 1][0] !== c ? " grb" : ""}"><span class="${IK[c][0]}">${I(IK[c][1], 18)}</span><span>${esc(m)}</span>${!i && isCmp(m) && v.wornArt && v.art ? `<span class="yrn2"><img class="k24" src="${esc(v.wornArt)}" alt="${T("Eski eşyan")}">${I("arrow-right-line", 14)}<img class="k24" src="${esc(v.art)}" alt=""></span>` : ""}</li>`).join("")}</ul>` : ""}${harita(v)}${silah(v.weapon)}${fiyat(v)}${unik(v.uniqueEval)}${statlar(v)}</div>
      <footer class="pf">${ust.length ? `<div class="pal">${ust.map((f, i) => f(!i)).join("")}</div>` : ""}<div class="pal2">${alt}</div></footer>`;
    el.querySelector(".kic").scrollTop = y; sigdir();
  }
  // The window follows its content (item art and fonts arrive a moment later): header + everything in the scroll area + buttons.
  const sigdir = () => { clearTimeout(fitT); fitT = setTimeout(() => { const v = document.getElementById("v"), k = v.querySelector(".kic"); if (!k) return; const h = Math.ceil(v.querySelector(".pb2").offsetHeight + k.scrollHeight + v.querySelector(".pf").offsetHeight); if (h !== lastH) { lastH = h; sky.call("pop-size", h); } }, 30); };
  document.addEventListener("load", (e) => { if (e.target.tagName === "IMG") sigdir(); }, true);
  document.addEventListener("error", (e) => { if (e.target.tagName === "IMG") e.target.remove(); }, true);
  document.fonts?.ready.then(sigdir);
  sky.on("verdict", (v) => {
    const ayni = V && V.name === v.name && V.base === v.base;
    // main.js opens each new item's window at 600 px: report the height again even when it equals the last item's.
    lastH = 0; V = v; ariyor = false; aranan = null; S.state.lang = v.lang === "en" ? "en" : "tr"; document.documentElement.lang = S.state.lang; alemKur(v.alem);
    clearInterval(tik); sinir = v.price?.error ? +(String(v.price.error).match(/(\d+) (sn|s\b|sec)/)?.[1] ?? NaN) : NaN; if (Number.isNaN(sinir)) sinir = null;
    if (sinir != null && v.price.retryAt) sinir = Math.max(0, Math.ceil((v.price.retryAt - Date.now()) / 1000));
    sinirTam = Math.max(1, sinir ?? 1);
    if (sinir != null) tik = setInterval(() => { sinir = Math.max(0, sinir - 1); const b = document.getElementById("sn"); if (b) { b.textContent = sure(sinir); document.getElementById("snb").style.width = `${Math.min(100, sinir / sinirTam * 100)}%`; } if (!sinir) { clearInterval(tik); ciz(); } }, 1000);
    if (!ayni) { const k = document.querySelector(".kic"); if (k) k.scrollTop = 0; }
    ciz();
  });
  // The mouse passes through this window except over what can be clicked, and over a list taller than the screen (to scroll it).
  let ust = false;
  document.addEventListener("mouseover", (e) => { const k = e.target.closest(".kic"), on = !!e.target.closest("button") || !!(k && k.scrollHeight > k.clientHeight + 1); if (on !== ust) { ust = on; sky.call("pop-hover", on); } });
  document.addEventListener("mouseleave", () => { if (ust) { ust = false; sky.call("pop-hover", false); } });
  document.addEventListener("click", async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.mapkey) { const tag = await sky.call("map-tag", b.dataset.mapkey); for (const m of V.mapMods) if (m.key === b.dataset.mapkey) m.tag = tag; return ciz(); }
    if (b.dataset.st) { aranan[b.dataset.st] = !aranan[b.dataset.st]; return ciz(); }
    if (b.id === "brep") { const a = { ...aranan }; ariyor = true; ciz(); return sky.call("pop-reprice", a); }
    if (b.id === "bpin") { if (!V.pinnedNow) sky.call("pop-pin"); return; }
    const c = { bmkt: "pop-market", bcraft: "pop-craft", bsite: "pop-site", bpage: "pop-page", bclose: "pop-close" }[b.id]; if (c) sky.call(c);
  });
