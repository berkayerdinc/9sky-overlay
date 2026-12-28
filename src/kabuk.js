// Shared by every panel file; here because this one loads first (a resize during start needs it already).
const $ = (s) => document.querySelector(s);
// The panel's shell in the Alem look: title bar, the big menu, the character menu, the folded strip, notices, tooltips
// and the scroll thumb. ui.js owns the data and the clicks (ids and data-* below are the ones it listens to).
const DISCORD = "https://discord.gg/juEWx3DKsn", KAHVE = "https://buymeacoffee.com/berkayerdinc";
const GRUP = [["Rehber", ["roadmap", "guide", "build", "route"]], ["Ticaret", ["market", "trades", "economy", "flipping"]], ["Crafting", ["crafting", "instilling", "runes", "wells"]], ["Araçlar", ["items", "iteminfo", "sessions", "speedrun", "wheel", "shortcuts"]], ["Uygulama", ["set", "updates", "feedback", "security"]]];
// Pages inside ui.js: [menu name, icon, what it is for]. Feature pages bring their own name; their icon is here.
const SAYFA = {
  roadmap: ["Yol Haritası", "compass-3-line", "Neredeyim, ne takmalıyım, ne almalıyım"], guide: ["Ana Hikâye", "book-open-line", "Bulunduğun bölgenin rehberi"], build: ["Build", "vip-diamond-line", "Gem kurulumları ve pasif ağaç"], route: ["Rota", "route-line", "Act rotası ve görevler"],
  market: ["Market", "shopping-cart-line", "Trade'de ara, Hideout'a git"], trades: ["Ticaret", "exchange-line", "Ticaret geçmişi: kazanç, harcama, kâr"], items: ["Eşya", "t-shirt-line", "Eşya değerlendirme ve takılı eşyalar"],
  set: ["Ayarlar", "settings-3-line", "Build seçimi ve ayarlar"], updates: ["Güncellemeler", "refresh-line", "Sürüm ve yenilikler"], feedback: ["Geri bildirim", "mail-send-line", "Hata bildir, öneri gönder"], security: ["Güvenlik", "shield-check-line", "Hesabın ve verilerin nasıl korunuyor"],
};
const OZ_IKON = { economy: "line-chart-line", flipping: "hand-coin-line", crafting: "hammer-line", instilling: "drop-line", runes: "asterisk", wells: "water-flash-line", iteminfo: "information-line", sessions: "history-line", speedrun: "timer-flash-line", wheel: "focus-3-line", shortcuts: "keyboard-line", art: "brush-line", cheatsheet: "sticky-note-line", filter: "filter-3-line", macros: "message-3-line", regex: "code-s-slash-line" };
const sayfaAd = (t) => (t === "pick" ? T("Build seç") : T(SAYFA[t]?.[0] ?? FEATURES[t]?.nav?.label ?? t));
const sayfaIkon = (t) => SAYFA[t]?.[1] ?? OZ_IKON[t] ?? "node-tree";
/** The menu's groups with the pages that exist; a feature no group names goes to Araçlar. */
function gruplar() {
  const adli = new Set(GRUP.flatMap(([, l]) => l)), var_ = (t) => SAYFA[t] || FEATURES[t]?.nav, rest = Object.keys(FEATURES).filter((t) => FEATURES[t].nav && !SAYFA[t] && !adli.has(t));
  return GRUP.map(([g, l]) => [g, [...l, ...(g === "Araçlar" ? rest : [])].filter(var_)]);
}
/** Every page of the menu, for the quick menu: tab id, translated name, Remix icon. */
window.SAYFALAR = () => gruplar().flatMap(([, l]) => l.map((t) => ({ t, label: sayfaAd(t), icon: sayfaIkon(t) })));

/* ---------- names, worlds, pictures ---------- */
const kimlik = (x) => String(x ?? "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-");
/** The world to paint, as main.js alem() says: the app's own tone until a build is picked, then the build's colours. */
const dunya = () => { const a = S.alem ?? (S.build ? { id: [S.build.ascendancy, S.build.class].map(kimlik).find((k) => ALEMLER[k]), renk: "alem" } : { id: "baslangic", renk: "orijinal" }); return { ...a, id: ALEMLER[a.id] ? a.id : "baslangic" }; };
/** Characters and classes on a door show their own colours, unless the player keeps one tone for everything. */
const kapiRenk = () => (TONLAR[S.state.renk] ? S.state.renk : "alem");
const portre = (id, c = "yuz") => (id && id !== "baslangic" && ALEMLER[id] ? `<img class="${c}" src="${alemResim(id, "-k", kapiRenk())}" alt="">` : `<span class="${c} bosy">${I("user-line", c === "yuz" ? 18 : 24)}</span>`);
let dunyaSon = "";
function boya() {
  const a = dunya(), k = `${a.id}|${a.renk}`;
  if (k === dunyaSon) return;
  dunyaSon = k; alemKur(a);
  const t = $("#tablo"), eski = t.querySelector("img.on"), r = alemResim();
  if (!r) { eski?.classList.remove("on"); setTimeout(() => eski?.remove(), 600); return; }
  t.querySelectorAll("img:not(.on)").forEach((x) => x.remove()); const y = new Image(); y.alt = ""; y.src = r; t.append(y);
  y.decode().catch(() => {}).then(() => { if (!y.isConnected) return; y.classList.add("on"); eski?.classList.remove("on"); setTimeout(() => eski?.remove(), 600); });
}
/* A picture that can't load (offline, no art) gives its place to an icon: data-ys names it. */
document.addEventListener("error", (e) => { const i = e.target; if (i?.tagName !== "IMG" || !i.dataset.ys) return; const s = document.createElement("span"); s.className = "gyok"; s.style.cssText = `width:${i.width || 40}px;height:${i.height || 40}px`; s.innerHTML = I(i.dataset.ys, Math.round((i.width || 40) * 0.55)); i.replaceWith(s); }, true);

const yuzde = (n) => (S.state.lang === "en" ? `${n}%` : `%${n}`);

/* ---------- title bar ---------- */
const DUGME = () => {
  const st = S.state, b = (id, ik, ad, alt = "", on = null) => `<button class="yv" data-id="${id}" aria-label="${T(ad)}" data-ip="${esc(T(ad))}${alt ? `|${esc(T(alt))}` : ""}"${on == null ? "" : ` aria-pressed="${on}"`}>${I(ik, 18)}</button>`;
  return { ct: b("ct", "cursor-line", "Fareyi oyuna geçir", "Ctrl+Alt+T", !!st.clickThrough), sab: b("pinwin", "pushpin-line", "Sol üst köşeye sabitle", st.pinnedWin !== false ? "Sabit: yerinden kaymaz" : "Serbest: başlıktan sürükle", st.pinnedWin !== false), dar: b("fold", "contract-up-down-line", "Daralt", "Yalnızca sıradaki iş kalır"), gen: b("fold", "expand-up-down-line", "Genişlet"), min: b("min", "subtract-line", "Görev çubuğuna küçült"), x: b("x", "close-line", "Kapat"), dsc: `<button class="yv" data-open="${DISCORD}" data-dsc aria-label="9SKY Discord" data-ip="9SKY Discord|${esc(T("Soru, öneri ve duyurular"))}">${I("discord-fill", 18)}</button>` };
};
/** The update button that stays in the bar after its notice is closed. */
const gncDugme = () => { const u = INFO?.update ?? {}; return u.state === "ready" ? `<button class="gnp" data-id="updinstall">${I("download-line", 16)}${T("Güncelle")}</button>` : u.state === "available" ? `<button class="gnp" data-id="upddl">${I("download-line", 16)}${T("Güncelle")}</button>` : u.state === "downloading" ? `<span class="gnp num">${I("download-line", 16)}${yuzde(u.percent ?? 0)}</span>` : ""; };
const yaz = (el, html) => { if (el && el._h !== html) { el._h = html; el.innerHTML = html; return true; } return false; };
function ustCiz() {
  const st = S.state, d = DUGME(), akt = gruplar().findIndex(([, l]) => l.includes(tab === "pick" ? "build" : tab)), ac = $("#ust [aria-expanded=true]")?.dataset, w = S.build ? dunya().id : kimlik(st.cls);
  const sinif = st.cls || (S.build ? S.build.ascendancy || S.build.class : "");
  const html = `<span class="logo">9SKY</span>${gruplar().map(([g], i) => `<button class="gr${i === akt ? " on" : ""}" data-gr="${i}" aria-haspopup="true" aria-expanded="false">${i === akt ? esc(sayfaAd(tab)) : T(g)}${i === akt ? I("arrow-down-s-line", 18) : ""}</button>`).join("")}<span class="bos"></span>${haberKapali ? gncDugme() : ""}<button class="kr" id="charbtn" aria-haspopup="true" aria-expanded="false" title="${T("Karakteri değiştir")}">${portre(w)}<b>${esc(st.char ?? T("Yeni karakter"))}</b>${sinif ? `<span class="snad">${esc(sinif)}</span>` : ""}<span class="num">${T("Sv {l}", { l: st.level })}</span></button>${d.dsc}${d.ct}${d.sab}${d.dar}${d.min}${d.x}`;
  if (yaz($("#ust"), html) && ac) { const x = ac.gr != null ? $(`#ust [data-gr="${ac.gr}"]`) : $("#charbtn"); x?.setAttribute("aria-expanded", "true"); }
}

/* ---------- menus ---------- */
function menuCiz() {
  const akt = tab === "pick" ? "build" : tab;
  yaz($("#nav"), `${gruplar().map(([g, l]) => `<section><h3>${T(g)}</h3>${l.map((t) => { const ip = SAYFA[t]?.[2] ?? FEATURES[t]?.nav?.title; return `<button data-t="${t}" class="${t === akt ? "on" : ""}"${t === akt ? ' aria-current="page"' : ""}${ip ? ` data-ip="${esc(sayfaAd(t))}|${esc(T(ip))}"` : ""}>${I(sayfaIkon(t))}<span>${esc(sayfaAd(t))}</span></button>`; }).join("")}</section>`).join("")}<button class="dsc" data-open="${DISCORD}">${I("discord-fill", 30)}<span><b>9SKY Discord</b><span>${T("Takıldığın yeri sor, önerini yaz, güncellemeleri ilk sen duy")}</span></span><i>${T("Katıl")}${I("external-link-line", 16)}</i></button><button class="dst" data-open="${KAHVE}">${I("heart-3-line", 22)}<b>${T("Destek ol")}</b></button>`);
}
const menuKapat = (odak) => { const o = $("#ust [aria-expanded=true]"); $("#nav").hidden = $("#charmenu").hidden = true; o?.setAttribute("aria-expanded", "false"); if (odak) o?.focus(); };
function menuAc(dugme, klavye) {
  const acik = dugme.getAttribute("aria-expanded") === "true"; menuKapat(); if (acik) return;
  menuCiz(); $("#nav").hidden = false; dugme.setAttribute("aria-expanded", "true");
  if (klavye) $("#nav").querySelectorAll("section")[dugme.dataset.gr]?.querySelector("button")?.focus();
}
/** The characters seen in the game log, the level (the log's, or set by hand) and "new character". */
async function charMenu(odakSv) {
  const m = $("#charmenu"), btn = $("#charbtn");
  if (!m.hidden && !odakSv) return menuKapat();
  menuKapat(); const list = (await sky.call("chars")) ?? [];
  m.innerHTML = `<h3>${T("Hangi karakterle oynuyorsun?")}</h3>${list.map((c) => { const asc = [c.cls, c.asc].map(kimlik).find((k) => ALEMLER[k]); return `<button data-char="${esc(c.name)}" aria-pressed="${!!c.current}">${portre(c.current && S.build ? dunya().id : asc)}<span><b>${esc(c.name)}</b><span class="num">${[c.cls ? esc(c.cls) : "", c.level ? T("Sv {l}", { l: c.level }) : "", c.build ? esc(c.build) : ""].filter(Boolean).join(" · ")}</span></span></button>`; }).join("")}<button data-char=""><span class="yuz bosy">${I("add-line")}</span><span><b>${T("Yeni karakter")}</b><span>${T("build'ini sonra seçersin")}</span></span></button>
    <div class="svk"><label for="lvl"><b>${T("Seviyen")}</b><span>${T("Oyundan gelir, elle de yazabilirsin")}</span></label><button class="yv" data-sv="-1" aria-label="${T("Seviyeyi azalt")}">${I("subtract-line", 18)}</button><input id="lvl" class="num" inputmode="numeric" maxlength="3" value="${S.state.level}"><button class="yv" data-sv="1" aria-label="${T("Seviyeyi artır")}">${I("add-line", 18)}</button></div>
    <details class="nasil"><summary>${I("question-line", 18)}${T("Karakterin nasıl tanınır?")}${I("arrow-down-s-line", 18)}</summary><p>${T("Karakterin nasıl tanınır: oyun, pasif puan verdiğinde bunu yalnızca senin kayıt dosyana yazar. Verdiğin bir puan, yalnızca son 2 dakika içinde tek başına seviye atlamış karaktere sayılır. 2 dakika içinde iki karakter birden seviye atlarsa (partide birlikte seviye atlarken) o puan kimseye sayılmaz. Bir karakter ancak verdiğin puanlar düzenli olarak onun seviye atlamalarının ardından geliyorsa senin sayılır; partideki arkadaşın hiçbir zaman buraya girmez. Liste her açılışta kayıt dosyasının tamamından yeniden hesaplanır.")}</p></details>`;
  m.hidden = false; btn.setAttribute("aria-expanded", "true"); if (odakSv) { $("#lvl").focus(); $("#lvl").select(); }
}

/* ---------- notices ---------- */
let haberKapali = "", sinirSn = 0, sinirT = null, sinirBiz = false; // haberKapali: the update state whose notice the player closed
/** Update states and the trade site's request limit share one bar under the road; it never covers the task. */
function haberCiz() {
  const u = INFO?.update ?? {}, v = esc(u.version ?? ""), k = `${u.state}|${u.version}`, kpt = `<button class="yv" data-id="haberx" aria-label="${T("Kapat")}">${I("close-line", 18)}</button>`;
  if (haberKapali && haberKapali !== k) haberKapali = "";
  const cz = (o) => `<span class="cz"><i style="width:${o}%"></i></span>`;
  let c = "", h = "";
  if (sinirSn > 0) h = `<b class="dv num">${sinirSn}</b><span class="y2">${T(sinirBiz ? "sn sonra tekrar ara. Resmi trade sitesi 10 dakika engellemesin diye kısa bir ara." : "sn sonra tekrar ara. Resmi trade sitesi aramalarını geçici olarak engelledi.")}</span><span class="bos"></span><button class="yv" data-id="sinirx" aria-label="${T("Kapat")}">${I("close-line", 18)}</button>${cz(Math.min(100, sinirSn / 60 * 100))}`;
  else if (haberKapali) h = "";
  else if (u.state === "downloading") { c = "gnc"; h = `<b class="dv num">${yuzde(u.percent ?? 0)}</b><span class="y2">${T("{v} iniyor. Oynamaya devam edebilirsin.", { v })}</span><span class="bos"></span>${kpt}${cz(u.percent ?? 0)}`; }
  else if (u.state === "ready") { c = "gnc"; h = `<b>${T("{v} hazır", { v })}</b><span class="y2">${T("Ayarların ve build'lerin korunur.")}</span><span class="bos"></span><button class="dg ana" data-id="updinstall">${T("Şimdi kur ve yeniden başlat")}</button><button class="dg yalin" data-id="haberx">${T("Daha sonra")}</button>`; }
  else if (u.state === "available") { c = "gnc"; h = `<b>${T("{v} çıktı", { v })}</b><span class="y2">${T("Arka planda iner, oyunun bölünmez.")}</span><span class="bos"></span><button class="dg ana" data-id="upddl">${T("İndir")}</button>${kpt}`; }
  else if (u.state === "error" && u.version) h = `<span class="hik">${I("spam-fill", 22)}</span><b>${T("{v} indirilemedi", { v })}</b><span class="bos"></span><button class="dg ana" data-id="updcheck">${T("Tekrar dene")}</button><button class="dg yalin" data-id="updsite">${T("Siteden indir")}${I("external-link-line", 18)}</button>${kpt}`;
  const e = $("#updbar"); e.hidden = !h; e.className = `haber ${c}`; yaz(e, h);
}
function sinirBasla(n) { sinirSn = n; clearInterval(sinirT); sinirT = setInterval(() => { sinirSn = Math.max(0, sinirSn - 1); if (!sinirSn) clearInterval(sinirT); haberCiz(); }, 1000); haberCiz(); }
function flash(text) {
  // "58 sn sonra tekrar dene": the limit gets the counting bar, everything else a short note.
  const m = String(text ?? "").match(/(\d+)\s*(sn|s|sec)\b/i);
  if (m && /resmi trade sitesi|official trade site/i.test(text)) { sinirBiz = /kısa bir ara|short pause/i.test(text); return sinirBasla(Number(m[1])); }
  if (S?.state?.collapsed) { seritNot = String(text ?? ""); seritCiz(); clearTimeout(flash.t); flash.t = setTimeout(() => { seritNot = ""; seritCiz(); }, 4500); return; }
  const f = $("#flash"); f.innerHTML = `<span>${esc(text)}</span>`; f.hidden = false; clearTimeout(flash.t); flash.t = setTimeout(() => (f.hidden = true), 4500);
}
/** After a login the overlay isn't sure of: which character is it? */
function soruCiz() {
  const ask = S.state.charAsk, e = $("#charask"), ch = S.state.chars ?? {};
  e.hidden = !ask || !!S.state.collapsed;
  if (!ask) return yaz(e, "");
  const cok = ask.options.length > 3, d = (n) => { const id = [ch[n]?.cls].map(kimlik).find((k) => ALEMLER[k]) ?? "baslangic"; return cok ? `<button class="sor" data-char="${esc(n)}">${portre(id)}<b>${esc(n)}</b><span class="y2 num">${[esc(ch[n]?.cls ?? ""), ch[n]?.level ? T("Sv {l}", { l: ch[n].level }) : ""].filter(Boolean).join(" · ")}</span></button>` : `<button class="kpi" style="${Object.entries(alemPalet(id, kapiRenk())).map(([k, v]) => `--${k}:${v}`).join(";")}" data-char="${esc(n)}">${id === "baslangic" ? "" : `<img src="${alemResim(id, "", kapiRenk())}" alt="">`}<span><b>${esc(n)}</b><em class="num">${[esc(ch[n]?.cls ?? ""), ch[n]?.level ? T("Sv {l}", { l: ch[n].level }) : ""].filter(Boolean).join(" · ")}</em></span></button>`; };
  if (yaz(e, `<section class="kutu" role="dialog" aria-modal="true" aria-label="${T("Hangi karakterle girdin?")}"><button class="yv kpx" id="charaskx" aria-label="${T("Kapat")}">${I("close-line", 20)}</button><h2>${T("Hangi karakterle girdin?")}</h2><div class="${cok ? "sorl" : "iki"}">${ask.options.map(d).join("")}</div><div class="sat"><button class="dg yalin" data-char="">${I("add-line", 18)}${T("Yeni karakter")}</button></div></section>`) && !e.hidden) e.querySelector("[data-char]")?.focus({ focusVisible: false });
}

/* ---------- folded strip ---------- */
const SERIT_H = 60;
let seritNot = ""; // a short note takes the strip's line for a moment
function seritCiz() {
  const st = S.state, d = DUGME(), e = $("#serit"); e.hidden = !st.collapsed; if (!st.collapsed) return;
  const u = INFO?.update ?? {}, r = alemResim(), is = st.charAsk ? null : seritIs();
  const orta = seritNot ? `<b class="uz1">${esc(seritNot)}</b><span class="bos"></span>` : st.charAsk ? `<b>${T("Hangi karakterle girdin?")}</b><span class="bos"></span>${st.charAsk.options.slice(0, 3).map((n) => `<button class="dg" data-char="${esc(n)}">${esc(n)}</button>`).join("")}<button class="yv" id="charaskx" aria-label="${T("Kapat")}">${I("close-line", 18)}</button>`
    : st.clickThrough ? `<b>${T("Fare oyunda")}</b><span class="y2">${T("Panele tıklamak için")}</span><kbd>Ctrl+Alt+T</kbd><span class="bos"></span>`
    : u.state === "ready" && !haberKapali ? `<b>${T("{v} hazır", { v: esc(u.version ?? "") })}</b><span class="y2">${T("Ayarların ve build'lerin korunur.")}</span><span class="bos"></span><button class="dg ana" data-id="updinstall">${T("Güncelle")}</button>`
    : `<b>${is.ad}</b>${is.ek}<span class="bos"></span>${is.dg}`;
  const gn = !seritNot && !st.charAsk && !st.clickThrough && u.state === "ready" && !haberKapali;
  yaz(e, `<div class="srt${gn ? " gnc" : ""}">${r ? `<img class="rs" src="${r}" alt="">` : ""}<span class="n" title="${esc([st.char, st.areaName ? T(st.areaName) : "", S.build?.name].filter(Boolean).join(" · "))}">${st.level}</span>${orta}${d.dsc}${d.ct}${d.sab}${d.gen}${d.min}${d.x}<span class="cz"><i style="width:${seritOran()}%"></i><u style="left:${seritOran()}%"></u></span></div>`);
}

function kabukCiz() { boya(); ustCiz(); if (!$("#nav").hidden) menuCiz(); haberCiz(); soruCiz(); seritCiz(); document.body.classList.toggle("folded", !!S.state.collapsed); }

/* ---------- the other pages: a plain sheet under a low band. Earlier markup lives in .eski (ui.css); a page drawn with
   the Alem classes says so with FEATURES.<tab>.alem = true and is left alone. ---------- */
function sayfaKabi(t, ic) {
  const st = S.state, nerede = [st.areaName ? T(st.areaName) : "", S.area?.act ? (S.area.act >= 7 ? "Endgame" : `Act ${S.area.act}`) : "", S.build?.name].filter(Boolean).map(esc).join(" · ");
  return `<div class="yg sayfa"><div class="ygb"><h1>${esc(sayfaAd(t))}</h1><span class="bos"></span>${nerede ? `<p class="y2 num">${nerede}</p>` : ""}</div><div class="syg kyd" id="syg"><div class="view${FEATURES[t]?.alem || t === "wheel" ? "" : " eski"}">${ic}</div></div></div>`;
}
/** Behind a page the painting is a narrow window at the right of the band, never behind the content. */
function bantTablo() {
  const t = $("#tablo"), w = innerWidth, g = Math.min(420, Math.round(w * 0.36)), b = 760;
  t.style.cssText = `width:${b}px;height:${b}px;transform:translate(${Math.round(w - g * 0.52 - b / 2)}px,${300 - b / 2}px)`;
  $("#golge").style.background = `linear-gradient(to right,var(--gece) ${w - g}px,color-mix(in srgb,var(--gece) 45%,transparent) ${w - g + 170}px,transparent ${w - 60}px),linear-gradient(to bottom,color-mix(in srgb,var(--gece) 86%,transparent) 50px,color-mix(in srgb,var(--gece) 30%,transparent) 130px)`;
}

/* ---------- tooltips ---------- */
(() => {
  const c = document.createElement("div"); c.className = "ipc"; c.setAttribute("role", "tooltip"); c.hidden = true; document.body.append(c);
  const ac = (e) => { const t = e.target.closest?.("[data-ip]"); if (!t || $("body.folded")) return (c.hidden = true); const [a, ...b] = t.dataset.ip.split("|"); c.innerHTML = `<b>${esc(a)}</b>${b.map((x) => `<span>${esc(x)}</span>`).join("")}`; c.hidden = false; const r = t.getBoundingClientRect(), w = c.offsetWidth, h = c.offsetHeight; c.style.left = `${Math.round(Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)))}px`; c.style.top = `${Math.round(r.bottom + 8 + h > innerHeight ? r.top - h - 8 : r.bottom + 8)}px`; };
  addEventListener("mouseover", ac); addEventListener("focusin", (e) => e.target.matches(":focus-visible") && ac(e)); addEventListener("pointerdown", () => (c.hidden = true)); document.addEventListener("mouseleave", () => (c.hidden = true));
})();
addEventListener("keydown", (e) => { if (e.key === "Escape" && S && (!$("#nav").hidden || !$("#charmenu").hidden)) { menuKapat(true); e.stopImmediatePropagation(); } });

/* ---------- scrolling: no system scrollbar; a thin thumb while scrolling or hovering, a soft edge where there is more ---------- */
(() => {
  const KYD = ".kyd", c = document.createElement("div"); c.className = "kyc"; let el = null, tm, sr = null;
  const yer = () => { if (!el?.isConnected) return c.classList.remove("ac"); const r = el.getBoundingClientRect(), h = el.clientHeight, s = el.scrollHeight; if (s <= h + 2) return c.classList.remove("ac"); const b = Math.max(36, (h / s) * (h - 12)), y = (el.scrollTop / (s - h)) * (h - 12 - b); c.style.cssText = `left:${Math.round(r.right - 9)}px;top:${Math.round(r.top + 6 + y)}px;height:${Math.round(b)}px`; c.classList.add("ac"); };
  const sol = () => { clearTimeout(tm); tm = setTimeout(() => sr || c.classList.remove("ac"), 900); }, kenar = (e) => { e.toggleAttribute("data-ustk", e.scrollTop > 2); e.toggleAttribute("data-altk", e.scrollHeight - e.clientHeight - e.scrollTop > 2); }, hepsi = () => document.querySelectorAll(KYD).forEach(kenar);
  const kap = (x) => { for (; x && x !== document.body; x = x.parentElement) if (x.scrollHeight > x.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(x).overflowY)) return x; return null; };
  addEventListener("scroll", (e) => { if (e.target.nodeType !== 1) return; el = e.target; if (el.matches(KYD)) kenar(el); yer(); sol(); }, true);
  addEventListener("pointermove", (e) => { if (sr) { const h = el.clientHeight, b = c.offsetHeight; el.scrollTop = sr.s + ((e.clientY - sr.y) / (h - 12 - b)) * (el.scrollHeight - h); return; } if (e.target === c) return clearTimeout(tm); const x = kap(e.target); if (x) { el = x; yer(); sol(); } });
  c.addEventListener("pointerdown", (e) => { sr = { y: e.clientY, s: el.scrollTop }; c.setPointerCapture(e.pointerId); e.preventDefault(); }); addEventListener("pointerup", () => { if (sr) { sr = null; sol(); } });
  addEventListener("resize", hepsi); document.body.append(c); new MutationObserver(() => requestAnimationFrame(hepsi)).observe(document.body, { childList: true, subtree: true });
})();
