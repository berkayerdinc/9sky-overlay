// Chat macros: the player binds a hotkey to one chat line (/hideout, @last thanks!, own text).
// One press = one line; no hotkey is bound until the player picks one.
(() => {
  let M = null, edit = null, draft = "";
  const keyName = (k) => String(k ?? "").replace("Control", "Ctrl").replace(/\+/g, " + ");
  const risky = (k) => !!k && !/^Control\+Alt\+/.test(k);
  const ERR = {
    empty: "Önce bir komut ya da mesaj yaz.", game: "Bu tuş oyunun kendi kısayolu; başka bir tane seç.", overlay: "Bu kısayol overlay'in başka bir aracında kullanılıyor.",
    macro: "Bu kısayol başka bir makroda kullanılıyor.", system: "Bu kısayol başka bir uygulamada kullanılıyor; başka bir tane seç.",
  };
  const sync = () => {
    FEATURES.macros.shortcuts = (M?.list ?? []).filter((m) => m.on && m.live).map((m) => ({ keys: m.key, what: T("Oyunun sohbetine yazar: {t}", { t: m.text }) }));
  };
  const load = async () => { M = await sky.call("macros:get"); sync(); if (typeof tab !== "undefined" && tab === "macros") render(); };
  const after = (r, okMsg) => { M = r; sync(); if (r.error) flash(T(ERR[r.error] ?? "Kaydedilemedi.")); else if (okMsg) flash(okMsg); render(); };
  Object.assign(EN, {
    "Makrolar": "Macros", "Bir kısayolla oyunun sohbetine tek bir komut ya da mesaj yaz": "Type one chat command or message into the game with a hotkey",
    "Sohbet makroları": "Chat macros",
    "Bir kısayola bir sohbet komutu ya da mesajı bağla: kısayola basınca overlay o satırı oyunun sohbetine yazar ve gönderir. Trade penceresindeki butonlarla aynı yolu kullanır.": "Bind a chat command or message to a hotkey: when you press it, the overlay types that line into the game chat and sends it. It uses the same route as the trade window's buttons.",
    "Her basış tek bir satır gönderir: zincir, döngü ya da zamanlayıcı yok. Bir tuş, bir işlem. Tuşu basılı tutsan da tek satır gider.": "Each press sends exactly one line: no chains, loops or timers. One key, one action. Holding the key down still sends just one line.",
    "Yalnızca Windows'ta: makrolar oyunun sohbetine Windows'ta yazılır. Burada listeyi hazırlayabilirsin.": "Windows only: macros type into the game chat on Windows. You can set up the list here.",
    "Öneriler": "Suggestions", "Birine tıkla, listene eklensin; sonra kısayolunu seç.": "Click one to add it to your list, then pick its hotkey.",
    "Kendi makron": "Your own macro", "ör. /hideout ya da @last teşekkürler!": "Command or message (e.g. /hideout or @last thanks!)", "Ekle": "Add",
    "Makroların ({n})": "Your macros ({n})", "Henüz makro yok. Yukarıdaki önerilerden birini ekle ya da kendi satırını yaz.": "No macros yet. Add one of the suggestions above or write your own line.",
    "Kısayol yok": "No hotkey", "Kısayol seç": "Pick hotkey", "Kısayolu kaldır": "Remove hotkey", "Düzenle": "Edit", "Kaydet": "Save", "Vazgeç": "Cancel", "Sil": "Delete", "Gönder": "Send",
    "Yeni kısayola bas… (Esc: vazgeç)": "Press the new hotkey… (Esc: cancel)", "Açık": "On", "Kapalı": "Off", "{n} kez gönderildi": "sent {n}×", "Yukarı": "Up", "Aşağı": "Down",
    "Kısayollar": "Hotkeys",
    "Oyunun kullandığı tuşları seçme: o tuş oyuna gitmez. Ctrl+Alt ile başlayan kısayollar güvenli (ör. Ctrl+Alt+1). Ctrl+C, Ctrl+V, Ctrl+F, Enter, Alt+Enter gibi oyun tuşlarına izin verilmez.": "Don't pick keys the game uses: that key won't reach the game. Shortcuts starting with Ctrl+Alt are safe (e.g. Ctrl+Alt+1). Game keys such as Ctrl+C, Ctrl+V, Ctrl+F, Enter and Alt+Enter aren't allowed.",
    "Bu kısayol Ctrl+Alt ile başlamıyor: oyun bu tuşu kullanıyor olabilir.": "This hotkey doesn't start with Ctrl+Alt: the game may use this key.",
    "Kısayol kaydedildi: {k}": "Hotkey saved: {k}", "Makro eklendi. Şimdi kısayolunu seç.": "Macro added. Now pick its hotkey.", "Makro silindi.": "Macro deleted.", "Oyuna yazıldı.": "Typed in game.",
    "Önce bir komut ya da mesaj yaz.": "Write a command or message first.", "Bu tuş oyunun kendi kısayolu; başka bir tane seç.": "That's one of the game's own keys; pick another one.",
    "Bu kısayol overlay'in başka bir aracında kullanılıyor.": "Another overlay tool uses this hotkey.", "Bu kısayol başka bir makroda kullanılıyor.": "Another macro uses this hotkey.",
    "Bu kısayol başka bir uygulamada kullanılıyor; başka bir tane seç.": "Another app uses this hotkey; pick another one.", "Kaydedilemedi.": "Couldn't save.",
    "Oyunun sohbetine yazar: {t}": "Types into the game chat: {t}", "Bir satır en fazla 240 karakter; satır sonları boşluğa çevrilir.": "A line is at most 240 characters; line breaks become spaces.",
    "Hangi satırı yazsın?": "Which line should it type?", "Bir basış, bir satır": "One press, one line", "Hangi tuşlar olur": "Which keys work", "Kısayolu değiştir": "Change hotkey", "/hideout": "/hideout", "Komut": "Command", "Kısayol": "Hotkey",
  });
  const PRESET_NOTE = { "/hideout": "Hideout'una gider.", "/kingsmarch": "Kingsmarch'a gider.", "/exit": "Karakter seçimine döner.", "/reloaditemfilter": "Loot filtreni yeniden yükler.", "@last thanks!": "Son fısıldayan oyuncuya teşekkür eder.", "/leave": "Partiden ayrılır." };
  Object.assign(EN, { "Hideout'una gider.": "Goes to your hideout.", "Kingsmarch'a gider.": "Goes to Kingsmarch.", "Karakter seçimine döner.": "Back to character select.", "Loot filtreni yeniden yükler.": "Reloads your loot filter.", "Son fısıldayan oyuncuya teşekkür eder.": "Thanks the last player who whispered you.", "Partiden ayrılır.": "Leaves the party." });

  /** One macro reads as a sentence: these keys → this line. */
  function satir(m, i) {
    const dz = edit === m.id;
    const tus = tusBekler(`mc-${m.id}`) ? tusYazi() : m.key ? tuslar(m.key, m.live ? "" : "kpl0") : `<button class="dg" data-mc-key="${m.id}">${T("Kısayol seç")}</button>`;
    const alt = [PRESET_NOTE[m.text] ? T(PRESET_NOTE[m.text]) : "", m.sent ? T("{n} kez gönderildi", { n: m.sent }) : ""].filter(Boolean).join(" ");
    const b = (a, ik, ad, kp = "") => `<button class="yv" ${a}="${m.id}" aria-label="${T(ad)}: ${esc(m.text)}" data-ip="${T(ad)}"${kp}>${I(ik, 18)}</button>`;
    return `<li class="${m.on ? "" : "kpl1"}"><button class="anh" role="switch" data-mc-on="${m.id}" aria-checked="${!!m.on}" aria-label="${esc(m.text)}"></button><div class="mct">${tus}</div>${OKK(20)}
      <div class="mcm">${dz ? `<div class="mce"><input id="mc-edit" class="aln" value="${esc(draft)}" maxlength="240" autocomplete="off" spellcheck="false" aria-label="${T("Düzenle")}"><button class="dg ana" data-mc-save="${m.id}">${T("Kaydet")}</button><button class="dg yalin" data-mc-cancel>${T("Vazgeç")}</button></div>` : `<b>${esc(m.text)}</b>${alt ? `<span class="y2 num">${alt}</span>` : ""}`}${risky(m.key) ? `<span class="mcu">${I("alert-fill", 16)}${T("Bu kısayol Ctrl+Alt ile başlamıyor: oyun bu tuşu kullanıyor olabilir.")}</span>` : ""}</div>
      ${dz ? "" : `<div class="mca">${M.windows ? `<button class="dg yalin" data-mc-send="${m.id}">${T("Gönder")}</button>` : ""}${m.key ? b("data-mc-key", "keyboard-line", "Kısayolu değiştir") + b("data-mc-unbind", "close-line", "Kısayolu kaldır") : ""}${b("data-mc-edit", "pencil-line", "Düzenle")}${b("data-mc-up", "arrow-up-s-line", "Yukarı", i ? "" : " disabled")}${b("data-mc-down", "arrow-down-s-line", "Aşağı", i < M.list.length - 1 ? "" : " disabled")}${b("data-mc-del", "delete-bin-line", "Sil")}</div>`}</li>`;
  }
  SAYFALAR_ALEM.macros = {
    ciz() {
      sfKur("macros", `<div class="yg sayfa" data-sf="macros"><div class="mcb"></div><div class="syg kyd mcs" tabindex="-1"></div></div>`);
      sfYaz($("#main .mcb"), bant(T("Makrolar"), T("Bir kısayola bir sohbet komutu ya da mesajı bağla: kısayola basınca overlay o satırı oyunun sohbetine yazar ve gönderir. Trade penceresindeki butonlarla aynı yolu kullanır.")));
      const s = $("#main .mcs"); if (!M) { sfYaz(s, `<p class="y2">${T("Yükleniyor…")}</p>`); bantTablo(); return; }
      const var_ = new Set(M.list.map((m) => m.text));
      sfYaz(s, `<section class="mcn"><label for="mc-new">${T("Hangi satırı yazsın?")}</label><div class="mcy"><input id="mc-new" placeholder="${esc(T("ör. /hideout ya da @last teşekkürler!"))}" maxlength="240" autocomplete="off" spellcheck="false"><button class="dg buyuk ana" id="mc-addbtn">${T("Ekle")}</button></div><p class="y2">${T("Bir satır en fazla 240 karakter; satır sonları boşluğa çevrilir.")}</p>
          <div class="mco"><b>${T("Öneriler")}</b><div class="cps">${M.presets.map((p) => `<button class="cp" data-mc-preset="${esc(p)}" data-ip="${esc(p)}|${esc(T(PRESET_NOTE[p] ?? ""))}"${var_.has(p) ? " disabled" : ""}>${I(var_.has(p) ? "check-line" : "add-line", 16)}${esc(p)}</button>`).join("")}</div></div><p class="y2">${T("Birine tıkla, listene eklensin; sonra kısayolunu seç.")}</p></section>
        <section class="blm"><h3 class="num">${T("Makroların ({n})", { n: M.list.length })}</h3>${M.list.length ? `<ul class="mcl">${M.list.map(satir).join("")}</ul>` : `<p class="y2">${T("Henüz makro yok. Yukarıdaki önerilerden birini ekle ya da kendi satırını yaz.")}</p>`}</section>
        <section class="mck"><p><b>${T("Bir basış, bir satır")}</b>${T("Her basış tek bir satır gönderir: zincir, döngü ya da zamanlayıcı yok. Bir tuş, bir işlem. Tuşu basılı tutsan da tek satır gider.")}</p><p><b>${T("Hangi tuşlar olur")}</b>${T("Oyunun kullandığı tuşları seçme: o tuş oyuna gitmez. Ctrl+Alt ile başlayan kısayollar güvenli (ör. Ctrl+Alt+1). Ctrl+C, Ctrl+V, Ctrl+F, Enter, Alt+Enter gibi oyun tuşlarına izin verilmez.")}</p>${M.windows ? "" : `<p><b>Windows</b>${T("Yalnızca Windows'ta: makrolar oyunun sohbetine Windows'ta yazılır. Burada listeyi hazırlayabilirsin.")}</p>`}</section>`);
      bantTablo();
    },
    yer: () => bantTablo(),
  };
  FEATURES.macros = {
    nav: { icon: "💬", label: "Makrolar", title: "Bir kısayolla oyunun sohbetine tek bir komut ya da mesaj yaz" }, noBuild: true, shortcuts: [],
    onOpen: load,
    async onClick(el) {
      const d = el.dataset ?? {};
      if (d.mcPreset) { after(await sky.call("macros:save", { text: d.mcPreset, key: "" }), T("Makro eklendi. Şimdi kısayolunu seç.")); return true; }
      if (el.id === "mc-addbtn") { const a = document.getElementById("mc-new"), r = await sky.call("macros:save", { text: a?.value ?? "", key: "" }); if (a && !r.error) a.value = ""; after(r, T("Makro eklendi. Şimdi kısayolunu seç.")); return true; }
      if (d.mcOn) { after(await sky.call("macros:toggle", d.mcOn)); return true; }
      if (d.mcKey) {
        const id = d.mcKey; edit = null;
        tusSec(`mc-${id}`, async (key) => { const m = M.list.find((x) => x.id === id); if (m) after(await sky.call("macros:save", { id, text: m.text, key }), T("Kısayol kaydedildi: {k}", { k: keyName(key) })); });
        return true;
      }
      if (d.mcUnbind) { after(await sky.call("macros:unbind", d.mcUnbind)); return true; }
      if (d.mcEdit) { edit = d.mcEdit; draft = M.list.find((m) => m.id === edit)?.text ?? ""; render(); const a = document.getElementById("mc-edit"); if (a) { a.value = draft; a.focus(); } return true; }
      if (d.mcCancel != null) { edit = null; render(); return true; }
      if (d.mcSave) { const m = M.list.find((x) => x.id === d.mcSave); const r = await sky.call("macros:save", { id: m.id, text: draft, key: m.key }); if (!r.error) edit = null; after(r); return true; }
      if (d.mcSend) { const r = await sky.call("macros:send", d.mcSend); M = r; sync(); if (r.ok) flash(T("Oyuna yazıldı.")); render(); return true; }
      if (d.mcUp || d.mcDown) { after(await sky.call("macros:move", d.mcUp || d.mcDown, d.mcUp ? -1 : 1)); return true; }
      if (d.mcDel) { after(await sky.call("macros:del", d.mcDel), T("Makro silindi.")); return true; }
      return false;
    },
  };
  document.addEventListener("input", (e) => { if (e.target.id === "mc-edit") draft = e.target.value; });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.id === "mc-new") { e.preventDefault(); document.getElementById("mc-addbtn")?.click(); return; }
    if (e.key === "Enter" && e.target.id === "mc-edit") { e.preventDefault(); document.querySelector("[data-mc-save]")?.click(); return; }
  });
  // Load once at start so the Kısayollar tab lists the bound macros.
  setTimeout(load, 1200);
})();
