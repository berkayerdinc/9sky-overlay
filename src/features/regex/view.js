// Regex tool: builds the search string for the game's stash / vendor / map device search box from
// the mods the player picks (waystones, flasks and charms, any item). The string goes on the
// clipboard only; the player pastes it in game with Ctrl+V. Generator: gen.js (RegexGen).
(() => {
  const s = document.createElement("script");
  s.src = "features/regex/gen.js";
  s.onload = () => { if (typeof tab !== "undefined" && tab === "regex") render(); };
  document.head.appendChild(s);

  const MODES = [["waystone", "Yoltaşı / harita"], ["flask", "Şişe / tılsım"], ["item", "Eşya (özel)"]];
  const NUM_LABELS = { tier: "En az kademe", drop: "Yoltaşı düşme şansı ≥ %", rarity: "Eşya nadirliği ≥ %", pack: "Sürü boyutu ≥ %", magic: "Büyülü canavarlar ≥ %", rare: "Nadir canavarlar ≥ %", ilvl: "En az eşya seviyesi" };
  const blank = () => ({ waystone: { avoid: [], want: [], all: false, num: {} }, flask: { want: [], both: true, num: {} }, item: { cls: "Rings", avoid: [], want: [], all: false, num: {}, free: "" } });
  let D = null, C = null, q = "", renaming = null;
  let U = (() => { try { const u = JSON.parse(localStorage.getItem("regex-ui") || "null"); if (u?.sel) return u; } catch {} return null; })() ?? { mode: "waystone", lang: null, sel: blank() };
  const keep = () => localStorage.setItem("regex-ui", JSON.stringify(U));
  const lang = () => U.lang ?? (S?.state?.lang === "en" ? "en" : "tr");
  const sel = () => U.sel[U.mode];
  const keyName = (k) => String(k ?? "").replace("Control", "Ctrl").replace(/\+/g, " + ");
  const G = () => window.RegexGen;
  const modText = (m) => ((lang() === "en" ? m.en : m.tr) ?? m.en).join(" / ");

  Object.assign(EN, {
    "Regex": "Regex", "Depo, satıcı ve harita aygıtı araması için regex oluştur": "Build regex for the stash, vendor and map device search",
    "Regex oluşturucu": "Regex builder",
    "Seçimlerine göre arama dizgisi kurar. Kopyala, oyunda depo, satıcı ya da harita aygıtının arama kutusuna tıkla ve Ctrl+V ile yapıştır: eşleşen eşyalar parlar.": "Builds a search string from your picks. Copy it, click the search box of the stash, a vendor or the map device in game and paste with Ctrl+V: matching items light up.",
    "Yoltaşı / harita": "Waystone / map", "Şişe / tılsım": "Flask / charm", "Eşya (özel)": "Item (custom)",
    "Oyun dili": "Game language", "Arama kutusu oyunun dilinde arar: oyunu hangi dilde oynuyorsan onu seç.": "The search box searches in the game's language: pick the language you play in.",
    "Arama dizgisi": "Search string", "Kopyala": "Copy", "Panoya kopyalandı: oyunda arama kutusuna Ctrl+V ile yapıştır.": "Copied: paste it in the game's search box with Ctrl+V.",
    "{n} / {max} karakter": "{n} / {max} characters", "Oyunun sınırını aşıyor ({max} karakter): oyun fazlasını keser. Birkaç seçimi kaldır.": "Over the game's limit ({max} characters): the game cuts off the rest. Remove some picks.",
    "Bir şey seçince dizgi burada çıkar.": "Pick something and the string shows up here.",
    "Sayılar": "Numbers", "Yoltaşında görünen değerler; boş ya da 0 bırakırsan aranmaz.": "Values shown on the waystone; leave empty or 0 to skip.",
    "En az kademe": "Minimum tier", "Yoltaşı düşme şansı ≥ %": "Waystone drop chance ≥ %", "Eşya nadirliği ≥ %": "Item rarity ≥ %", "Sürü boyutu ≥ %": "Pack size ≥ %", "Büyülü canavarlar ≥ %": "Magic monsters ≥ %", "Nadir canavarlar ≥ %": "Rare monsters ≥ %", "En az eşya seviyesi": "Minimum item level",
    "Değiştiriciler": "Modifiers", "Değiştirici ara…": "Search modifiers…", "İstemiyorum": "Avoid", "İstiyorum": "Want",
    "İstemediklerin olan eşyalar sönük kalır; istediklerinden en az biri olanlar parlar.": "Items with a mod you avoid stay dark; items with at least one mod you want light up.",
    "İstediklerinin hepsi olsun": "Must have every wanted mod", "Önek ve sonek birlikte olsun": "Must have a wanted prefix and a wanted suffix",
    "Önekler": "Prefixes", "Sonekler": "Suffixes", "Abyss": "Abyss", "Önek": "Prefix", "Sonek": "Suffix",
    "Eşya sınıfı": "Item class", "Kendi ifaden (olduğu gibi eklenir)": "Your own text (added as is)",
    "Seçim yok": "Nothing picked", "Temizle": "Clear",
    "„{a}” seçimi şunları da yakalar: {b}": "“{a}” also catches: {b}", "„{a}” bazı tabanların kendi satırını da yakalar.": "“{a}” also catches some bases' own (implicit) line.", "„{a}” için ayırt edici bir parça bulunamadı.": "No telling part found for “{a}”.",
    "Bu oyun dilinde metni olmayan {n} değiştirici listede yok.": "{n} modifiers have no text in this game language and are left out.",
    "Bazı satırların oyunda Türkçesi yok; Türkçe istemci onları İngilizce gösterir, o yüzden İngilizce parça kullanılır (EN işaretli).": "Some lines have no Turkish text in the game; the Turkish client shows them in English, so an English part is used (marked EN).",
    "Hazır ayarlar": "Presets", "Ad ver ve kaydet…": "Name it and save…", "Kaydet": "Save", "Yükle": "Load", "Yeniden adlandır": "Rename", "Sil": "Delete", "Emin misin? Sil": "Sure? Delete",
    "Henüz kayıtlı ayar yok.": "No saved presets yet.", "Kaydedildi: {n}": "Saved: {n}", "Önce bir şey seç.": "Pick something first.",
    "Kısayol": "Hotkey", "Değiştir": "Change", "Yeni kısayola bas… (Esc: vazgeç)": "Press the new hotkey… (Esc: cancel)", "Varsayılana dön": "Reset to default",
    "Kısayol son kullandığın hazır ayarı (ya da son kopyaladığın dizgiyi) panoya koyar; oyunda Ctrl+V ile yapıştır. Oyuna tuş ya da yazı göndermeyiz.": "The hotkey puts your last used preset (or the last string you copied) on the clipboard; paste it in game with Ctrl+V. We never send keys or text to the game.",
    "Bu kısayol kullanılamadı; varsayılana dönüldü.": "That hotkey couldn't be used; back to the default.", "Kısayol kaydedildi: {k}": "Hotkey saved: {k}",
    "Son kullanılan regex'i panoya kopyalar.": "Copies the last used regex to the clipboard.", "Oyunda depo, satıcı ya da harita aygıtı arama kutusuna tıkla ve Ctrl+V ile yapıştır.": "Click the search box of the stash, a vendor or the map device in game and paste with Ctrl+V.",
    "Yükleniyor…": "Loading…", "Yoltaşı": "Waystone", "Şişe": "Flask", "Eşya": "Item", "Can": "Life", "Mana": "Mana", "Tılsım": "Charm",
  });

  async function load() {
    D ??= await sky.call("regex:data");
    C = await sky.call("regex:get");
    render();
  }

  // ---------- the string ----------
  const result = () => (D && G() ? G().build(D, U.mode, sel(), lang()) : null);
  /** The finished pattern, always in view at the bottom: its text, how much of the game's limit it takes, what it also catches. */
  function altHtml() {
    const r = result(); if (!r) return "";
    const lim = D.limit, warn = [];
    for (const w of r.warn) {
      const a = esc(modText(w.mod));
      if (w.also === null) warn.push(T("„{a}” için ayırt edici bir parça bulunamadı.", { a }));
      else if (w.also.length) warn.push(T("„{a}” seçimi şunları da yakalar: {b}", { a, b: w.also.map((m) => esc(modText(m))).join("; ") }));
      else if (w.base) warn.push(T("„{a}” bazı tabanların kendi satırını da yakalar.", { a }));
    }
    if (r.over) warn.unshift(T("Oyunun sınırını aşıyor ({max} karakter): oyun fazlasını keser. Birkaç seçimi kaldır.", { max: lim }));
    return `<div class="rgo${r.over ? " cok" : ""}"><div class="rgp kyd" tabindex="0" aria-label="${T("Arama dizgisi")}">${r.str ? `<code>${esc(r.str)}</code>` : `<span class="y2">${T("Bir şey seçince dizgi burada çıkar.")}</span>`}</div><span class="rgc num">${T("{n} / {max} karakter", { n: r.length, max: lim })}</span><button class="dg yalin" data-rx-clear="1">${T("Temizle")}</button><button class="dg buyuk ana" data-rx-copy="1"${r.str ? "" : " disabled"}>${I("file-copy-line", 20)}${T("Kopyala")}</button><i style="width:${Math.min(100, (r.length / lim) * 100)}%"></i></div>${warn.length ? `<ul class="rgw kyd">${warn.map((w, n) => `<li>${I(r.over && !n ? "spam-fill" : "alert-fill", 16)}<span>${w}</span></li>`).join("")}</ul>` : ""}`;
  }
  const refreshOut = () => { const el = $("#main .rgb"); if (el) sfYaz(el, altHtml()); };

  // ---------- mod lists ----------
  function modsOf() {
    if (!D || !G()) return { list: [], missing: 0 };
    const st = G().set(D, U.mode, lang(), sel().cls);
    return st;
  }
  const hit = (m) => !q || G().fold(`${m.en.join(" ")} ${(m.tr ?? []).join(" ")}`).includes(G().fold(q));
  function row(m) {
    const k = G().keyOf(m), x = sel(), av = x.avoid?.includes(k), wa = x.want.includes(k);
    const en = lang() === "tr" && m.trEn ? `<span class="cp rge" data-ip="EN|${esc(T("Bazı satırların oyunda Türkçesi yok; Türkçe istemci onları İngilizce gösterir, o yüzden İngilizce parça kullanılır (EN işaretli)."))}">EN</span>` : "";
    const et = U.mode === "flask" ? (m.cls ?? []).map((c) => T(c === "life" ? "Can" : c === "mana" ? "Mana" : "Tılsım")).join(", ") : "", txt = `<span class="rgx1">${esc(modText(m))}${en}${et ? `<span class="y2">${et}</span>` : ""}</span>`;
    if (U.mode === "flask") return `<li><button class="rgk" role="checkbox" aria-checked="${wa}" data-rx-want="${esc(k)}"><span class="tk">${I("check-line", 14)}</span>${txt}</button></li>`;
    return `<li class="rg2${av ? " av" : wa ? " wa" : ""}">${txt}<span class="rgs2"><button data-rx-avoid="${esc(k)}" aria-pressed="${av}">${I("close-line", 16)}${T("İstemiyorum")}</button><button data-rx-want="${esc(k)}" aria-pressed="${wa}">${I("check-line", 16)}${T("İstiyorum")}</button></span></li>`;
  }
  function listHtml() {
    const st = modsOf(), list = st.list.filter(hit);
    const by = (side) => list.filter((m) => (side === "prefix" ? m.side === "prefix" : m.side !== "prefix"));
    const sec = (title, l) => (l.length ? `<section><h3>${T(title)} <span class="y2 num">${l.length}</span></h3><ul>${l.map(row).join("")}</ul></section>` : "");
    let html;
    if (U.mode === "waystone") html = sec("Önekler", by("prefix").filter((m) => m.kind !== "abyss")) + sec("Sonekler", by("suffix").filter((m) => m.kind !== "abyss")) + sec("Abyss", list.filter((m) => m.kind === "abyss"));
    else html = sec("Önekler", by("prefix")) + sec("Sonekler", by("suffix"));
    const miss = st.missing ? `<p class="y2 rgm">${T("Bu oyun dilinde metni olmayan {n} değiştirici listede yok.", { n: st.missing })}</p>` : "";
    return (html || `<p class="y2 rgm">${T("Aramana uyan değiştirici yok.")}</p>`) + miss;
  }
  const refreshList = () => { const el = $("#main .rgl"); if (el) sfYaz(el, listHtml()); };

  // ---------- presets ----------
  const savePresets = async (presets) => { C = await sky.call("regex:set", { presets }); };
  function presetsHtml() {
    const P = C?.presets ?? [], mode = (m) => T(m === "waystone" ? "Yoltaşı" : m === "flask" ? "Şişe" : "Eşya");
    return `<div class="rgn"><input id="rx-name" class="aln" placeholder="${T("Ad ver ve kaydet…")}" aria-label="${T("Ad ver ve kaydet…")}" maxlength="60" autocomplete="off" spellcheck="false"><button class="dg" data-rx-save="1">${T("Kaydet")}</button></div>
      ${P.length ? `<ul class="rgh">${P.map((p) => `<li>${renaming === p.id ? `<input class="aln" id="rx-ren" value="${esc(p.name)}" maxlength="60" aria-label="${T("Yeniden adlandır")}">` : `<b>${esc(p.name)}</b>`}<span class="y2">${mode(p.mode)}, ${p.lang === "en" ? "English" : "Türkçe"}${C.last?.id === p.id ? `, ${T("son kullandığın")}` : ""}</span><code data-ip="${esc(p.name)}|${esc(p.str)}">${esc(p.str)}</code>
        <span class="rga"><button class="dg" data-rx-load="${esc(p.id)}">${T("Yükle")}</button><button class="dg yalin" data-rx-pcopy="${esc(p.id)}">${T("Kopyala")}</button><button class="yv" data-rx-ren="${esc(p.id)}" aria-label="${esc(p.name)}: ${T(renaming === p.id ? "Kaydet" : "Yeniden adlandır")}" data-ip="${T(renaming === p.id ? "Kaydet" : "Yeniden adlandır")}">${I(renaming === p.id ? "check-line" : "pencil-line", 18)}</button><button class="yv" data-rx-del="${esc(p.id)}" aria-label="${esc(p.name)}: ${T("Sil")}" data-ip="${T("Sil")}">${I("delete-bin-line", 18)}</button></span></li>`).join("")}</ul>` : `<p class="y2 rgm">${T("Henüz kayıtlı ayar yok.")}</p>`}`;
  }
  Object.assign(EN, { "Aramana uyan değiştirici yok.": "No modifier matches your search.", "son kullandığın": "last used", "{x} silinsin mi?": "Delete {x}?", "Bu geri alınamaz.": "This can't be undone.", "{a} istemiyorum, {b} istiyorum": "{a} avoid, {b} want", "{n} seçili": "{n} picked" });
  const ayarla = async (key) => { const r = await sky.call("regex:set", { key }); C = r; flash(r.ok ? T("Kısayol kaydedildi: {k}", { k: keyName(r.key) }) : T("Bu kısayol kullanılamadı; varsayılana dönüldü.")); render(); };
  ACILIR.rxsinif = (v) => { const x = sel(); x.cls = v; x.avoid = []; x.want = []; keep(); render(); };
  const anh = (k, ad, v) => `<div class="rgv"><span>${ad}</span><button class="anh" role="switch" data-rx-opt="${k}" aria-checked="${!!v}" aria-label="${ad}"></button></div>`;
  let kip = "";
  SAYFALAR_ALEM.regex = {
    ciz() {
      sfKur("regex", `<div class="yg sayfa rgy" data-sf="regex"><div class="rgt"></div><div class="rgg"><section><div class="rgq"></div><div class="rgl kyd" tabindex="-1"></div></section><aside class="kyd" tabindex="-1"></aside></div><footer class="rgb"></footer></div>`);
      if (!D || !C || !G()) { sfYaz($("#main .rgl"), `<p class="y2">${T("Yükleniyor…")}</p>`); if (!D || !C) load(); return bantTablo(); }
      const x = sel(), L = lang(), nums = (U.mode === "item" ? D.item.num : D[U.mode].num).filter((n) => n.re[L]), trEn = L === "tr" && modsOf().list.some((m) => m.trEn);
      sfYaz($("#main .rgt"), bant("Regex", T("Seçimlerine göre arama dizgisi kurar. Kopyala, oyunda depo, satıcı ya da harita aygıtının arama kutusuna tıkla ve Ctrl+V ile yapıştır: eşleşen eşyalar parlar."), `<div class="rgd"><span class="y2">${T("Oyun dili")}</span><div class="sec" role="group" aria-label="${T("Oyun dili")}">${[["tr", "Türkçe"], ["en", "English"]].map(([k, l]) => `<button data-rx-lang="${k}" aria-pressed="${L === k}">${l}</button>`).join("")}</div></div>`));
      const secili = U.mode === "flask" ? (x.want.length ? T("{n} seçili", { n: x.want.length }) : "") : x.avoid.length + x.want.length ? T("{a} istemiyorum, {b} istiyorum", { a: x.avoid.length, b: x.want.length }) : "";
      sfYaz($("#main .rgq"), `<div class="mtt" role="tablist">${MODES.map(([k, l]) => `<button role="tab" data-rx-mode="${k}" aria-selected="${U.mode === k}" aria-pressed="${U.mode === k}">${T(l)}</button>`).join("")}</div>
        <div class="rgf">${U.mode === "item" ? acilir("rxsinif", D.item.classes.map((c) => [c.en, L === "tr" && c.tr ? c.tr : c.en]), x.cls, T("Eşya sınıfı")) : ""}<input id="rx-q" class="aln" placeholder="${T("Değiştirici ara…")}" aria-label="${T("Değiştirici ara…")}" value="${esc(q)}" autocomplete="off" spellcheck="false"><span class="y2 num">${secili}</span></div>`);
      sfYaz($("#main .rgg > aside"), `<section>${U.mode === "flask" ? anh("both", T("Önek ve sonek birlikte olsun"), x.both !== false) : anh("all", T("İstediklerinin hepsi olsun"), x.all)}${U.mode !== "flask" ? `<p class="y2">${T("İstemediklerin olan eşyalar sönük kalır; istediklerinden en az biri olanlar parlar.")}</p>` : ""}</section>
        ${nums.length ? `<section><h3>${T("Sayılar")}</h3><div class="rgi">${nums.map((n) => `<label><span>${T(NUM_LABELS[n.id] ?? n.en).replace(" ≥ %", "\u00a0≥\u00a0%")}</span><input inputmode="numeric" maxlength="4" class="aln num" data-rx-num="${n.id}" data-max="${n.max}" id="rxn-${U.mode}-${n.id}" value="${x.num?.[n.id] || ""}" placeholder="0"></label>`).join("")}</div>${U.mode === "waystone" ? `<p class="y2">${T("Yoltaşında görünen değerler; boş ya da 0 bırakırsan aranmaz.")}</p>` : ""}</section>` : ""}
        ${U.mode === "item" ? `<section><h3><label for="rx-free">${T("Kendi ifaden (olduğu gibi eklenir)")}</label></h3><input id="rx-free" class="aln" value="${esc(x.free ?? "")}" autocomplete="off" spellcheck="false"></section>` : ""}
        <section><h3>${T("Hazır ayarlar")}</h3>${presetsHtml()}</section>
        <section><h3>${T("Kısayol")}</h3>${tusKutu("regex", C.key, "rxtus")}<p class="y2">${T("Kısayol son kullandığın hazır ayarı (ya da son kopyaladığın dizgiyi) panoya koyar; oyunda Ctrl+V ile yapıştır. Oyuna tuş ya da yazı göndermeyiz.")}</p></section>
        <section><p class="y2">${T("Arama kutusu oyunun dilinde arar: oyunu hangi dilde oynuyorsan onu seç.")}${trEn ? ` ${T("Bazı satırların oyunda Türkçesi yok; Türkçe istemci onları İngilizce gösterir, o yüzden İngilizce parça kullanılır (EN işaretli).")}` : ""}</p></section>`);
      // Another mode, class or a loaded preset starts its list at the top and writes its own values into the fields.
      const yeni = `${U.mode}|${x.cls ?? ""}|${tazele}`, bas = yeni !== kip; kip = yeni;
      if (bas) { const w = (i, v) => { const e = document.getElementById(i); if (e) e.value = v; }; w("rx-q", q); w("rx-free", x.free ?? ""); for (const n of nums) w(`rxn-${U.mode}-${n.id}`, x.num?.[n.id] || ""); }
      sfYaz($("#main .rgl"), listHtml(), bas); refreshOut(); bantTablo();
    },
    yer: () => bantTablo(),
  };
  let tazele = 0; // counts loads and clears, so the fields follow

  FEATURES.regex = {
    nav: { icon: "🔍", label: "Regex", title: "Depo, satıcı ve harita aygıtı araması için regex oluştur" }, noBuild: true,
    get shortcuts() { return C ? [{ keys: keyName(C.key).replace(/ \+ /g, "+"), what: "Son kullanılan regex'i panoya kopyalar.", when: "Oyunda depo, satıcı ya da harita aygıtı arama kutusuna tıkla ve Ctrl+V ile yapıştır." }] : []; },
    onOpen: load,
    async onClick(el) {
      const d = el.dataset ?? {};
      const x = sel();
      if (d.rxMode) { U.mode = d.rxMode; q = ""; keep(); render(); return true; }
      if (d.rxLang) { U.lang = d.rxLang; keep(); render(); return true; }
      if (d.rxtus) { if (d.rxtus === "sec") tusSec("regex", ayarla); else ayarla(C.defaults.key); return true; }
      if (d.rxAvoid || d.rxWant) {
        const k = d.rxAvoid ?? d.rxWant, into = d.rxAvoid ? "avoid" : "want", other = d.rxAvoid ? "want" : "avoid";
        if (U.mode === "flask") { x.want = x.want.includes(k) ? x.want.filter((y) => y !== k) : [...x.want, k]; }
        else { const on = x[into].includes(k); x[into] = on ? x[into].filter((y) => y !== k) : [...x[into], k]; if (x[other]) x[other] = x[other].filter((y) => y !== k); }
        keep(); render(); return true;
      }
      if (d.rxOpt) { x[d.rxOpt] = el.getAttribute("aria-checked") !== "true"; keep(); render(); return true; }
      if (d.rxClear) { U.sel[U.mode] = { ...blank()[U.mode], cls: x.cls ?? blank()[U.mode].cls }; tazele++; keep(); render(); return true; }
      if (d.rxCopy) { const r = result(); if (!r?.str) return true; await sky.call("regex:copy", { str: r.str }); C = await sky.call("regex:get"); flash(T("Panoya kopyalandı: oyunda arama kutusuna Ctrl+V ile yapıştır.")); render(); return true; }
      if (d.rxSave) {
        const ad = $("#rx-name"), r = result(), name = ($("#rx-name")?.value ?? "").trim();
        if (!r?.str) { flash(T("Önce bir şey seç.")); return true; }
        const p = { id: Date.now().toString(36), name: name || r.str.slice(0, 24), mode: U.mode, lang: lang(), sel: JSON.parse(JSON.stringify(x)), str: r.str };
        await savePresets([p, ...(C.presets ?? [])]);
        await sky.call("regex:copy", { str: p.str, id: p.id, name: p.name }); C = await sky.call("regex:get"); if (ad) ad.value = "";
        flash(T("Kaydedildi: {n}", { n: p.name })); render(); return true;
      }
      const P = C?.presets ?? [];
      if (d.rxLoad) { const p = P.find((y) => y.id === d.rxLoad); if (p) { U.mode = p.mode; U.lang = p.lang; U.sel[p.mode] = JSON.parse(JSON.stringify(p.sel)); tazele++; q = ""; keep(); await sky.call("regex:copy", { str: p.str, id: p.id, name: p.name }); C = await sky.call("regex:get"); flash(T("Panoya kopyalandı: oyunda arama kutusuna Ctrl+V ile yapıştır.")); render(); } return true; }
      if (d.rxPcopy) { const p = P.find((y) => y.id === d.rxPcopy); if (p) { await sky.call("regex:copy", { str: p.str, id: p.id, name: p.name }); C = await sky.call("regex:get"); flash(T("Panoya kopyalandı: oyunda arama kutusuna Ctrl+V ile yapıştır.")); render(); } return true; }
      if (d.rxRen) {
        if (renaming === d.rxRen) { const v = ($("#rx-ren")?.value ?? "").trim(); if (v) await savePresets(P.map((y) => (y.id === renaming ? { ...y, name: v } : y))); renaming = null; }
        else renaming = d.rxRen;
        render(); if (renaming) $("#rx-ren")?.focus(); return true;
      }
      if (d.rxDel) { const p = P.find((y) => y.id === d.rxDel); if (p && (await sor({ h: T("{x} silinsin mi?", { x: p.name }), p: [T("Bu geri alınamaz.")], ok: T("Sil") }))) { await savePresets(P.filter((y) => y.id !== p.id)); render(); } return true; }
      return false;
    },
  };

  // Typing: the search box, numbers and own text redraw only their own part, so the field keeps focus.
  document.addEventListener("input", (e) => {
    const t = e.target;
    if (t.id === "rx-q") { q = t.value; refreshList(); return; }
    if (t.dataset?.rxNum) { const v = Math.max(0, Math.min(Number(t.dataset.max) || 999, Math.floor(Number(t.value) || 0))); sel().num = { ...sel().num, [t.dataset.rxNum]: v }; keep(); refreshOut(); return; }
    if (t.id === "rx-free") { sel().free = t.value; keep(); refreshOut(); }
  });
  document.addEventListener("keydown", (e) => {
    if (e.target.id === "rx-ren" && e.key === "Enter") { e.preventDefault(); e.target.closest("li")?.querySelector("[data-rx-ren]")?.click(); return; }
    if (e.target.id === "rx-name" && e.key === "Enter") { e.preventDefault(); document.querySelector("[data-rx-save]")?.click(); return; }
    if (e.target.id === "rx-q" && e.key === "Escape") { e.target.value = ""; q = ""; refreshList(); return; }
  });
  // Load the hotkey early so the Hotkeys tab lists it.
  setTimeout(() => { if (!C) sky.call("regex:get").then((c) => { C = c; }); }, 1500);
})();
