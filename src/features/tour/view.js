// First-run walkthrough: a spotlight on one control at a time with a card that says what it does
// ("şuna bas, buradan şunu yaparsın") and Geç / Önceki / Sonraki.
// Starts once on the first launch; Ayarlar and Kısayollar can start it again (data-tour).
if (!window.TUR_KART) { const k = document.createElement("script"); k.src = "features/tour/kart.js"; document.head.append(k); }
(() => {
  const KEY = "tour-done-1";
  // target: what to light up, several controls together (null = a centred card); img: an in-game window.
  const STEPS = () => [
    { target: null, title: T("9SKY Overlay'e hoş geldin"), text: T("Pencereyi birkaç adımda gezelim. İstediğin an geçebilir, Ayarlar'dan yeniden açabilirsin.") },
    { target: ".is", title: T("Şimdi ne yapacağın"), text: T("En büyük yazı hep sıradaki iştir. Bitirince düğmeye bas, bir sonraki gelir.") },
    { target: ".yol", title: T("Yolun"), text: T("Işık senin seviyen. Yolu sürükle ya da ok tuşlarını kullan: sayfa o seviyeye gider. Şimdiye dön ile geri gelirsin.") },
    { target: ".kn", title: T("Ayrıntılar"), text: T("Gem'lerin, takacakların, unique'ler ve savaş notları. Birine bas, aşağıdan açılsın.") },
    { target: "#ust .gr", title: T("Bütün sayfalar"), text: T("Başlıklardan birine bas: Market, Ekonomi, Crafting, Eşya ve diğer araçlar tek menüde açılır.") },
    { target: "#charbtn", title: T("Karakterin"), text: T("Karakterini ve seviyeni buradan değiştir. Her karakterin build'i, renkleri ve işaretlediklerin ayrı durur.") },
    { target: null, title: T("Oyunda Ctrl+C"), text: T("Bir eşyanın üstündeyken Ctrl+C yap. Takmalı mısın, satmalı mısın, kaç eder: hepsi küçük bir kartta açılır."), img: "ctrl-c" },
    { target: null, title: T("Biri eşyanı almak isterse"), text: T("Trade penceresi oyunun üstünde açılır. Her düğme oyunun sohbetine tek bir komut yazar."), img: "trade" },
    { target: "#ust [data-id=ct], #ust [data-id=pinwin], #ust [data-id=fold]", title: T("Oynarken"), text: T("Fareyi oyuna geçir, pencereyi sol üste sabitle ya da tek satıra daralt. Daralınca seviyen ve sıradaki iş görünür kalır.") },
    { target: "#ust [data-dsc]", title: T("Takılırsan"), text: T("Discord'umuzda sor, önerini yaz. Güncellemeleri de orada duyuruyoruz.") },
    { target: null, title: T("Hazırsın"), text: T("Oyunu Windowed Fullscreen modunda aç ve oynamaya başla. Build'in yoksa önce onu seç."), end: true },
  ];
  let i = -1, steps = [];
  const el = (h) => { const d = document.createElement("div"); d.innerHTML = h; return d.firstElementChild; };
  let hole, card;
  function close(done = true) {
    if (done) localStorage.setItem(KEY, "1");
    hole?.remove(); card?.remove(); hole = card = null; i = -1;
    document.removeEventListener("keydown", onKey, true);
    if (done) render(); // first start: the welcome "Build seç" screen comes next
  }
  function onKey(e) {
    if (i < 0) return;
    if (e.key === "Escape") { e.preventDefault(); close(); }
    else if (e.key === "ArrowRight" || e.key === "Enter") { e.preventDefault(); show(i + 1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); show(i - 1); }
  }
  function show(n) {
    if (n < 0) return;
    if (n >= steps.length) return close();
    i = n; const s = steps[i];
    if (s.target && tab !== "roadmap") go("roadmap");
    // Let the page render (it can change the layout), then place the light and the card.
    requestAnimationFrame(() => requestAnimationFrame(() => place(s)));
  }
  function place(s) {
    const W = innerWidth, H = innerHeight, R = s.target ? [...document.querySelectorAll(s.target)].map((e) => e.getBoundingClientRect()).filter((r) => r.width) : [], k = i / (steps.length - 1);
    let x = W / 2, y = H / 2, w = 0, h = 0;
    if (R.length) { const p = 8; x = Math.max(4, Math.min(...R.map((r) => r.left)) - p); y = Math.max(4, Math.min(...R.map((r) => r.top)) - p - (s.target === ".yol" ? 60 : 0)); w = Math.min(W - 8, Math.max(...R.map((r) => r.right)) + p) - x; h = Math.min(H - 4, Math.max(...R.map((r) => r.bottom)) + p) - y; }
    hole.classList.toggle("yok", !R.length); Object.assign(hole.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px`, borderRadius: `${Math.min(24, h / 2)}px` });
    const cw = Math.min(s.img ? 720 : 400, W - 48), dil = S?.state?.lang === "en" ? "en" : "tr"; card.style.width = `${cw}px`; card.classList.toggle("iki2", !!s.img);
    // The two in-game windows as they are drawn (popup.html, tradewin.html with sample data).
    card.innerHTML = `${s.img ? `<div class="tkk" aria-hidden="true" inert><section class="pnc ${s.img === "trade" ? "tr" : "c2"}">${(window.TUR_KART?.[s.img]?.[dil] ?? "").replace('src="{TABLO}"', alemResim() ? `src="${alemResim()}"` : "hidden")}</section></div>` : ""}<div><p class="tkn num">${T("{a} / {b}", { a: i + 1, b: steps.length })}</p><h2>${esc(s.title)}</h2><p>${esc(s.text)}</p><div class="olc"><i style="width:${k * 100}%"></i><u style="left:calc(9px + (100% - 18px)*${k})"></u></div><div class="sat"><button class="dg ana" data-tr="next">${s.end ? T("Bitir") : T("Sonraki")}</button>${i > 0 ? `<button class="dg yalin" data-tr="prev">${T("Önceki")}</button>` : ""}${s.end ? "" : `<button class="dg yalin sagda" data-tr="skip">${T("Tanıtımı geç")}</button>`}</div></div>`;
    const ch = card.offsetHeight; let cx = (W - cw) / 2, cy = (H - ch) / 2;
    if (R.length) { if (x + w + 20 + cw < W && h > 120) { cx = x + w + 20; cy = Math.min(y + 40, H - ch - 12); } else { cx = Math.min(W - cw - 24, Math.max(24, x + w / 2 - cw / 2)); cy = y + h + 16 + ch < H ? y + h + 16 : Math.max(12, y - ch - 16); } }
    Object.assign(card.style, { left: `${Math.round(cx)}px`, top: `${Math.round(cy)}px` });
    card.querySelector("[data-tr=next]")?.focus({ focusVisible: false });
  }
  function start() {
    close(false);
    steps = STEPS();
    // The tour needs the full panel: unfold it first.
    if (S?.state?.collapsed) document.querySelector("#serit [data-id=fold]")?.click();
    hole = el(`<div class="hole"></div>`); card = el(`<div class="tkr" role="dialog" aria-modal="true"></div>`);
    document.getElementById("app").append(hole, card);
    card.addEventListener("click", (e) => { const b = e.target.closest("[data-tr]"); if (!b) return; if (b.dataset.tr === "skip") close(); else if (b.dataset.tr === "prev") show(i - 1); else show(i + 1); });
    document.addEventListener("keydown", onKey, true);
    setTimeout(() => show(0), S?.state?.collapsed ? 400 : 0);
  }
  window.startTour = start;
  addEventListener("resize", () => { if (i >= 0) show(i); });
  Object.assign(EN, {
    "9SKY Overlay'e hoş geldin": "Welcome to 9SKY Overlay", "Pencereyi birkaç adımda gezelim. İstediğin an geçebilir, Ayarlar'dan yeniden açabilirsin.": "A quick look around the window. Skip it any time; you can start it again from Settings.",
    "Şimdi ne yapacağın": "What to do now", "En büyük yazı hep sıradaki iştir. Bitirince düğmeye bas, bir sonraki gelir.": "The biggest line is always your next task. Press the button when it's done and the next one comes.",
    "Yolun": "Your road", "Işık senin seviyen. Yolu sürükle ya da ok tuşlarını kullan: sayfa o seviyeye gider. Şimdiye dön ile geri gelirsin.": "The light is your level. Drag the road or use the arrow keys and the page goes to that level. Back to now brings you home.",
    "Ayrıntılar": "Details", "Gem'lerin, takacakların, unique'ler ve savaş notları. Birine bas, aşağıdan açılsın.": "Your gems, what to wear, uniques and combat notes. Press one and it opens from below.",
    "Bütün sayfalar": "Every page", "Başlıklardan birine bas: Market, Ekonomi, Crafting, Eşya ve diğer araçlar tek menüde açılır.": "Press one of these: Market, Economy, Crafting, Items and the other tools open in one menu.",
    "Karakterin": "Your character", "Karakterini ve seviyeni buradan değiştir. Her karakterin build'i, renkleri ve işaretlediklerin ayrı durur.": "Change your character and level here. Each character keeps its own build, colours and ticks.",
    "Oyunda Ctrl+C": "Ctrl+C in game", "Bir eşyanın üstündeyken Ctrl+C yap. Takmalı mısın, satmalı mısın, kaç eder: hepsi küçük bir kartta açılır.": "Hover an item and press Ctrl+C. Wear it, sell it, what it's worth: it all opens on a small card.",
    "Biri eşyanı almak isterse": "When someone wants your item", "Trade penceresi oyunun üstünde açılır. Her düğme oyunun sohbetine tek bir komut yazar.": "The trade window opens over the game. Every button types one command into the chat.",
    "Oynarken": "While you play", "Fareyi oyuna geçir, pencereyi sol üste sabitle ya da tek satıra daralt. Daralınca seviyen ve sıradaki iş görünür kalır.": "Pass the mouse to the game, pin the window to the top left or fold it to one line. Folded, your level and next task stay in view.",
    "Takılırsan": "If you get stuck", "Discord'umuzda sor, önerini yaz. Güncellemeleri de orada duyuruyoruz.": "Ask on our Discord or send an idea. Updates are announced there too.",
    "Hazırsın": "You're ready", "Oyunu Windowed Fullscreen modunda aç ve oynamaya başla. Build'in yoksa önce onu seç.": "Start the game in Windowed Fullscreen and play. No build yet? Pick one first.",
    "{a} / {b}": "{a} / {b}", "Tanıtımı geç": "Skip the tour", "Önceki": "Back", "Sonraki": "Next", "Bitir": "Finish", "Tanıtımı başlat": "Start the tour",
  });
  FEATURES.tour = {
    async onClick(el) { if (el.dataset?.tour != null) { start(); return true; } return false; },
  };
  // First launch: start once the panel and the feature tabs are on screen.
  if (!localStorage.getItem(KEY)) setTimeout(() => { if (S) start(); else setTimeout(start, 1500); }, 1200);
})();
