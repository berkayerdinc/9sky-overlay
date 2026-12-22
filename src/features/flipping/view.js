// Yatırım & Flip tab: (a) currency-exchange flip candidates, (b) early-league investment list, both from
// the Ekonomi data (window.ECO, economy/main.mjs). poe.ninja gives one value per item (no separate
// buy/sell price), so scores use liquidity (volume) and direction (trend), each formula shown in one line.
// Information only: the app never buys or sells.
(() => {
  const F = { cat: localStorage.getItem("flip-cat") || "all", sec: localStorage.getItem("flip-sec") || "flip", on: null };
  const E = () => window.ECO;
  const BASE = new Set(["divine", "exalted", "chaos"]); // the units themselves
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  // Liquidity 0–1: log10(1 + Divine traded per hour) / 4 → 10 div/h ≈ 0,26 · 100 ≈ 0,5 · 1000 ≈ 0,75 · 10 000+ = 1.
  const liq = (l) => clamp(Math.log10(1 + (l.volume ?? 0)) / 4, 0, 1);
  // Flip: 100 × L × (0,5 + 0,5 × last-day move / 50 %, held in −1…+1).
  const flipScore = (l) => { const d = E().d24(l); return Math.round(100 * liq(l) * (0.5 + 0.5 * clamp((d ?? 0) / 50, -1, 1))); };
  // Investment: 100 × (7-day rise, capped at 300 %) / 300 × L.
  const invScore = (l) => Math.round(100 * (clamp(l.change7d ?? 0, 0, 300) / 300) * liq(l));
  // What the numbers mean, as icon + word: [text, meaning, icon].
  const hints = (l) => {
    const v = l.volume ?? 0, d = E().d24(l), h = [];
    h.push(v >= 100 ? ["hızlı satılır", "iyi", "checkbox-circle-fill"] : v >= 10 ? ["rahat satılır", "iyi", "checkbox-circle-fill"] : v >= 1 ? ["yavaş satılır", "idare", "alert-fill"] : ["az işlem: riskli", "zayif", "spam-fill"]);
    if (d != null && Math.abs(d) >= 25) h.push(["çok dalgalı", "idare", "alert-fill"]);
    else if (d != null && d >= 5) h.push(["yükselişte", "iyi", "arrow-up-line"]);
    else if (d != null && d <= -5) h.push(["düşüşte", "zayif", "arrow-down-line"]);
    if (v && l.value && v / l.value < 5) h.push(["tanesi pahalı: alıcı az", "idare", "alert-fill"]);
    if (E().days(l) < 3) h.push(["az veri", "idare", "alert-fill"]);
    return h.map(([t, c, i]) => `<span class="drm ${c}">${I(i, 16)}${T(t)}</span>`).join("");
  };
  const key = (l) => `${l.cat}:${l.id}`, inv = () => F.sec === "inv";
  const yz = (p) => (p == null ? "—" : `<span class="yn1 ${p > 0.05 ? "u" : p < -0.05 ? "a" : ""}">${Math.abs(p) > 0.05 ? I(p > 0 ? "arrow-up-line" : "arrow-down-line", 16) : ""}${S.state.lang === "en" ? `${E().num(Math.abs(p))}%` : `%${E().num(Math.abs(p))}`}</span>`);
  const res = (l, s) => (l.art ? `<img src="${esc(l.art)}" alt="" width="${s}" height="${s}" loading="lazy" data-ys="vip-diamond-line">` : rhGyok("vip-diamond-line", s));
  const flips = () => E().flat().filter((l) => (F.cat === "all" || l.cat === F.cat) && !BASE.has(l.id) && (l.volume ?? 0) >= 1).map((l) => ({ ...l, s: flipScore(l) })).sort((a, b) => b.s - a.s).slice(0, 25);
  const invs = () => E().flat().filter((l) => !BASE.has(l.id) && (l.volume ?? 0) >= 5 && (l.change7d ?? 0) > 0).map((l) => ({ ...l, s: invScore(l) })).sort((a, b) => b.s - a.s || b.volume - a.volume).slice(0, 50);
  const move = (l) => (inv() ? l.change7d : E().d24(l)) ?? 0;

  /** The price road: cheap on the left, dear on the right; what rises stands above it, what falls hangs below. */
  function road(L, on) {
    const W = Math.max(380, (document.getElementById("fl-yol")?.clientWidth ?? innerWidth - (innerWidth < 900 ? 330 : innerWidth < 1100 ? 400 : 470))), dar = W < 520, N = L.slice(0, dar ? 9 : 16), H = 236, D = N.map(move), dus = D.some((d) => d < -0.05), y0 = dus ? 126 : H - 46, enb = Math.max(1, ...D.map(Math.abs));
    if (N.length < 2) return "";
    const lg = N.map((l) => Math.log10(l.value)), mn = Math.min(...lg), mx = Math.max(...lg), put = [];
    N.forEach((l, i) => {
      const r = Math.round(30 + 22 * (l.s / (N[0].s || 1))) / 2, k = Math.sign(D[i]) * Math.sqrt(Math.abs(D[i]) / enb);
      let x = 34 + ((lg[i] - mn) / (mx - mn || 1)) * (W - 78), y = y0 - (k >= 0 ? 1 : -1) * (r + 12) - k * (dus ? 48 : 108); x = Math.round(x); y = Math.round(y);
      const hit = (a, b) => put.some((p) => Math.hypot(p.x - a, p.y - b) < p.r + r + 6), yon = k >= 0 ? -1 : 1, son = k >= 0 ? r + 4 : H - 30;
      ara: for (let j = 0; hit(x, y) && j < 60; j++) for (const b of [0, 16, 32, 48]) { const t = x + (j % 2 ? 1 : -1) * j * 6, u = y + yon * b; if (t > 26 && t < W - 26 && (yon < 0 ? u >= son : u <= son) && !hit(t, u)) { x = t; y = u; break ara; } }
      put.push({ l, x, y, r });
    });
    const o = put.find((p) => p.l === on), eg = (x) => y0 - 6 * ((x - W / 2) / (W / 2)) ** 2;
    const bir = (l) => E().val(l.value), p0 = N[lg.indexOf(mn)], p1 = N[lg.indexOf(mx)];
    return `<svg width="${W}" height="${H}" aria-hidden="true"><path d="M8 ${eg(8)}Q${W / 2} ${y0 + 6} ${W - 8} ${eg(W - 8)}" fill="none" stroke="var(--cizgi)" stroke-width="3" stroke-linecap="round"/>${put.map((p) => `<line x1="${p.x}" x2="${p.x}" y1="${y0}" y2="${p.y}" stroke="${p === o ? "var(--isik)" : "var(--cizgi)"}" stroke-width="${p === o ? 3 : 1.5}"/><circle cx="${p.x}" cy="${y0}" r="${p === o ? 7 : 3.5}" fill="${p === o ? "#fff" : "var(--isik)"}"/>`).join("")}</svg>
      ${put.map((p) => `<button class="fl-n" data-flsec="${esc(key(p.l))}" aria-pressed="${p === o}" aria-label="${esc(p.l.name)}" data-ip="${esc(p.l.name)}|${esc(T(inv() ? "Puan {n}" : "Skor {n}", { n: p.l.s }))}" style="left:${p.x - p.r - 4}px;top:${p.y - p.r - 4}px;width:${p.r * 2 + 8}px;height:${p.r * 2 + 8}px">${res(p.l, p.r * 2)}</button>`).join("")}
      <span class="fl-uc y2 num">${T("ucuz")} ${bir(p0)}</span><span class="fl-uc sag y2 num">${T("pahalı")} ${bir(p1)}</span><span class="fl-ek y2">${I("arrow-up-line", 16)}${T(inv() ? "7 günde yükselen" : "24 saatte yükselen")}</span>${dus ? `<span class="fl-ek alt y2">${I("arrow-down-line", 16)}${T("24 saatte düşen")}</span>` : ""}`;
  }
  const table = (L, on) => `<table class="etb fl-t"><thead><tr><th>${T("Eşya")}</th><th>${T(inv() ? "Puan" : "Skor")}</th><th>${T("Değer")}</th>${inv() ? "" : `<th class="az">${T("24 sa")}</th>`}<th>${T("7 gün")}</th><th class="az" data-ip="${T("Hacim: saatte el değiştiren değer (Divine).")}">${T("Hacim, saatte")}</th><th></th></tr></thead><tbody>${L.map((l, i) => `<tr data-c data-flrow="${esc(key(l))}" class="${l === on ? "on" : ""}">
      <td><button class="fl-ad" data-flsec="${esc(key(l))}" aria-pressed="${l === on}"><span class="fl-no num">${i + 1}</span>${res(l, 36)}<span><b>${esc(l.name)}</b><small>${inv() || F.cat === "all" ? `<span class="y2">${esc((E().CAT_LBL[l.cat] ?? l.cat).replace(" · ", ", "))}</span>` : ""}${hints(l)}</small></span></button></td>
      <td><span class="fl-s"><b>${l.s}</b><i><u style="width:${l.s}%"></u></i></span></td><td><b class="fl-d">${E().val(l.value)}</b></td>${inv() ? "" : `<td class="az">${yz(E().d24(l))}</td>`}<td><span class="fl-y">${inv() ? E().spark(l) : ""}${yz(l.change7d)}</span></td><td class="az y2">${l.volume == null ? "—" : `${E().num(l.volume)} ${curIco("divine", 16)}`}</td>
      <td><button class="yv" data-open="${esc(E().trade(l, l.cat))}" aria-label="${esc(l.name)}: ${T("Trade'de aç")}" data-ip="${T("Trade'de aç")}">${I("external-link-line", 16)}</button></td></tr>`).join("")}</tbody></table>`;
  const detay = (l) => `${l ? `<p class="y2">${T(inv() ? "Seçtiğin yatırım" : "Seçtiğin aday")}</p><div class="fl-b">${res(l, 72)}<h2 class="t26">${esc(l.name)}</h2></div>
      <p class="fl-p num"><b>${l.s}</b><span class="y2">/ 100 ${T(inv() ? "puan" : "skor")}</span></p><div class="fl-h">${hints(l)}</div>
      <dl class="fl-dl num"><div><dt>${T("Değer")}</dt><dd>${E().val(l.value)}</dd></div><div><dt>${T("Son 24 saat")}</dt><dd>${yz(E().d24(l))}</dd></div><div><dt>${T("7 gün")}</dt><dd>${yz(l.change7d)}</dd></div><div><dt>${T("Saatlik hacim")}</dt><dd>${l.volume == null ? "—" : `${E().num(l.volume)} ${curIco("divine", 20)}`}</dd></div></dl>
      <div class="sat"><button class="dg ana" data-open="${esc(E().trade(l, l.cat))}">${T("Trade'de aç")}${I("external-link-line", 18)}</button></div>` : ""}
    <section class="fl-a"><h3>${T(inv() ? "Puan nasıl çıkıyor?" : "Skor nasıl çıkıyor?")}</h3><p>${T(inv() ? "100 × 7 günlük artış (en fazla %300) ÷ 300 × likidite. Saatte 5 Divine'dan az işlem görenler ve düşenler listede yok. Divine, Exalted ve Chaos birim olduğu için dahil değil." : "100 × likidite × yön. Yön son 24 saatteki değişimdir: %50 artış tam puan, %50 düşüş sıfır.")}</p><p>${T("Likidite = log₁₀(1 + saatlik hacim) ÷ 4. Saatte 10.000 Divine el değiştiriyorsa tamdır.")}</p>${inv() ? "" : `<p>${T("Alış ve satış fiyatı ayrı ayrı bilinmediği için aradaki fark değil, hacim ve yön kullanılır. Kârını exchange'deki kendi alış ve satış kurun belirler.")}</p>`}</section>
    <section class="fl-a"><h3>${T("Karar senin")}</h3><p>${T("Bunlar bilgi, yatırım tavsiyesi değil. Fiyatlar hızla değişebilir. Uygulama alım satım yapmaz, her işlemi oyunda sen yaparsın.")}</p></section>`;
  const kac = () => (innerWidth >= 1200 ? 5 : innerWidth >= 1000 ? 4 : 2);
  function kat(c) { F.cat = c; F.on = null; localStorage.setItem("flip-cat", c); render(); const e = document.getElementById("fl-ls"); if (e) e.scrollTop = 0; }

  FEATURES.flipping = {
    nav: { icon: "💹", label: "Yatırım & Flip", title: "Yatırım & Flip: hareketli ve likit currency'ler (bilgi, tavsiye değil)" },
    noBuild: true, alem: true,
    view() {
      const e = E(), h1 = `<h1>${T("Yatırım & Flip")}</h1>`;
      if (!e) return `<div class="dolu"><div class="ygb">${h1}</div><div class="fl-tek"><p class="t18">${T("Ekonomi verisi yok.")}</p></div></div>`;
      const ready = Object.keys(e.data).length > 3, r = Object.values(e.data).find((d) => d?.rates)?.rates, L = !ready ? [] : inv() ? invs() : flips(), on = L.find((l) => key(l) === F.on) ?? L[0], cats = Object.keys(e.data), one = cats.slice(0, kac()), kal = cats.slice(kac()), ad = (c) => (e.CAT_LBL[c] ?? c).replace(" · ", ", ");
      LISTE.odak(); if (ready) queueMicrotask(ciz);
      return `<div class="dolu"><div class="ygb"><div>${h1}<p class="kur1">${r ? `1 ${curIco("divine", 32)} = ${e.num(r.exalted)} ${curIco("exalted", 32)}${r.chaos ? `<span class="y2">= ${e.num(r.chaos)} ${curIco("chaos", 26)}</span>` : ""}` : ""}</p></div><span class="bos"></span>
        ${e.ago() ? `<span class="y2 num ecz">poe.ninja, ${T("güncellendi: {t}", { t: e.ago() })}</span>` : ""}<button class="yv ecr" data-flre aria-label="${T("Fiyatları yeniden al")}" data-ip="${T("Fiyatları yeniden al")}"${e.loading ? ' disabled aria-busy="true"' : ""}>${I("refresh-line", 18)}</button>
        ${e.leagues?.length ? LISTE.kutu("fl:lig", e.leagues.map((l) => [l, l]), e.league, (l) => { e.setLeague(l); render(); }, { ad: T("Lig"), cls: "sagda" }) : ""}</div>
        ${!ready ? `<div class="fl-tek">${e.err ? `<p class="t18">${esc(e.err)}</p><button class="dg ana" data-flre>${T("Tekrar dene")}</button>` : `<p class="t18" role="status">${T("Fiyatlar yükleniyor…")}</p><div class="gs gzr"><i></i></div>`}</div>` : `<div class="fl-g"><div class="fl-sol"><div class="fl-ust"><div class="fl-sk" role="tablist" aria-label="${T("Yatırım & Flip")}"><button role="tab" data-fltab="flip" aria-selected="${!inv()}" tabindex="${inv() ? -1 : 0}">${T("Flip adayları")}</button><button role="tab" data-fltab="inv" aria-selected="${inv()}" tabindex="${inv() ? 0 : -1}">${T("Erken lig yatırımı, ilk 50")}</button></div>
          ${inv() ? "" : `<div class="cps"><button class="cp" data-flcat="all" aria-pressed="${F.cat === "all"}">${T("Hepsi")}</button>${one.map((c) => `<button class="cp" data-flcat="${c}" aria-pressed="${F.cat === c}">${esc(ad(c).split(",")[0])}</button>`).join("")}${kal.length ? LISTE.kutu("fl:kat", kal.map((c) => [c, ad(c)]), kal.includes(F.cat) ? F.cat : null, kat, { ad: T("Diğer kategoriler"), yazi: esc(kal.includes(F.cat) ? ad(F.cat).split(",")[0] : T("Diğer")), cls: `fl-kt${kal.includes(F.cat) ? " sec1" : ""}` }) : ""}</div>`}</div>
          <div class="fl-ls kyd keep-scroll" id="fl-ls">${L.length ? `<div class="fl-yol${L.length < 2 ? " yok" : ""}" id="fl-yol"></div>${table(L, on)}` : `<p class="t18 fl-bs">${T(inv() ? "Şu an yükselen ve yeterince işlem gören eşya yok." : "Bu kategoride saatte 1 Divine'dan fazla işlem gören eşya yok.")}</p>`}</div></div><aside class="fl-det kyd keep-scroll" id="fl-det">${detay(on)}</aside></div>`}</div>`;
    },
    onOpen() { E()?.load(); },
    onClick(t) {
      const d = t.dataset;
      if (d.fltab) { F.sec = d.fltab; F.on = null; localStorage.setItem("flip-sec", F.sec); render(); $("#fl-ls").scrollTop = 0; return true; }
      if (d.flcat) { kat(d.flcat); return true; }
      if (d.flre != null) { E().load(true); render(); return true; }
      const k = d.flsec ?? (d.open ? null : t.closest?.("tr[data-flrow]")?.dataset.flrow);
      if (k) { F.on = k; const L = inv() ? invs() : flips(), on = L.find((l) => key(l) === k); $("#fl-det").innerHTML = detay(on); document.querySelectorAll("tr[data-flrow]").forEach((x) => { x.classList.toggle("on", x.dataset.flrow === k); x.querySelector(".fl-ad").setAttribute("aria-pressed", x.dataset.flrow === k); }); ciz(); return true; }
      return false;
    },
  };
  /** The road needs the column's real width, so it is drawn after the page. */
  function ciz() { const e = document.getElementById("fl-yol"); if (!e) return; const L = inv() ? invs() : flips(), h = road(L, L.find((l) => key(l) === F.on) ?? L[0]); e.innerHTML = h; }
  addEventListener("resize", () => { if (tab === "flipping" && !S?.state?.collapsed) render(); });

  Object.assign(EN, {
    "Puan {n}": "Score {n}", "Skor {n}": "Score {n}", "ucuz": "cheap", "pahalı": "dear", "24 saatte yükselen": "Up in 24 hours", "24 saatte düşen": "Down in 24 hours", "7 günde yükselen": "Up in 7 days", "Hacim, saatte": "Volume per hour", "Hacim: saatte el değiştiren değer (Divine).": "Volume: value traded per hour (Divine).", "Trade'de aç": "Open on trade",
    "Seçtiğin yatırım": "Your pick", "Seçtiğin aday": "Your pick", "puan": "score", "skor": "score", "Son 24 saat": "Last 24 hours", "Saatlik hacim": "Volume per hour", "Puan nasıl çıkıyor?": "How the score works", "Skor nasıl çıkıyor?": "How the score works",
    "100 × 7 günlük artış (en fazla %300) ÷ 300 × likidite. Saatte 5 Divine'dan az işlem görenler ve düşenler listede yok. Divine, Exalted ve Chaos birim olduğu için dahil değil.": "100 × 7-day rise (at most 300%) ÷ 300 × liquidity. Items trading under 5 Divine per hour and falling items are left out. Divine, Exalted and Chaos are the units, so they are not included.",
    "100 × likidite × yön. Yön son 24 saatteki değişimdir: %50 artış tam puan, %50 düşüş sıfır.": "100 × liquidity × direction. Direction is the change over the last 24 hours: a 50% rise is full marks, a 50% fall is zero.",
    "Likidite = log₁₀(1 + saatlik hacim) ÷ 4. Saatte 10.000 Divine el değiştiriyorsa tamdır.": "Liquidity = log₁₀(1 + volume per hour) ÷ 4. It is full when 10,000 Divine changes hands per hour.",
    "Alış ve satış fiyatı ayrı ayrı bilinmediği için aradaki fark değil, hacim ve yön kullanılır. Kârını exchange'deki kendi alış ve satış kurun belirler.": "Buy and sell prices aren't known separately, so volume and direction are used instead of a spread. Your own buy and sell rates on the exchange decide your profit.",
    "Karar senin": "Your call", "Bunlar bilgi, yatırım tavsiyesi değil. Fiyatlar hızla değişebilir. Uygulama alım satım yapmaz, her işlemi oyunda sen yaparsın.": "This is information, not financial advice. Prices can change fast. The app never buys or sells; you make every trade yourself in game.",
    "Erken lig yatırımı, ilk 50": "Early-league investment, top 50", "güncellendi: {t}": "updated {t}", "Fiyatları yeniden al": "Fetch prices again", "Lig": "League", "Tekrar dene": "Try again", "Fiyatlar yükleniyor…": "Loading prices…", "Diğer kategoriler": "Other categories", "Diğer": "Other", "7 gün": "7 days", "Eşya": "Item",
    "Yatırım & Flip": "Invest & Flip",
    "Yatırım & Flip: hareketli ve likit currency'ler (bilgi, tavsiye değil)": "Invest & Flip: moving, liquid currency (information, not advice)",
    "Ekonomi verisi yok.": "No economy data.",
    "Flip adayları": "Flip candidates",
    "Hepsi": "All",
    "Skor": "Score",
    "tanesi pahalı: alıcı az": "pricey each: few buyers",
    "Puan": "Score",
    "Bu kategoride saatte 1 Divine'dan fazla işlem gören eşya yok.": "No item in this category trades more than 1 Divine per hour.",
    "Şu an yükselen ve yeterince işlem gören eşya yok.": "No item is rising with enough trading right now.",
    "Değer": "Value",
    "24 sa": "24 h",
    "hızlı satılır": "sells fast",
    "rahat satılır": "sells easily",
    "yavaş satılır": "sells slowly",
    "az işlem: riskli": "few trades: risky",
    "çok dalgalı": "very volatile",
    "yükselişte": "rising",
    "düşüşte": "falling",
    "az veri": "little data",
  });
})();
