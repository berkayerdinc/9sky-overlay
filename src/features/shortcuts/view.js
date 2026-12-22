// Kısayollar: every hotkey of the overlay on a keyboard, then grouped by when it is used.
// Other features add theirs with FEATURES.<tab>.shortcuts = [{ keys: "Ctrl+Alt+X", what: "…", when: "…" }].
(() => {
  let H = null; // the quick menu's hotkey (features/wheel)
  const hizli = async () => { H = await sky.call("wheel:get").catch(() => null); if (tab === "shortcuts") render(); };
  const ozel = (t) => (FEATURES[t]?.shortcuts ?? []).map((s) => ({ keys: s.keys, what: T(s.what), when: s.when ? T(s.when) : "", t }));
  /** [when you use it, its hotkeys]; a feature no group names comes last. */
  function gruplari() {
    const adli = ["shortcuts", "cheatsheet", "speedrun", "regex", "art", "macros"], f = S.state.filter?.key;
    return [
      ["Eşyanın üstündeyken", [
        { t: "items", keys: "Ctrl+C", what: T("İmlecin altındaki eşyayı değerlendirir ve canlı fiyatını gösterir."), when: T("Oyunda bir eşyanın üstüne gel ve Ctrl+C'ye bas: küçük fiyat penceresi açılır, build'ine uyup uymadığı ve ne yapabileceğin yazar.") },
        { t: "market", keys: "Ctrl+Alt+D", what: T("Son kopyaladığın eşyayı Market'te, bütün statlarıyla açar."), when: T("Popup kapandıktan sonra filtreleri değiştirmek, tüm ilanları görmek ya da Hideout'a gitmek için.") },
        { t: "items", keys: "Ctrl+Alt+E", what: T("Son kopyaladığın eşyayı takılı eşya olarak kaydeder."), when: T("Yeni eşyayı taktıktan sonra bas: sonraki eşyalar bununla karşılaştırılır.") },
        { t: "items", keys: "Ctrl+Alt+G", what: T("Taktıklarını kaydetmeyi açar / kapatır: açıkken Ctrl+C eşyayı üstünde diye kaydeder, fiyat aramaz."), when: T("Bütün ekipmanını kaydederken: karakter ekranında (I) her eşyada Ctrl+C, bitince yine Ctrl+Alt+G. Trade sitesinin istek sınırına takılmazsın.") },
        ...(FEATURES.filter ? [{ t: "filter", keys: f ?? "Ctrl+Alt+F", what: T("Son kopyaladığın eşya için Loot filtresi sayfasını açar."), when: T("Eşyanın filtrede nasıl göründüğünü görmek ya da değiştirmek için.") }] : [])]],
      ["Oynarken", [
        { t: "wheel", ad: T("Hızlı menü"), keys: H?.key ?? S.state.wheel?.key ?? "Ctrl+Alt+W", what: T("Hızlı menüyü farenin etrafında açar."), when: T("Oyundan çıkmadan bir sayfaya geçmek için: dilime tıkla, panel o sayfada açılsın. Sayfaları ve kısayolu Hızlı menü sayfasından seçersin.") },
        { ik: "contract-up-down-line", keys: "Ctrl+Alt+H", what: T("Paneli gizler ya da gösterir."), when: T("Boss savaşında ekranı tamamen açmak için.") },
        { ik: "cursor-line", keys: "Ctrl+Alt+T", what: T("Fareyi oyuna geçirir: panelin üstüne tıklayınca tıklama oyuna gider."), when: T("Paneli açık bırakıp altında oynamak istediğinde. Tekrar basınca panel yeniden tıklanabilir olur. Aynı düğme üst çubukta da var.") },
        ...ozel("cheatsheet"), ...ozel("speedrun")]],
      ["Ararken", ozel("regex")], ["Video ve yayında", ozel("art")], ["Sohbette", ozel("macros")],
      ["Diğer araçlar", Object.keys(FEATURES).filter((t) => !adli.includes(t)).flatMap(ozel)],
    ].filter(([, l]) => l.length);
  }
  const ikon = (s) => s.ik ?? sayfaIkon(s.t), duz = (k) => String(k).replace("Control", "Ctrl").replace(/\s/g, "");
  /** The keyboard: the letters (and digits, when a macro uses one) that do something with Ctrl+Alt, or Ctrl alone. */
  function klavye(G) {
    const M = new Map(); for (const [, l] of G) for (const s of l) { const m = duz(s.keys).match(/^Ctrl(\+Alt)?\+([A-Z0-9])$/i); if (m && !M.has(m[2].toUpperCase())) M.set(m[2].toUpperCase(), { ...s, yalniz: !m[1] }); }
    return `<div class="klv" role="group" aria-label="${T("Klavye")}">${[...([...M.keys()].some((k) => /\d/.test(k)) ? ["1234567890"] : []), "QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"].map((r) => `<div>${[...r].map((h) => { const s = M.get(h); return s ? `<button class="kl on" data-kl="${esc(duz(s.keys))}" data-ip="${esc(duz(s.keys))}|${esc(s.what)}"><b>${h}</b>${I(ikon(s), 20)}${s.yalniz ? "<i>Ctrl</i>" : ""}</button>` : `<span class="kl"><b>${h}</b></span>`; }).join("")}</div>`).join("")}</div>`;
  }
  Object.assign(EN, {
    "Kısayollar": "Hotkeys", "Tüm kısayollar ve ne işe yaradıkları": "Every hotkey and what it does",
    "Overlay'in bütün kısayolları burada. Kısayollar oyun açıkken de çalışır; oyuna tuş göndermez, yalnızca bizim pencerelerimizi açar ya da kapatır.": "All of the overlay's hotkeys in one place. They work while the game is running; they send no keys to the game, they only open or close our own windows.",
    "Oyunda eşya": "Items in game", "Panel": "Panel", "Trade penceresi": "Trade window", "Ne yapar": "What it does", "Ne zaman": "When to use it",
    "İmlecin altındaki eşyayı değerlendirir ve canlı fiyatını gösterir.": "Checks the item under the cursor and shows its live price.",
    "Oyunda bir eşyanın üstüne gel ve Ctrl+C'ye bas: küçük fiyat penceresi açılır, build'ine uyup uymadığı ve ne yapabileceğin yazar.": "Hover an item in game and press Ctrl+C: a small price window opens with whether it fits your build and what you can do with it.",
    "Son kopyaladığın eşyayı Market'te, bütün statlarıyla açar.": "Opens the last copied item in Market with all of its stats.",
    "Popup kapandıktan sonra filtreleri değiştirmek, tüm ilanları görmek ya da Hideout'a gitmek için.": "After the popup closes: to change filters, see all listings or travel to a hideout.",
    "Son kopyaladığın eşyayı takılı eşya olarak kaydeder.": "Saves the last copied item as equipped.",
    "Yeni eşyayı taktıktan sonra bas: sonraki eşyalar bununla karşılaştırılır.": "Press it after equipping a new item: later items are compared with it.",
    "Paneli gizler ya da gösterir.": "Hides or shows the panel.", "Boss savaşında ekranı tamamen açmak için.": "To clear the screen in a boss fight.",
    "Fareyi oyuna geçirir: panelin üstüne tıklayınca tıklama oyuna gider.": "Passes the mouse to the game: clicks on the panel go to the game.",
    "Paneli açık bırakıp altında oynamak istediğinde. Tekrar basınca panel yeniden tıklanabilir olur. Aynı düğme üst çubukta da var.": "When you want to keep the panel open and play under it. Press again to make the panel clickable. The same button is in the top bar.",
    "Trade isteği gelince oyunun üstünde açılır. Her buton oyunun sohbetine tek bir komut yazar:": "Opens over the game when a trade request arrives. Each button types exactly one command into the game chat:",
    "Partiye davet eder.": "Invites to the party.", "Takas penceresini açar.": "Opens the trade window.", "Satıcının hideout'una gider.": "Travels to the seller's hideout.",
    "Partiden çıkarır.": "Kicks from the party.", "Partiden ayrılır.": "Leaves the party.", "Oyuncuya hazır bir mesaj fısıldar (Bekle, Teşekkür, Satıldı, Hâlâ satılık mı?).": "Whispers a ready-made message (Wait, Thanks, Sold, Still available?).",
"Onay işareti takası tamamlandı, çarpı iptal edildi olarak işaretler; Kartı kapat kartı kaldırır. Bunlar oyuna bir şey yazmaz.": "The tick marks the trade completed, the cross cancelled; Close card removes the card. These type nothing in game.",
    "Eşyanın üstündeyken": "On an item", "Oynarken": "While you play", "Ararken": "When you search", "Video ve yayında": "For videos and streams", "Sohbette": "In chat", "Diğer araçlar": "Other tools",
    "Hızlı menüyü farenin etrafında açar.": "Opens the quick menu around the mouse.", "Oyundan çıkmadan bir sayfaya geçmek için: dilime tıkla, panel o sayfada açılsın. Sayfaları ve kısayolu Hızlı menü sayfasından seçersin.": "To reach a page without leaving the game: click a slice and the panel opens on it. Pick the pages and the hotkey on the Quick menu page.",
    "Son kopyaladığın eşya için Loot filtresi sayfasını açar.": "Opens the Loot filter page for the last copied item.", "Eşyanın filtrede nasıl göründüğünü görmek ya da değiştirmek için.": "To see or change how your filter shows the item.",
    "Taktıklarını kaydetmeyi açar / kapatır: açıkken Ctrl+C eşyayı üstünde diye kaydeder, fiyat aramaz.": "Turns saving your gear on or off: while it's on, Ctrl+C saves the item as worn and doesn't look up a price.",
    "Bütün ekipmanını kaydederken: karakter ekranında (I) her eşyada Ctrl+C, bitince yine Ctrl+Alt+G. Trade sitesinin istek sınırına takılmazsın.": "When you save everything you wear: Ctrl+C on each item in the character screen (I), then Ctrl+Alt+G again. You won't hit the trade site's request limit.",
    "Işıklı tuşlar bizim. Üstüne gel, ne yaptığını gör.": "The lit keys are ours. Hover one to see what it does.", "Klavye": "Keyboard", "tek başına": "on its own",
    "Oyunun kendi kısayolları": "The game's own keys", "Oyunun Market panelini açar (resmî trade araması).": "Opens the game's Market panel (official trade search).", "Sohbeti açar; trade komutları buraya yazılır.": "Opens chat; trade commands are typed here.",
    "Oyunun tam ekran modunda overlay görünmez: oyunda pencere modunu Windowed Fullscreen yap.": "The overlay doesn't show over exclusive fullscreen: set the game's display mode to Windowed Fullscreen.",
  });
  SAYFALAR_ALEM.shortcuts = {
    ciz() {
      sfKur("shortcuts", `<div class="yg sayfa" data-sf="shortcuts"><div class="ksb"></div><div class="syg kyd kss" tabindex="-1"></div></div>`);
      const G = gruplari(), kmt = (c, d) => `<li><kbd>${esc(c)}</kbd><span>${d}</span></li>`;
      sfYaz($("#main .ksb"), bant(T("Kısayollar"), T("Overlay'in bütün kısayolları burada. Kısayollar oyun açıkken de çalışır; oyuna tuş göndermez, yalnızca bizim pencerelerimizi açar ya da kapatır."), `<button class="dg" data-tour>${T("Tanıtımı başlat")}</button>`));
      sfYaz($("#main .kss"), `<section class="ksk"><div><p class="ksc">${tuslar("Ctrl+Alt", "by")}<span>+</span></p><p class="y2">${T("Işıklı tuşlar bizim. Üstüne gel, ne yaptığını gör.")}</p></div>${klavye(G)}</section>
        <div class="ksg">${G.map(([ad, l]) => `<section><h2>${T(ad)}</h2><ul>${l.map((s) => `<li data-klr="${esc(duz(s.keys))}">${tuslar(duz(s.keys))}<div><p><b>${s.ad ? `${s.ad}. ` : ""}${esc(s.what)}</b></p>${s.when ? `<p class="y2">${esc(s.when)}</p>` : ""}</div></li>`).join("")}</ul></section>`).join("")}
        <section><h2>${T("Trade penceresi")}</h2><p class="y2 ksa">${T("Trade isteği gelince oyunun üstünde açılır. Her buton oyunun sohbetine tek bir komut yazar:")}</p><ul class="ksm">${kmt("/invite", T("Partiye davet eder."))}${kmt("/tradewith", T("Takas penceresini açar."))}${kmt("/hideout", T("Satıcının hideout'una gider."))}${kmt("/kick", T("Partiden çıkarır."))}${kmt("/leave", T("Partiden ayrılır."))}${kmt("@", T("Oyuncuya hazır bir mesaj fısıldar (Bekle, Teşekkür, Satıldı, Hâlâ satılık mı?)."))}</ul><p class="y2 ksa">${T("Onay işareti takası tamamlandı, çarpı iptal edildi olarak işaretler; Kartı kapat kartı kaldırır. Bunlar oyuna bir şey yazmaz.")}</p></section>
        <section><h2>${T("Oyunun kendi kısayolları")}</h2><ul class="ksm">${kmt("/", T("Oyunun Market panelini açar (resmî trade araması)."))}${kmt("Enter", T("Sohbeti açar; trade komutları buraya yazılır."))}</ul></section></div>
        <p class="uyr1">${I("alert-fill", 18)}<span>${T("Oyunun tam ekran modunda overlay görünmez: oyunda pencere modunu Windowed Fullscreen yap.")}</span></p>`);
      bantTablo();
    },
    yer: () => bantTablo(),
  };
  // A key points at its row in the list, and pressing it brings the row into view.
  const isaret = (k) => document.querySelectorAll("#main [data-klr]").forEach((x) => x.classList.toggle("on", x.dataset.klr === k));
  document.addEventListener("mouseover", (e) => { if (tab === "shortcuts") isaret(e.target.closest?.("[data-kl]")?.dataset.kl); });
  FEATURES.shortcuts = {
    nav: { icon: "⌨️", label: "Kısayollar", title: "Tüm kısayollar ve ne işe yaradıkları" }, noBuild: true,
    onOpen: hizli,
    onClick(el) { const k = el.dataset?.kl; if (!k) return false; const r = $(`#main [data-klr="${CSS.escape(k)}"]`); r?.scrollIntoView({ block: "center", behavior: "smooth" }); isaret(k); return true; },
  };
  setTimeout(hizli, 1500);
})();
