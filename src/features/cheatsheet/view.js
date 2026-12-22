// Cheat sheets: pictures and notes shown over the game with a hotkey. Bundled sheets (resistances,
// ana hikâye rewards, waystones, trials) plus the player's own pictures and Markdown notes.
(() => {
  let C = null, ed = null, prevT = 0, gor = null;
  const onTab = () => typeof tab !== "undefined" && tab === "cheatsheet";
  const keyName = (k) => String(k ?? "").replace("Control", "Ctrl").replace(/\+/g, " + ");
  const ICON = { pre: "star-line", md: "pencil-line", img: "image-line" };
  const KIND = { pre: "Hazır sayfa", md: "Not", img: "Görsel" };
  const sync = () => { FEATURES.cheatsheet.shortcuts = C ? [{ keys: C.key, what: "Not sayfasını oyunun üstünde açar ya da kapatır.", when: "Sayfanın yalnızca üst çubuğu tıklanır; geri kalanı tıklamayı oyuna geçirir. Kısayolu Not sayfaları sekmesinden değiştirebilirsin." }] : []; };
  const set = (d) => { C = d; sync(); };
  const load = async () => { set(await sky.call("cheatsheet:get")); if (onTab()) render(); };
  Object.assign(EN, {
    "Not sayfaları": "Cheat sheets", "Görsel ve notlarını oyunun üstünde bir kısayolla aç": "Open your pictures and notes over the game with a hotkey",
    "Kısayola bas: seçtiğin sayfa oyunun üstünde saydam bir pencerede açılır. Sayfanın yalnızca üst çubuğu ve köşe düğmeleri tıklanır; geri kalanına tıklarsan tıklama oyuna gider.": "Press the hotkey: your sheet opens over the game in a transparent window. Only its top bar and corner buttons take clicks; anywhere else, the click goes to the game.",
    "Üst çubuktan sayfayı taşı, önceki / sonraki sayfaya geç, saydamlığı değiştir ya da kapat. Sağ alt köşeden boyutlandır. Yeri ve boyutu hatırlanır.": "Use the top bar to move the sheet, switch to the previous / next one, change the opacity or close it. Resize from the bottom-right corner. Its place and size are remembered.",
    "Kısayol": "Hotkey", "Değiştir": "Change", "Varsayılana dön": "Reset to default", "Sayfayı aç": "Open the sheet", "Sayfayı kapat": "Close the sheet",
    "Yeni kısayola bas… (Esc: vazgeç)": "Press the new hotkey… (Esc: cancel)", "Bu kısayol kullanılamadı; önceki kısayol duruyor.": "That hotkey couldn't be used; the previous one stays.", "Kısayol kaydedildi: {k}": "Hotkey saved: {k}",
    "Oyunun kullandığı bir tuşu seçme: o tuş oyuna gitmez. Ctrl+Alt ile başlayan kısayollar güvenlidir.": "Don't pick a key the game uses: that key won't reach the game. Shortcuts starting with Ctrl+Alt are safe.",
    "Saydamlık": "Opacity", "Sayfaların ({n})": "Your sheets ({n})", "Hazır sayfa": "Bundled sheet", "Not": "Note", "Görsel": "Picture",
    "Göster": "Show", "Düzenle": "Edit", "Kopyasını düzenle": "Edit a copy", "Sil": "Delete", "Yukarı": "Up", "Aşağı": "Down",
    "İşaretli sayfalar oyunda sırayla açılır.": "Ticked sheets open in game, in this order.",
    "Sayfa ekle": "Add a sheet", "Görsel ekle": "Add a picture", "Not yaz": "Write a note",
    "Görsel bilgisayarından seçilir ve overlay'in kendi klasörüne kopyalanır; aslı yerinde kalır.": "Pick a picture from your computer; it's copied into the overlay's own folder and the original stays where it is.",
    "Not": "Note", "Başlık": "Title", "Not başlığı": "Note title", "Kaydet": "Save", "Vazgeç": "Cancel", "Önizleme": "Preview",
    "Yazım: # başlık · ## alt başlık · - madde · 1. sıralı madde · **kalın** · *eğik* · | tablo | · > not": "Format: # heading · ## subheading · - bullet · 1. numbered · **bold** · *italic* · | table | · > note",
    "Not kaydedildi.": "Note saved.", "Sayfa silindi.": "Sheet deleted.", "Görsel eklendi.": "Picture added.", "Önce bir başlık ya da metin yaz.": "Write a title or some text first.",
    "Not sayfasını oyunun üstünde açar ya da kapatır.": "Opens or closes the cheat sheet over the game.",
    "Sayfanın yalnızca üst çubuğu tıklanır; geri kalanı tıklamayı oyuna geçirir. Kısayolu Not sayfaları sekmesinden değiştirebilirsin.": "Only the sheet's top bar takes clicks; the rest passes them to the game. Change the hotkey in the Cheat sheets tab.",
    "Hazır sayfalar 9SKY'ın rehberlerinden kısaltıldı; silinmez, kapatılabilir.": "Bundled sheets are shortened from 9SKY's guides; you can switch them off, not delete them.",
  });

  Object.assign(EN, { "Oyunda böyle görünür": "This is how it looks in game", "Bu görsel oyunda, kendi penceresinde açılır.": "This picture opens in game, in its own window.", "Sayfaların": "Your sheets", "Oyunda göster": "Show in game", "Oyunda açık": "Open in game", "{x} silinsin mi?": "Delete {x}?", "Bu geri alınamaz.": "This can't be undone.", "Görselin overlay'deki kopyası silinir, bilgisayarındaki aslı kalır.": "The overlay's copy is deleted; the original on your computer stays." });
  const preview = () => { clearTimeout(prevT); prevT = setTimeout(async () => { if (!ed) return; ed.html = await sky.call("cheatsheet:render", ed.text); const p = document.getElementById("cs-prev"); if (p) p.innerHTML = ed.html || ""; }, 120); };
  /** The picked sheet as its window draws it. Pictures stay in the main process: only the one on screen can be shown. */
  async function bak(id) {
    const s = C?.sheets.find((x) => x.id === id) ?? C?.sheets[0]; if (!s) { gor = null; return; }
    const g = { id: s.id, title: s.title, type: s.type, html: "", img: null };
    if (s.type === "img") { const p = await sky.call("cheatsheet:page"); if (p?.sheet?.id === s.id) g.img = p.sheet.img; } else { const c = await sky.call("cheatsheet:copy", s.id); if (c) g.html = await sky.call("cheatsheet:render", c.text); }
    gor = g; if (onTab() && !ed) render();
  }
  const duzenle = (x) => { ed = x; render(); for (const [i, v] of [["cs-title", x.title], ["cs-text", x.text]]) { const e = document.getElementById(i); if (e) e.value = v; } document.getElementById(x.id || x.text ? "cs-text" : "cs-title")?.focus(); preview(); };
  const ayarla = async (key) => { const r = await sky.call("cheatsheet:set", { key }); set(r); flash(r.ok ? T("Kısayol kaydedildi: {k}", { k: keyName(r.key) }) : T("Bu kısayol kullanılamadı; önceki kısayol duruyor.")); render(); };
  const satir = (s, i) => { const b = (a, ik, ad, kp = "") => `<button class="yv" ${a}="${esc(s.id)}" aria-label="${esc(s.title)}: ${T(ad)}" data-ip="${T(ad)}"${kp}>${I(ik, 18)}</button>`;
    return `<li class="${s.on ? "" : "kpl1"}${gor?.id === s.id && !ed ? " on" : ""}"><button class="nst" role="checkbox" data-cs-on="${esc(s.id)}" aria-checked="${!!s.on}" aria-label="${esc(s.title)}"><span class="tk">${I("check-line", 14)}</span></button><button class="nsa" data-cs-bak="${esc(s.id)}"><b>${esc(s.title)}</b><span class="y2">${I(ICON[s.type], 16)}${T(KIND[s.type])}${C.cur === s.id && C.open ? `, ${T("Oyunda açık")}` : ""}</span></button>${b("data-cs-up", "arrow-up-s-line", "Yukarı", i ? "" : " disabled")}${b("data-cs-down", "arrow-down-s-line", "Aşağı", i < C.sheets.length - 1 ? "" : " disabled")}</li>`; };
  const editor = () => `<div class="nse"><input id="cs-title" class="aln" placeholder="${esc(T("Not başlığı"))}" aria-label="${T("Not başlığı")}" value="${esc(ed.title)}" maxlength="80" autocomplete="off"><div class="ns2"><textarea id="cs-text" class="kyd" spellcheck="false" aria-label="${T("Not")}">${esc(ed.text)}</textarea><div class="nsp"><p class="y2">${T("Önizleme")}</p><div id="cs-prev" class="kpn nots"><div class="gv"></div></div></div></div><p class="y2 nsy">${T("Yazım: # başlık · ## alt başlık · - madde · 1. sıralı madde · **kalın** · *eğik* · | tablo | · > not")}</p><div class="sat"><button class="dg buyuk ana" id="cs-save">${T("Kaydet")}</button><button class="dg yalin" id="cs-cancel">${T("Vazgeç")}</button></div></div>`;
  const sahne_ = () => { const s = C.sheets.find((x) => x.id === gor?.id); if (!s) return "";
    return `<div class="nsv"><div class="nso"><article class="kpn nots"><header><b class="y2">${esc(s.title)}</b></header>${s.type === "img" ? (gor.img ? `<img src="${gor.img}" alt="${esc(s.title)}">` : `<div class="gv"><p class="y2">${T("Bu görsel oyunda, kendi penceresinde açılır.")}</p></div>`) : `<div class="gv">${gor.html}</div>`}</article></div>
      <div class="sat"><button class="dg ana" data-cs-show="${esc(s.id)}">${T("Oyunda göster")}</button>${s.type === "md" ? `<button class="dg" data-cs-edit="${esc(s.id)}">${I("pencil-line", 18)}${T("Düzenle")}</button>` : s.type === "pre" ? `<button class="dg" data-cs-copy="${esc(s.id)}">${I("file-copy-line", 18)}${T("Kopyasını düzenle")}</button>` : ""}${s.type !== "pre" ? `<button class="dg yalin" data-cs-del="${esc(s.id)}">${I("delete-bin-line", 18)}${T("Sil")}</button>` : ""}</div></div>`; };
  SAYFALAR_ALEM.cheatsheet = {
    ciz() {
      sfKur("cheatsheet", `<div class="yg sayfa" data-sf="cheatsheet"><div class="nsb"></div><div class="nsg"><aside class="kyd" tabindex="-1"></aside><div class="kyd nsm" tabindex="-1"></div></div></div>`);
      const a = $("#main .nsg > aside"), m = $("#main .nsm");
      sfYaz($("#main .nsb"), bant(T("Not sayfaları"), T("Kısayola bas: seçtiğin sayfa oyunun üstünde saydam bir pencerede açılır. Sayfanın yalnızca üst çubuğu ve köşe düğmeleri tıklanır; geri kalanına tıklarsan tıklama oyuna gider."), C ? `<button class="dg buyuk ana" id="cs-toggle">${T(C.open ? "Sayfayı kapat" : "Sayfayı aç")}</button>` : ""));
      if (!C) { sfYaz(m, `<p class="y2">${T("Yükleniyor…")}</p>`); return bantTablo(); }
      if (!gor || !C.sheets.some((x) => x.id === gor.id)) bak(C.cur);
      sfYaz(a, `<h3 class="num">${T("Sayfaların ({n})", { n: C.sheets.length })}</h3><ul class="nsl">${C.sheets.map(satir).join("")}</ul><p class="y2 nsy">${T("İşaretli sayfalar oyunda sırayla açılır.")} ${T("Hazır sayfalar 9SKY'ın rehberlerinden kısaltıldı; silinmez, kapatılabilir.")}</p>
        <h3>${T("Sayfa ekle")}</h3><div class="sat"><button class="dg" id="cs-new">${I("pencil-line", 18)}${T("Not yaz")}</button><button class="dg" id="cs-img">${I("image-line", 18)}${T("Görsel ekle")}</button></div><p class="y2 nsy">${T("Görsel bilgisayarından seçilir ve overlay'in kendi klasörüne kopyalanır; aslı yerinde kalır.")}</p>`);
      sfYaz(m, `${ed ? editor() : sahne_()}<div class="nsk"><section><h3>${T("Kısayol")}</h3>${tusKutu("cheatsheet", C.key, "cstus")}<p class="y2 nsy">${T(TUS_NOT)}</p></section><section><h3>${T("Saydamlık")}</h3><div class="sec" role="group" aria-label="${T("Saydamlık")}">${[0.5, 0.7, 0.85, 1].map((o) => `<button class="num" data-cs-op="${o}" aria-pressed="${Math.abs(C.opacity - o) < 0.026}">${yuzde(Math.round(o * 100))}</button>`).join("")}</div><p class="y2 nsy">${T("Üst çubuktan sayfayı taşı, önceki / sonraki sayfaya geç, saydamlığı değiştir ya da kapat. Sağ alt köşeden boyutlandır. Yeri ve boyutu hatırlanır.")}</p></section></div>`);
      const o = $("#main .nso > .nots"); if (o) o.style.opacity = C.opacity; if (ed?.html) $("#cs-prev").innerHTML = ed.html;
      bantTablo();
    },
    yer: () => bantTablo(),
  };

  FEATURES.cheatsheet = {
    nav: { icon: "📋", label: "Not sayfaları", title: "Görsel ve notlarını oyunun üstünde bir kısayolla aç" }, noBuild: true, shortcuts: [],
    onOpen: load,
    async onClick(el) {
      const d = el.dataset ?? {};
      if (d.csOn) { set(await sky.call("cheatsheet:on", d.csOn)); render(); return true; }
      if (d.csBak) { ed = null; await bak(d.csBak); render(); return true; }
      if (d.cstus) { if (d.cstus === "sec") tusSec("cheatsheet", ayarla); else ayarla(C.defaults.key); return true; }
      if (d.csShow) { set(await sky.call("cheatsheet:show", d.csShow)); await bak(d.csShow); render(); return true; }
      if (d.csUp || d.csDown) { set(await sky.call("cheatsheet:move", d.csUp || d.csDown, d.csUp ? -1 : 1)); render(); return true; }
      if (d.csDel) { const x = C.sheets.find((y) => y.id === d.csDel); if (!(await sor({ h: T("{x} silinsin mi?", { x: x?.title ?? "" }), p: [T(x?.type === "img" ? "Görselin overlay'deki kopyası silinir, bilgisayarındaki aslı kalır." : "Bu geri alınamaz.")], ok: T("Sil") }))) return true; set(await sky.call("cheatsheet:del", d.csDel)); if (ed?.id === d.csDel) ed = null; flash(T("Sayfa silindi.")); render(); return true; }
      if (d.csOp) { set(await sky.call("cheatsheet:set", { opacity: Number(d.csOp) })); render(); return true; }
      if (d.csEdit) { const s = C.sheets.find((x) => x.id === d.csEdit); duzenle({ id: s.id, title: s.title, text: s.text ?? "" }); return true; }
      if (d.csCopy) { const c = await sky.call("cheatsheet:copy", d.csCopy); duzenle({ id: null, title: c.title, text: c.text }); return true; }
      if (el.id === "cs-new") { duzenle({ id: null, title: "", text: "" }); return true; }
      if (el.id === "cs-cancel") { ed = null; render(); return true; }
      if (el.id === "cs-save") { const r = await sky.call("cheatsheet:note", { id: ed.id, title: ed.title, text: ed.text }); if (!r.ok) { flash(T("Önce bir başlık ya da metin yaz.")); return true; } ed = null; set(r); flash(T("Not kaydedildi.")); await bak(r.id); render(); return true; }
      if (el.id === "cs-img") { const r = await sky.call("cheatsheet:add-image"); set(r); if (r.ok) { flash(T("Görsel eklendi.")); await bak(r.cur); } render(); return true; }
      if (el.id === "cs-toggle") { set(await sky.call("cheatsheet:toggle")); render(); return true; }
      return false;
    },
  };
  document.addEventListener("input", (e) => {
    if (!ed) return;
    if (e.target.id === "cs-title") ed.title = e.target.value;
    if (e.target.id === "cs-text") { ed.text = e.target.value; preview(); }
  });
  // The sheet window opened / closed / moved on: keep the tab current (not while a note is being typed).
  sky.on("cheatsheet", (d) => { set(d); if (onTab() && !ed) render(); });
  setTimeout(load, 1300);
})();
