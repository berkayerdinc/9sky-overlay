// Art mode: settings and help for the full-screen drawing layer (hotkey, where pictures are saved).
(() => {
  let A = null;
  const onTab = () => typeof tab !== "undefined" && tab === "art";
  const keyName = (k) => String(k ?? "").replace("Control", "Ctrl").replace(/\+/g, " + ");
  const sync = () => { FEATURES.art.shortcuts = A ? [{ keys: A.key, what: "Çizim katmanını oyunun üstünde açar ya da kapatır.", when: "Video ya da yayın için ekrana ok, daire ve not çizmek istediğinde. Açıkken fare ve klavye katmanda; kapatınca oyuna döner." }] : []; };
  const load = async () => { A = await sky.call("art:get"); sync(); if (onTab()) render(); };
  Object.assign(EN, {
    "Çizim modu": "Art mode", "Oyunun üstüne ok, daire ve not çiz; PNG olarak kaydet": "Draw arrows, circles and notes over the game; save them as a PNG",
    "Kısayola bas: oyunun üstünde, farenin olduğu ekranda saydam bir çizim katmanı açılır. Video ve yayın için ok, kutu, daire, yazı ve görsel ekleyebilirsin.": "Press the hotkey: a transparent drawing layer opens over the game, on the screen under the mouse. Add arrows, boxes, circles, text and pictures for videos and streams.",
    "Katman açıkken fare ve klavye katmana gider; oyuna tıklayamazsın. Esc ya da kısayol kapatır; kapalıyken oyunun önünde hiçbir şey kalmaz.": "While the layer is open, the mouse and keyboard go to it and you can't click the game. Esc or the hotkey closes it; closed, nothing of it stays in front of the game.",
    "Kısayol": "Hotkey", "Değiştir": "Change", "Varsayılana dön": "Reset to default", "Çizim katmanını aç": "Open the drawing layer",
    "Yeni kısayola bas… (Esc: vazgeç)": "Press the new hotkey… (Esc: cancel)", "Bu kısayol kullanılamadı; önceki kısayol duruyor.": "That hotkey couldn't be used; the previous one stays.", "Kısayol kaydedildi: {k}": "Hotkey saved: {k}",
    "Oyunun kullandığı bir tuşu seçme: o tuş oyuna gitmez. Ctrl+Alt ile başlayan kısayollar güvenlidir.": "Don't pick a key the game uses: that key won't reach the game. Shortcuts starting with Ctrl+Alt are safe.",
    "Araçlar": "Tools", "Katmandaki tuşlar": "Keys on the layer", "Kaydetme": "Saving",
    "Kalem": "Pen", "Fosforlu kalem": "Marker", "Ok": "Arrow", "Dikdörtgen": "Rectangle", "Elips": "Ellipse", "Yazı": "Text", "Görsel": "Picture",
    "Serbest çizgi.": "Freehand line.", "Yarı saydam, kalın vurgu.": "Thick, see-through highlight.", "Sürükle: oku çiz. Shift: 45° adımlar.": "Drag to draw the arrow. Shift: 45° steps.",
    "Sürükle: kutu. Shift: kare.": "Drag for a box. Shift: square.", "Sürükle: elips. Shift: daire.": "Drag for an ellipse. Shift: circle.", "Tıkla ve yaz; Enter bitirir, Shift+Enter yeni satır.": "Click and type; Enter finishes, Shift+Enter adds a line.",
    "Ctrl+V ile yapıştır ya da dosyadan seç; sürükleyerek taşı, tekerlekle boyutlandır.": "Paste with Ctrl+V or pick a file; drag to move, scroll to resize.",
    "Araç seç": "Pick a tool", "Geri al": "Undo", "Yinele": "Redo", "PNG olarak kaydet": "Save as PNG", "Kapat": "Close", "Görsel yapıştır": "Paste an image",
    "Kaydet düğmesi yalnızca çizimini saydam bir PNG olarak kaydeder; oyunun görüntüsü içinde olmaz. Videoda oyunun üstüne koyabilirsin.": "Save stores only your drawing as a transparent PNG; the game image isn't in it. Lay it over the game in your video.",
    "Klasörü aç": "Open folder", "Klasör": "Folder", "Çizimin, katman kapalıyken 10 dakika saklanır; Temizle hepsini siler.": "Your drawing is kept for 10 minutes while the layer is closed; Clear wipes it.",
    "Çizim katmanını oyunun üstünde açar ya da kapatır.": "Opens or closes the drawing layer over the game.",
    "Video ya da yayın için ekrana ok, daire ve not çizmek istediğinde. Açıkken fare ve klavye katmanda; kapatınca oyuna döner.": "When you want arrows, circles and notes on screen for a video or stream. While it's open the mouse and keyboard are on the layer; closing it gives them back to the game.",
  });
  const TOOLS = [["pencil-line", "Kalem", "Serbest çizgi."], ["brush-line", "Fosforlu kalem", "Yarı saydam, kalın vurgu."], ["arrow-right-up-line", "Ok", "Sürükle: oku çiz. Shift: 45° adımlar."], ["checkbox-blank-line", "Dikdörtgen", "Sürükle: kutu. Shift: kare."], ["circle-line", "Elips", "Sürükle: elips. Shift: daire."], ["text", "Yazı", "Tıkla ve yaz; Enter bitirir, Shift+Enter yeni satır."], ["image-line", "Görsel", "Ctrl+V ile yapıştır ya da dosyadan seç; sürükleyerek taşı, tekerlekle boyutlandır."]];
  const ayarla = async (key) => { const r = await sky.call("art:set", { key }); A = r; sync(); flash(r.ok ? T("Kısayol kaydedildi: {k}", { k: keyName(r.key) }) : T("Bu kısayol kullanılamadı; önceki kısayol duruyor.")); render(); };
  Object.assign(EN, { "Oyunun üstüne çiz": "Draw over the game", "Çizimlerin kaydedildiği klasör": "Where your drawings are saved" });
  SAYFALAR_ALEM.art = {
    ciz() {
      sfKur("art", `<div class="yan czs" data-sf="art"><section class="sah"><div class="adb"></div></section><section class="yor"><div class="govde kyd" tabindex="-1"></div></section></div>`);
      sfYaz($("#main .adb"), `<h1>${T("Oyunun üstüne çiz")}</h1><p class="y2 cza">${T("Kısayola bas: oyunun üstünde, farenin olduğu ekranda saydam bir çizim katmanı açılır. Video ve yayın için ok, kutu, daire, yazı ve görsel ekleyebilirsin.")}</p><div class="sat"><button class="dg buyuk ana" id="ar-open">${T("Çizim katmanını aç")}</button></div>`);
      const g = $("#main .govde"); if (!A) { sfYaz(g, `<p class="y2">${T("Yükleniyor…")}</p>`); return this.yer(); }
      const keys = [["1 … 7", "Araç seç"], ["Ctrl+Z", "Geri al"], ["Ctrl+Y", "Yinele"], ["Ctrl+S", "PNG olarak kaydet"], ["Ctrl+V", "Görsel yapıştır"], ["Esc", "Kapat"]];
      sfYaz(g, `<section><h2>${T("Kısayol")}</h2>${tusKutu("art", A.key, "artus")}<p class="y2 czn">${T(TUS_NOT)}</p></section>
        <section><h2>${T("Araçlar")}</h2><ol class="czl">${TOOLS.map(([ik, l, d], n) => `<li><span class="czi">${I(ik, 22)}</span><kbd>${n + 1}</kbd><span><b>${T(l)}</b><span class="y2">${T(d)}</span></span></li>`).join("")}</ol></section>
        <section class="cz2"><div><h2>${T("Katmandaki tuşlar")}</h2><dl class="czk">${keys.map(([k, l]) => `<dt>${tuslar(k)}</dt><dd>${T(l)}</dd>`).join("")}</dl></div>
        <div><h2>${T("Kaydetme")}</h2><p class="y2">${T("Kaydet düğmesi yalnızca çizimini saydam bir PNG olarak kaydeder; oyunun görüntüsü içinde olmaz. Videoda oyunun üstüne koyabilirsin.")}</p><p class="czd"><b>${T("Çizimlerin kaydedildiği klasör")}</b><span class="y2">${esc(A.dir)}</span></p><button class="dg" id="ar-folder">${T("Klasörü aç")}</button><p class="y2 czn">${T("Çizimin, katman kapalıyken 10 dakika saklanır; Temizle hepsini siler.")}</p></div></section>
        <p class="uyr1">${I("alert-fill", 18)}<span>${T("Katman açıkken fare ve klavye katmana gider; oyuna tıklayamazsın. Esc ya da kısayol kapatır; kapalıyken oyunun önünde hiçbir şey kalmaz.")}</span></p>`);
      this.yer();
    },
    yer() { SAYFALAR_ALEM.build.yer(); },
  };
  FEATURES.art = {
    nav: { icon: "🖌", label: "Çizim modu", title: "Oyunun üstüne ok, daire ve not çiz; PNG olarak kaydet" }, noBuild: true, shortcuts: [],
    onOpen: load,
    async onClick(el) {
      if (el.id === "ar-open") { A = await sky.call("art:open"); return true; }
      if (el.id === "ar-folder") { sky.call("art:folder"); return true; }
      if (el.dataset?.artus) { if (el.dataset.artus === "sec") tusSec("art", ayarla); else ayarla(A.defaults.key); return true; }
      return false;
    },
  };
  sky.on("art", (d) => { A = { ...A, ...d }; sync(); });
  setTimeout(load, 1400);
})();
