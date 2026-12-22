// Speedrun: ana hikâye timer from the game's log. Splits per act and per zone, delta to the class's PB.
(() => {
  let V = null, base = 0;
  const ACTS = [1, 2, 3, 4, 5, 6];
  const fmt = (ms) => { if (ms == null) return "-"; const s = Math.floor(Math.abs(ms) / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return `${h ? `${h}:` : ""}${String(m).padStart(h ? 2 : 1, "0")}:${String(s % 60).padStart(2, "0")}`; };
  /** Ahead of the best or behind it: the icon carries the colour, the sign says it too. */
  const delta = (d) => (d == null ? "" : `<span class="drm ${d <= 0 ? "iyi" : "zayif"}">${I(d <= 0 ? "arrow-down-line" : "arrow-up-line", 16)}${d < 0 ? "−" : "+"}${fmt(d)}</span>`);
  let bak = null; // the act whose zones are shown; null = the one being run
  const live = () => { const r = V?.run; return !r ? 0 : r.end || r.pausedAt ? r.elapsed : r.elapsed + (Date.now() - base); };
  const load = async () => { V = await sky.call("speedrun:get"); base = Date.now(); if (tab === "speedrun") render(); };
  sky.on("speedrun", (v) => { V = v; base = Date.now(); if (tab === "speedrun") render(); });
  // Only the digits tick; the rest renders on log events.
  setInterval(() => { if (tab !== "speedrun" || !V?.run || V.run.end || V.run.pausedAt) return; const t = live(), el = document.getElementById("sr-time"); if (el) el.textContent = fmt(t); const cur = document.getElementById("sr-cur"); if (cur) cur.textContent = fmt(t - (V.run.acts[V.run.act - 1] ?? 0)); }, 250);

  Object.assign(EN, {
    "Ana hikâye zamanlayıcısı: act ve bölge süreleri, kişisel rekor": "Campaign timer: act and zone splits, personal best",
    "Başlat": "Start", "Duraklat": "Pause", "Devam": "Resume", "Bitir": "Finish", "Sıfırla": "Reset", "Mini pencere": "Mini window",
    "Yeni karakterle ilk bölgeye girince otomatik başlat": "Start automatically when a new character enters the first zone",
    "Zamanlayıcı bekliyor": "Timer waiting", "Yeni bir karakterle The Riverbank'e gir ya da Başlat'a bas.": "Enter The Riverbank with a new character or press Start.",
    "duraklatıldı": "paused", "sürüyor": "running", "bitti": "finished", "Yeni kişisel rekor!": "New personal best!",
    "Şu anki act": "Current act", "Kişisel rekor ({c})": "Personal best ({c})", "Rekor yok: bu koşu ilk rekorun olacak.": "No PB yet: this run becomes your first.",
    "Act süreleri": "Act splits", "Süre": "Time", "Toplam": "Total", "Rekor": "PB", "Fark": "Delta", "Bölgeler · Act {a}": "Zones · Act {a}",
    "Bölge": "Zone", "Act {a} bölgeleri": "Act {a} zones", "Act'e göre": "By act", "Koş, gerisini zamanlayıcı tutsun": "Run, the timer keeps the rest", "Koşu": "Run", "Oyunun üstünde küçük sayaç": "Small timer over the game", "Açık": "On", "rekorun {d}": "{d} vs your best", "Rekoru sil": "Delete personal best", "Bu rekorun act ve bölge süreleri de silinir. Bu geri alınamaz.": "Its act and zone splits go with it. This can't be undone.", "Girdiğin an": "Entered at", "Geçen": "Spent", "Bu act'te henüz bölge yok.": "No zones in this act yet.",
    "Kişisel rekorlar": "Personal bests", "Sınıf": "Class", "Tarih": "Date", "Karakter": "Character", "Sil": "Delete",
    "Henüz rekor yok. Bir koşuyu Ziggurat Refuge'a kadar bitirince sınıfının rekoru olur.": "No personal bests yet. Finish a run to The Ziggurat Refuge and it becomes your class's PB.",
    "Süre oyunun log'undan gelir: bölge değişimleri anında yazılır, yükleme ekranları süreye dahildir. Act 6'dan sonra Ziggurat Refuge'a girince koşu biter. Liderlik tablosu ya da yükleme yok; rekorlar yalnızca bu bilgisayarda.": "Times come from the game's log: zone changes are written instantly, loading screens count. The run ends when you enter The Ziggurat Refuge after Act 6. No leaderboard or upload; bests stay on this computer.",
    "{c} rekoru silinsin mi?": "Delete the {c} personal best?",
    "Koşuyu başlatır ya da duraklatır / devam ettirir.": "Starts the run, or pauses / resumes it.", "Yükleme ya da mola sırasında; oyundan çıkmadan.": "During a break or loading, without leaving the game.",
    "Küçük zamanlayıcı penceresini açar ya da kapatır.": "Opens or closes the small timer window.", "Panel kapalıyken oyunun üstünde büyük rakamlarla süreyi görmek için.": "To see the time in big digits over the game while the panel is folded.",
  });
  function saat(r, pb, t) {
    const drm = !r ? T("Zamanlayıcı bekliyor") : r.end ? T("bitti") : r.pausedAt ? T("duraklatıldı") : T("sürüyor"), kim = r ? [r.char, r.cls].filter(Boolean).map(esc).join(", ") : "";
    return `<p class="yer"><b>${kim || "Speedrun"}</b><span>${drm}</span></p><p id="sr-time" class="src num${r?.end ? " bit" : r?.pausedAt ? " dur" : ""}">${fmt(t)}</p>
      <p class="srx num">${!r ? T("Yeni bir karakterle The Riverbank'e gir ya da Başlat'a bas.") : r.end ? (r.newPb ? `<span class="drm iyi">${I("star-fill", 20)}${T("Yeni kişisel rekor!")}</span>` : pb ? `${T("Rekor")} ${fmt(pb.total)} ${delta(t - pb.total)}` : "") : `${T("Şu anki act")}: <b>Act ${r.act}</b>, <span id="sr-cur">${fmt(t - (r.acts[r.act - 1] ?? 0))}</span>`}</p>
      <div class="sat">${!r || r.end ? `<button class="dg buyuk ana" id="sr-start">${T("Başlat")}</button>` : `<button class="dg buyuk ana" id="sr-pause">${r.pausedAt ? T("Devam") : T("Duraklat")}</button><button class="dg" id="sr-finish">${T("Bitir")}</button>`}${r ? `<button class="dg yalin" id="sr-reset">${T("Sıfırla")}</button>` : ""}</div>`;
  }
  const ayar = (r, pb) => `<p class="srp1">${pb ? `<span class="y2">${T("Kişisel rekor ({c})", { c: esc(r?.cls ?? "") })}</span><b class="num">${fmt(pb.total)}</b><span class="y2 num">${esc(pb.date)}</span>` : r ? `<span class="y2">${T("Rekor yok: bu koşu ilk rekorun olacak.")}</span>` : ""}</p>
      <ul class="srq"><li><span>${T("Mini pencere")}<span class="y2">${T("Oyunun üstünde küçük sayaç")}</span></span>${tuslar("Ctrl+Alt+M")}<button class="anh" role="switch" id="sr-mini" aria-checked="${!!V.mini}" aria-label="${T("Mini pencere")}"></button></li><li><span>${T("Yeni karakterle ilk bölgeye girince otomatik başlat")}</span><button class="anh" role="switch" id="sr-auto" aria-checked="${!!V.auto}" aria-label="${T("Yeni karakterle ilk bölgeye girince otomatik başlat")}"></button></li></ul>`;
  /** The splits of the run against the best one. */
  function actler(r, pb, t) {
    return `<h2>${T("Act süreleri")}</h2><table class="srk num"><thead><tr><th>Act</th><th>${T("Süre")}</th><th>${T("Toplam")}</th><th>${T("Rekor")}</th><th>${T("Fark")}</th></tr></thead><tbody>${ACTS.map((a) => {
      const son = r?.acts?.[a], once = a === 1 ? 0 : r?.acts?.[a - 1], cur = r && !r.end && r.act === a, par = son != null && once != null ? son - once : cur && once != null ? t - once : null, p = pb?.acts?.[a] ?? null;
      return `<tr class="${cur ? "sm" : son != null ? "" : "sn"}"><td><b>Act ${a}</b></td><td>${fmt(par)}</td><td>${son != null ? fmt(son) : cur ? fmt(t) : "-"}</td><td class="y2">${fmt(p)}</td><td>${son != null && p != null ? delta(son - p) : cur && p != null && t > p ? delta(t - p) : ""}</td></tr>`; }).join("")}</tbody></table>`;
  }
  function bolgeler(r, pb, t) {
    const a = bak ?? r?.act ?? 1, z = (r?.zones ?? []).filter((x) => x.act === a);
    return `<h2>${T("Bölgeler · Act {a}", { a })}</h2>${z.length ? `<table class="srk num"><thead><tr><th>${T("Bölge")}</th><th>${T("Girdiğin an")}</th><th>${T("Geçen")}</th><th>${T("Fark")}</th></tr></thead><tbody>${z.map((x, i) => { const nx = z[i + 1]?.at ?? (r.acts[a] ?? (r.end ? null : t)), p = pb?.zones?.[x.id]; return `<tr class="${i === z.length - 1 && !r.end && a === r.act ? "sm" : ""}"><td>${esc(V.areas[x.id] ?? x.id)}</td><td>${fmt(x.at)}</td><td>${nx != null ? fmt(nx - x.at) : "-"}</td><td>${p != null ? delta(x.at - p) : ""}</td></tr>`; }).join("")}</tbody></table>` : `<p class="y2">${T("Bu act'te henüz bölge yok.")}</p>`}`;
  }
  function rekorlar() {
    const L = Object.entries(V.pbs ?? {}).sort((a, b) => a[1].total - b[1].total);
    return `<h2>${T("Kişisel rekorlar")}</h2>${L.length ? `<ol class="srr num">${L.map(([c, p]) => { const id = dunyaId(c); return `<li>${portre(id)}<span><b>${esc(c)}</b><span class="y2">${[p.char, p.date].filter(Boolean).map(esc).join(", ")}</span></span><b class="srs1">${fmt(p.total)}</b><button class="yv" data-sr-clear="${esc(c)}" aria-label="${esc(c)}: ${T("Rekoru sil")}" data-ip="${T("Rekoru sil")}">${I("delete-bin-line", 18)}</button></li>`; }).join("")}</ol>` : `<p class="y2">${T("Henüz rekor yok. Bir koşuyu Ziggurat Refuge'a kadar bitirince sınıfının rekoru olur.")}</p>`}`;
  }
  SAYFALAR_ALEM.speedrun = {
    ciz() {
      sfKur("speedrun", `<div class="srp" data-sf="speedrun"><section class="sra"><div class="srl1"></div><div class="srg1"></div></section><div class="yol"></div><section class="sry kyd" tabindex="-1"><div class="sri"><div></div><div></div></div><div class="srb"></div><p class="y2 srn"></p></section></div>`);
      if (!V) { sfYaz($("#main .srl1"), `<p class="y2">${T("Yükleniyor…")}</p>`); load(); return this.yer(); }
      const r = V.run, pb = V.pb, t = live(), [a, b] = $("#main .sri").children, y = $("#main .yol"), im = JSON.stringify([r?.act, r?.acts, pb?.total, !!r?.end, S.state.lang]);
      if (!r) bak = null;
      sfYaz($("#main .srl1"), saat(r, pb, t)); sfYaz($("#main .srg1"), ayar(r, pb)); sfYaz(a, actler(r, pb, t)); sfYaz(b, bolgeler(r, pb, t)); sfYaz($("#main .srb"), rekorlar());
      sfYaz($("#main .srn"), T("Süre oyunun log'undan gelir: bölge değişimleri anında yazılır, yükleme ekranları süreye dahildir. Act 6'dan sonra Ziggurat Refuge'a girince koşu biter. Liderlik tablosu ya da yükleme yok; rekorlar yalnızca bu bilgisayarda."));
      // The road is the six acts; the light stands on the act whose zones are listed.
      if (SF.yol?.el !== y || SF.yol.im !== im) { SF.yol?.sok(); const su = r?.act ?? 1; SF.yol = new Yol(y, { etiket: "Act", duraklar: ACTS, bas0: 0, deger: bak ?? su, simdi: null, son: 6, y: 74, yuk: 30, cx: 0.5, dar: 70, ara: 70, sol: 60, sag: 70, yaz: (l) => `Act ${l}`, etk: (l) => `Act ${l}${r?.acts?.[l] != null ? `<small>${fmt(r.acts[l])}</small>` : ""}`, ad: (l) => `Act ${l}`, degis: (l) => { bak = l === (V?.run?.act ?? 1) ? null : l; sfYaz(b, bolgeler(V.run, V.pb, live())); } }); SF.yol.sonL = bak ?? su; SF.yol.im = im; }
      this.yer();
    },
    yer() { const w = innerWidth, dar = w < 900; sahneYer(w * (dar ? 0.5 : 0.535), 330, dar ? 640 : 860, `linear-gradient(to bottom,${sfG(82)},transparent 124px),linear-gradient(to right,var(--gece) 12%,${sfG(80)} 42%,transparent 56%,${sfG(82)} 72%,var(--gece) 88%),linear-gradient(to top,var(--gece) calc(100% - 480px),transparent calc(100% - 300px))`); },
  };
  FEATURES.speedrun = {
    nav: { icon: "⏱", label: "Speedrun", title: "Ana hikâye zamanlayıcısı: act ve bölge süreleri, kişisel rekor" }, noBuild: true,
    shortcuts: [
      { keys: "Ctrl+Alt+S", what: "Koşuyu başlatır ya da duraklatır / devam ettirir.", when: "Yükleme ya da mola sırasında; oyundan çıkmadan." },
      { keys: "Ctrl+Alt+M", what: "Küçük zamanlayıcı penceresini açar ya da kapatır.", when: "Panel kapalıyken oyunun üstünde büyük rakamlarla süreyi görmek için." },
    ],
    onOpen: load,
    async onClick(el) {
      const call = async (ch, ...a) => { V = await sky.call(ch, ...a); base = Date.now(); render(); return true; };
      if (el.id === "sr-start") return call("speedrun:start");
      if (el.id === "sr-pause") return call("speedrun:pause");
      if (el.id === "sr-finish") return call("speedrun:finish");
      if (el.id === "sr-reset") return call("speedrun:reset");
      if (el.id === "sr-mini") return call("speedrun:mini");
      if (el.id === "sr-auto") return call("speedrun:auto");
      if (el.dataset?.srClear) { if (await sor({ h: T("{c} rekoru silinsin mi?", { c: el.dataset.srClear }), p: [T("Bu rekorun act ve bölge süreleri de silinir. Bu geri alınamaz.")], ok: T("Rekoru sil") })) return call("speedrun:clear-pb", el.dataset.srClear); return true; }
      return false;
    },
  };
})();
