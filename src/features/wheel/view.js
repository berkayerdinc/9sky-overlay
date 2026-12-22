// Quick menu settings: which pages are on the ring (up to 8, in order) and its hotkey. The ring drawn here is the
// one the game shows (alem/halka.js).
(() => {
  let W = null, capture = false;
  if (typeof halka !== "function") { const s = document.createElement("script"); s.src = "alem/halka.js"; s.onload = () => { if (tab === "wheel") render(); }; document.body.append(s); }
  const tools = () => (window.SAYFALAR?.() ?? []).filter((x) => x.t !== "wheel");
  const sync = () => sky.call("wheel:tools", tools());
  const keyName = (k) => String(k ?? "").replace("Control", "Ctrl");
  const load = async () => { await sync(); W = await sky.call("wheel:get"); render(); };
  const secili = () => { const all = tools(); return W.items.map((t) => all.find((x) => x.t === t)).filter(Boolean); };
  Object.assign(EN, {
    "Hızlı menü": "Quick menu", "Sayfalarını oyunun içinde farenin etrafında aç": "Open your pages around the mouse, in the game",
    "Oyundayken kısayola bas: seçtiğin sayfalar farenin etrafında açılır, birine tıkla, panel o sayfada açılsın.": "Press the hotkey in game: the pages you picked open around the mouse. Click one and the panel opens on it.",
    "Kısayol": "Hotkey", "Değiştir": "Change", "Yeni kısayola bas, vazgeçmek için Esc": "Press the new hotkey, Esc to cancel", "Varsayılana dön": "Reset to default", "Dene": "Try it",
    "Oyunun kullandığı bir tuşu seçme, o tuş oyuna gitmez. Ctrl+Alt ile başlayanlar güvenlidir.": "Don't pick a key the game uses: it won't reach the game. Shortcuts starting with Ctrl+Alt are safe.",
    "Menüdeki sayfalar": "Pages on the menu", "Sırası seçtiğin sırayla, ilki en üstte.": "In the order you pick them, the first at the top.", "En fazla 8 sayfa seçebilirsin.": "You can pick up to 8 pages.",
    "Bu kısayol kullanılamadı, varsayılana dönüldü.": "That hotkey couldn't be used, back to the default.", "Kısayol kaydedildi: {k}": "Hotkey saved: {k}",
  });
  FEATURES.wheel = {
    nav: { icon: "◎", label: "Hızlı menü", title: "Sayfalarını oyunun içinde farenin etrafında aç" }, noBuild: true,
    onOpen: load,
    view() {
      if (!W) return `<p class="y2">${T("Yükleniyor…")}</p>`;
      const all = tools(), on = secili();
      return `<div class="hmy">${typeof halka === "function" ? halka(on, { bos: on.length ? 0 : 8, orta: alemResim(undefined, "-k") ? `<img src="${alemResim(undefined, "-k")}" alt="">` : "" }) : "<div></div>"}<div>
        <p class="t18" style="margin-bottom:28px">${T("Oyundayken kısayola bas: seçtiğin sayfalar farenin etrafında açılır, birine tıkla, panel o sayfada açılsın.")}</p>
        <h3>${T("Kısayol")}</h3><div class="hmk"><kbd>${capture ? T("Yeni kısayola bas, vazgeçmek için Esc") : esc(keyName(W.key))}</kbd><button class="dg" id="whkey">${T("Değiştir")}</button><button class="dg ana" id="whopen">${T("Dene")}</button>${W.key === W.defaults.key ? "" : `<button class="dg yalin" id="whdef">${T("Varsayılana dön")}</button>`}<p class="y2">${T("Oyunun kullandığı bir tuşu seçme, o tuş oyuna gitmez. Ctrl+Alt ile başlayanlar güvenlidir.")}</p></div>
        <h3>${T("Menüdeki sayfalar")} <span class="y2 num">${on.length} / 8</span></h3><div class="cps">${all.map((x) => { const i = on.findIndex((o) => o.t === x.t); return `<button class="cp" data-wh="${esc(x.t)}" aria-pressed="${i >= 0}">${i >= 0 ? `<i class="num">${i + 1}</i>` : I(x.icon, 16)}${esc(x.label)}</button>`; }).join("")}</div><p class="y2" style="margin-top:12px">${T("Sırası seçtiğin sırayla, ilki en üstte.")}</p></div></div>`;
    },
    async onClick(el) {
      const b = el.closest?.("[data-wh],#whkey,#whdef,#whopen"); if (!b) return false;
      if (b.dataset.wh) {
        const t = b.dataset.wh, on = secili().map((x) => x.t), i = on.indexOf(t);
        if (i >= 0) on.splice(i, 1); else if (on.length >= 8) { flash(T("En fazla 8 sayfa seçebilirsin.")); return true; } else on.push(t);
        W = { ...W, ...(await sky.call("wheel:set", { items: on })) }; render(); return true;
      }
      if (b.id === "whkey") { capture = true; render(); return true; }
      if (b.id === "whdef") { W = { ...W, ...(await sky.call("wheel:set", { key: W.defaults.key })) }; render(); return true; }
      await sync(); sky.call("wheel:open"); return true;
    },
  };
  // Hotkey capture: the next key with at least one modifier becomes the hotkey.
  document.addEventListener("keydown", async (e) => {
    if (!capture) return;
    e.preventDefault();
    if (e.key === "Escape") { capture = false; return render(); }
    if (["Control", "Alt", "Shift", "Meta"].includes(e.key)) return;
    const mods = [e.ctrlKey && "Control", e.altKey && "Alt", e.shiftKey && "Shift"].filter(Boolean);
    if (!mods.length && !/^F\d+$/.test(e.key)) return;
    const k = e.code.startsWith("Key") ? e.code.slice(3) : e.code.startsWith("Digit") ? e.code.slice(5) : e.key === " " ? "Space" : e.key;
    capture = false;
    const r = await sky.call("wheel:set", { key: [...mods, k].join("+") });
    W = { ...W, ...r }; flash(r.ok ? T("Kısayol kaydedildi: {k}", { k: keyName(r.key) }) : T("Bu kısayol kullanılamadı, varsayılana dönüldü."));
    render();
  });
  sky.on("wheel-go", (t) => go(t));
  // Keep the ring's page list current once every page has loaded.
  setTimeout(sync, 1500);
})();
