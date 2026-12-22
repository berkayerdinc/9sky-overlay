// Loot filter tab: Ctrl+C an item in game → which block of the active .filter shows or hides it (line,
// why, what comes next), edit that block in place (show/hide, colours, font size, sound, beam, minimap
// icon, an own rule for this base), save with a checkpoint, reload in game with /reloaditemfilter
// (copied, never typed), and an economy audit of the filter's tiers against poe.ninja. Data: filter/main.mjs.
(() => {
  let V = null, busyAll = false, pal = null, showSrc = false, cps = null, sekme = "kural", A = null, aSel = new Set(), aBusy = false, capture = false;
  const RELOAD = "/reloaditemfilter";
  const COLOURS = { Red: "#e0433a", Green: "#4fc24a", Blue: "#3f7fe0", Brown: "#8a5a2b", White: "#f2f2f2", Yellow: "#f2d43a", Cyan: "#3ad8e0", Grey: "#8c8c8c", Orange: "#f08a2a", Pink: "#f07ac8", Purple: "#9a5ae0" };
  const SHAPES = ["Circle", "Diamond", "Hexagon", "Square", "Star", "Triangle", "Cross", "Moon", "Raindrop", "Kite", "Pentagon", "UpsideDownHouse"];
  const SWATCH = ["255 255 255", "200 200 200", "127 127 127", "0 0 0", "255 0 0", "245 105 90", "255 150 50", "240 180 100", "255 207 132", "255 255 0", "180 255 90", "0 255 0", "0 200 140", "0 240 190", "0 180 255", "40 90 255", "120 80 255", "200 0 255", "255 0 200", "188 96 37", "60 30 10", "30 0 30", "20 20 0"];
  const DEF_BG = "0 0 0 240";
  const keyName = (k) => String(k ?? "").replace("Control", "Ctrl").replace(/\+/g, " + ");
  const rgba = (args, defA = 255) => { if (!args) return null; const [r, g, b, a] = args.map(Number); return `rgba(${r},${g},${b},${(a ?? defA) / 255})`; };
  const KIND = { Show: "Göster", Hide: "Gizle", Minimal: "Küçült" };
  const tierName = (b) => (b?.tags?.tier ? `${b.tags.type ?? ""} › ${b.tags.tier}` : b?.comment ? b.comment.replace(/^#\s*/, "") : "");

  Object.assign(EN, {
    "azalt": "less", "artır": "more", "Bu eşya yerde görünmez": "This item doesn't show on the ground", "Hazır renkler": "Ready colours", "Hazır renk {n}": "Ready colour {n}", "Ses {n}": "Sound {n}", "Renk ve şekil": "Colour and shape", "eşya seviyesi {n}": "item level {n}",
    "Oyunda bir eşyanın üstünde Ctrl+C yap: onu hangi kuralın gösterdiği ya da gizlediği burada çıkar, aynı yerden değiştirip kaydedersin.": "Press Ctrl+C on an item in game: the rule that shows or hides it appears here, and you can change and save it from the same place.",
    "Oyun bu eşyayı kendi varsayılan görünümüyle gösterir.": "The game shows this item with its own default look.", "Değiştirmek için soldan bir blok seç.": "Pick a block on the left to change it.", "Kuralı değiştirmek için önce oyunda bir eşya kopyala.": "Copy an item in game first to change its rule.",
    "Fiyat denetimi": "Price audit", "Yeniden denetle": "Audit again", "fiyat denetimi": "price audit", "Filtrenin kademelerindeki currency ve diğer takas eşyalarını bugünkü poe.ninja fiyatlarıyla karşılaştırır; fiyatı kademesine uymayanları başka kademeye taşımayı önerir. Unique'ler denetlenmez.": "Compares the currency and other exchange items in your filter's tiers with today's poe.ninja prices and suggests moving the ones whose price doesn't fit their tier. Uniques aren't audited.",
    "Kural": "Rule", "Kayıtlar": "Backups", "Dosya": "File", "Tanınmayan satırlar": "Lines we don't recognise", "Bu satırları oyun da reddedebilir.": "The game may reject these lines too.", "Son kopyaladığın eşya için bu sayfayı açar.": "Opens this page for the item you copied last.",
    "Henüz filtre dosyan yok": "You have no filter file yet", "Bir filtre indir.": "Download a filter.", "NeverSink'in filtresi ya da FilterBlade'den kendi ayarların.": "NeverSink's filter, or your own settings from FilterBlade.", "Klasöre koy.": "Put it in the folder.", "Sitede takip ettiğin çevrimiçi filtreler burada görünmez; düzenlemek için dosya olarak indir.": "Online filters you follow on the website don't show here; download one as a file to edit it.",
    "Oyunda seç.": "Pick it in game.", "Seçenekler, Oyun, Eşya filtresi.": "Options, Game, Item Filter.", "Yenileme komutunu kopyala": "Copy the reload command", "Kaydetmeden önce dosyanın bir kopyası alınır.": "A copy of the file is taken before saving.",
    "Kaydettikten sonra oyunda sohbete {c} yapıştır ya da Seçenekler, Oyun, Eşya filtresi'nde filtreyi yeniden seç. Overlay oyuna hiçbir şey yazmaz.": "After saving, paste {c} into the game chat or pick the filter again under Options, Game, Item Filter. The overlay never types into the game.",
    "Loot filtresi": "Loot filter", "Kopyaladığın eşyayı hangi filtre kuralının gösterdiğini gör ve oradan değiştir": "See which filter rule shows the item you copied and change it there",
     "Bu klasörde .filter dosyası yok:": "There's no .filter file in this folder:",
 "Klasör seç": "Choose folder", "Varsayılan klasör": "Default folder", "Filtre": "Filter", "en yeni": "newest", "blok": "blocks", "satır": "lines",
 "Henüz eşya yok": "No item yet",
 "Gösteriliyor": "Shown", "Gizleniyor": "Hidden", "Satır {n}": "Line {n}", "Neden eşleşti": "Why it matched", "eşya": "item",
 "Hiçbir blok bu eşyayı yakalamıyor": "No block catches this item",
 "Önce uygulananlar (Continue)": "Applied first (Continue)", "Belki eşleşir": "Might match", "Bu blokların bir koşulunu kopya göstermiyor (örneğin mod adı, boyut); oyunda bunlardan biri de karar verebilir.": "The copy doesn't show one of these blocks' conditions (a mod name or size, for example); one of them may decide in game instead.",
 "Sonra eşleşecek bloklar": "Blocks that would match next", "Bu blok olmasa sıradaki bunlar.": "If this block weren't there, these would be next.",
 "Alan seviyesi": "Area level", "AreaLevel koşulları için: eşyanın düştüğü bölgenin seviyesi (genelde eşya seviyesiyle aynı).": "For AreaLevel conditions: the level of the area the item dropped in (usually the same as the item level).", "Otomatik": "Auto",
 "Karar veren blok": "Deciding block", "Seçili blok": "Selected block", "Karar veren bloğa dön": "Back to the deciding block", "Düzenle": "Edit",
 "Görünürlük": "Visibility", "Göster": "Show", "Gizle": "Hide", "Küçült": "Minimal", "Yazı rengi": "Text colour", "Çerçeve": "Border", "Arka plan": "Background", "Yazı boyutu": "Font size",
 "yok": "none", "Kaldır": "Remove", "Ses": "Sound", "Ses çal": "Play a sound", "Ses no": "Sound no.", "Ses düzeyi": "Volume", "Işın": "Beam", "Yalnız düşerken": "Only while dropping",
 "Minimap simgesi": "Minimap icon", "Büyük": "Large", "Orta": "Medium", "Küçük": "Small", "Renk": "Colour", "Şekil": "Shape",
 "Bu eşya için ayrı kural ekle": "Add a rule just for this item", "Bu eşyanın taban tipi için, karar veren bloğun hemen üstüne aynı görünümde yeni bir blok ekler; sonra onu ayrıca düzenleyebilirsin.": "Adds a new block with the same look for this item's base type right above the deciding block; you can then edit it on its own.",
 "Kaydet": "Save", "Vazgeç": "Discard", "Kaydedilmemiş değişiklik var": "Unsaved changes", "Kaydedildi. Oyunda görmek için filtreyi yeniden yükle.": "Saved. Reload the filter in game to see it.",
 "Bloğun satırları": "The block's lines", "Koşulsuz blok: her eşyayı yakalar.": "A block with no conditions: it catches every item.", "Continue bloğundan": "from a Continue block",
 "Kopyalandı: oyunda Enter'a bas, Ctrl+V, Enter.": "Copied: in game press Enter, Ctrl+V, Enter.",
 "Kayıt noktaları": "Checkpoints", "Her kayıttan önce dosyanın bir kopyası alınır.": "A copy of the file is taken before every save.", "Henüz kayıt noktası yok.": "No checkpoints yet.", "Geri yükle": "Restore",
 "kayıt": "save", "geri yükleme öncesi": "before a restore", "Geri yüklendi (şimdiki hâli de kayıt noktası oldu).": "Restored (the current version became a checkpoint too).",
 "Denetle": "Audit", "Denetleniyor…": "Auditing…",
 "{p}/{n} eşyanın fiyatı bulundu, {g} kademe grubu.": "Found prices for {p} of {n} items in {g} tier group(s).", "Kademeler fiyatlarla uyumlu: önerilecek bir taşıma yok.": "The tiers fit the prices: no moves to suggest.",
 "kademe ortası {m}": "tier median {m}",
 "Seçilenleri uygula ({n})": "Apply selected ({n})", "Tümünü uygula": "Apply all", "{n} taşıma uygulandı ve kaydedildi (kayıt noktası alındı).": "{n} moves applied and saved (checkpoint taken).",
 "Kısayol": "Hotkey", "Değiştir": "Change", "Yeni kısayola bas… (Esc: vazgeç)": "Press the new hotkey… (Esc: cancel)", "Varsayılana dön": "Reset to default",
 "Kısayol kaydedildi: {k}": "Hotkey saved: {k}", "Bu kısayol kullanılamadı; varsayılana dönüldü.": "That hotkey couldn't be used; back to the default.",
 "Yükleniyor…": "Loading…",
 "evet": "yes", "hayır": "no", "kopyada görünmüyor": "not on the copy", "Yığın": "Stack", "Kalite": "Quality", "Seviye": "Level", "Kademe": "Tier",
  });

  const call = async (ch, ...a) => {
    const r = await sky.call(ch, ...a);
    if (r?.error && !r.dir) { flash(r.error); return null; }
    if (r && r.dir !== undefined) { V = r; if (r.error) flash(r.error); }
    return r;
  };
  async function load() { await call("filter:state"); render(); }
  const edit = async (op) => { await call("filter:edit", { line: V.sel.line, ...op }); render(); };
  const act = (key, args) => edit({ op: "act", key, args });
  const run = async (fn) => { if (busyAll) return true; busyAll = true; try { await fn(); } finally { busyAll = false; } render(); return true; };

  /* ---------- pieces ---------- */
  const SEKIL = { Circle: '<circle cx="8" cy="8" r="6"/>', Diamond: '<path d="M8 1l6 7-6 7-6-7z"/>', Hexagon: '<path d="M8 1l6 3.5v7L8 15l-6-3.5v-7z"/>', Square: '<path d="M2.5 2.5h11v11h-11z"/>', Star: '<path d="M8 1l2 4.8 5.2.4-4 3.3 1.3 5L8 11.800l-4.5 2.7 1.3-5-4-3.3 5.2-.4z"/>', Triangle: '<path d="M8 2l6.5 12h-13z"/>', Cross: '<path d="M6 1.500h4V6h4.500v4H10v4.500H6V10H1.500V6H6z"/>', Moon: '<path d="M10.5 1.500a6.7 6.7 0 1 0 0 13 7.5 7.5 0 0 1 0-13z"/>', Raindrop: '<path d="M8 1c3 4 4.8 6.2 4.8 9a4.8 4.8 0 0 1-9.6 0C3.2 7.2 5 5 8 1z"/>', Kite: '<path d="M8 1l4.5 5L8 15 3.5 6z"/>', Pentagon: '<path d="M8 1l7 5.2-2.7 8.300H3.700L1 6.200z"/>', UpsideDownHouse: '<path d="M2.5 2h11v7L8 15 2.5 9z"/>' };
  const sekil = (n, c = "currentColor", s = 16) => `<svg class="flse" width="${s}" height="${s}" viewBox="0 0 16 16" fill="${c}" aria-hidden="true">${SEKIL[n] ?? SEKIL.Circle}</svg>`;
  const nokta = (c) => `<i class="flno" style="background:${COLOURS[c] ?? "#fff"}"></i>`;
  const sayac = (attr, v, d, a, b, ad) => `<span class="say"><button class="yv" data-${attr}="${v - d}" aria-label="${ad}: ${T("azalt")}"${v <= a ? " disabled" : ""}>${I("subtract-line", 18)}</button><b class="num" aria-live="polite">${v}</b><button class="yv" data-${attr}="${v + d}" aria-label="${ad}: ${T("artır")}"${v >= b ? " disabled" : ""}>${I("add-line", 18)}</button></span>`;
  const parca = (attr, list, cur, ad) => `<span class="sec" role="group" aria-label="${ad}">${list.map(([v, t]) => `<button data-${attr}="${v}" aria-pressed="${String(cur) === String(v)}">${t}</button>`).join("")}</span>`;
  const anahtar = (attr, on, ad) => `<button class="anh" role="switch" data-${attr} aria-checked="${on}" aria-label="${ad}"></button>`;

  /** The item as it lies on the ground: its label in the filter's colours, the beam and the minimap icon. */
  function yerde(look, it) {
    if (!V.shown) return `<div class="fon"><span class="cp">${T("Bu eşya yerde görünmez")}</span></div>`;
    const fs = Number(look.SetFontSize?.[0] ?? 32), def = { Normal: "#c8c8c8", Magic: "#8888ff", Rare: "#ffff77", Unique: "#af6025" }[it.rarity] ?? "#aa9e82";
    const fx = look.PlayEffect && look.PlayEffect[0] !== "None" ? look.PlayEffect[0] : null, mm = look.MinimapIcon && look.MinimapIcon[0] !== "-1" ? look.MinimapIcon : null;
    const ad = `${it.stack > 1 ? `${it.stack}x ` : ""}${it.name || it.base}`;
    return `<div class="fon">${fx ? `<span class="fli" style="--c:${COLOURS[fx] ?? "#fff"}"></span>` : ""}<span class="yer1" style="color:${rgba(look.SetTextColor) ?? def};background:${rgba(look.SetBackgroundColor, 240) ?? "rgba(0,0,0,.94)"};border-color:${rgba(look.SetBorderColor) ?? "transparent"};font-size:${Math.max(12, Math.round(fs * 0.62))}px">${esc(ad)}${it.name && it.base && it.name !== it.base ? `<br>${esc(it.base)}` : ""}</span>${mm ? `<span class="flm" data-ip="${T("Minimap simgesi")}: ${esc(mm.slice(1).join(" "))}">${sekil(mm[2], COLOURS[mm[1]] ?? "#fff", { 0: 26, 1: 21, 2: 16 }[mm[0]] ?? 21)}</span>` : ""}</div>`;
  }
  const condText = (c) => `<b>${esc(c.key)}</b> ${c.count ? esc(`${c.count.op}${c.count.n}`) + " " : c.op !== "=" ? esc(c.op) + " " : ""}${c.vals.map((v) => esc(v)).join(", ")}${c.more > 0 ? ` <span class="y2 num">+${c.more}</span>` : ""}`;
  const have = (c) => (c.have === null || c.have === undefined ? T("kopyada görünmüyor") : c.have === true ? T("evet") : c.have === false ? T("hayır") : String(c.have));
  const conds = (b) => (b.conds.length ? `<ul class="flc">${b.conds.map((c) => { const [k, i] = c.ok === true ? ["iyi", "check-line"] : c.ok === false ? ["zayif", "close-line"] : ["idare", "question-line"]; return `<li class="${k}">${I(i, 18)}<span>${condText(c)}</span><span class="y2">${T("eşya")}: ${esc(have(c))}</span></li>`; }).join("")}</ul>` : `<p class="y2">${T("Koşulsuz blok: her eşyayı yakalar.")}</p>`);
  const satirNo = (b) => T("Satır {n}", { n: (b.line + 1).toLocaleString(S.state.lang === "en" ? "en-GB" : "tr-TR") });
  const blockRow = (b) => `<button class="flb" data-fsel="${b.line}" aria-pressed="${V.sel?.line === b.line}"><b class="num">${satirNo(b)}</b><span class="flk1 ${b.kind === "Hide" ? "giz" : ""}">${T(KIND[b.kind])}${b.cont ? ", Continue" : ""}</span><span class="y2">${esc(tierName(b))}</span></button>`;

  function renkSatir(key, title, defA) {
    const cur = V.sel.acts[key], open = pal === key, inh = !cur && V.sel.decider ? V.look[key] : null, c = cur ?? inh;
    // No own colour: what an earlier Continue block gives the label (shown, marked as inherited).
    return `<li><b>${T(title)}</b><button class="dg flr" data-fpal="${key}" aria-expanded="${open}"><i class="flsw${c ? "" : " yok"}"${c ? ` style="background:${rgba(c, defA)}"` : ""}></i><span class="num">${c ? esc(c.slice(0, 3).join(" ")) : T("yok")}</span>${inh ? `<small>${T("Continue bloğundan")}</small>` : ""}${I(open ? "arrow-up-s-line" : "arrow-down-s-line", 18)}</button></li>${open ? `<li class="flp"><div>${SWATCH.map((x) => `<button class="flsb" data-fcol="${key}" data-v="${x}" aria-pressed="${cur?.slice(0, 3).join(" ") === x}" style="background:rgb(${x.replace(/ /g, ",")})" aria-label="${x}"></button>`).join("")}<input class="aln flh num" id="fhex" data-key="${key}" placeholder="#RRGGBB" aria-label="${T(title)}: #RRGGBB" value="${cur ? "#" + cur.slice(0, 3).map((x) => Number(x).toString(16).padStart(2, "0")).join("") : ""}" spellcheck="false">${cur ? `<button class="dg yalin" data-fcol="${key}" data-v="">${T("Kaldır")}</button>` : ""}</div></li>` : ""}`;
  }
  // Ready looks: text, background and border at once.
  const HAZIR = [["243 227 106", "42 36 16", "243 227 106"], ["255 255 255", "139 31 31", "255 255 255"], ["17 17 17", "255 210 74", "17 17 17"], ["154 220 255", "12 34 51", "154 220 255"], ["255 176 226", "58 15 44", "255 176 226"]];
  function editor() {
    const a = V.sel.acts, kinds = V.ruthless ? ["Show", "Minimal"] : ["Show", "Hide"], fsz = Number(a.SetFontSize?.[0] ?? 32);
    const snd = a.PlayAlertSound && a.PlayAlertSound[0] !== "None" ? a.PlayAlertSound : null, fx = a.PlayEffect && a.PlayEffect[0] !== "None" ? a.PlayEffect : null, mm = a.MinimapIcon && a.MinimapIcon[0] !== "-1" ? a.MinimapIcon : null;
    const css = (x) => `rgb(${x.replace(/ /g, ",")})`, hz = HAZIR.findIndex((h) => ["SetTextColor", "SetBackgroundColor", "SetBorderColor"].every((k, i) => a[k]?.slice(0, 3).join(" ") === h[i])), renkL = Object.keys(COLOURS).map((c) => [c, c, nokta(c)]);
    return `<ul class="bic flbic">
      <li><b>${T("Görünürlük")}</b>${parca("fkind", kinds.map((k) => [k, T(KIND[k])]), V.sel.kind, T("Görünürlük"))}</li>
      <li><b>${T("Hazır renkler")}</b><span class="rnkc" role="group" aria-label="${T("Hazır renkler")}">${HAZIR.map(([y, z], i) => `<button data-fhaz="${i}" aria-pressed="${i === hz}" aria-label="${T("Hazır renk {n}", { n: i + 1 })}" style="background:linear-gradient(135deg,${css(z)} 50%,${css(y)} 50%)"></button>`).join("")}</span></li>
      ${renkSatir("SetTextColor", "Yazı rengi", 255)}${renkSatir("SetBorderColor", "Çerçeve", 255)}${renkSatir("SetBackgroundColor", "Arka plan", 240)}
      <li><b>${T("Yazı boyutu")}</b><span class="flg2">${parca("ffs", [32, 36, 40, 45].map((n) => [n, n]), fsz, T("Yazı boyutu"))}${sayac("ffs", fsz, 1, 1, 45, T("Yazı boyutu"))}</span></li>
      <li><b>${T("Ses")}</b><span class="flg2">${snd ? LISTE.kutu("flt:ses", Array.from({ length: 16 }, (_, i) => [i + 1, T("Ses {n}", { n: i + 1 })]), snd[0], (v) => run(() => act("PlayAlertSound", [v, snd[1] ?? "300"])), { ad: T("Ses no"), ara: false, cls: "sagda" }) : ""}${anahtar("fsnd", !!snd, T("Ses çal"))}</span></li>
      ${snd ? `<li class="alt1"><span>${T("Ses düzeyi")}</span>${parca("fsvol", [50, 100, 200, 300].map((v) => [v, v]), snd[1] ?? 50, T("Ses düzeyi"))}</li>` : ""}
      <li><b>${T("Işın")}</b>${LISTE.kutu("flt:isin", [["", T("yok")], ...renkL], fx?.[0] ?? "", (v) => run(() => act("PlayEffect", v ? [v, ...(fx?.[1] === "Temp" ? ["Temp"] : [])] : null)), { ad: T("Işın"), ara: false, cls: "sagda" })}</li>
      ${fx ? `<li class="alt1"><span>${T("Yalnız düşerken")}</span>${anahtar("ftemp", fx[1] === "Temp", T("Yalnız düşerken"))}</li>` : ""}
      <li><b>${T("Minimap simgesi")}</b>${LISTE.kutu("flt:mm", [["", T("yok")], ["0", T("Büyük")], ["1", T("Orta")], ["2", T("Küçük")]], mm?.[0] ?? "", (v) => run(() => act("MinimapIcon", v ? [v, mm?.[1] ?? "White", mm?.[2] ?? "Circle"] : null)), { ad: T("Minimap simgesi"), cls: "sagda" })}</li>
      ${mm ? `<li class="alt1"><span>${T("Renk ve şekil")}</span><span class="flg2">${LISTE.kutu("flt:mmr", renkL, mm[1], (v) => run(() => act("MinimapIcon", [mm[0], v, mm[2]])), { ad: T("Renk"), ara: false, cls: "sagda" })}${LISTE.kutu("flt:mms", SHAPES.map((x) => [x, x, sekil(x)]), mm[2], (v) => run(() => act("MinimapIcon", [mm[0], mm[1], v])), { ad: T("Şekil"), ara: false, cls: "sagda" })}</span></li>` : ""}</ul>`;
  }

  /* ---------- left: the item on the ground, and why ---------- */
  function sol() {
    if (!V.item) return `<div class="flbos">${I("focus-3-line", 34)}<h2 class="t26">${T("Henüz eşya yok")}</h2><p class="y2">${T("Oyunda bir eşyanın üstünde Ctrl+C yap: onu hangi kuralın gösterdiği ya da gizlediği burada çıkar, aynı yerden değiştirip kaydedersin.")}</p></div>`;
    const it = V.item, d = V.decider, rr = /^(Rare|Unique|Magic)$/.test(it.rarity ?? "") ? `<span class="nad ${it.rarity.toLowerCase()}">${I("vip-diamond-fill", 14)}${it.rarity}</span>` : "";
    const bilgi = [it.base !== it.name ? it.base : "", it.cls, it.ilvl ? T("eşya seviyesi {n}", { n: it.ilvl }) : "", it.stack > 1 ? `${T("Yığın")} ${it.stack}` : "", it.quality ? `${T("Kalite")} ${it.quality}%` : "", it.tier ? `${T("Kademe")} ${it.tier}` : ""].filter(Boolean).join(", ");
    const grup = (ad, not, l, f) => (l.length ? `<h3>${ad}</h3>${not ? `<p class="y2">${not}</p>` : ""}<div class="flgr">${l.map(f).join("")}</div>` : "");
    return `${yerde(V.look, it)}<div class="fles"><div><b class="t18">${esc(it.name || it.base)}</b><p class="y2">${esc(bilgi)}</p>${rr}</div><span class="drm ${V.shown ? "iyi" : "zayif"}">${I(V.shown ? "checkbox-circle-fill" : "spam-fill", 18)}${T(V.shown ? "Gösteriliyor" : "Gizleniyor")}</span></div>
      <div class="flal"><span data-ip="${T("AreaLevel koşulları için: eşyanın düştüğü bölgenin seviyesi (genelde eşya seviyesiyle aynı).")}">${T("Alan seviyesi")}</span>${sayac("farea", it.area, 1, 1, 100, T("Alan seviyesi"))}<button class="cp" data-farea="auto" aria-pressed="${!!it.areaAuto}">${T("Otomatik")}</button></div>
      ${d ? `<h3>${T("Neden eşleşti")}</h3><div class="flgr">${blockRow(d)}${conds(d)}</div>` : `<h3>${T("Hiçbir blok bu eşyayı yakalamıyor")}</h3><p class="y2">${T("Oyun bu eşyayı kendi varsayılan görünümüyle gösterir.")}</p>`}
      ${grup(T("Önce uygulananlar (Continue)"), "", V.chain, (b) => blockRow(b) + conds(b))}
      ${grup(T("Belki eşleşir"), T("Bu blokların bir koşulunu kopya göstermiyor (örneğin mod adı, boyut); oyunda bunlardan biri de karar verebilir."), V.maybe, blockRow)}
      ${grup(T("Sonra eşleşecek bloklar"), T("Bu blok olmasa sıradaki bunlar."), V.next, blockRow)}`;
  }

  /* ---------- right: the rule, the price audit, the checkpoints, the file ---------- */
  function kural() {
    const d = V.decider;
    if (!V.sel) return `<p class="y2 flbs1">${T(V.item ? "Değiştirmek için soldan bir blok seç." : "Kuralı değiştirmek için önce oyunda bir eşya kopyala.")}</p>`;
    const b = [d, ...V.chain, ...V.maybe, ...V.next].find((x) => x && x.line === V.sel.line);
    return `<div class="baslik"><h2>${T(V.sel.decider ? "Karar veren blok" : "Seçili blok")}</h2><span class="y2 num">${satirNo(V.sel)}${b && tierName(b) ? `, ${esc(tierName(b))}` : ""}</span>${!V.sel.decider && d ? `<button class="lk" data-fsel="${d.line}">${T("Karar veren bloğa dön")}</button>` : ""}</div>${editor()}
      ${d ? `<button class="dg flay" data-frule>${I("add-line", 18)}${T("Bu eşya için ayrı kural ekle")}</button><p class="y2">${T("Bu eşyanın taban tipi için, karar veren bloğun hemen üstüne aynı görünümde yeni bir blok ekler; sonra onu ayrıca düzenleyebilirsin.")}</p>` : ""}
      ${b?.src?.length ? `<button class="dg yalin flay" data-fsrc aria-expanded="${showSrc}">${T("Bloğun satırları")} <span class="num">${b.src.length}</span>${I(showSrc ? "arrow-up-s-line" : "arrow-down-s-line", 18)}</button>${showSrc ? `<pre class="flsrc">${b.src.map((l) => `<span>${l.n}</span>${esc(l.s)}`).join("\n")}</pre>` : ""}` : ""}`;
  }
  function denetim() {
    const bas = `<div class="baslik"><h2>${T("Fiyat denetimi")}</h2></div><p class="y2">${T("Filtrenin kademelerindeki currency ve diğer takas eşyalarını bugünkü poe.ninja fiyatlarıyla karşılaştırır; fiyatı kademesine uymayanları başka kademeye taşımayı önerir. Unique'ler denetlenmez.")}</p>
      <div class="sat"><button class="dg${A?.list.length ? "" : " ana"}" data-faudit${aBusy ? ' disabled aria-busy="true"' : ""}>${I("refresh-line", 18)}${aBusy ? T("Denetleniyor…") : T(A ? "Yeniden denetle" : "Denetle")}</button>${A && !aBusy ? `<span class="y2 num">${T("{p}/{n} eşyanın fiyatı bulundu, {g} kademe grubu.", { p: A.priced, n: A.names, g: A.groups })}</span>` : ""}</div>${aBusy ? `<div class="gs gzr" style="margin-top:16px"><i></i></div>` : ""}`;
    if (!A || aBusy) return bas;
    if (!A.list.length) return `${bas}<p class="flok">${I("checkbox-circle-fill", 20)}${T("Kademeler fiyatlarla uyumlu: önerilecek bir taşıma yok.")}</p>`;
    return `${bas}<ul class="flau">${A.list.map((s) => { const on = aSel.has(s.id); return `<li><button role="checkbox" aria-checked="${on}" data-faid="${esc(s.id)}"><span class="tk">${I("check-line", 14)}</span><span><b>${esc(s.name)}</b><span class="y2 num">${curText(esc(s.price))}, ${esc(s.type)}, ${T("kademe ortası {m}", { m: curText(esc(s.toMed)) })}</span></span><span class="flto num">${esc(s.from.toUpperCase())}${I("arrow-right-line", 16)}<b>${esc(s.to.toUpperCase())}</b><i class="yn1 ${s.up ? "u" : "a"}">${I(s.up ? "arrow-up-line" : "arrow-down-line", 16)}</i></span></button></li>`; }).join("")}</ul>
      <div class="sat"><button class="dg ana" data-fapply${aSel.size ? "" : " disabled"}>${T("Seçilenleri uygula ({n})", { n: aSel.size })}</button><button class="dg" data-fapplyall>${T("Tümünü uygula")}</button></div>`;
  }
  const kayitlar = () => `<div class="baslik"><h2>${T("Kayıt noktaları")}</h2></div><p class="y2">${T("Her kayıttan önce dosyanın bir kopyası alınır.")}</p>${!cps ? `<p class="y2 flbs1">${T("Yükleniyor…")}</p>` : cps.length ? `<ul class="flkn">${cps.map((c) => `<li><span><b class="num">${esc(new Date(c.at).toLocaleString(S.state.lang === "en" ? "en-GB" : "tr-TR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }))}</b><span class="y2 num">${T({ save: "kayıt", audit: "fiyat denetimi", restore: "geri yükleme öncesi" }[c.why] ?? c.why)}, ${Math.round(c.size / 1024)} KB</span></span><button class="dg" data-frestore="${esc(c.id)}">${T("Geri yükle")}</button></li>`).join("")}</ul>` : `<p class="y2 flbs1">${T("Henüz kayıt noktası yok.")}</p>`}`;
  const kisayol = () => `<h3>${T("Kısayol")}</h3><p class="y2">${T("Son kopyaladığın eşya için bu sayfayı açar.")}</p><div class="sat"><kbd>${capture ? T("Yeni kısayola bas… (Esc: vazgeç)") : esc(keyName(V.key))}</kbd><button class="dg" data-fkey>${T("Değiştir")}</button><button class="dg yalin" data-fkeydef>${T("Varsayılana dön")}</button></div>`;
  const dosya = () => `<div class="baslik"><h2>${T("Dosya")}</h2><span class="y2 num">${V.blocks.toLocaleString()} ${T("blok")}, ${V.lines.toLocaleString()} ${T("satır")}</span></div><p class="flyol">${esc(V.dir)}</p><div class="sat"><button class="dg" data-fdir>${T("Klasör seç")}</button><button class="dg yalin" data-fdirdef>${T("Varsayılan klasör")}</button></div>
      ${V.warnings?.length ? `<h3 class="flu">${I("alert-fill", 20)}${T("Tanınmayan satırlar")}</h3><p class="y2">${T("Bu satırları oyun da reddedebilir.")}</p><ul class="fluy num">${V.warnings.map((w) => `<li><b>${w.line}</b>${esc(w.msg)}</li>`).join("")}</ul>` : ""}${kisayol()}`;
  const yok = () => `<div class="flyok kyd"><h2>${T("Henüz filtre dosyan yok")}</h2><ol class="uca"><li><span class="dv">1</span><p><b>${T("Bir filtre indir.")}</b><br><span class="y2">${T("NeverSink'in filtresi ya da FilterBlade'den kendi ayarların.")}</span></p></li><li><span class="dv">2</span><p><b>${T("Klasöre koy.")}</b><br><span class="y2">${T("Sitede takip ettiğin çevrimiçi filtreler burada görünmez; düzenlemek için dosya olarak indir.")}</span></p></li><li><span class="dv">3</span><p><b>${T("Oyunda seç.")}</b><br><span class="y2">${T("Seçenekler, Oyun, Eşya filtresi.")}</span></p></li></ol><p class="y2 flbk">${T("Bu klasörde .filter dosyası yok:")}</p><p class="flyol">${esc(V.dir)}</p><div class="sat"><button class="dg buyuk ana" data-fdir>${T("Klasör seç")}</button><button class="dg yalin" data-fdirdef>${T("Varsayılan klasör")}</button></div>${kisayol()}</div>`;
  const kayitCubugu = () => `<footer class="flks"><div class="sat"><button class="dg buyuk ana" data-fsave${V.dirty ? "" : " disabled"}>${T("Kaydet")}</button>${V.dirty ? `<button class="dg yalin" data-fdiscard>${T("Vazgeç")}</button><span class="flde">${I("alert-fill", 18)}${T("Kaydedilmemiş değişiklik var")}</span>` : `<button class="dg yalin" data-fcopy>${I("file-copy-line", 18)}${T("Yenileme komutunu kopyala")}</button>`}</div><p class="y2">${V.dirty ? T("Kaydetmeden önce dosyanın bir kopyası alınır.") : T("Kaydettikten sonra oyunda sohbete {c} yapıştır ya da Seçenekler, Oyun, Eşya filtresi'nde filtreyi yeniden seç. Overlay oyuna hiçbir şey yazmaz.", { c: `<code>${RELOAD}</code>` })}</p></footer>`;

  function view() {
    LISTE.odak();
    const bas = (ek = "") => `<div class="ygb"><h1>${T("Loot filtresi")}</h1><span class="bos"></span>${ek}</div>`;
    if (!V) return `<div class="dolu">${bas()}<div class="ygg fltek"><div class="flyok" role="status"><p class="t18">${T("Yükleniyor…")}</p><div class="gs gzr"><i></i></div></div></div></div>`;
    if (V.empty) return `<div class="dolu">${bas()}<div class="ygg fltek">${yok()}</div></div>`;
    const SEK = [["kural", T("Kural")], ["fiyat", T("Fiyat denetimi")], ["kayit", `${T("Kayıtlar")}${V.checkpoints ? ` ${V.checkpoints}` : ""}`], ["dosya", T("Dosya")]];
    return `<div class="dolu">${bas(`${V.files.length ? LISTE.kutu("flt:dosya", V.files.map((f, i) => [f.name, f.name.replace(/\.(ruthless)?filter$/i, ""), "", i === 0 ? T("en yeni") : ""]), V.file, (v) => run(() => call("filter:pick", v).then(() => { A = null; aSel.clear(); cps = null; if (sekme === "kayit") return cpAl(); })), { ad: T("Filtre"), cls: "sagda" }) : ""}`)}
      <div class="ygg flg"><section class="onz kyd keep-scroll" id="flsol">${sol()}</section><section class="blk"><div class="flsk"><span class="sec" role="tablist">${SEK.map(([k, t]) => `<button role="tab" data-fsek="${k}" aria-selected="${sekme === k}" aria-pressed="${sekme === k}">${t}</button>`).join("")}</span></div><div class="flic kyd keep-scroll" id="flsag">${{ kural, fiyat: denetim, kayit: kayitlar, dosya }[sekme]()}</div>${kayitCubugu()}</section></div></div>`;
  }
  const cpAl = async () => { cps = await sky.call("filter:checkpoints"); };

  FEATURES.filter = {
    nav: { icon: "🔦", label: "Loot filtresi", title: "Kopyaladığın eşyayı hangi filtre kuralının gösterdiğini gör ve oradan değiştir" }, noBuild: true, alem: true,
    onOpen: load,
    view,
    async onClick(el) {
      if (!el.closest?.(".view") || !V || busyAll) return false;
      const ds = el.dataset ?? {}, var_ = (k) => ds[k] !== undefined;
      if (ds.fsek) { sekme = ds.fsek; const x = $("#flsag"); if (x) x.scrollTop = 0; render(); if (sekme === "kayit" && !cps) return run(cpAl); return true; }
      if (var_("fdir")) return run(() => call("filter:dir"));
      if (var_("fdirdef")) return run(() => call("filter:dir", true));
      if (ds.farea) return run(() => call("filter:area", ds.farea === "auto" ? null : Number(ds.farea)));
      if (var_("fsel")) { pal = null; sekme = "kural"; return run(() => call("filter:select", Number(ds.fsel))); }
      if (var_("fsave")) return run(async () => { const r = await call("filter:save"); if (r && !r.error) { flash(T("Kaydedildi. Oyunda görmek için filtreyi yeniden yükle.")); cps = null; if (sekme === "kayit") await cpAl(); } });
      if (var_("fdiscard")) return run(() => call("filter:discard"));
      if (var_("fcopy")) { await sky.call("copy", RELOAD); flash(T("Kopyalandı: oyunda Enter'a bas, Ctrl+V, Enter.")); return true; }
      if (ds.frestore) return run(async () => { const r = await call("filter:restore", ds.frestore); if (r && !r.error) flash(T("Geri yüklendi (şimdiki hâli de kayıt noktası oldu).")); await cpAl(); });
      if (var_("faudit")) { aBusy = true; render(); const r = await sky.call("filter:audit"); aBusy = false; if (r?.error) flash(r.error); else if (r) { A = r; aSel = new Set(); } render(); return true; }
      if (ds.faid) { aSel.has(ds.faid) ? aSel.delete(ds.faid) : aSel.add(ds.faid); render(); return true; }
      if (var_("fapply") || var_("fapplyall")) {
        const ids = var_("fapplyall") ? A.list.map((s) => s.id) : [...aSel];
        return run(async () => { const r = await call("filter:apply", ids); if (r && !r.error) { flash(T("{n} taşıma uygulandı ve kaydedildi (kayıt noktası alındı).", { n: ids.length })); A.list = A.list.filter((s) => !ids.includes(s.id)); aSel.clear(); cps = null; } });
      }
      if (var_("fkey")) { capture = true; render(); return true; }
      if (var_("fkeydef")) return run(async () => { const r = await sky.call("filter:key", null); V.key = r.key; });
      if (var_("frule")) return run(() => call("filter:edit", { op: "rule", line: V.decider.line }));
      if (var_("fsrc")) { showSrc = !showSrc; render(); return true; }
      if (!V.sel) return false;
      const a = V.sel.acts, renk = (key, v) => act(key, v ? [...v.split(" "), a[key]?.[3] ?? (key === "SetBackgroundColor" ? "240" : "255")] : null);
      if (ds.fkind) return run(() => edit({ op: "kind", kind: ds.fkind }));
      if (ds.fpal) { pal = pal === ds.fpal ? null : ds.fpal; render(); return true; }
      if (ds.fcol) return run(() => renk(ds.fcol, ds.v));
      if (ds.fhaz) return run(async () => { const h = HAZIR[ds.fhaz]; for (const [i, k] of ["SetTextColor", "SetBackgroundColor", "SetBorderColor"].entries()) await renk(k, h[i]); });
      if (ds.ffs) return run(() => act("SetFontSize", [Math.max(1, Math.min(45, Number(ds.ffs)))]));
      if (var_("fsnd")) return run(() => act("PlayAlertSound", a.PlayAlertSound && a.PlayAlertSound[0] !== "None" ? null : ["1", "300"]));
      if (ds.fsvol) return run(() => act("PlayAlertSound", [a.PlayAlertSound?.[0] ?? "1", ds.fsvol]));
      if (var_("ftemp")) return run(() => act("PlayEffect", [a.PlayEffect[0], ...(a.PlayEffect[1] === "Temp" ? [] : ["Temp"])]));
      return false;
    },
  };
  // Hex colour typed into the palette.
  document.addEventListener("change", async (e) => {
    if (e.target.id !== "fhex" || !V?.sel) return;
    const m = e.target.value.trim().match(/^#?([0-9a-f]{6})$/i);
    if (!m) return;
    const key = e.target.dataset.key, n = parseInt(m[1], 16);
    const alpha = V.sel.acts[key]?.[3] ?? (key === "SetBackgroundColor" ? "240" : "255");
    await act(key, [(n >> 16) & 255, (n >> 8) & 255, n & 255, alpha]);
  });
  // Hotkey capture: the next key with a modifier becomes the hotkey.
  document.addEventListener("keydown", async (e) => {
    if (!capture) return;
    e.preventDefault();
    if (e.key === "Escape") { capture = false; return render(); }
    if (["Control", "Alt", "Shift", "Meta"].includes(e.key)) return;
    const mods = [e.ctrlKey && "Control", e.altKey && "Alt", e.shiftKey && "Shift"].filter(Boolean);
    if (!mods.length && !/^F\d+$/.test(e.key)) return;
    const k = e.code.startsWith("Key") ? e.code.slice(3) : e.code.startsWith("Digit") ? e.code.slice(5) : e.key === " " ? "Space" : e.key;
    capture = false;
    const r = await sky.call("filter:key", [...mods, k].join("+"));
    V.key = r.key;
    flash(r.ok ? T("Kısayol kaydedildi: {k}", { k: keyName(r.key) }) : T("Bu kısayol kullanılamadı; varsayılana dönüldü."));
    render();
  });
  // A new Ctrl+C while the tab is open: match the new item (back on its deciding block).
  const onTab = () => typeof tab !== "undefined" && tab === "filter";
  sky.on("judged", () => { if (onTab() && V) { pal = null; call("filter:select", null).then(render); } });
  sky.on("filter:item", () => { pal = null; call("filter:select", null).then(render); });
})();
