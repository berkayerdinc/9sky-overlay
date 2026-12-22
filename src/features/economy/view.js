// Ekonomi tab: league-aware exchange values (Divine + Exalted, 7-day change, volume) per category,
// a search over every category, favourites first. Data from economy/main.mjs (site API → poe.ninja).
// Shares its data and helpers as window.ECO (the Yatırım & Flip tab reads them).
(() => {
  const CAT_LBL = { currency: "Currency", fragments: "Fragments", runes: "Runes", "soul-cores": "Soul Cores", essences: "Essences", ritual: "Ritual · Omen", breach: "Breach · Catalyst", delirium: "Delirium · Distilled", idols: "Idols", "lineage-support-gems": "Lineage Gems", "uncut-gems": "Uncut Gems", abyss: "Abyss", expedition: "Expedition", verisium: "Verisium" };
  const E = (window.ECO = {
    CAT_LBL, league: localStorage.getItem("eco-league") || null, leagues: null, data: {}, allAt: 0, loading: false, err: null,
    cat: localStorage.getItem("eco-cat") || "currency", q: "", favOnly: false,
    fav: new Set(JSON.parse(localStorage.getItem("eco-fav") || "[]")),
  });
  const loc = () => (S?.state?.lang === "en" ? "en-GB" : "tr-TR");
  // 3 significant digits below 100, whole numbers above: 0,00741 · 1,25 · 58.640
  E.num = (n) => (n == null || !isFinite(n) ? "—" : Math.abs(n) >= 100 ? Math.round(n).toLocaleString(loc()) : n.toLocaleString(loc(), { maximumSignificantDigits: 3 }));
  E.exPer = () => E.data.currency?.rates?.exalted ?? Object.values(E.data).find((d) => d?.rates)?.rates.exalted ?? null;
  E.div = (v) => `${E.num(v)} ${curIco("divine", 15)}`;
  E.ex = (v) => (E.exPer() ? `${E.num(v * E.exPer())} ${curIco("exalted", 15)}` : "—");
  // One value in the unit that reads best: Divine from 1 div up, Exalted below.
  E.val = (v) => (v >= 1 || !E.exPer() ? E.div(v) : E.ex(v));
  E.pct = (p) => (p == null ? '<span class="c-dim">—</span>' : `<span class="${p > 0.05 ? "c-good" : p < -0.05 ? "c-bad" : "c-dim"}">${p > 0 ? "+" : p < 0 ? "−" : ""}${E.num(Math.abs(p))}%</span>`);
  E.days = (l) => (l.spark ?? []).filter((x) => x != null).length;
  // Last day's move from the 7-day line (each point: % change since the line's first day).
  E.d24 = (l) => { const s = (l.spark ?? []).filter((x) => x != null); return s.length < 2 ? null : ((1 + s[s.length - 1] / 100) / (1 + s[s.length - 2] / 100) - 1) * 100; };
  E.spark = (l) => {
    const s = (l.spark ?? []).filter((x) => x != null);
    if (s.length < 2) return "";
    const lo = Math.min(...s), hi = Math.max(...s), w = 56, h = 16, k = (w - 2) / (s.length - 1);
    const pts = s.map((v, i) => `${(1 + i * k).toFixed(1)},${(h - 2 - ((v - lo) / (hi - lo || 1)) * (h - 4)).toFixed(1)}`).join(" ");
    return `<svg class="eco-sp" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><polyline points="${pts}" fill="none" stroke="${s[s.length - 1] >= s[0] ? "var(--good)" : "var(--bad)"}" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
  };
  E.vol = (v) => (v == null ? "—" : `${E.num(v)} ${curIco("divine", 14)}<span class="note">/${T("sa")}</span>`);
  // Official trade site: the currency exchange for exchange ids (same ids as poe.ninja), item search for gems.
  E.trade = (l, cat) => {
    const lg = encodeURIComponent(E.league ?? "Standard");
    if (cat === "lineage-support-gems") return `https://www.pathofexile.com/trade2/search/poe2/${lg}?q=${encodeURIComponent(JSON.stringify({ query: { type: l.name, status: { option: "online" } } }))}`;
    return `https://www.pathofexile.com/trade2/exchange/poe2/${lg}?q=${encodeURIComponent(JSON.stringify({ exchange: { status: { option: "online" }, have: [l.value >= 1 ? "divine" : "exalted"], want: [l.id] } }))}`;
  };
  E.art = (l) => (l.art ? `<img class="i" src="${esc(l.art)}" alt="" loading="lazy">` : `<span class="eco-noart"></span>`);
  E.ago = () => { const at = Object.values(E.data).map((d) => Date.parse(d?.fetchedAt)).filter(Boolean); if (!at.length) return ""; const m = Math.max(0, Math.round((Date.now() - Math.max(...at)) / 60000)); return m < 1 ? T("az önce") : m < 90 ? T("{n} dk önce", { n: m }) : T("{n} sa önce", { n: Math.round(m / 60) }); };
  E.source = () => Object.values(E.data)[0]?.source ?? "";
  // Every category's lines with their category ([{ ...line, cat }]).
  E.flat = () => Object.entries(E.data).flatMap(([cat, d]) => (d?.lines ?? []).map((l) => ({ ...l, cat })));
  E.rerender = (tabs) => {
    if (!tabs.includes(tab)) return;
    const f = document.activeElement, id = f?.id, pos = f?.selectionStart;
    render();
    if (id) { const n = document.getElementById(id); if (n) { n.focus(); if (pos != null && n.setSelectionRange) n.setSelectionRange(pos, pos); } }
  };
  // League list once, then the open category first (fast), then every category (search, favourites, Flip tab).
  E.load = async (force) => {
    if (E.loading) return;
    E.loading = true; E.err = null;
    try {
      E.leagues ??= await sky.call("economy:leagues");
      if (!E.league || !E.leagues.includes(E.league)) E.league = E.leagues[0];
      if (force) E.data = {};
      const cat = E.cat === "fav" ? "currency" : E.cat;
      if (!E.data[cat]) { const d = await sky.call("economy:list", E.league, cat); if (d) E.data[cat] = d; else E.err = T("Fiyatlar alınamadı. İnternet bağlantını kontrol edip yenile."); E.rerender(["economy", "flipping"]); }
      if (force || Date.now() - E.allAt > 10 * 60e3 || Object.keys(E.data).length < 3) { const all = await sky.call("economy:all", E.league); if (Object.keys(all).length) { E.data = all; E.allAt = Date.now(); E.err = null; } }
    } catch (e) { E.err = String(e.message ?? e); }
    E.loading = false;
    E.rerender(["economy", "flipping"]);
  };
  E.leagueChips = (attr) => (E.leagues ?? []).slice(0, 4).map((l) => `<button class="chip${l === E.league ? " on" : ""}" data-${attr}="${esc(l)}">${esc(l)}</button>`).join("");
  E.setLeague = (l) => { E.league = l; localStorage.setItem("eco-league", l); E.data = {}; E.allAt = 0; E.load(); };
  E.rateLine = () => {
    const r = Object.values(E.data).find((d) => d?.rates)?.rates;
    return r ? `<b class="eco-rate">1 ${curIco("divine", 20)} Divine = ${E.num(r.exalted)} ${curIco("exalted", 20)} Exalted</b><span class="note">· 1 Divine = ${E.num(r.chaos)} ${curIco("chaos", 15)} Chaos</span>` : `<b class="eco-rate">${E.loading ? T("Fiyatlar yükleniyor…") : "—"}</b>`;
  };

  /* ---------- the page: a calm table on the left, the picked item's seven days on the right ---------- */
  const favKey = (l) => `${l.cat}:${l.id}`, catAd = (c) => CAT_LBL[c] ?? c, kisa = (c) => catAd(c).split(" · ")[0];
  const yuz = (p) => (p == null ? `<span class="y2">—</span>` : `<span class="yn1 ${p > 0.05 ? "u" : p < -0.05 ? "a" : ""}">${Math.abs(p) > 0.05 ? I(p > 0 ? "arrow-up-line" : "arrow-down-line", 16) : ""}${S.state.lang === "en" ? `${E.num(Math.abs(p))}%` : `%${E.num(Math.abs(p))}`}</span>`);
  const resim = (l, s = 32) => (l.art ? `<img src="${esc(l.art)}" alt="" width="${s}" height="${s}" loading="lazy" data-ys="vip-diamond-line">` : `<span class="gyok" style="width:${s}px;height:${s}px">${I("vip-diamond-line", Math.round(s * 0.55))}</span>`);
  let gun = null; // the day the light stands on; null: today
  function lines() {
    const q = E.q.trim().toLocaleLowerCase(loc());
    let ls = q || E.cat === "fav" ? E.flat() : (E.data[E.cat]?.lines ?? []).map((l) => ({ ...l, cat: E.cat }));
    if (q) ls = ls.filter((l) => l.name.toLocaleLowerCase(loc()).includes(q));
    if (E.cat === "fav" && !q) ls = ls.filter((l) => E.fav.has(favKey(l)));
    const f = (l) => (E.fav.has(favKey(l)) ? 1 : 0);
    return ls.sort((a, b) => f(b) - f(a) || b.value - a.value);
  }
  const secili = (ls) => ls.find((l) => favKey(l) === E.sel) ?? ls[0] ?? null;
  function table() {
    const ls = lines(), many = !!E.q.trim() || E.cat === "fav";
    if (!ls.length) {
      if (E.loading || (!E.err && !Object.keys(E.data).length)) return `<div class="ecb" role="status"><p class="t18">${T("Fiyatlar yükleniyor…")}</p><div class="gs gzr"><i></i></div></div>`;
      if (E.err) return `<div class="ecb"><p class="t18 ecu">${I("alert-fill", 22)}${esc(E.err)}</p><button class="dg ana" data-ecore>${T("Tekrar dene")}</button></div>`;
      return `<div class="ecb"><p class="t18">${E.cat === "fav" && !E.q.trim() ? T("Henüz favori yok") : T("Eşleşen eşya yok.")}</p>${E.cat === "fav" && !E.q.trim() ? `<p class="y2">${T("Bir satırdaki yıldıza bas; favorilerin her listede en üstte görünür.")}</p>` : ""}</div>`;
    }
    const shown = ls.slice(0, 300), s = secili(ls);
    return `<table class="etb ect"><thead><tr><th>${T("Eşya")}</th><th>Divine</th><th class="az">Exalted</th><th>${T("7 gün")}</th><th class="az" data-ip="${T("Hacim: saatte el değiştiren değer (Divine).")}">${T("Hacim, saatte")}</th><th></th></tr></thead><tbody>${shown.map((l) => { const k = favKey(l), fv = E.fav.has(k), n = E.days(l), on = l === s; return `<tr data-c data-ecos="${esc(k)}" class="${on ? "on" : ""}">
      <td><div class="eca"><button class="yv hy" data-ecofav="${esc(k)}" aria-pressed="${fv}" aria-label="${esc(l.name)}: ${fv ? T("Favorilerden çıkar") : T("Favorilere ekle")}" data-ip="${fv ? T("Favorilerden çıkar") : T("Favorilere ekle")}">${I(fv ? "star-fill" : "star-line", 16)}</button><button class="ecn" data-ecoad="${esc(k)}" aria-pressed="${on}">${resim(l)}<span>${esc(l.name)}${many ? `<small>${esc(catAd(l.cat).replace(" · ", ", "))}</small>` : ""}</span></button></div></td>
      <td>${E.num(l.value)}</td><td class="az">${E.exPer() ? E.num(l.value * E.exPer()) : "—"}</td>
      <td${n < 7 ? ` data-ip="${esc(T("{n} günlük veri", { n }))}"` : ""}><span class="ecy">${E.spark(l)}${yuz(l.change7d)}</span></td>
      <td class="az y2">${l.volume == null ? "—" : E.num(l.volume)}</td><td><button class="yv" data-open="${esc(E.trade(l, l.cat))}" aria-label="${esc(l.name)}: ${T("Trade'de aç")}" data-ip="${T("Trade'de aç")}">${I("external-link-line", 16)}</button></td></tr>`; }).join("")}</tbody></table>${ls.length > shown.length ? `<p class="y2" style="padding:10px 12px">${T("{n} eşya daha: aramayı daralt.", { n: ls.length - shown.length })}</p>` : ""}`;
  }
  // The last seven days as values: [days ago, value], from the change line (each point: % since its first day).
  const gunler = (l) => { const s = l.spark ?? [], son = s.findLastIndex((x) => x != null); return s.map((x, i) => [son - i, x == null ? null : (l.value * (1 + x / 100)) / (1 + s[son] / 100)]).filter((x) => x[1] != null); };
  const gunAd = (n) => (n === 0 ? T("Bugün") : n === 1 ? T("Dün") : T("{n} gün önce", { n }));
  const birim = (v) => (v >= 1 || !E.exPer() ? [E.num(v), "divine"] : [E.num(v * E.exPer()), "exalted"]);
  const altYazi = (n, v) => { const o = v >= 1 || !E.exPer() ? (E.exPer() ? `${E.num(v * E.exPer())} exalted` : "") : `${E.num(v)} divine`; return `${gunAd(n)}${o ? `, ${o}` : ""}`; };
  function detay() {
    const l = secili(lines()); if (!l) return "";
    const G = gunler(l), d = E.d24(l), [n, c] = birim(l.value), fv = E.fav.has(favKey(l));
    return `<div class="bas1">${resim(l, 84)}<div><h2 class="t26">${esc(l.name)}</h2>${l.change7d == null ? `<p class="y2">${esc(kisa(l.cat))}</p>` : `<p class="y2 num">${T("7 günde {p}", { p: yuz(l.change7d) })}</p>`}${d == null ? "" : `<p class="y2 num">${T("Son günde {p}", { p: yuz(d) })}</p>`}</div></div>
      <p class="fyt num" id="ecofy">${n}${curIco(c, 36)}</p><p class="y2 num" id="ecoga">${altYazi(0, l.value)}</p>
      ${G.length > 1 ? `<div class="egri" id="ecoeg" role="slider" tabindex="0" aria-label="${T("Gün")}" aria-valuemin="0" aria-valuemax="${G.length - 1}"><svg></svg></div>` : `<p class="y2 ecg0">${T("7 günlük eğri için yeterli veri yok.")}</p>`}
      ${l.volume == null ? "" : `<p class="y2 num" style="margin-top:14px">${T("Saatte {n} divine değerinde el değiştiriyor.", { n: E.num(l.volume) })}</p>`}
      <div class="sat"><button class="dg ana" data-open="${esc(E.trade(l, l.cat))}">${T("Trade'de aç")}${I("external-link-line", 18)}</button><button class="dg yalin" data-ecofav="${esc(favKey(l))}" aria-pressed="${fv}">${I(fv ? "star-fill" : "star-line", 18)}${fv ? T("Favorilerden çıkar") : T("Favorilere ekle")}</button></div>`;
  }
  function egri() {
    const el = $("#ecoeg"), l = secili(lines()); if (!el || !l) return;
    const G = gunler(l), N = G.length - 1, g = gun = gun == null ? null : Math.min(gun, N), k = g ?? N, svg = el.querySelector("svg"), w = el.clientWidth, h = el.clientHeight, v = G.map((x) => x[1]), mn = Math.min(...v), mx = Math.max(...v);
    const X = (i) => 14 + (i * (w - 34)) / N, Y = (i) => h - 36 - ((v[i] - mn) / (mx - mn || 1)) * (h - 62);
    const yol = (a, b) => { let p = `M${X(a)} ${Y(a)}`; for (let i = a; i < b; i++) { const m = (X(i) + X(i + 1)) / 2; p += `C${m} ${Y(i)} ${m} ${Y(i + 1)} ${X(i + 1)} ${Y(i + 1)}`; } return p; };
    svg.innerHTML = `<path d="${yol(0, k)}" fill="none" stroke="var(--isik)" stroke-width="4" stroke-linecap="round"/>${k < N ? `<path d="${yol(k, N)}" fill="none" stroke="var(--cizgi)" stroke-width="3" stroke-linecap="round"/>` : ""}${v.map((_, i) => `<circle cx="${X(i)}" cy="${Y(i)}" r="${i === k ? 0 : 4}" fill="${i < k ? "var(--isik)" : "var(--cizgi)"}"/>`).join("")}<text x="${X(0)}" y="${h - 4}" fill="var(--yazi2)" font-size="13">${esc(gunAd(G[0][0]))}</text><text x="${X(N)}" y="${h - 4}" text-anchor="end" fill="var(--yazi2)" font-size="13">${T("Bugün")}</text><circle cx="${X(k)}" cy="${Y(k)}" r="17" fill="var(--isik)" opacity=".4"/><circle cx="${X(k)}" cy="${Y(k)}" r="11" fill="#fff"/>`;
    const [n, c] = birim(v[k]); $("#ecofy").innerHTML = `${n}${curIco(c, 36)}`; $("#ecoga").textContent = altYazi(G[k][0], v[k]);
    el.setAttribute("aria-valuenow", k); el.setAttribute("aria-valuetext", `${gunAd(G[k][0])}: ${n} ${c}`);
  }
  const gune = (e) => { const el = $("#ecoeg"), r = el.getBoundingClientRect(), N = Number(el.getAttribute("aria-valuemax")); gun = Math.max(0, Math.min(N, Math.round(((e.clientX - r.left - 14) / (r.width - 34)) * N))); egri(); };
  const listeYaz = () => { const t = $("#ecolist"), d = $("#ecodet"); if (t) t.innerHTML = table(); if (d) { d.innerHTML = detay(); egri(); } };
  const kacCip = () => (innerWidth >= 1340 ? 6 : innerWidth >= 1200 ? 5 : innerWidth >= 1000 ? 4 : 2);

  FEATURES.economy = {
    nav: { icon: "📈", label: "Ekonomi", title: "Ekonomi: currency değerleri, 7 günlük değişim, hacim" },
    noBuild: true, alem: true,
    view() {
      const cats = Object.keys(CAT_LBL).filter((c) => !Object.keys(E.data).length || E.data[c]), n = kacCip(), one = cats.slice(0, n), kal = cats.slice(n), r = Object.values(E.data).find((d) => d?.rates)?.rates;
      LISTE.odak(); queueMicrotask(egri);
      return `<div class="dolu"><div class="ygb"><div><h1>${T("Ekonomi")}</h1><p class="kur1">${r ? `1 ${curIco("divine", 32)} = ${E.num(r.exalted)} ${curIco("exalted", 32)}${r.chaos ? `<span class="y2">= ${E.num(r.chaos)} ${curIco("chaos", 26)}</span>` : ""}` : `<span class="y2">${E.loading ? T("Fiyatlar yükleniyor…") : ""}</span>`}</p></div><span class="bos"></span>
        ${E.ago() ? `<span class="y2 num ecz">poe.ninja, ${T("güncellendi: {t}", { t: E.ago() })}</span>` : ""}<button class="yv ecr" data-ecore aria-label="${T("Fiyatları yeniden al")}" data-ip="${T("Fiyatları yeniden al")}"${E.loading ? ' disabled aria-busy="true"' : ""}>${I("refresh-line", 18)}</button>
        ${E.leagues?.length ? LISTE.kutu("eco:lig", E.leagues.map((l) => [l, l]), E.league, (l) => { E.setLeague(l); render(); }, { ad: T("Lig"), cls: "sagda" }) : ""}</div>
      <div class="ygg ecg"><div class="ecs"><div class="ecu1"><div class="maq"><input class="aln" id="ecoq" value="${esc(E.q)}" placeholder="${T("Bütün kategorilerde ara: Omen, Perfect, Rune")}" aria-label="${T("Bütün kategorilerde ara")}" autocomplete="off" spellcheck="false"><button class="yv" data-ecoqx aria-label="${T("Aramayı temizle")}"${E.q ? "" : " hidden"}>${I("close-line", 18)}</button></div>
          <div class="cps"><button class="cp" data-ecocat="fav" aria-pressed="${E.cat === "fav"}">${I(E.cat === "fav" ? "star-fill" : "star-line", 16)}${T("Favoriler")}${E.fav.size ? ` <span class="num">${E.fav.size}</span>` : ""}</button>${one.map((c) => `<button class="cp" data-ecocat="${c}" aria-pressed="${E.cat === c}"${kisa(c) === catAd(c) ? "" : ` data-ip="${esc(catAd(c).replace(" · ", ", "))}"`}>${esc(kisa(c))}</button>`).join("")}${kal.length ? LISTE.kutu("eco:kat", kal.map((c) => [c, catAd(c).replace(" · ", ", ")]), kal.includes(E.cat) ? E.cat : null, kat, { ad: T("Diğer kategoriler"), yazi: esc(kal.includes(E.cat) ? kisa(E.cat) : T("Diğer")), cls: `eck${kal.includes(E.cat) ? " sec1" : ""}` }) : ""}</div></div>
        <div class="ecl kyd keep-scroll" id="ecolist">${table()}</div></div><aside class="det kyd keep-scroll" id="ecodet">${detay()}</aside></div></div>`;
    },
    onOpen() { E.load(); },
    onClick(t) {
      if (t.dataset.ecocat) return kat(t.dataset.ecocat), true;
      if (t.dataset.ecore != null) { E.load(true); render(); return true; }
      if (t.dataset.ecoqx != null) { E.q = ""; render(); $("#ecoq")?.focus(); return true; }
      if (t.dataset.ecofav) { const k = t.dataset.ecofav; E.sel ??= k; E.fav.has(k) ? E.fav.delete(k) : E.fav.add(k); localStorage.setItem("eco-fav", JSON.stringify([...E.fav])); render(); return true; }
      const tr = t.dataset.open ? null : t.closest?.("tr[data-ecos]");
      if (tr) { E.sel = tr.dataset.ecos; gun = null; document.querySelectorAll("tr[data-ecos]").forEach((x) => { x.classList.toggle("on", x === tr); x.querySelector(".ecn").setAttribute("aria-pressed", x === tr); }); $("#ecodet").innerHTML = detay(); egri(); return true; }
      return false;
    },
  };
  function kat(c) { E.cat = c; localStorage.setItem("eco-cat", c); E.q = ""; E.sel = gun = null; render(); $("#ecolist").scrollTop = 0; if (c !== "fav" && !E.data[c]) E.load(); }
  // Search updates only the list (the input keeps focus while typing).
  const ara = (v) => { E.q = v; E.sel = gun = null; listeYaz(); const x = $("[data-ecoqx]"); if (x) x.hidden = !v; };
  document.addEventListener("input", (e) => { if (e.target.id === "ecoq") ara(e.target.value); });
  document.addEventListener("keydown", (e) => {
    if (e.target.id === "ecoq" && e.key === "Escape") { e.target.value = ""; ara(""); }
    if (e.target.id === "ecoeg" && /^(Arrow(Left|Right)|Home|End)$/.test(e.key)) { e.preventDefault(); const N = Number(e.target.getAttribute("aria-valuemax")); gun = { ArrowLeft: Math.max(0, (gun ?? N) - 1), ArrowRight: Math.min(N, (gun ?? N) + 1), Home: 0, End: N }[e.key]; egri(); }
  });
  document.addEventListener("pointerdown", (e) => { const x = e.target.closest?.("#ecoeg"); if (!x) return; x.setPointerCapture(e.pointerId); gune(e); x.onpointermove = gune; x.onpointerup = x.onpointercancel = () => (x.onpointermove = null); });
  let cipN = kacCip();
  addEventListener("resize", () => { if (tab !== "economy" || S?.state?.collapsed) return; if (kacCip() !== cipN) { cipN = kacCip(); render(); } else egri(); });

  Object.assign(EN, {
    "Tekrar dene": "Try again", "Henüz favori yok": "No favourites yet", "Bir satırdaki yıldıza bas; favorilerin her listede en üstte görünür.": "Press the star on a row; your favourites show at the top of every list.",
    "Hacim, saatte": "Volume per hour", "Trade'de aç": "Open on trade", "Bugün": "Today", "Dün": "Yesterday", "{n} gün önce": "{n} days ago", "7 günde {p}": "{p} in 7 days", "Son günde {p}": "{p} in the last day", "Gün": "Day",
    "7 günlük eğri için yeterli veri yok.": "Not enough data yet for the 7-day line.", "Saatte {n} divine değerinde el değiştiriyor.": "{n} divine worth changes hands per hour.",
    "güncellendi: {t}": "updated {t}", "Lig": "League", "Bütün kategorilerde ara: Omen, Perfect, Rune": "Search all categories: Omen, Perfect, Rune", "Bütün kategorilerde ara": "Search all categories", "Aramayı temizle": "Clear the search", "Diğer kategoriler": "Other categories",
    "Ekonomi": "Economy",
    "Ekonomi: currency değerleri, 7 günlük değişim, hacim": "Economy: currency values, 7-day change, volume",
    "sa": "h",
    "az önce": "just now",
    "{n} dk önce": "{n} min ago", "{n} sa önce": "{n} h ago",
    "Fiyatlar alınamadı. İnternet bağlantını kontrol edip yenile.": "Couldn't get prices. Check your internet connection and refresh.",
    "Fiyatlar yükleniyor…": "Loading prices…",
    "Eşleşen eşya yok.": "No matching items.",
 "7 gün": "7 days",
 "Hacim": "Volume",
 "Favorilerden çıkar": "Remove from favourites",
 "Favorilere ekle": "Add to favourites",
 "{n} günlük veri": "{n} days of data",
 "{n} eşya daha: aramayı daralt.": "{n} more items: narrow the search.",
 "Fiyatları yeniden al": "Fetch prices again",
 "Yenile": "Refresh",
 "Hacim: saatte el değiştiren değer (Divine).": "Volume: value traded per hour (Divine).",
 "Favoriler": "Favourites",
  });
})();
