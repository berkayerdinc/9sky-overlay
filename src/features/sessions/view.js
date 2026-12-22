// Sessions: what each game launch was — play / out of focus / AFK, time per zone type, top zones, deaths,
// level, trades. Data from main.mjs (sessions:get); opens by itself on the last session when the game closes.
(() => {
  let V = null, sel = 0;
  // Zone types from the build's light to the quiet line colour; the name always stands beside the bar.
  const KINDS = [["story", "Ana hikâye"], ["map", "Haritalar"], ["boss", "Boss alanları"], ["mechanic", "Abyss, Breach, Expedition…"], ["trial", "Denemeler (Sanctum…)"], ["hideout", "Sığınak"], ["town", "Kasaba"], ["other", "Diğer"]];
  const KIND = Object.fromEntries(KINDS);
  const en = () => S?.state?.lang === "en";
  const dur = (ms) => {
    const m = Math.round(ms / 60000);
    if (ms < 1000) return en() ? "0 min" : "0 dk";
    if (ms < 60e3) return en() ? `${Math.round(ms / 1000)} s` : `${Math.round(ms / 1000)} sn`;
    const h = Math.floor(m / 60), r = m % 60;
    return en() ? (h ? `${h} h${r ? ` ${r} min` : ""}` : `${m} min`) : (h ? `${h} sa${r ? ` ${r} dk` : ""}` : `${m} dk`);
  };
  const loc = () => (en() ? "en-GB" : "tr-TR");
  const day = (t) => new Date(t).toLocaleDateString(loc(), { weekday: "long", day: "numeric", month: "long" });
  const hm = (t) => new Date(t).toLocaleTimeString(loc(), { hour: "2-digit", minute: "2-digit" });
  const short = (t) => new Date(t).toLocaleDateString(loc(), { day: "numeric", month: "short" });
  const load = async () => { V = await sky.call("sessions:get"); if (tab === "sessions") render(); };
  sky.on("sessions", (v) => { V = v; if (v.fresh) sel = 0; if (tab === "sessions") render(); });

  Object.assign(EN, {
    "Oturumlar": "Sessions", "Oyun oturumların: oynama süresi, bölgeler, ölümler, seviye": "Your game sessions: play time, zones, deaths, level",
    "Ana hikâye": "Campaign", "Haritalar": "Maps", "Boss alanları": "Boss arenas", "Denemeler (Sanctum…)": "Trials (Sanctum…)", "Sığınak": "Hideout", "Kasaba": "Town", "Diğer": "Other",
    "oynadın": "played", "Oynama": "Playing", "Pencere dışı": "Out of focus", "Oturum": "Session", "Son oturum": "Last session", "sürüyor": "running",
    "Seviye {a} → {b}": "Level {a} → {b}", "Seviye {a}": "Level {a}", "Ölüm": "Deaths", "Seviye atlama": "Level-ups", "Pasif puan": "Passive points", "Girilen bölge": "Zones entered", "Bitirilen harita": "Maps run", "Takas": "Trades",
    "Fısıltı, gelen / giden": "Whispers, in / out", "Tanımlanan eşya": "Items identified", "Toplanan anahtar": "Keys collected",
    "Nerede geçti": "Where the time went", "En çok vakit geçirdiğin bölgeler": "Zones you spent the most time in", "{n} giriş": "{n} visits", "1 giriş": "1 visit",
    "Ölümler": "Deaths", "Ölüm yok: temiz bir oturum.": "No deaths: a clean session.", "{n} harita · ortalama {t}": "{n} maps · {t} on average", "Bu oturumda harita yok.": "No maps this session.",
    "Geçmiş oturumlar": "Past sessions", "Oyundan çıkınca bu özeti aç": "Open this summary when I leave the game",
    "AFK: oyunun AFK modu ya da 5 dakikadan uzun hareketsizlik. Bölge süreleri yalnızca oynama süresinden sayılır. Kazanılan XP, öldürülen canavarlar ve düşen eşyalar oyunun kaydında yok.": "AFK: the game's AFK mode or more than 5 minutes without activity. Zone times count play time only. XP gained, monsters killed and loot aren't in the game's log.",
    "Henüz oturum yok. Oyunu açıp biraz oynayınca ilk oturumun burada görünür.": "No sessions yet. Play a little and your first session shows up here.",
    "Oyunun kayıt dosyası bulunamadı. Ayarlar'dan Client.txt'nin yerini seç.": "The game's log wasn't found. Pick Client.txt's location in Settings.",
    "Haritalar ve mekanikler": "Maps and mechanics", "{h} arası": "{h}", "Client.txt seç": "Pick Client.txt", "+{n} karakter": "+{n} more", "{n} ölüm": "{n} deaths", "1 ölüm": "1 death", "{n} harita, ortalama {t}": "{n} maps, {t} on average", "Bölge bölge": "Zone by zone",
  });

  const pay = (v, all) => (en() ? `${Math.round((v / all) * 100)}%` : `%${Math.round((v / all) * 100)}`);
  const kim = (c) => `<b>${esc(c.name)}</b> <span class="y2">${esc(c.cls)}, ${c.from < c.to ? T("Seviye {a} → {b}", { a: c.from, b: c.to }) : T("Seviye {a}", { a: c.to })}</span>`;
  /** The session told from the big number down: how long, who, where the time went, then what happened. */
  function ana(s) {
    const c = s.chars[0], parca = [["play", s.play, "Oynama"], ["unf", s.unfocus, "Pencere dışı"], ["afk", s.afk, "AFK"]], sum = s.play + s.unfocus + s.afk || 1, ups = s.chars.reduce((a, x) => a + x.ups, 0);
    const R = KINDS.map(([k]) => [k, s.kinds[k] ?? 0]).filter(([, v]) => v >= 30e3).sort((a, b) => b[1] - a[1]), max = R[0]?.[1] || 1, z = s.zones.slice(0, 8);
    const say = [[s.deaths, "Ölüm", s.deaths ? "zayif" : ""], [ups ? `+${ups}` : "0", "Seviye atlama", ups ? "iyi" : ""], [s.passives, "Pasif puan"], [s.zoneCount, "Girilen bölge"], [s.maps, "Bitirilen harita"], [s.trades, "Takas"], [`${s.whispersIn} / ${s.whispersOut}`, "Fısıltı, gelen / giden"], [s.identified, "Tanımlanan eşya"], [s.keys, "Toplanan anahtar"]];
    return `<p class="y2 otg">${esc(day(s.start))}, ${hm(s.start)}–${hm(s.end)}${s.open ? ` <span class="cp">${T("sürüyor")}</span>` : sel === 0 ? ` <span class="cp">${T("Son oturum")}</span>` : ""}</p>
      <p class="ots num"><b>${dur(s.play)}</b><span>${T("oynadın")}</span></p>${c ? `<p class="otk num">${kim(c)}${s.chars.length > 1 ? ` <span class="y2" data-ip="${esc(s.chars.slice(1).map((x) => x.name).join(", "))}">${T("+{n} karakter", { n: s.chars.length - 1 })}</span>` : ""}</p>` : ""}
      <div class="otb" aria-hidden="true">${parca.map(([k, v]) => (v > 0 ? `<i class="${k}" style="flex:${v / sum}"></i>` : "")).join("")}</div>
      <p class="otl num">${parca.map(([k, v, l]) => `<span><i class="${k}"></i>${T(l)} <b>${dur(v)}</b></span>`).join("")}<span class="sagda">${T("Oturum")} <b>${dur(s.total)}</b></span></p>
      <dl class="oty num">${say.map(([v, l, r]) => `<div><dd>${r ? `<span class="drm ${r}">${I(r === "iyi" ? "arrow-up-line" : "skull-line", 20)}</span>` : ""}${esc(String(v))}</dd><dt>${T(l)}</dt></div>`).join("")}</dl>
      <div class="ot2"><section><h3>${T("Nerede geçti")}</h3><ul class="otn num">${R.map(([k, v]) => `<li><span>${T(KIND[k])}</span><b>${dur(v)}</b><span class="y2">${pay(v, s.play || 1)}</span><i><u style="width:${(v / max) * 100}%"></u></i></li>`).join("") || `<li class="y2">${dur(s.play)}</li>`}</ul></section>
      <section>${z.length ? `<h3>${T("En çok vakit geçirdiğin bölgeler")}</h3><ul class="otz num">${z.map((x) => `<li><span><b>${esc(x.name ?? x.id)}</b><span class="y2">${T(KIND[x.kind] ?? "Diğer")}${x.n ? `, ${T(x.n === 1 ? "1 giriş" : "{n} giriş", { n: x.n })}` : ""}</span></span><b>${dur(x.ms)}</b></li>`).join("")}</ul>` : ""}</section></div>
      <div class="ot2"><section><h3>${T("Ölümler")}</h3>${s.deaths ? `<ul class="otz num">${s.deathZones.map(([z0, n]) => `<li><b>${esc(z0)}</b><span class="drm zayif">${I("skull-line", 16)}${n}</span></li>`).join("")}</ul>` : `<p class="drm iyi">${I("checkbox-circle-fill", 18)}${T("Ölüm yok: temiz bir oturum.")}</p>`}</section><section><h3>${T("Haritalar")}</h3><p class="num">${s.maps ? T("{n} harita, ortalama {t}", { n: s.maps, t: dur(s.mapAvg) }) : `<span class="y2">${T("Bu oturumda harita yok.")}</span>`}</p></section></div>
      <p class="y2 otx">${T("AFK: oyunun AFK modu ya da 5 dakikadan uzun hareketsizlik. Bölge süreleri yalnızca oynama süresinden sayılır. Kazanılan XP, öldürülen canavarlar ve düşen eşyalar oyunun kaydında yok.")}</p>`;
  }
  /** Earlier sessions: each row's line is as long as it was played, against the longest one. */
  function liste() {
    const max = Math.max(...V.list.map((s) => s.play), 1);
    return `<h3>${T("Geçmiş oturumlar")}</h3><ul class="otr num">${V.list.map((s, i) => { const c = s.chars[0]; return `<li><button data-ss="${i}" aria-pressed="${i === sel}"><span>${esc(short(s.start))}, ${hm(s.start)}</span><b>${dur(s.play)}</b><span class="y2">${c ? `${esc(c.name)} ${c.from < c.to ? `${c.from} → ${c.to}` : c.to}` : esc(s.zones[0]?.name ?? "")}</span>${s.deaths ? `<span class="y2">${T(s.deaths === 1 ? "1 ölüm" : "{n} ölüm", { n: s.deaths })}</span>` : "<span></span>"}<i style="width:${(s.play / max) * 100}%"></i></button></li>`; }).join("")}</ul>`;
  }
  SAYFALAR_ALEM.sessions = {
    ciz() {
      sfKur("sessions", `<div class="yg sayfa" data-sf="sessions"><div class="otba"></div><div class="otg0"><aside class="kyd" tabindex="-1"></aside><div class="kyd otm" tabindex="-1"></div></div></div>`);
      const m = $("#main .otm"), k = $("#main .otg0 > aside"), dolu = !!V?.list?.length;
      sfYaz($("#main .otba"), bant(T("Oturumlar"), T("Oyun oturumların: oynama süresi, bölgeler, ölümler, seviye"), V ? `<label class="ott"><span>${T("Oyundan çıkınca bu özeti aç")}</span><button class="anh" role="switch" id="ss-auto" aria-checked="${!!V.auto}" aria-label="${T("Oyundan çıkınca bu özeti aç")}"></button></label>` : ""));
      $("#main .otg0").classList.toggle("bosl", !dolu);
      if (!dolu) { sfYaz(k, ""); sfYaz(m, !V ? `<p class="y2">${T("Yükleniyor…")}</p>` : `<p class="t26 oty0">${T(V.noLog ? "Oyunun kayıt dosyası bulunamadı. Ayarlar'dan Client.txt'nin yerini seç." : "Henüz oturum yok. Oyunu açıp biraz oynayınca ilk oturumun burada görünür.")}</p>${V.noLog ? `<div class="sat"><button class="dg buyuk ana" data-id="pick">${T("Client.txt seç")}</button></div>` : ""}`); if (!V) load(); return bantTablo(); }
      sel = Math.min(sel, V.list.length - 1); sfYaz(k, liste()); sfYaz(m, ana(V.list[sel])); bantTablo();
    },
    yer: () => bantTablo(),
  };

  FEATURES.sessions = {
    nav: { icon: "◷", label: "Oturumlar", title: "Oyun oturumların: oynama süresi, bölgeler, ölümler, seviye" }, noBuild: true,
    onOpen: load,
    onClick(el) {
      const b = el.closest?.("[data-ss]");
      if (b) { sel = Number(b.dataset.ss); render(); $("#main .otm")?.scrollTo(0, 0); return true; }
      if (el.id === "ss-auto") { sky.call("sessions:auto", el.getAttribute("aria-checked") !== "true").then((v) => { V = v; render(); }); return true; }
      return false;
    },
  };
})();
