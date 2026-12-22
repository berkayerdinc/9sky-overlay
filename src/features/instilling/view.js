// Instilling: three Distilled/Liquid Emotions in order → the notable they instil on an amulet
// (data/recipes.js, built from the site's instilling.json). Pick emotions into the 3 slots, or search a
// notable and load its recipe. Art comes from ninthskygames.com (emotion icons, passive tree sprite).
(() => {
  const SITE = "https://ninthskygames.com";
  const IN = { slots: [], q: "", shown: 30, dev: 12, loading: false };
  const D = () => window.INSTILL_DATA;
  const emo = (n) => D().emotions[n - 1]; // [name, short, art]
  const eIco = (n, s = 34) => `<img class="in-e" src="${SITE}${esc(emo(n)[2])}" width="${s}" height="${s}" alt="" draggable="false" data-ys="drop-line">`;
  const nIco = (r, s = 44) => { const ic = r[2]; if (!ic) return `<span class="in-n" style="width:${s}px;height:${s}px"></span>`; const [w, h] = D().sheet, k = (s - 4) / ic[2];
    return `<span class="in-n" style="width:${s}px;height:${s}px"><i style="width:${s - 4}px;height:${s - 4}px;background-image:url(${SITE}/img/poe2/tree/skills.webp);background-size:${w * k}px ${h * k}px;background-position:-${ic[0] * k}px -${ic[1] * k}px"></i></span>`; };
  const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
  const sorted = (a) => a.slice().sort((x, y) => x - y).join(",");

  const tier = (n) => emo(n)[0].replace(/ ?Liquid.*$/, "") || "Liquid";
  const list = (rows) => `<ul class="in-ls">${rows.map((r) => `<li><button data-in-load="${D().recipes.indexOf(r)}" data-ip="${T("Bu tarifi yuvalara yükle")}">${nIco(r, 48)}<span class="in-ad"><b>${esc(r[0])}</b><span class="y2">${r[1].map(esc).join(", ")}</span></span><span class="in-tr">${r[3].map((n) => eIco(n, 30)).join("")}</span></button></li>`).join("")}</ul>`;
  const kayit = () => D().recipes.find((r) => same(r[3], IN.slots));
  // The road of the recipe: three emotions, then the notable. X in per cent, the same curve for the line and the stops.
  const X = [7, 34, 61, 90], Y = (x) => 58 - 34 * ((x - 50) / 50) ** 2;
  function yol() {
    const s = IN.slots, hit = s.length === 3 ? kayit() : null, son = hit ? X[3] : s.length ? X[s.length - 1] : X[0], P = (a, b) => { const p = []; for (let x = a; x <= b + 0.01; x += 1) p.push(`${x} ${Y(x).toFixed(2)}`); return `M${p.join("L")}`; };
    return `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${P(X[0], X[3])}" stroke="var(--cizgi)" stroke-width="3"/><path d="${P(X[0], son)}" stroke="var(--isik)" stroke-width="5"/></svg>
      ${[0, 1, 2].map((k) => `<div class="in-yv${k === s.length ? " sira" : ""}" style="left:${X[k]}%;top:${Y(X[k])}%">${s[k] ? `<button data-in-rm="${k}" aria-label="${esc(emo(s[k])[0])}: ${T("Çıkar")}" data-ip="${esc(emo(s[k])[0])}|${T("Çıkarmak için bas")}">${eIco(s[k], 64)}</button><b>${esc(emo(s[k])[1])}</b>` : `<span class="in-bs num">${k + 1}</span><b class="y2">${k === s.length ? T("sıradaki") : ""}</b>`}</div>`).join("")}
      <div class="in-yv in-sn${hit ? " var" : ""}" style="left:${X[3]}%;top:${Y(X[3])}%"><span class="in-bs">${hit ? nIco(hit, 92) : I(s.length === 3 ? "close-line" : "question-line", 36)}</span><b class="${hit ? "" : "y2"}">${hit ? "Amulet" : "Notable"}</b></div>`;
  }
  /** The answer in words: what the chosen order gives. */
  function cevap() {
    const s = IN.slots, hit = s.length === 3 ? kayit() : null;
    const [h, alt] = hit ? [esc(hit[0]), `<ul class="in-st">${hit[1].map((x) => `<li>${esc(x)}</li>`).join("")}</ul><p class="y2">${T("Amulet'e anoint: Instill, bu 3 duygu bu sırayla.")}</p>`]
      : s.length === 3 ? [T("Bu sırayla bir notable yok"), `<p class="y2">${T("Aynı duyguları başka sırayla dene.")}</p>`]
      : s.length ? [T(s.length === 1 ? "İki duygu daha" : "Bir duygu daha"), `<p class="y2">${T("{n} notable bu sırayla başlıyor.", { n: D().recipes.filter((r) => same(r[3].slice(0, s.length), s)).length })}</p>`]
      : [T("Üç duygu seç"), `<p class="y2">${T("Bastığın sırayla 1., 2. ve 3. yuvaya girer. Sıra önemli: aynı üç duygu başka sırayla başka notable verir.")}</p>`];
    return `<h1 class="${hit && hit[0].length > 20 ? "uz" : ""}">${h}</h1>${alt}<div class="sat">${s.length ? `<button class="dg yalin sola" data-in-clear>${I("arrow-go-back-line", 18)}${T("Temizle")}</button>` : ""}</div>`;
  }
  /** Under the emotions: what starts this way, or the same three in another order. */
  function devam() {
    const s = IN.slots, R = D().recipes; if (!s.length) return "";
    if (s.length < 3) { const m = R.filter((r) => same(r[3].slice(0, s.length), s)), n = IN.dev; return m.length ? `<section class="in-bl"><h2 class="t26">${T("Bu sırayla başlayanlar")}<span class="y2 num">${m.length}</span></h2>${list(m.slice(0, n))}${m.length > n ? `<button class="dg yalin sola" data-in-dev>${T("Daha fazla göster ({n})", { n: m.length - n })}${I("arrow-down-s-line", 18)}</button>` : ""}</section>` : ""; }
    const hit = kayit(), o = R.filter((r) => r !== hit && sorted(r[3]) === sorted(s));
    return o.length ? `<section class="in-bl"><h2 class="t26">${T("Aynı duygular, başka sıra")}<span class="y2 num">${o.length}</span></h2>${list(o)}</section>` : "";
  }
  function search() {
    const q = IN.q.trim().toLowerCase(), R = D().recipes;
    if (!q) return `<p class="y2 in-ip">${T("{n} notable var. İsim ya da etki yaz, örneğin life ya da Abasement.", { n: R.length })}</p>${list(R.slice(0, IN.shown))}${more(R)}`;
    const byName = R.filter((r) => r[0].toLowerCase().includes(q)), byStat = R.filter((r) => !byName.includes(r) && r[1].some((x) => x.toLowerCase().includes(q)));
    byName.sort((a, b) => (b[0].toLowerCase().startsWith(q) - a[0].toLowerCase().startsWith(q)) || a[0].localeCompare(b[0]));
    const all = [...byName, ...byStat];
    return all.length ? `<p class="y2 num in-ip">${T("{n} sonuç", { n: all.length })}</p>${list(all.slice(0, IN.shown))}${more(all)}` : `<p class="t18 in-ip">${T("Eşleşen notable yok.")}</p>`;
  }
  const more = (all) => (all.length > IN.shown ? `<button class="dg yalin sola" data-in-more>${T("Daha fazla göster ({n})", { n: all.length - IN.shown })}${I("arrow-down-s-line", 18)}</button>` : "");
  function view() {
    if (!D()) { load(); return `<div class="dolu"><div class="in-sah"><div class="in-cv"><h1>Instilling</h1><p class="y2" role="status">${T("Tarifler yükleniyor…")}</p></div></div><div class="in-g"></div></div>`; }
    keepFocus();
    const G = [...new Set(D().emotions.map((_, i) => tier(i + 1)))];
    return `<div class="dolu"><div class="in-sah"><div class="in-cv">${cevap()}</div><div class="in-yol">${yol()}</div></div>
      <div class="in-g"><div class="in-a kyd keep-scroll" id="in-sol"><h2 class="t26">${T("Duygular")}</h2><div class="in-em">${G.map((g) => `<div role="group" aria-label="${esc(g)}"><p class="y2">${esc(g)}</p><div>${D().emotions.map((e, i) => (tier(i + 1) === g ? `<button data-in-add="${i + 1}" aria-pressed="${IN.slots.includes(i + 1)}" data-ip="${esc(e[0])}">${eIco(i + 1, 44)}<b>${esc(e[1])}</b></button>` : "")).join("")}</div></div>`).join("")}</div>${devam()}</div>
        <div class="in-b"><div class="in-ar"><h2 class="t26">${T("Notable'dan başla")}</h2><input class="aln" id="in-q" placeholder="${T("Notable adı ya da etkisi")}" aria-label="${T("Notable ara")}" value="${esc(IN.q)}" autocomplete="off" spellcheck="false"></div><div id="in-res" class="in-rs kyd keep-scroll">${search()}</div></div></div></div>`;
  }
  function keepFocus() {
    const a = document.activeElement; if (a?.id !== "in-q") return;
    const s = a.selectionStart; queueMicrotask(() => { const x = document.getElementById("in-q"); if (x) { x.focus(); x.setSelectionRange(s, s); } });
  }
  function load() {
    if (IN.loading) return; IN.loading = true;
    const s = document.createElement("script"); s.src = "features/instilling/data/recipes.js"; s.onload = () => { if (tab === "instilling") render(); }; document.body.appendChild(s);
  }
  document.addEventListener("input", (e) => { if (e.target.id === "in-q") { IN.q = e.target.value; IN.shown = 30; const r = document.getElementById("in-res"); if (r) r.innerHTML = search(); } });

  Object.assign(EN, {
    "Çıkarmak için bas": "Press to remove", "sıradaki": "next", "Amulet'e anoint: Instill, bu 3 duygu bu sırayla.": "Anoint an amulet: Instill, these 3 emotions in this order.", "Bu sırayla bir notable yok": "No notable for this order", "Aynı duyguları başka sırayla dene.": "Try the same emotions in another order.",
    "İki duygu daha": "Two more emotions", "Bir duygu daha": "One more emotion", "{n} notable bu sırayla başlıyor.": "{n} notables start in this order.", "Üç duygu seç": "Pick three emotions", "Bastığın sırayla 1., 2. ve 3. yuvaya girer. Sıra önemli: aynı üç duygu başka sırayla başka notable verir.": "They fill slots 1, 2 and 3 in the order you press. Order matters: the same three emotions in another order give another notable.",
    "Bu sırayla başlayanlar": "Starting in this order", "{n} notable var. İsim ya da etki yaz, örneğin life ya da Abasement.": "{n} notables. Type a name or an effect, such as life or Abasement.", "Notable'dan başla": "Start from the notable", "Notable adı ya da etkisi": "Notable name or effect",
    "Instilling": "Instilling", "Instilling: duygulardan notable, notable'dan duygular": "Instilling: emotions to notable, notable to emotions",
    "Aynı duygular, başka sıra": "Same emotions, another order", "Bu tarifi yuvalara yükle": "Load this recipe into the slots",
    "Eşleşen notable yok.": "No matching notable.", "{n} sonuç": "{n} results", "Daha fazla göster ({n})": "Show more ({n})", "Tarifler yükleniyor…": "Loading recipes…",
    "Duygular": "Emotions", "Çıkar": "Remove", "Temizle": "Clear", "Sıra önemli: aynı üç duygu farklı sırayla başka notable verir.": "Order matters: the same three emotions in another order give another notable.",
    "Sonuç": "Result", "Notable ara": "Search notables", "Notable adı ya da etkisi…": "Notable name or effect…",
  });

  FEATURES.instilling = {
    nav: { icon: "💧", label: "Instilling", title: "Instilling: duygulardan notable, notable'dan duygular" },
    noBuild: true, alem: true,
    view,
    onOpen() { if (!D()) load(); },
    onClick(t) {
      const el = t.closest?.("[data-in-add],[data-in-rm],[data-in-load],[data-in-clear],[data-in-more],[data-in-dev]"); if (!el) return false;
      const d = el.dataset;
      if (d.inAdd) { const n = Number(d.inAdd); if (IN.slots.length >= 3) IN.slots = []; IN.slots.push(n); IN.dev = 12; }
      else if (d.inRm != null) IN.slots.splice(Number(d.inRm), 1);
      else if (d.inLoad != null) { IN.slots = D().recipes[Number(d.inLoad)][3].slice(); const e = document.getElementById("in-sol"); if (e) e.scrollTop = 0; }
      else if (el.hasAttribute("data-in-clear")) IN.slots = [];
      else if (el.hasAttribute("data-in-dev")) IN.dev += 24;
      else if (el.hasAttribute("data-in-more")) { IN.shown += 30; const r = document.getElementById("in-res"); if (r) r.innerHTML = search(); return true; }
      render(); return true;
    },
  };
})();
