// Market: the official trade site inside the overlay. Listings look like the game's own item window (frames in alem/poe).
// Left: saved searches (favourites) and import from a trade link. Middle: search tabs, the item / base
// search with suggestions, results as item windows or a list (Hideout'a git, whisper, price). Right: Advanced
// Filters, every group the trade site has (drawn from its own filter list) plus stat groups.
// Top: Search · Exchange (currency) · Trade site (the official site in its own window). Ctrl+C → "Markette ara" opens the copied item here
// with all its stats filled in. Data and requests: market/main.mjs → trade.mjs.
(() => {
  const M = (window.MKT = {
    data: null, loading: false, err: null, mode: "search", tabs: [], cur: 0, favs: [], showF: innerWidth >= 900, open: { stats: true, type_filters: true, trade_filters: true },
    ac: null, acList: [], acIdx: 0,
    // Layout choices kept between sessions: favourites rail open, compact cards, filter panel width.
    favOpen: localStorage.getItem("mk-favopen") === "1", compact: localStorage.getItem("mk-compact") === "1", fw: Number(localStorage.getItem("mk-fw")) || (innerWidth < 1100 ? 336 : 384),
    ex: { want: "", have: ["exalted", "divine"], min: "", res: null, busy: false, q: "" },
  });
  const blank = () => ({ status: "securable", stats: [{ type: "and", on: true, rows: [] }], filters: { status_filters: { status: { on: true, option: "securable" } } }, sort: { price: "asc" } });
  const tabObj = () => M.tabs[M.cur];
  const persist = () => sky.call("market:save", { tabs: M.tabs.map((t) => ({ title: t.title, model: t.model })), cur: M.cur, favs: M.favs });
  const newTab = (model, title) => { M.tabs.push({ title: title || model.title || T("Arama"), model, res: null, busy: false, err: null }); M.cur = M.tabs.length - 1; persist(); };
  // Listing mods come as text or, in PoE2's fetch, as { text | description } objects.
  const modText = (m) => (m && typeof m === "object" ? m.text ?? m.description ?? "" : m);
  const plain = (s) => String(modText(s) ?? "").replace(/\[([^\]|]+)\|([^\]]+)\]/g, "$2").replace(/\[([^\]]+)\]/g, "$1");
  const ago = (iso) => { const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000)); return m < 60 ? T("{n} dk", { n: m }) : m < 1440 ? T("{n} sa", { n: Math.round(m / 60) }) : T("{n} g", { n: Math.round(m / 1440) }); };
  const val = (x) => (x == null ? "" : esc(String(x)));

  async function load() {
    if (M.data || M.loading) return;
    M.loading = true; M.err = null; render();
    const d = await sky.call("market:data");
    M.loading = false;
    if (d?.error) { M.err = d.error; return render(); }
    M.data = d;
    M.curImg = new Map(d.static.flatMap((g) => g.entries.map((e) => [e[0], e[2]])));
    M.curName = new Map(d.static.flatMap((g) => g.entries.map((e) => [e[0], e[1]])));
    const st = await sky.call("market:state");
    if (!M.tabs.length && st?.tabs?.length) { M.tabs = st.tabs.map((t) => ({ ...t, res: null, busy: false, err: null })); M.cur = Math.min(st.cur ?? 0, M.tabs.length - 1); }
    M.favs = st?.favs ?? M.favs;
    const lim = await sky.call("market:limits");
    if (lim?.search > Date.now()) showLimit(lim.search);
    if (!M.tabs.length) newTab(blank(), T("Arama"));
    if (M.pending) { const p = M.pending; M.pending = null; openFrom(p); }
    render();
  }
  /*
   * A search shows that it is running (spinner on Search, "Searching… N s" over the old results), ends with
   * "Updated hh:mm:ss · 1.4 s" or the error with a Try again button, and can never hang: the trade request
   * itself times out after 20 s (trade.mjs) and this view gives up after 75 s (the rate-limit queue included).
   * A newer search on the same tab wins over an older one still in flight.
   */
  const WATCHDOG = 75000;
  const withTimeout = (p) => Promise.race([p, new Promise((res) => setTimeout(() => res({ error: T("Yanıt alınamadı: trade sitesi çok uzun süredir cevap vermiyor. Tekrar dene."), timeout: true }), WATCHDOG))]);
  async function run(t = tabObj()) {
    if (!t) return;
    if (locked()) return render();
    if (!t.keep) t.widened = false; // the player's own search: no longer the guide's wider one
    t.keep = false;
    const seq = (t.seq = (t.seq ?? 0) + 1);
    t.busy = true; t.err = null; t.started = Date.now(); render(); tickBusy();
    const r = await withTimeout(sky.call("market:search", t.model));
    if (t.seq !== seq) return;
    t.busy = false;
    if (r?.retryAt) { t.err = null; M.limitOwn = r.own; showLimit(r.retryAt); }
    else if (r?.error) t.err = r.error;
    else if (t.wider?.length && (r.total ?? r.listings?.length ?? 0) < 3) { t.model = t.wider.shift(); t.widened = t.keep = true; return run(t); }
    else { t.wider = null; t.res = r; t.done = { at: Date.now(), ms: Date.now() - t.started }; if (r.value) t.value = { value: r.value, exaltPerDiv: r.exaltPerDiv }; else if (t.value?.value?.search) t.value = null; }
    persist(); render();
  }
  // The "Searching… N s" counter ticks without redrawing the page.
  let busyT = null;
  function tickBusy() {
    clearInterval(busyT);
    busyT = setInterval(() => {
      const t = tabObj();
      if (!t?.busy && !M.ex.busy) return clearInterval(busyT);
      const s = Math.floor((Date.now() - ((t?.busy ? t.started : M.ex.started) ?? Date.now())) / 1000);
      document.querySelectorAll(".mk-secs").forEach((b) => { b.textContent = `${s} ${T("sn")}`; });
    }, 500);
  }
  const fmtTime = (ms) => new Date(ms).toLocaleTimeString(S?.state?.lang === "en" ? "en-GB" : "tr-TR");
  const errBox = (msg, id) => `<section class="mbos" role="alert"><b class="uy">${I("alert-fill", 22)}${T("Arama tamamlanamadı")}</b><p>${esc(msg)}</p><button class="dg ana" id="${id}">${T("Tekrar dene")}</button></section>`;
  async function more(t = tabObj()) {
    const r = t?.res; if (!r) return;
    const ids = r.ids.slice(r.listings.length, r.listings.length + 10);
    if (!ids.length) return;
    t.moreBusy = true; render();
    const x = await withTimeout(sky.call("market:more", r.id, ids));
    t.moreBusy = false;
    if (x?.error) flash(x.error); else r.listings.push(...x.listings);
    render();
  }
  // From Ctrl+C / Roadmap / Item info: a new tab with the model, searched at once; currency → Exchange.
  function openFrom(o) {
    if (o.exchange) {
      const e = M.data.static.flatMap((g) => g.entries).find((x) => x[1].toLowerCase() === String(o.exchange).toLowerCase());
      if (e) { M.mode = "exchange"; M.ex.want = e[0]; M.ex.res = null; return runEx(); }
    }
    M.mode = "search";
    // Reuse a tab with the same title or an empty one; keep at most 8 tabs (the oldest goes).
    const title = o.model.title || T("Arama");
    const i = M.tabs.findIndex((x) => x.title === title || (!x.res && !searchName(x.model) && !x.model.stats.some((g) => g.rows.length)));
    if (i >= 0) { M.tabs[i] = { title, model: o.model, res: null, busy: false, err: null }; M.cur = i; persist(); }
    else { newTab(o.model, title); if (M.tabs.length > 8) { M.tabs.shift(); M.cur = M.tabs.length - 1; } }
    // Opened from a Ctrl+C item: its value row (four prices) sits above the listings.
    tabObj().value = o.price ?? null;
    // From a guide's slot: a second, wider search for when hardly anyone sells what the guide plans.
    tabObj().wider = o.wider ?? null; tabObj().widened = false;
    if (o.auto) run();
  }

  /* ---------- small building blocks ---------- */
  // Every dropdown is the shared listbox (LISTE in crafting/view.js): search field, keyboard, opens where there is room.
  const dd = (key, options, cur, set, cls = "") => LISTE.kutu(`mk:${key}`, options.map((o) => [o[0] ?? "", o[1]]), options.some((o) => String(o[0] ?? "") === String(cur ?? "")) ? cur ?? "" : options[0]?.[0] ?? "", (v) => { set(v); persist(); render(); }, { cls });
  const curIcon = (c, size = 18) => curIco(c, size) || (M.curImg?.get(c) ? `<img class="mk-cur" src="${esc(M.curImg.get(c))}" width="${size}" height="${size}" alt="">` : `<span class="y2">${esc(M.curName?.get(c) ?? c)}</span>`);

  /* ---------- sorting, as on the trade site: a click on a value sorts the whole search by it ---------- */
  // Property type → the site's sort field (from the trade site's own table).
  const SORTKEY = { 1: "map_tier", 2: "map_iiq", 3: "map_iir", 4: "map_packsize", 5: "gem_level", 6: "quality", 9: "pdamage", 10: "edamage", 11: "cdamage", 12: "crit", 13: "aps", 15: "block", 16: "ar", 17: "ev", 18: "es", 25: "spirit", 32: "stack_size", 34: "area_level", 54: "ward", 62: "lvl", 63: "str", 64: "dex", 65: "int", 78: "ilvl", 97: "reload_time", 98: "map_revives", 102: "map_magic_monsters", 103: "map_rare_monsters" };
  const sortOf = () => Object.keys(tabObj()?.model?.sort ?? { price: "asc" })[0];
  const dirOf = () => Object.values(tabObj()?.model?.sort ?? { price: "asc" })[0];
  const sortArrow = () => `<i class="so">${dirOf() === "asc" ? "▲" : "▼"}</i>`;
  // First click: price cheapest first, any stat highest first; the same value again flips it.
  function sortBy(key) {
    const m = tabObj().model;
    const cur = sortOf();
    m.sort = { [key]: cur === key ? (dirOf() === "asc" ? "desc" : "asc") : key === "price" ? "asc" : "desc" };
    run();
  }
  const sortLabel = (key) => (key === "price" ? T("Fiyat") : key.startsWith("stat.") ? plain(M.data?.stats.flatMap((g) => g.entries).find((e) => `stat.${e[0]}` === key)?.[1] ?? key) : key);

  /* ---------- the trade site's request limit: a live countdown, Search locked until it ends ---------- */
  let limitT = null, limitYaz = () => {};
  function showLimit(at) {
    if (at !== M.limitAt) { M.limitAt = at; M.limitLen = Math.max(1000, at - Date.now()); }
    clearInterval(limitT);
    const tick = limitYaz = () => {
      const s = Math.max(0, Math.ceil((M.limitAt - Date.now()) / 1000));
      document.querySelectorAll(".mk-limit p b").forEach((b) => { b.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; });
      document.querySelectorAll(".mk-limit .gs i").forEach((b) => { b.style.width = `${Math.min(100, (s * 1e5) / M.limitLen)}%`; });
      if (!s) { clearInterval(limitT); M.limitAt = 0; if (tab === "market") render(); }
    };
    limitT = setInterval(tick, 1000);
    if (tab === "market") render();
    tick();
  }
  const limitBox = () => (locked() ? `<section class="mbos mk-limit" role="status"><b class="uy">${I("alert-fill", 22)}${T(M.limitOwn ? "Path of Exile'ın resmi trade sitesi seni 10 dakika engellemesin diye kısa bir ara" : "Path of Exile'ın resmi trade sitesi aramalarını geçici olarak engelledi")}</b><p class="num">${T("Arama {t} sonra yeniden açılır.", { t: "<b>…</b>" })}</p><div class="gs"><i></i></div></section>` : "");
  const locked = () => M.limitAt > Date.now();

  /* ---------- a listing: the game's item window, the seller strip under it; or one line in the list ---------- */
  // Hideout'a git opens the listing on the official site; the player travels there with the site's own button.
  const FRAME = { 0: "normal", 1: "magic", 2: "rare", 3: "unique", 4: "gem", 5: "currency", 9: "relic" };
  const sinifi = (it) => FRAME[it.frameType] ?? String(it.rarity ?? "normal").toLowerCase();
  const TUR = { enchant: "Enchant", rune: "Rune", fractured: "Fractured", desecrated: "Desecrated", crafted: "Crafted" };
  // Every value the trade site can sort by is clickable (data-mksort): base properties by their type,
  // requirements and item level, each mod by its stat id (the listing's own hashes, line by line).
  const sv = (key, html, cls = "w") => (key ? `<button class="sb ${cls}${sortOf() === key ? " on" : ""}" data-mksort="${esc(key)}" data-ip="${T("Bu değere göre sırala")}">${html}${sortOf() === key ? sortArrow() : ""}</button>` : `<b class="sb ${cls}">${html}</b>`);
  /*
   * Mod lines like the trade site: the tier on the left (P = prefix, S = suffix, with the roll range),
   * the line clickable to sort by it. A listing's mod carries its own stat id (m.hash); fractured mods sit
   * in the explicit list with their ids under "fractured", so the id comes from the mod first.
   */
  const rng = (g) => (g.min === g.max ? g.min : `${g.min}–${g.max}`);
  const tiers = (m, kind) => {
    const o = typeof m === "object" && m.mods?.length ? m.mods.filter((x) => x.tier).map((x) => {
      const mg = x.magnitudes ?? [], r = mg.length ? ` [${mg.length === 2 ? `${rng(mg[0])} to ${rng(mg[1])}` : mg.map(rng).join(", ")}]` : "";
      return `<span class="ot ${/^P/.test(x.tier) ? "pre" : /^S/.test(x.tier) ? "suf" : ""}"${x.name ? ` data-ip="${esc(x.name)}${x.level ? `|ilvl ${esc(x.level)}` : ""}"` : ""}>${esc(x.tier)}${esc(r)}</span>`;
    }) : [];
    if (TUR[kind]) o.push(`<span class="ot">${TUR[kind]}</span>`);
    return o.join("");
  };
  const modAnahtar = (it, m, i, kind) => { const h = (typeof m === "object" && m.hash ? m.hash.replace(/^stat\./, "") : null) ?? it.extended?.hashes?.[kind]?.[i]?.[0]; return h ? `stat.${h}` : null; };
  const KINDS = [["enchantMods", "enchant"], ["runeMods", "rune"], ["implicitMods", "implicit"], ["fracturedMods", "fractured"], ["explicitMods", "explicit"], ["desecratedMods", "desecrated"], ["craftedMods", "crafted"]];
  function pencere(l) {
    const it = l.item ?? {}, rc = sinifi(it), iki = !!it.name;
    const prop = (p) => {
      const name = plain(p.name), key = SORTKEY[p.type] ?? null;
      if (!p.values?.length) return `<p>${esc(name)}</p>`;
      if (/\{\d\}/.test(name)) return `<p>${esc(name).replace(/\{(\d)\}/g, (_, k) => sv(key, esc(plain(p.values[k]?.[0] ?? ""))))}</p>`;
      return `<p>${esc(name)}: ${sv(key, p.values.map((v) => esc(plain(v[0]))).join(", "), p.values[0]?.[1] === 1 ? "aug" : "w")}</p>`;
    };
    const REQ = { Level: "lvl", Str: "str", Strength: "str", Dex: "dex", Dexterity: "dex", Int: "int", Intelligence: "int" };
    const req = it.requirements?.length ? `<p>${T("Gerektirir")}: ${it.requirements.map((r) => `${esc(plain(r.name))} ${sv(SORTKEY[r.type] ?? REQ[plain(r.name)] ?? null, esc(r.values?.[0]?.[0] ?? ""))}`).join(", ")}</p>` : "";
    const sec = ([alan, kind]) => (it[alan]?.length ? `<i class="os"></i>${it[alan].map((m, i) => { const t = esc(plain(m)).replace(/\n/g, "<br>"), k = modAnahtar(it, m, i, kind); return `<div class="om"><span class="ots">${tiers(m, kind)}</span>${sv(k, t, `m-${kind}`)}<span></span></div>`; }).join("")}` : "");
    // Weapons: DPS, Physical DPS and Elemental DPS under the item, as on the trade site, each sortable.
    const pv = (t) => (it.properties ?? []).find((p) => p.type === t)?.values ?? [];
    const avg = (v) => { const [a, b] = String(v[0]).split("-").map(Number); return ((a || 0) + (b || a || 0)) / 2; };
    const aps = Number(pv(13)[0]?.[0]) || 0, sum = (t) => pv(t).reduce((n, v) => n + avg(v), 0) * aps, pd = sum(9), ed = sum(10), cd = sum(11), ex = it.extended ?? {};
    const d = { dps: ex.dps ?? pd + ed + cd, pdps: ex.pdps ?? pd, edps: ex.edps ?? ed }, f2 = (n) => String(Math.round(n * 100) / 100);
    const dps = aps && d.dps ? `<div class="odp"><span>DPS: ${sv("dps", f2(d.dps), "aug")}</span>${d.pdps ? `<span>Physical DPS: ${sv("pdps", f2(d.pdps), "aug")}</span>` : ""}${d.edps ? `<span>Elemental DPS: ${sv("edps", f2(d.edps))}</span>` : ""}</div>` : "";
    const son = [it.identified === false ? "Unidentified" : "", it.corrupted ? "Corrupted" : ""].filter(Boolean);
    return `<div class="op ${rc}${iki ? "" : " tek"}"><div class="oh">${iki ? `<b>${esc(plain(it.name))}</b>` : ""}<b>${esc(plain(it.typeLine))}</b></div><div class="ob">
      <div class="obu"><span>${it.icon ? `<img src="${esc(it.icon)}" alt="" loading="lazy" data-ys="vip-diamond-line" width="56">` : ""}</span><div>${(it.properties ?? []).map(prop).join("")}${it.ilvl ? `<p>${T("Eşya seviyesi")}: ${sv("ilvl", it.ilvl)}</p>` : ""}${req}</div><span></span></div>
      ${KINDS.map(sec).join("")}${son.length || it.mirrored ? `<i class="os"></i>${son.map((x) => `<p class="okz">${x}</p>`).join("")}${it.mirrored ? `<p class="oay">Mirrored</p>` : ""}` : ""}</div>${dps}</div>`;
  }
  const saticiAd = (l) => esc(l.seller.replace(/#\d+$/, "")), nokta = (on) => `<span class="nk0${on ? " on" : ""}" tabindex="0" role="img" aria-label="${T(on ? "Çevrimiçi" : "Çevrimdışı")}" data-ip="${T(on ? "Çevrimiçi" : "Çevrimdışı")}"></span>`;
  const fiyatB = (l, s = 22) => (l.amount != null ? `<button class="fi num${sortOf() === "price" ? " on" : ""}" data-mksort="price" data-ip="${esc(M.curName?.get(l.currency) ?? l.currency)}|${T("Fiyata göre sırala")}">${l.amount}× ${curIcon(l.currency, s)}${sortOf() === "price" ? sortArrow() : ""}</button>` : `<span class="fi y2">${T("Fiyatsız")}</span>`);
  const eylem = (l, i, ana) => `${l.instant ? `<button class="dg${ana ? " ana" : ""}" data-mk-hideout="s:${i}" data-ip="${T("İlanı resmî trade sitesinde açar; oradaki butonla gidersin")}">${T("Hideout'a git")}</button>` : l.whisper ? `<button class="dg${ana ? " ana" : ""}" data-mk-whisper="s:${i}">Whisper</button>` : ""}<button class="yv" data-mk-copyname="s:${i}" aria-label="${T("Satıcı adını kopyala")}" data-ip="${T("Satıcı adını kopyala")}">${I("file-copy-line", 18)}</button>`;
  const yaklasik = (l) => (l.div != null && !/^(divine|exalted)$/.test(l.currency) ? `<span class="y2 num es2">≈ ${curText(esc(S.state.lang === "en" ? fmtDiv(l.div, M.data?.exaltPerDiv) : fmtDiv(l.div, M.data?.exaltPerDiv).replace(".", ",")), 16)}</span>` : "");
  const altSerit = (l, i) => `<div class="ia">${nokta(l.online)}<b class="ias" title="${esc(l.character)}">${saticiAd(l)}</b><span class="y2 num">${l.indexed ? ago(l.indexed) : ""}</span>${l.fee ? `<span class="y2 num" data-ip="${T("Takas ücreti")}">${Number(l.fee).toLocaleString(S.state.lang === "en" ? "en-GB" : "tr-TR")} gold</span>` : ""}<span class="bos"></span>${fiyatB(l)}${yaklasik(l)}${eylem(l, i, true)}</div>`;
  const kart = (l, i) => `<li>${pencere(l)}${altSerit(l, i)}</li>`;
  // The list keeps one line per listing (the sorted mod under the name); the whole item opens beside the pointer.
  function satir(l, i) {
    const it = l.item ?? {}, k = sortOf(); let sm = "";
    if (k.startsWith("stat.")) for (const [alan, kind] of KINDS) (it[alan] ?? []).forEach((m, j) => { if (modAnahtar(it, m, j, kind) === k) sm = plain(m); });
    return `<li class="lr" data-mkl="${i}"><span class="li2">${it.icon ? `<img src="${esc(it.icon)}" alt="" loading="lazy" data-ys="vip-diamond-line" width="42">` : ""}</span><span class="lad"><b class="${sinifi(it)}" tabindex="0">${esc(plain(it.name || it.typeLine))}</b><span class="y2">${sm ? esc(sm) : `${it.name ? `${esc(plain(it.typeLine))}, ` : ""}${it.ilvl ? T("eşya sv {n}", { n: sv("ilvl", it.ilvl, "duz") }) : ""}${it.corrupted ? ", Corrupted" : ""}`}</span></span><span class="y2 num lst0">${nokta(l.online)}${saticiAd(l)}, ${l.indexed ? ago(l.indexed) : ""}</span><span class="lfi">${fiyatB(l, 20)}${yaklasik(l)}</span><span class="lbt">${eylem(l, i)}</span></li>`;
  }
  let onz = null;
  function onizle(li) {
    if (!li) { onz?.remove(); onz = null; return; }
    if (onz?._i === li) return;
    onz?.remove(); const l = tabObj()?.res?.listings[+li.dataset.mkl]; if (!l) return;
    onz = document.createElement("div"); onz.className = "mkp"; onz._i = li; onz.innerHTML = pencere(l); $("#syg").append(onz);
    // Below the row, above it, or over the filter panel: never over the row's own buttons.
    const p = document.querySelector(".mfp")?.getBoundingClientRect(), r = li.getBoundingClientRect(); if (Math.max(innerHeight - r.bottom - 14, r.top - 66) < onz.offsetHeight && p?.width >= 300) onz.style.width = `${Math.round(Math.min(440, innerWidth - p.left - 8))}px`;
    const h = onz.offsetHeight, w = onz.offsetWidth, alt = innerHeight - r.bottom - 14, yer = alt >= h ? r.bottom + 6 : r.top - 66 >= h ? r.top - h - 6 : null;
    onz.style.left = `${Math.round(yer == null ? innerWidth - w - 10 : Math.min(r.left + 60, innerWidth - w - 10))}px`; onz.style.top = `${Math.round(yer ?? Math.max(62, innerHeight - h - 10))}px`;
  }
  document.addEventListener("mouseover", (e) => { if (tab === "market") onizle(e.target.closest?.(".lr") ?? null); });
  document.addEventListener("focusin", (e) => { if (tab === "market" && e.target.matches?.(".lad b") && e.target.matches(":focus-visible")) onizle(e.target.closest(".lr")); });
  document.addEventListener("scroll", () => onizle(null), true);

  /** What the search says about the price (or, from Ctrl+C, about the copied item). */
  function degerB(p) {
    const v = p?.value; if (!v || p.error || p.kind === "ninja") return "";
    const en = S.state.lang === "en", m = (d) => { const t = valueFmt(d, p.exaltPerDiv); return curText(esc(en ? t : t.replace(".", ",")), 18); }, o = [];
    const sat = (ad, deg, not, c = "") => `<div><dt>${ad}</dt><dd><b class="${c}">${deg}</b></dd><dd class="ac">${not}</dd></div>`;
    o.push(v.exact ? sat(T(v.search ? "En ucuz satıcı" : "Kesin"), m(v.exact.div), v.search ? T("bu aramada {n} satıcı", { n: v.exact.n }) : T(v.exact.n === 1 ? "1 birebir ilan" : "{n} birebir ilan", { n: v.exact.n }), v.exact.n >= 3 ? "ys" : "") : sat(T("Kesin"), "—", T("birebir aynısı satılmıyor")));
    if (v.similar) o.push(sat(T("Benzerlere göre"), m(v.similar.div), `${T("{n} ilan", { n: v.similar.n })}, ${T(v.floor && p.unique ? "bu roll'lara sahip olmayan kopyalar: alt sınır" : VALUE_HOW[v.similar.basis] ?? "benzer ilanlar")}`, v.similar.basis === "floor" ? "yk" : ""));
    if (v.avg) o.push(sat(T("Ortalama"), m(v.avg.div), `${T("aralık")} ${m(v.avg.low)} – ${m(v.avg.high)}`));
    // Most sellers ask chaos: the ask in whole chaos, as it is listed in the game, the exalted amount beside it.
    const u = v.unit?.cur === "chaos" && v.sell && v.sell.quick * v.unit.perDiv >= 1 ? v.unit : null, a = (d) => (u ? curText(esc(`${Math.max(1, Math.round(d * u.perDiv))} chaos`), 18) : m(d)), y = (d) => (u ? `<small>≈ ${m(d)}</small>` : "");
    if (v.sell && !v.floor) o.push(`<div class="on"><dt>${T("Önerilen satış")}</dt><dd><span>${T("Hızlı")}</span><b class="ys">${a(v.sell.quick)}</b>${y(v.sell.quick)}</dd>${v.sell.patient ? `<dd><span>${T("Sabırlı")}</span><b>${a(v.sell.patient)}</b>${y(v.sell.patient)}</dd>` : "<dd></dd>"}</div>`);
    const tip = v.floor && p.unique ? T("Bu roll'larla ilan yok: ucuza satma. Sitede yalnızca fiyatı belirleyen satırı arayıp en yakın ilanlara bak, yüksek başla ve satılmazsa düşür.")
      : v.floor ? T("Bu kadar güçlü ilan yok, bulunanlar daha zayıf: bu fiyat alt sınır. Birkaç katından başla, 1 günde satılmazsa düşür.")
      : !v.exact && v.similar ? T("Birebir aynısı yok: benzerlerin orta fiyatı tahmin. Sabırlı fiyatla listele, satılmazsa hızlı fiyata in.") : "";
    return `<section class="mdg"><h2>${T(v.search ? "Bu aramaya göre değer" : "Senin eşyanın değeri")}</h2><dl class="dgr num">${o.join("")}</dl>${u ? `<p class="mdt">${curIco("chaos", 18)}<span>${T("Benzer eşyaların satıcılarının %{p}'i chaos istiyor: ilanını chaos ile gir.", { p: u.share })}</span></p>` : ""}${tip ? `<p class="mdt">${I("information-line", 18)}<span>${tip}</span></p>` : ""}</section>`;
  }

  /* ---------- Advanced Filters (right column) ---------- */
  const fv = (m, g, id) => m.filters?.[g]?.[id];
  const setF = (m, g, id, patch) => { m.filters ??= {}; m.filters[g] ??= {}; const cur = m.filters[g][id] ?? {}; m.filters[g][id] = { ...cur, ...patch, on: true }; };
  const groupCount = (m, g) => Object.values(m.filters?.[g] ?? {}).filter((f) => f && f.on !== false && ((f.option != null && f.option !== "") || f.min != null && f.min !== "" || f.max != null && f.max !== "" || f.input)).length;
  // Rows can be switched off without losing their value; the box shows once a row has one (typing shows it at once).
  const isaret = (attr, on, ad, gizli = false) => `<button class="tkb" role="checkbox" data-${attr} aria-checked="${on}" aria-label="${esc(ad)}"${gizli ? " hidden" : ""}><span class="tk">${I("check-line", 13)}</span></button>`;
  const alan = (attr, v, ph) => `<input class="aln num" inputmode="decimal" data-${attr} value="${val(v)}" placeholder="${ph}" aria-label="${ph}" autocomplete="off">`;
  function filterRow(m, g, x) {
    const f = fv(m, g, x.id) ?? {}, ad = x.text ?? x.id;
    let ctl = "";
    if (x.option) ctl += dd(`f:${g}:${x.id}`, x.option.options.map((o) => [o.id ?? "", o.text]), f.option ?? "", (v) => setF(m, g, x.id, { option: v }));
    if (x.input) ctl += `<input class="aln" data-fin="${g}:${x.id}" value="${val(f.input)}" placeholder="${T("Hesap adı…")}" aria-label="${esc(ad)}">`;
    if (x.minMax) ctl += `<span class="mm">${alan(`fmm="${g}:${x.id}:min"`, f.min, "min")}${alan(`fmm="${g}:${x.id}:max"`, f.max, "max")}</span>`;
    const has = (f.option != null && f.option !== "") || (f.min != null && f.min !== "") || (f.max != null && f.max !== "") || f.input;
    return `<div class="fs mk-fr${f.on === false ? " off" : ""}"><span class="fsa">${isaret(`fon="${g}:${x.id}"`, f.on !== false, ad, !has)}<span>${esc(ad)}</span></span><div>${ctl}</div></div>`;
  }
  // The trade site's six PoE2 stat group types (its script, 2026-12-17); Crucible and Mercenary are PoE1 only.
  const GT = { and: "AND", not: "NOT", if: "IF", count: "COUNT", weight: "WEIGHTED SUM", weight2: "WEIGHTED SUM v2" };
  const agirlik = (g) => g.type === "weight" || g.type === "weight2";
  function statsPanel(m) {
    return `${m.stats.map((g, gi) => `<div class="sg0${g.on === false ? " off" : ""}"><div class="sgb">${isaret(`sgon="${gi}"`, g.on !== false, T("Stat grubu"))}${dd(`sg:${gi}`, Object.entries(GT), g.type, (v) => { g.type = v; })}${g.type === "count" || agirlik(g) ? `<span class="mm">${alan(`sgmm="${gi}:min"`, g.min, "min")}${alan(`sgmm="${gi}:max"`, g.max, "max")}</span>` : ""}<span class="bos"></span><button class="yv" data-sgdel="${gi}" aria-label="${T("Grubu sil")}" data-ip="${T("Grubu sil")}">${I("close-line", 16)}</button></div>
      ${g.rows.map((r, ri) => `<div class="ss mk-sr${r.on === false ? " off" : ""}${r.options || agirlik(g) ? " uz" : ""}">${isaret(`sron="${gi}:${ri}"`, r.on !== false, plain(r.text ?? r.id))}<span>${esc(plain(r.text ?? r.id))}${r.why ? `<small>${esc(r.why)}</small>` : ""}</span><button class="yv" data-srdel="${gi}:${ri}" aria-label="${T("Kaldır")}: ${esc(plain(r.text ?? r.id))}">${I("close-line", 16)}</button>
        <span class="ssg">${r.options ? dd(`so:${gi}:${ri}`, r.options, r.option ?? "", (v) => { r.option = v; }) : `${alan(`srmm="${gi}:${ri}:min"`, r.min, "min")}${alan(`srmm="${gi}:${ri}:max"`, r.max, "max")}${agirlik(g) ? alan(`srmm="${gi}:${ri}:weight"`, r.weight, T("ağırlık")) : ""}`}</span></div>`).join("")}
      <div class="ssk"><input class="aln" data-statq="${gi}" placeholder="${T("Stat ekle: yaz ve seç")}" aria-label="${T("Stat ekle: yaz ve seç")}" autocomplete="off" spellcheck="false"><div class="mk-acl" id="mk-acl-${gi}" hidden></div></div></div>`).join("")}
      <button class="dg" id="mk-sgadd">${I("add-line", 18)}${T("Stat grubu ekle")}</button>`;
  }
  const araB = (cls) => `<button class="dg ana ${cls}" id="${cls === "buyuk" ? "mk-run2" : "mk-run"}" aria-busy="${!!tabObj()?.busy}"${locked() ? " disabled" : ""}>${tabObj()?.busy ? `${T("Aranıyor…")} <span class="mk-secs num">0 ${T("sn")}</span>` : `${I("search-line", 20)}${T("Ara")}`}</button>`;
  function filtersPanel(m) {
    const groups = (M.data?.filters ?? []).filter((g) => g.id !== "status_filters"), status = M.data?.filters.find((g) => g.id === "status_filters")?.filters?.[0];
    const sec = (id, title, count, inner) => `<section class="fg"><button class="fgb" data-mkg="${id}" aria-expanded="${!!M.open[id]}"><b>${esc(title)}</b>${count ? `<span class="fn num">${count}</span>` : ""}<span class="bos"></span>${I(M.open[id] ? "arrow-up-s-line" : "arrow-down-s-line", 20)}</button>${M.open[id] ? `<div class="fgi">${inner}</div>` : ""}</section>`;
    const nStats = m.stats.reduce((a, g) => a + g.rows.filter((r) => r.on !== false).length, 0);
    return `<aside class="mfp" aria-label="${T("Gelişmiş filtreler")}"><div class="mk-fgrip" id="mk-fgrip" data-ip="${T("Genişliği değiştirmek için sürükle")}"></div><header><h2>${T("Gelişmiş filtreler")}</h2><button class="dg yalin" id="mk-clear">${T("Temizle")}</button><button class="yv" id="mk-fclose" aria-label="${T("Filtreleri kapat")}">${I("close-line", 20)}</button></header>
      <div class="mfk kyd keep-scroll" id="mk-fpb">${sec("stats", "Stat Filters", nStats, statsPanel(m))}${groups.map((g) => sec(g.id, g.title ?? g.id, groupCount(m, g.id) + (g.id === "trade_filters" && status ? 1 : 0), `${g.id === "trade_filters" && status ? filterRow(m, "status_filters", { ...status, text: "Online Status" }) : ""}${g.filters.map((x) => filterRow(m, g.id, x)).join("")}`)).join("")}</div>
      <footer>${araB("buyuk")}</footer></aside>`;
  }

  /* ---------- active filters, summed up above the results ----------
   * Every stat and filter the search really sends, as chips (✕ turns one off), so a forgotten or
   * unticked filter is visible before searching. Values typed into an unticked row tick it.
   */
  const cip = (k, ad, v) => `<button class="cp" data-mkchip="${esc(k)}" aria-label="${esc(`${ad} ${v}`)}: ${T("Kaldır")}" data-ip="${T("Kaldır")}"><span>${esc(ad)}</span>${v ? ` <b class="num">${esc(v)}</b>` : ""}${I("close-line", 16)}</button>`;
  function activeChips(m) {
    const out = [];
    const n = (x) => x != null && x !== "";
    m.stats.forEach((g, gi) => {
      if (g.on === false) return;
      const head = g.type === "count" ? `COUNT ≥ ${g.min ?? 1}: ` : g.type === "not" ? "NOT " : "";
      g.rows.forEach((r, ri) => { if (r.on === false || !r.id) return; const v = [n(r.min) ? `≥ ${r.min}` : "", n(r.max) ? `≤ ${r.max}` : ""].filter(Boolean).join(" "); out.push(cip(`s:${gi}:${ri}`, head + plain(r.text ?? r.id), v)); });
    });
    const label = (g, id) => M.data?.filters.find((x) => x.id === g)?.filters.find((x) => x.id === id);
    for (const [g, fl] of Object.entries(m.filters ?? {})) for (const [id, f] of Object.entries(fl ?? {})) {
      if (!f || f.on === false || g === "status_filters") continue;
      const x = label(g, id);
      const opt = f.option != null && f.option !== "" ? x?.option?.options.find((o) => String(o.id) === String(f.option))?.text ?? f.option : "";
      const v = [opt, n(f.min) ? `≥ ${f.min}` : "", n(f.max) ? `≤ ${f.max}` : "", f.input ?? ""].filter(Boolean).join(" ");
      if (v) out.push(cip(`f:${g}:${id}`, `${x?.text ?? id}:`, v));
    }
    return out.length ? `<span class="y2">${T("Aktif filtreler")}</span>${out.join("")}` : "";
  }

  /* ---------- views ---------- */
  // Zero results: lower every numeric minimum (stat rows, weapon/armour values) by 15% so near matches show up.
  const LOOSE_GROUPS = ["weapon_filters", "armour_filters"];
  const looseRows = (m) => [
    ...(m.stats ?? []).filter((g) => g.on !== false && g.type !== "not").flatMap((g) => g.rows.filter((r) => r.on !== false && Number(r.min) > 0)),
    ...LOOSE_GROUPS.flatMap((g) => Object.values(m.filters?.[g] ?? {}).filter((f) => f && f.on !== false && Number(f.min) > 0)),
  ];
  const canLoosen = (m) => looseRows(m).length > 0;
  const loosen = (m) => { for (const r of looseRows(m)) { const v = Number(r.min), low = v * 0.85; r.min = v >= 10 ? Math.floor(low) : Math.floor(low * 10) / 10 || 0; } };
  const searchName = (m) => [m.name, typeof m.type === "object" ? m.type?.option : m.type, m.term].filter(Boolean).join(" ");
  const bosBekle = `<div class="gs gzr"><i></i></div>`;
  function sonuc(t) {
    const m = t.model, r = t.res;
    if (t.err) return errBox(t.err, "mk-run3");
    if (t.busy && !r) return `<div class="isk"></div><div class="isk"></div>`;
    if (!r) return `<p class="mbos">${T("Bir eşya adı yaz ya da filtreleri seç, sonra Ara. Oyunda Ctrl+C yaptığın eşya için Ctrl+C penceresindeki \"Markette ara\" bu sekmeyi o eşyanın bütün statlarıyla doldurur.")}</p>`;
    const cut = (t.widened && r.listings.length ? `<p class="y2">${T("Rehberdeki eşyaya yakın ilan yok denecek kadar az. Aynı ana satırları taşıyan, biraz daha zayıf ilanları gösteriyoruz.")}</p>` : "") + (r.simplified ? `<section class="mbos"><p>${T("Bu arama trade sitesine göre fazla karmaşık: bazı satırlar aramaya katılmadı. Tamamını, giriş yaparak sitede açabilirsin.")}</p><button class="dg" id="mk-fullsite">${T("Sitede aç")}${I("external-link-line", 16)}</button></section>` : "");
    if (!r.listings.length) return `${cut}<section class="mbos"><b class="uy">${I("search-line", 22)}${T("İlan yok")}</b><p>${T("Filtrelerden bazılarını kapatıp tekrar ara.")}${canLoosen(m) ? ` ${T("Ya da alt sınırları biraz düşür: benzer eşyaların fiyatı görünür. Fiyat biçerken en yakın ilanların biraz üstünü düşün.")}` : ""}</p>${canLoosen(m) ? `<button class="dg ana" id="mk-loose">${T("En düşük değerleri %15 indir ve ara")}</button>` : ""}</section>`;
    return `${cut}<ul class="${M.compact ? "mll" : "mls"}${t.busy ? " mk-stale" : ""}">${r.listings.map(M.compact ? satir : kart).join("")}</ul>${r.listings.length < Math.min(r.total, r.ids.length) ? `<button class="dg mk-more" id="mk-more"${t.moreBusy ? ' disabled aria-busy="true"' : ""}>${t.moreBusy ? T("Yükleniyor…") : T("10 ilan daha")}</button>` : ""}`;
  }
  function searchView() {
    const t = tabObj(), m = t.model, r = t.res, sk = sortOf(), ad = searchName(m), chips = activeChips(m);
    const tabs = `<div class="mst" role="tablist" aria-label="${T("Aramalar")}">${M.tabs.map((x, i) => `<span class="mt1${i === M.cur ? " on" : ""}"><button role="tab" aria-selected="${i === M.cur}" data-mktab="${i}">${esc(x.title)}</button>${M.tabs.length > 1 ? `<button class="yv" data-mktabx="${i}" aria-label="${esc(x.title)}: ${T("sekmeyi kapat")}">${I("close-line", 14)}</button>` : ""}</span>`).join("")}<button class="yv" id="mk-tabnew" aria-label="${T("Yeni arama sekmesi")}" data-ip="${T("Yeni arama sekmesi")}">${I("add-line", 18)}</button></div>`;
    const bar = `<div class="mar"><div class="maq"><input class="aln" id="mk-q" value="${esc(ad)}" placeholder="${T("Eşya, unique ya da taban tip ara…")}" aria-label="${T("Eşya, unique ya da taban tip ara…")}" autocomplete="off" spellcheck="false">${ad ? `<button class="yv" id="mk-qx" aria-label="${T("Temizle")}">${I("close-line", 18)}</button>` : ""}<div class="mk-acl" id="mk-acl-q" hidden></div></div>${araB("")}<button class="yv kr" id="mk-fav" aria-label="${T("Favorilere ekle")}" data-ip="${T("Favorilere ekle")}">${I("heart-line", 20)}</button><button class="yv kr" id="mk-ftog" aria-pressed="${M.showF}" aria-label="${T("Gelişmiş filtreler")}" data-ip="${T("Gelişmiş filtreler")}">${I("equalizer-line", 20)}</button></div>`;
    const cands = m.candidates?.length > 1 && !m.name ? `<div class="mcp"><span class="y2">${T("Tanımlanmamış unique: hangisi olabilir?")}</span>${m.candidates.map((n) => `<button class="cp" data-mkcand="${esc(n)}">${esc(n)}</button>`).join("")}</div>` : "";
    const head = r ? `<div class="mrh num"><span><b>${r.listings.length}</b> / ${T("{n} ilan", { n: `${r.total}${r.total >= 10000 ? "+" : ""}` })}</span><span>${T("Sıralama:")} <b>${esc(sortLabel(sk))} ${dirOf() === "asc" ? "▲" : "▼"}</b>${sk !== "price" || dirOf() !== "asc" ? `<button class="yv" id="mk-sortx" aria-label="${T("Fiyata göre (en ucuz) sırala")}" data-ip="${T("Fiyata göre (en ucuz) sırala")}">${I("close-line", 16)}</button>` : ""}</span><button class="lk" data-mksite="1">pathofexile.com/trade${I("external-link-line", 14)}</button>${t.done ? `<span class="y2" data-ip="${T("Son aramanın bittiği an ve süresi")}">${T("Güncellendi")} ${fmtTime(t.done.at)}, ${(t.done.ms / 1000).toFixed(1)} ${T("sn")}</span>` : ""}${m.missing?.length ? `<span class="mk-eks" tabindex="0" data-ip="${esc([T("{n} mod trade'de yok", { n: m.missing.length }), ...m.missing.map((x) => String(x).replace(/\|/g, "/"))].join("|"))}">${I("alert-fill", 16)}${T("{n} mod trade'de yok", { n: m.missing.length })}</span>` : ""}<span class="bos"></span><span class="sec" role="group" aria-label="${T("Görünüm")}"><button data-mkview="d" aria-pressed="${!M.compact}">${T("Kart")}</button><button data-mkview="c" aria-pressed="${!!M.compact}">${T("Liste")}</button></span></div>` : "";
    const busy = t.busy ? `<div class="mbos mk-busy" role="status"><b>${T("Aranıyor…")} <span class="mk-secs num">0 ${T("sn")}</span></b><p>${T("Trade sitesinin sırası bekleniyorsa birkaç saniye sürebilir.")}</p>${bosBekle}</div>` : "";
    return `${rail()}<section class="mor kyd keep-scroll" id="mk-mor">${tabs}${bar}${limitBox()}${cands}<div class="mcp" id="mk-chips">${chips}</div>${busy}${t.err ? "" : head}${t.value && !t.err ? degerB(t.value) : ""}${sonuc(t)}</section>${M.showF ? filtersPanel(m) : ""}`;
  }
  function rail() {
    if (!M.favOpen) return `<aside class="mfr"><button class="yv" id="mk-favtog" aria-expanded="false" aria-label="${T("Favoriler ve içe aktar")}" data-ip="${T("Favoriler ve içe aktar")}">${I("heart-line", 20)}</button>${M.favs.length ? `<span class="num">${M.favs.length}</span>` : ""}</aside>`;
    return `<aside class="mfv kyd keep-scroll" id="mk-mfv"><header><h2>${T("Favoriler")}</h2><button class="yv" id="mk-favtog" aria-expanded="true" aria-label="${T("Gizle")}">${I("arrow-left-s-line", 20)}</button></header>${M.favs.length ? `<ul>${M.favs.map((f, i) => `<li><button class="fvb" data-mkfav="${i}">${I("heart-line", 16)}<span>${esc(f.title)}</span></button><button class="yv" data-mkfavx="${i}" aria-label="${esc(f.title)}: ${T("sil")}">${I("close-line", 16)}</button></li>`).join("")}</ul>` : `<p class="y2 mk-fb">${T("Boş. Bir aramayı kalple kaydet.")}</p>`}
      <h2 style="margin-top:22px">${T("İçe aktar")}</h2><input class="aln" id="mk-imp" placeholder="${T("Trade arama linki")}" aria-label="${T("Trade arama linki")}" autocomplete="off"><button class="dg" id="mk-impgo">${T("Aç")}</button></aside>`;
  }
  function exchangeView() {
    const X = M.ex, all = M.data.static.flatMap((g) => g.entries.map((e) => ({ id: e[0], text: e[1], img: e[2], grp: g.label ?? g.id }))), want = all.find((e) => e.id === X.want);
    const pick = X.q ? all.filter((e) => e.text.toLowerCase().includes(X.q.toLowerCase())).slice(0, 40) : [];
    const haveOpts = ["exalted", "divine", "chaos", "alch", "annul", "regal", "vaal", "chance"], kolay = ["divine", "exalted", "chaos"].filter((c) => c !== X.want);
    const res = X.err ? errBox(X.err, "mk-exgo2") : X.busy ? `<div class="mbos mk-busy" role="status"><b>${T("Aranıyor…")} <span class="mk-secs num">0 ${T("sn")}</span></b>${bosBekle}</div>` : !X.res ? "" : !X.res.offers?.length ? `<section class="mbos"><b class="uy">${I("search-line", 22)}${T("Teklif yok.")}</b></section>`
      : `<table class="ext num"><thead><tr><th>${T("Satıcı")}</th><th>${T("Verdiğin")}</th><th>${T("Aldığın")}</th><th>${T("Birim")}</th><th>${T("Stok")}</th><th></th></tr></thead><tbody>${X.res.offers.slice(0, 60).map((o, i) => `<tr><td>${nokta(o.online)}${esc(o.seller.replace(/#\d+$/, ""))}</td><td><b>${o.pay.amount}</b> ${curIcon(o.pay.currency, 20)}</td><td><b>${o.get.amount}</b> ${curIcon(o.get.currency, 20)}</td><td class="y2">${o.ratio != null ? Math.round(o.ratio * 1000) / 1000 : ""}</td><td class="y2">${o.get.stock ?? ""}</td><td>${o.whisper ? `<button class="dg" data-mk-whisper="x:${i}">Whisper</button>` : ""}</td></tr>`).join("")}</tbody></table>`;
    return `<div class="mex"><section><h2>${T("Almak istediğin")}</h2><div class="mcp">${want ? `<span class="cp" aria-pressed="true">${want.img ? `<img class="mk-cur" src="${esc(want.img)}" width="22" height="22" alt="">` : ""}${esc(want.text)}</span>` : ""}${kolay.map((c) => `<button class="cp" data-mkwant="${c}" aria-pressed="false">${curIcon(c, 22)}${esc(M.curName?.get(c) ?? c)}</button>`).join("")}</div>
        <input class="aln" id="mk-exq" value="${esc(X.q)}" placeholder="${T("Currency, rün, essence… ara")}" aria-label="${T("Currency, rün, essence… ara")}" autocomplete="off" spellcheck="false">${pick.length ? `<ul class="exl kyd keep-scroll" id="mk-exl">${pick.map((e) => `<li><button data-mkwant="${esc(e.id)}" aria-pressed="${e.id === X.want}">${e.img ? `<img src="${esc(e.img)}" width="26" height="26" alt="" loading="lazy">` : ""}<span>${esc(e.text)}<small>${esc(e.grp)}</small></span></button></li>`).join("")}</ul>` : X.q ? `<p class="y2">${T("Sonuç yok")}</p>` : ""}</section>
      <section><h2>${T("Ödeyeceğin")}</h2><div class="mcp">${haveOpts.map((c) => `<button class="cp" data-mkhave="${c}" aria-pressed="${X.have.includes(c)}">${curIcon(c, 22)}${esc(M.curName?.get(c) ?? c)}</button>`).join("")}</div></section>
      ${limitBox()}<div class="exs"><label>${T("En az stok")} <input class="aln num" id="mk-exmin" inputmode="numeric" value="${val(X.min)}" style="width:90px"></label><button class="dg buyuk ana" id="mk-exgo" aria-busy="${!!X.busy}"${X.want && !X.busy && !locked() ? "" : " disabled"}>${I("search-line", 20)}${T("Ara")}</button>${X.res?.url ? `<button class="lk" data-open="${esc(X.res.url)}">${T("Sitede aç")}${I("external-link-line", 14)}</button>` : ""}</div>${res}</div>`;
  }
  function view() {
    if (!M.data) { load(); return `<div class="dolu"><div class="mk2"><nav class="mtt"></nav><div class="mkg x"><div class="mex">${M.err ? `<section class="mbos" role="alert"><b class="uy">${I("alert-fill", 22)}${T("Market açılamadı")}</b><p>${esc(M.err)}</p><button class="dg ana" id="mk-retry">${T("Tekrar dene")}</button></section>` : `<div class="mbos" role="status"><b>${T("Market yükleniyor…")}</b>${bosBekle}</div>`}</div></div></div></div>`; }
    LISTE.odak(!!M.ac); onizle(null);
    // A redraw while suggestions are open (a zone change, a finished search) opens them again under the same text.
    if (M.ac) queueMicrotask(() => { const e = document.activeElement; if (e?.id === "mk-q" || e?.dataset?.statq != null) e.dispatchEvent(new Event("input", { bubbles: true })); else M.ac = null; });
    if (locked()) queueMicrotask(limitYaz);
    const ex = M.mode === "exchange";
    return `<div class="dolu"><div class="mk2"><nav class="mtt" aria-label="Market">${[["search", "Search"], ["exchange", "Exchange"]].map(([k, l]) => `<button data-mkmode="${k}" aria-pressed="${M.mode === k}">${l}</button>`).join("")}<button id="mk-tsite" data-ip="${T("Resmî trade sitesi oyunun üstünde açılır")}|${T("Orada giriş yap, Live Search ve Hideout dahil her şeyi sitenin kendi düğmeleriyle kullan.")}">${T("Trade sitesi")}${I("external-link-line", 16)}</button><span class="bos"></span><span class="y2">${esc(M.data.league)}</span></nav>
      <div class="mkg${ex ? " x kyd keep-scroll" : `${M.showF ? " f" : ""}${M.favOpen ? " v" : ""}`}"${ex ? ' id="mk-ex"' : ""} style="--fw:${M.fw}px">${ex ? exchangeView() : searchView()}</div></div></div>`;
  }

  /* ---------- suggestions (item search, stat picker) ---------- */
  function acItems(q) {
    const w = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!w.length) return [];
    const out = [];
    for (const g of M.data.items) for (const [name, type, uniq, disc] of g.entries) {
      const s = `${name} ${type}${disc ? ` ${disc}` : ""}`.toLowerCase();
      if (w.every((x) => s.includes(x))) out.push({ name, type, uniq, disc, grp: g.label ?? g.id });
      if (out.length > 40) break;
    }
    return out;
  }
  function acStats(q) {
    const w = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!w.length) return [];
    const out = [];
    for (const g of M.data.stats) for (const [id, text, opts] of g.entries) {
      const s = text.toLowerCase();
      if (w.every((x) => s.includes(x))) out.push({ id, text, opts, grp: g.label ?? g.id });
      if (out.length > 60) return out;
    }
    return out;
  }
  function showAc(el, list, kind, gi) {
    const box = document.getElementById(kind === "q" ? "mk-acl-q" : `mk-acl-${gi}`);
    if (!box) return;
    M.ac = { kind, gi }; M.acList = list; M.acIdx = 0;
    box.innerHTML = list.map((x, i) => `<button class="mk-aci${i === 0 ? " on" : ""}" data-aci="${i}"><span>${kind === "q" ? `${x.name ? `<b>${esc(x.name)}</b> ` : ""}${esc(x.type)}${x.disc ? ` (${esc(x.disc[0].toUpperCase() + x.disc.slice(1))})` : ""}` : esc(plain(x.text))}</span><small>${esc(x.grp)}</small></button>`).join("");
    box.hidden = !list.length;
    // Below the field, or above it when the panel has more room there; never outside its scroll box.
    const k = el.closest(".mfk, .mor")?.getBoundingClientRect() ?? { top: 60, bottom: innerHeight }, r = el.getBoundingClientRect(), as = Math.min(k.bottom, innerHeight) - r.bottom - 12, yu = r.top - k.top - 12, h = Math.min(box.scrollHeight, 340), yk = as < h && yu > as;
    box.style.cssText = `max-height:${Math.round(Math.max(120, Math.min(340, yk ? yu : as)))}px;${yk ? "bottom" : "top"}:${Math.round(r.height + 6)}px`;
  }
  const acKapat = () => { if (!M.ac) return; const b = document.getElementById(M.ac.kind === "q" ? "mk-acl-q" : `mk-acl-${M.ac.gi}`); M.ac = null; M.acList = []; if (b) b.hidden = true; };
  function pickAc(i) {
    const x = M.acList[i], m = tabObj().model;
    if (!x) return;
    if (M.ac.kind === "q") { delete m.term; if (x.name) m.name = x.name; else delete m.name; m.type = x.type; if (x.disc) m.disc = x.disc; else delete m.disc; tabObj().title = (x.name || x.type) + (x.disc ? ` (${x.disc})` : ""); }
    else { m.stats[M.ac.gi].rows.push({ id: x.id, text: x.text, on: true, ...(x.opts ? { options: x.opts } : {}) }); }
    M.ac = null; M.acList = [];
    persist(); render();
  }

  /* ---------- events ---------- */
  const listOf = (src) => (src === "s" ? tabObj()?.res?.listings : null);
  async function onClick(t) {
    if (t.dataset.aci == null && t.id !== "mk-q" && t.dataset.statq == null) acKapat();
    if (t.id === "mk-retry") { M.err = null; load(); return true; }
    if (t.dataset.mkmode) { M.mode = t.dataset.mkmode; render(); return true; }
    if (t.dataset.mktab) { M.cur = Number(t.dataset.mktab); persist(); render(); return true; }
    if (t.dataset.mktabx) { M.tabs.splice(Number(t.dataset.mktabx), 1); M.cur = Math.min(M.cur, M.tabs.length - 1); persist(); render(); return true; }
    if (t.id === "mk-tabnew") { newTab(blank(), T("Arama")); render(); return true; }
    if (/^mk-run\d?$/.test(t.id)) { run(); return true; }
    if (t.id === "mk-loose") { loosen(tabObj().model); persist(); run(); return true; }
    if (t.dataset.mksort) { sortBy(t.dataset.mksort); return true; }
    if (t.id === "mk-favtog") { M.favOpen = !M.favOpen; localStorage.setItem("mk-favopen", M.favOpen ? "1" : "0"); render(); return true; }
    if (t.dataset.mkview) { M.compact = t.dataset.mkview === "c"; localStorage.setItem("mk-compact", M.compact ? "1" : "0"); render(); return true; }
    if (t.dataset.mkchip) { const [k, a, b] = t.dataset.mkchip.split(":"); const m = tabObj().model; if (k === "s") m.stats[Number(a)].rows[Number(b)].on = false; else if (m.filters?.[a]?.[b]) m.filters[a][b].on = false; persist(); render(); return true; }
    if (t.dataset.mkCopyname) { const [src, i] = t.dataset.mkCopyname.split(":"); const l = listOf(src)?.[Number(i)]; const n = l?.character || l?.seller?.replace(/#\d+$/, ""); if (n) { await sky.call("copy", n); flash(T("Kopyalandı: {n}", { n })); } return true; }
    if (t.id === "mk-sortx") { tabObj().model.sort = { price: "asc" }; run(); return true; }
    if (t.id === "mk-more") { more(); return true; }
    if (t.id === "mk-ftog" || t.id === "mk-fclose") { M.showF = !M.showF; render(); return true; }
    if (t.id === "mk-clear") { const m = tabObj().model; m.stats = [{ type: "and", on: true, rows: [] }]; m.filters = { status_filters: { status: { on: true, option: "securable" } } }; persist(); render(); return true; }
    if (t.id === "mk-qx") { const m = tabObj().model; delete m.name; delete m.type; delete m.term; persist(); render(); return true; }
    if (t.id === "mk-fav") { const x = tabObj(); M.favs.unshift({ title: x.title, model: JSON.parse(JSON.stringify(x.model)) }); persist(); flash(T("Favorilere eklendi.")); render(); return true; }
    if (t.dataset.mkfav) { const f = M.favs[Number(t.dataset.mkfav)]; newTab(JSON.parse(JSON.stringify(f.model)), f.title); run(); return true; }
    if (t.dataset.mkfavx) { M.favs.splice(Number(t.dataset.mkfavx), 1); persist(); render(); return true; }
    if (t.id === "mk-impgo") { const u = document.getElementById("mk-imp")?.value?.trim(); if (!u) return true; const r = await sky.call("market:import", u); if (r?.error) flash(r.error); else { newTab(r.model, T("İçe aktarılan")); run(); } return true; }
    if (t.dataset.mkg) { M.open[t.dataset.mkg] = !M.open[t.dataset.mkg]; render(); return true; }
    if (t.dataset.mksite) { const x = tabObj(); sky.call("market:site", x.model, x.res?.id); return true; }
    if (t.dataset.mkcand) { const m = tabObj().model; m.name = t.dataset.mkcand; tabObj().title = m.name; run(); return true; }
    if (t.id === "mk-sgadd") { tabObj().model.stats.push({ type: "and", on: true, rows: [] }); render(); return true; }
    if (t.dataset.sgdel) { tabObj().model.stats.splice(Number(t.dataset.sgdel), 1); if (!tabObj().model.stats.length) tabObj().model.stats.push({ type: "and", on: true, rows: [] }); persist(); render(); return true; }
    if (t.dataset.srdel) { const [g, r] = t.dataset.srdel.split(":").map(Number); tabObj().model.stats[g].rows.splice(r, 1); persist(); render(); return true; }
    if (t.dataset.aci != null) { pickAc(Number(t.dataset.aci)); return true; }
    if (t.id === "mk-tsite") { const r = await sky.call("market:trade-site"); if (r?.error) flash(r.error); return true; }
    if (t.id === "mk-fullsite") { const r = await sky.call("market:site-search", tabObj().model); if (r?.error) flash(r.error); return true; }
    if (t.dataset.mkHideout) {
      const [src, i] = t.dataset.mkHideout.split(":"); const l = listOf(src)?.[Number(i)];
      if (!l) return true;
      const r = await sky.call("market:listing", tabObj().res.body, { seller: l.seller, name: l.character || l.seller, item: l.name, amount: l.amount, currency: l.currency });
      if (r?.error) flash(r.error);
      return true;
    }
    if (t.dataset.mkWhisper) { const [src, i] = t.dataset.mkWhisper.split(":"); const l = src === "x" ? M.ex.res?.offers?.[Number(i)] : listOf(src)?.[Number(i)]; if (l?.whisper) { const r = await sky.call("whisper", l.whisper); flash(r.msg); } return true; }
    if (t.dataset.mkwant) { M.ex.want = t.dataset.mkwant; M.ex.q = ""; render(); return true; }
    if (t.dataset.mkhave) { const c = t.dataset.mkhave, h = M.ex.have; M.ex.have = h.includes(c) ? h.filter((x) => x !== c) : [...h, c]; render(); return true; }
    if (/^mk-exgo2?$/.test(t.id)) { runEx(); return true; }
    // checkboxes
    if (t.dataset.fon) { const [g, id] = t.dataset.fon.split(":"); const m = tabObj().model; m.filters[g][id].on = m.filters[g][id].on === false; persist(); render(); return true; }
    if (t.dataset.sgon) { const g = tabObj().model.stats[Number(t.dataset.sgon)]; g.on = g.on === false; persist(); render(); return true; }
    if (t.dataset.sron) { const [g, r] = t.dataset.sron.split(":").map(Number); const x = tabObj().model.stats[g].rows[r]; x.on = x.on === false; persist(); render(); return true; }
    return false;
  }
  async function runEx() {
    const X = M.ex;
    if (!X.want) return;
    X.busy = true; X.err = null; X.started = Date.now(); render(); tickBusy();
    const r = await withTimeout(sky.call("market:exchange", { want: X.want, have: X.have, minimum: X.min }));
    X.busy = false;
    if (r?.error) X.err = r.error; else X.res = r;
    render();
  }
  // Typing: values go straight into the model (no re-render, so the field keeps focus); suggestions redraw only their list.
  document.addEventListener("input", (e) => {
    const el = e.target;
    if (tab !== "market" || !M.data) return;
    const m = tabObj()?.model;
    if (el.id === "mk-q") return showAc(el, acItems(el.value), "q");
    if (el.dataset.statq != null) return showAc(el, acStats(el.value), "s", Number(el.dataset.statq));
    if (el.id === "mk-exq") { M.ex.q = el.value; const pos = el.selectionStart; render(); const n = document.getElementById("mk-exq"); n?.focus(); n?.setSelectionRange(pos, pos); return; }
    if (el.id === "mk-exmin") { M.ex.min = el.value; return; }
    if (!m) return;
    if (el.dataset.fmm) { const [g, id, k] = el.dataset.fmm.split(":"); setF(m, g, id, { [k]: el.value === "" ? undefined : el.value }); }
    if (el.dataset.fin) { const [g, id] = el.dataset.fin.split(":"); setF(m, g, id, { input: el.value }); }
    if (el.dataset.sgmm) { const [g, k] = el.dataset.sgmm.split(":"); m.stats[Number(g)][k] = el.value === "" ? undefined : el.value; if (el.value !== "") m.stats[Number(g)].on = true; }
    if (el.dataset.srmm) { const [g, r, k] = el.dataset.srmm.split(":"); const row = m.stats[Number(g)].rows[Number(r)]; row[k] = el.value === "" ? undefined : el.value; if (el.value !== "") { row.on = true; m.stats[Number(g)].on = true; } }
    // A typed value turns its row on: shown at once without a redraw (the field keeps focus).
    if (el.value !== "" && (el.dataset.fmm || el.dataset.fin || el.dataset.srmm)) { const rowEl = el.closest(".mk-fr, .mk-sr"); rowEl?.classList.remove("off"); const cb = rowEl?.querySelector(".tkb"); if (cb) { cb.hidden = false; cb.setAttribute("aria-checked", "true"); } }
    if (el.dataset.fmm || el.dataset.fin || el.dataset.srmm || el.dataset.sgmm) { clearTimeout(M.chipT); M.chipT = setTimeout(() => { const box = document.getElementById("mk-chips"); if (box) box.innerHTML = activeChips(tabObj().model); }, 250); }
    clearTimeout(M.saveT); M.saveT = setTimeout(persist, 600);
  });
  document.addEventListener("keydown", (e) => {
    if (tab !== "market" || !M.data) return;
    const el = e.target;
    if (M.ac && M.acList.length && (el.id === "mk-q" || el.dataset?.statq != null)) {
      const box = document.getElementById(M.ac.kind === "q" ? "mk-acl-q" : `mk-acl-${M.ac.gi}`);
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); M.acIdx = (M.acIdx + (e.key === "ArrowDown" ? 1 : -1) + M.acList.length) % M.acList.length; box?.querySelectorAll(".mk-aci").forEach((b, i) => { b.classList.toggle("on", i === M.acIdx); if (i === M.acIdx) box.scrollTop = b.offsetTop - box.clientHeight / 2; }); return; }
      if (e.key === "Enter") { e.preventDefault(); return pickAc(M.acIdx); }
      if (e.key === "Escape") return acKapat();
    }
    if (e.key === "Enter" && el.id === "mk-q") { const m = tabObj().model; const v = el.value.trim(); delete m.name; delete m.type; if (v) m.term = v; else delete m.term; tabObj().title = v || T("Arama"); acKapat(); return run(); }
    if (e.key === "Enter" && el.id === "mk-imp") return document.getElementById("mk-impgo")?.click();
    if (e.key === "Enter" && /^mk-ex(q|min)$/.test(el.id)) return runEx();
    if (e.key === "Enter" && el.tagName === "INPUT" && el.closest(".mfp")) return run();
  });
  // Filter panel width: drag its left edge (260–640 px), kept between sessions.
  document.addEventListener("mousedown", (e) => {
    if (e.target.id !== "mk-fgrip") return;
    e.preventDefault();
    const cols = document.querySelector(".mkg"), x0 = e.clientX, w0 = M.fw;
    const mv = (ev) => { M.fw = Math.max(300, Math.min(640, w0 + (x0 - ev.clientX))); cols?.style.setProperty("--fw", `${M.fw}px`); };
    const up = () => { document.removeEventListener("mousemove", mv); document.removeEventListener("mouseup", up); localStorage.setItem("mk-fw", String(M.fw)); };
    document.addEventListener("mousemove", mv); document.addEventListener("mouseup", up);
  });
  sky.on("market:open", async (o) => {
    if (S?.state?.collapsed) S = await sky.call("collapse", false, document.querySelector("header").getBoundingClientRect().height + 2);
    go("market");
    if (!M.data) { M.pending = o; return load(); }
    openFrom(o);
    render();
  });
  Object.assign(EN, {
    "Path of Exile'ın resmi trade sitesi seni 10 dakika engellemesin diye kısa bir ara": "A short pause so Path of Exile's official trade site doesn't block you for 10 minutes", "Path of Exile'ın resmi trade sitesi aramalarını geçici olarak engelledi": "Path of Exile's official trade site is refusing your searches for now", "Arama {t} sonra yeniden açılır.": "Search reopens in {t}.", "Takas ücreti": "Trade fee", "eşya sv {n}": "item lv {n}", "Hızlı": "Quick", "Sabırlı": "Patient", "Stat grubu": "Stat group", "ağırlık": "weight",
    "Rehberdeki eşyaya yakın ilan yok denecek kadar az. Aynı ana satırları taşıyan, biraz daha zayıf ilanları gösteriyoruz.": "Hardly anyone sells something this close to the guide's item. These have the same main lines and are a little weaker.",
    "Stat ekle: yaz ve seç": "Add a stat: type and pick", "Stat grubu ekle": "Add stat group", "Filtreleri kapat": "Close the filters", "İlan yok": "No listings", "Filtrelerden bazılarını kapatıp tekrar ara.": "Turn some filters off and search again.",
    "Ya da alt sınırları biraz düşür: benzer eşyaların fiyatı görünür. Fiyat biçerken en yakın ilanların biraz üstünü düşün.": "Or lower the minimums a little, so similar items show their prices. When you price yours, aim a little above the closest ones.",
    "Aramalar": "Searches", "sekmeyi kapat": "close the tab", "Kart": "Cards", "Liste": "List", "Boş. Bir aramayı kalple kaydet.": "Empty. Save a search with the heart.", "Trade arama linki": "Trade search link", "Market açılamadı": "The market didn't open",
    "Resmî trade sitesi oyunun üstünde açılır": "The official trade site opens over the game", "Orada giriş yap, Live Search ve Hideout dahil her şeyi sitenin kendi düğmeleriyle kullan.": "Sign in there and use everything, Live Search and hideout travel included, with the site's own buttons.",
    "Arama": "Search", "Yeni arama sekmesi": "New search tab", "Eşya, unique ya da taban tip ara…": "Search an item, unique or base type…", "Favorilere ekle": "Add to favourites", "Gelişmiş filtreler": "Advanced filters",
    "Tanımlanmamış unique: hangisi olabilir?": "Unidentified unique: which one could it be?", "{n} mod trade'de yok": "{n} mods aren't on trade", "Aranıyor…": "Searching…", "Yükleniyor…": "Loading…", "10 ilan daha": "10 more listings",
    "Bir eşya adı yaz ya da filtreleri seç, sonra Ara. Oyunda Ctrl+C yaptığın eşya için Ctrl+C penceresindeki \"Markette ara\" bu sekmeyi o eşyanın bütün statlarıyla doldurur.": "Type an item name or pick filters, then Search. For an item you copied in game, \"Search market\" in the Ctrl+C window fills this tab with all of its stats.",
 "Favoriler": "Favourites", "İçe aktar": "Import", "Aç": "Open", "İçe aktarılan": "Imported",
 "Gerektirir": "Requires", "Eşya seviyesi": "Item Level", "Fiyatsız": "No price", "Çevrimiçi": "Online", "Çevrimdışı": "Offline", "İlanı resmî trade sitesinde açar; oradaki butonla gidersin": "Opens the listing on the official trade site; travel with the button there",
 "Trade sitesi": "Trade site",
 "Bu arama trade sitesine göre fazla karmaşık: bazı satırlar aramaya katılmadı. Tamamını, giriş yaparak sitede açabilirsin.": "The trade site finds this search too complex: some lines were left out. Open all of it on the site, signed in.",
 "Temizle": "Clear", "Ara": "Search", "Hesap adı…": "Account name…", "Grubu sil": "Remove group",
 "Almak istediğin": "You want", "Currency, rün, essence… ara": "Search currency, runes, essences…", "Ödeyeceğin": "You pay with", "En az stok": "Minimum stock", "Teklif yok.": "No offers.", "Verdiğin": "You give", "Aldığın": "You get", "Birim": "Per unit", "Stok": "Stock",
 "Bu değere göre sırala": "Sort by this value", "Yaz ve ara…": "Type to search…", "Sonuç yok": "No matches", "En düşük değerleri %15 indir ve ara": "Lower the minimums by 15% and search", "Satıcı adını kopyala": "Copy seller name", "Sitede aç": "Open on site", "Aktif filtreler": "Active filters", "Kaldır": "Remove", "Genişliği değiştirmek için sürükle": "Drag to resize", "Favoriler ve içe aktar": "Favourites and import", "Gizle": "Hide", "Kopyalandı: {n}": "Copied: {n}", "Fiyata göre sırala": "Sort by price", "Sıralama:": "Sorted by:", "Fiyat": "Price", "Fiyata göre (en ucuz) sırala": "Sort by price (cheapest)",
 "sn": "s", "Arama tamamlanamadı": "The search didn't finish", "Güncellendi": "Updated", "Son aramanın bittiği an ve süresi": "When the last search finished and how long it took", "Trade sitesinin sırası bekleniyorsa birkaç saniye sürebilir.": "Waiting for the trade site's queue can take a few seconds.", "Yanıt alınamadı: trade sitesi çok uzun süredir cevap vermiyor. Tekrar dene.": "No answer: the trade site hasn't replied for too long. Try again.", "Market yükleniyor…": "Loading the market…", "Tekrar dene": "Try again", "Favorilere eklendi.": "Added to favourites.",
  });
  FEATURES.market = { view, onClick, onOpen: load, alem: true };
})();
