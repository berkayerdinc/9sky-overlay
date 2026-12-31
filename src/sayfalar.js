// The pages drawn in the Alem look inside ui.js's window: Build, the build picker, Eşya, Ayarlar, Güncellemeler, and the
// one-time "Yenilikler" window. ui.js owns the snapshot (S) and the shared clicks (ids and data-* it listens to);
// yol-haritasi.js owns the road (Yol) and the build helpers (yhGem, yhEsya, yhDurak…).
const GITHUB = "https://github.com/berkayerdinc/9sky-overlay";
const SF = { yol: null };
const trMi = () => S.state.lang !== "en";
const sfG = (o) => `color-mix(in srgb,var(--gece) ${o}%,transparent)`;
const sahneYer = (x, y, b, g) => { $("#tablo").style.cssText = `width:${b}px;height:${b}px;transform:translate(${Math.round(x - b / 2)}px,${Math.round(y - b / 2)}px)`; $("#golge").style.background = g; };
/** Which element had the focus, as a selector that finds it again after a redraw. */
const odakSec = (e) => (e.id ? `#${CSS.escape(e.id)}` : [...e.attributes].filter((a) => a.name.startsWith("data-") && a.name !== "data-ip").map((a) => `[${a.name}="${CSS.escape(a.value)}"]`).join("") || null);
/** Writes html only when it changed; focus, scrolling and typed text stay. */
function sfYaz(el, html, bas) {
  if (el._h === html) { if (bas) el.scrollTop = 0; return; }
  const od = document.activeElement, ic = od && od !== el && el.contains(od), sec = ic ? odakSec(od) : null, kl = ic && od.matches(":focus-visible"), y = el.scrollTop, yz = [...el.querySelectorAll("input[id],textarea[id]")].map((x) => [x.id, x.value]);
  el._h = html; el.innerHTML = html;
  for (const [id, v] of yz) { const x = document.getElementById(id); if (x) x.value = v; }
  el.scrollTop = bas ? 0 : y;
  if (ic) ((sec && el.querySelector(sec)) || el.querySelector("button:not(:disabled)"))?.focus({ preventScroll: true, focusVisible: !!kl });
}
/** The road of a build page: P keeps the level looked at (t). A level-up brings the light along. */
function sfYol(el, b, P, o, degis) {
  const l = S.state.level, D = yhDurak(b), im = `${b.id}|${D}|${S.state.lang}`;
  if (P.bid !== b.id || P.t == null || P.lv !== l) P.t = l;
  if (SF.yol?.el !== el || P.im !== im) { SF.yol?.sok(); SF.yol = new Yol(el, { etiket: T("Seviye"), duraklar: D, deger: P.t, simdi: l, son: Math.max(D.at(-1), l), ...o, degis: (t) => { P.t = t; degis(); } }); SF.yol.sonL = P.t; }
  else if (P.lv !== l) { const y = SF.yol; y.simdi = l; y.son = Math.max(D.at(-1), l); el.querySelector(".simdi span").textContent = T("şimdi {l}", { l }); y.isk.setAttribute("aria-valuemax", y.son); y.sonL = l; y.git(l); }
  P.bid = b.id; P.lv = l; P.im = im;
}
/** The page's frame, built once; later redraws only fill it. */
const sfKur = (t, html) => { if ($(`#main > [data-sf="${t}"]`)) return false; SF.yol?.sok(); SF.yol = null; $("#main").innerHTML = html; return true; };
const SAYFALAR_ALEM = {}; // tab → { ciz(), yer() }: ui.js render() hands the page over
const alemSayfa = () => SAYFALAR_ALEM[$("#main > [data-sf]")?.dataset.sf];
addEventListener("resize", () => { if (S && !S.state.collapsed) { const p = alemSayfa(); p?.yer(); p?.ciz(); } });
const sekmeler = (L, s, a) => L.map(([k, t]) => `<button role="tab" ${a}="${k}" aria-selected="${k === s}" tabindex="${k === s ? 0 : -1}">${t}</button>`).join("");
const simdiDg = () => `<button class="dg yalin" data-sfsimdi>${I("focus-3-line", 18)}${T("Şimdiye dön")}</button>`;
const disDg = (u, ad, c = "") => `<button class="dg ${c}" data-open="${esc(u)}">${ad}${I("external-link-line", 18)}</button>`;

/* ---------- a question before something is removed; the focus waits on "Vazgeç" ---------- */
function sor({ h, p, ok }) {
  return new Promise((cevap) => {
    const e = document.createElement("div"), once = document.activeElement; e.className = "perde sorp";
    e.innerHTML = `<section class="kutu" role="alertdialog" aria-modal="true" aria-label="${esc(h)}"><h2>${esc(h)}</h2>${p.map((x) => `<p class="y2 num">${esc(x)}</p>`).join("")}<div class="sat"><button class="dg yalin" data-x="0">${T("Vazgeç")}</button><button class="dg silen" data-x="1">${I("delete-bin-line", 18)}${esc(ok)}</button></div></section>`;
    const bit = (v) => { e.remove(); removeEventListener("keydown", tus, true); once?.focus?.({ focusVisible: false }); cevap(v); };
    const tus = (k) => { k.stopImmediatePropagation(); if (k.key === "Escape") { k.preventDefault(); bit(false); } else if (k.key === "Tab") { k.preventDefault(); const L = [...e.querySelectorAll("button")]; L[(L.indexOf(document.activeElement) + 1) % L.length].focus(); } };
    e.addEventListener("click", (k) => { k.stopPropagation(); const b = k.target.closest("[data-x]"); if (b) bit(b.dataset.x === "1"); });
    addEventListener("keydown", tus, true); $("#app").append(e); e.querySelector("[data-x='0']").focus({ focusVisible: false });
  });
}

/* ---------- drop-down list: opens upwards when there is no room below ---------- */
const acilir = (id, L, deger, ad) => { const s = L.find(([k]) => k === deger) ?? L[0]; return `<div class="acl sol" data-acl="${id}"><button aria-haspopup="listbox" aria-expanded="false" aria-label="${esc(ad)}: ${esc(s[1])}" data-aclb="${id}"><span>${esc(s[1])}</span>${I("arrow-down-s-line", 18)}</button><ul role="listbox" tabindex="-1" aria-label="${esc(ad)}" hidden>${L.map(([k, t]) => `<li role="option" aria-selected="${k === s[0]}" data-v="${esc(k)}">${esc(t)}${I("check-line", 18)}</li>`).join("")}</ul></div>`; };
const ACILIR = { lig: async (v) => { LEAGUES = await sky.call("set-league", v); render(); flash(T("Fiyat ligi: {l}", { l: LEAGUES?.current ?? "?" })); } };
const aclKapat = (odak) => { const a = $(".acl[data-acl] ul:not([hidden])"); if (!a) return false; a.hidden = true; const b = a.previousElementSibling; b.setAttribute("aria-expanded", "false"); if (odak) b.focus(); return true; };
function aclAc(b) {
  const u = b.nextElementSibling, ac = u.hidden; aclKapat(); if (!ac) return;
  u.hidden = false; b.setAttribute("aria-expanded", "true"); u.style.cssText = "";
  const r = b.getBoundingClientRect(), k = b.closest(".kyd")?.getBoundingClientRect() ?? { top: 0, bottom: innerHeight }, alt = k.bottom - r.bottom - 14, ust = r.top - k.top - 14, yukari = u.offsetHeight > alt && ust > alt;
  u.style.maxHeight = `${Math.max(120, yukari ? ust : alt)}px`; u.style.overflow = "auto"; if (yukari) { u.style.top = "auto"; u.style.bottom = "46px"; }
  (u.querySelector("[aria-selected=true]") ?? u.firstElementChild).classList.add("im"); u.focus({ preventScroll: true });
}
document.addEventListener("click", (e) => { const li = e.target.closest?.(".acl[data-acl] li"), b = e.target.closest?.("[data-aclb]"); if (li) { const id = li.closest(".acl").dataset.acl; aclKapat(true); ACILIR[id](li.dataset.v); } else if (b) aclAc(b); else aclKapat(); });
document.addEventListener("keydown", (e) => {
  const u = $(".acl[data-acl] ul:not([hidden])");
  if (u) {
    const L = [...u.children], i = L.findIndex((x) => x.classList.contains("im")), git = (n) => { L[i]?.classList.remove("im"); L[n].classList.add("im"); L[n].scrollIntoView({ block: "nearest" }); };
    if (e.key === "Tab") return aclKapat(); if (!/^(ArrowDown|ArrowUp|Home|End|Enter| |Escape)$/.test(e.key)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.key === "Escape") aclKapat(true); else if (/^(Enter| )$/.test(e.key)) L[i]?.click(); else git(e.key === "Home" ? 0 : e.key === "End" ? L.length - 1 : (i + (e.key === "ArrowDown" ? 1 : -1) + L.length) % L.length);
    return;
  }
  // Tabs and radio cards: arrow keys move and pick.
  const t = e.target.closest?.('#main [role="tab"], #main [role="radio"]');
  if (t && /^Arrow/.test(e.key)) { e.preventDefault(); const L = [...t.parentElement.querySelectorAll(`[role="${t.getAttribute("role")}"]`)], n = L[(L.indexOf(t) + (/Right|Down/.test(e.key) ? 1 : -1) + L.length) % L.length], s = odakSec(n); n.click(); requestAnimationFrame(() => $(`#main ${s}`)?.focus()); return; }
  if (e.key !== "Escape" || !S || $("#charask:not([hidden])") || $(".hole")) return;
  const P = { build: BP, items: EP }[$("#main > [data-sf]")?.dataset.sf];
  if (P && P.t !== P.lv && SF.yol) SF.yol.git(P.lv); else if (P === EP && EP?.sec) { EP.sec = null; render(); }
});

/* ====================================================== Build ====================================================== */
const BP = { t: null, lv: null, bid: null, im: null, sek: "gem", tur: null, dlv: 0 };
const TIK = (n = 14) => `<span class="tk">${I("check-line", n)}</span>`;
const svAralik = (x) => ((x.to ?? 100) >= 100 ? T("sv {l}+", { l: x.from ?? 1 }) : T("sv {a}–{b}", { a: x.from ?? 1, b: x.to }));
/** One gem with its supports: ticks at the player's level, what changes when looking at another one. */
function bpGem(g, git, f, once) {
  const yeni = f ? f.yeni.includes(g) : !git && g.from > 1 && S.state.level - g.from <= 2, gu = f?.gunc.includes(g), es = gu ? once.find((x) => x.skill === g.skill)?.supports ?? [] : [], cik = gu ? es.filter((s) => !g.supports.includes(s)) : [];
  const bas = `<span class="gi">${gemR(g.skill, 64)}${git ? "" : TIK()}</span><span><b>${esc(g.skill)}</b><em class="num">${yeni || gu ? `<span class="yn">${T(yeni ? "yeni" : "güncellenir")}</span> · ` : ""}${[setAd(g, BP.t), g.spirit ? "Spirit" : "", svAralik(g)].filter(Boolean).join(" · ")}</em></span>`;
  return `<li>${git ? `<div class="gb">${bas}</div>` : `<button class="gb" role="checkbox" aria-checked="${!!sock()[`${g.skill}|*`]}" data-g="${esc(g.skill)}|*">${bas}</button>`}<ul class="ds">${g.supports.map((s) => `<li>${git ? `<span class="${gu && !es.includes(s) ? "yns" : ""}">${gemR(s, 22)}${esc(s)}</span>` : `<button role="checkbox" aria-checked="${!!sock()[`${g.skill}|${s}`]}" data-g="${esc(g.skill)}|${esc(s)}">${TIK()}${gemR(s, 22)}<span>${esc(s)}</span></button>`}</li>`).join("")}${cik.map((s) => `<li><span class="cks">${gemR(s, 22)}<span>${esc(s)} ${T("çıkar")}</span></span></li>`).join("")}</ul>${g.note ? `<p class="gn">${esc(g.note)}</p>` : ""}</li>`;
}
/** Every gem setup of the build in order: what comes, what changes and what leaves. */
function bpKurulum(b) {
  const L = setups(b), i = L.reduce((n, s, k) => (s.level <= BP.t ? k : n), 0), kay = (n, c = "") => `<span class="kay ${c}">${gemR(n, 26)}<b>${esc(n)}</b></span>`;
  const sat = (s, k) => {
    const gun = s.changed.map((g) => { const d = supDiff(g, s.prev); return `<span class="iliski">${kay(g.skill)}<span class="y2">${[d.add.length ? `+ ${d.add.map(esc).join(", ")}` : "", d.rem.length ? `− ${d.rem.map(esc).join(", ")}` : ""].filter(Boolean).join(" ")}</span></span>`; }).join("");
    return `<li class="${k === i ? "on" : ""}"><button data-sfsv="${s.level}"${k === i ? ' aria-current="true"' : ""}><span class="nn">${s.level}</span><span class="krs">${s.added.length ? `<span class="iliski">${s.added.map((g) => kay(g.skill)).join("")}<span class="y2">${T("gelir")}</span></span>` : ""}${gun}${s.removed.length ? `<span class="iliski gid">${s.removed.map((g) => kay(g.skill)).join("")}<span class="y2">${T("çıkar")}</span></span>` : ""}</span></button></li>`;
  };
  return L.length ? `<section class="blm"><h3>${T("Gem kurulumları")}</h3><ul class="sira kur">${L.map(sat).join("")}</ul></section>` : "";
}
/** The jewels of the tree, the flasks and the charms a level plans (the Build page's tab and the Roadmap's drawer). */
function ekListe(b, t) {
  const { s, sonra } = YOL.ekler(b, t), AD = { jewel: "Jewel'lar", flask: "Flask'lar", charm: "Charm'lar" };
  const yer = (x) => (x.at ?? []).map(([n, y]) => (y ? T("{x} yakınındaki yuva", { x: esc(n) }) : esc(n))).join(", ");
  const sat = (x) => { const uq = /unique/i.test(x.rarity), alt = [x.name !== x.base ? esc(x.base) : "", x.lv > t ? T("{l}. seviyeden", { l: x.lv }) : ""].filter(Boolean).join(" · ");
    return `<li><span class="im">${x.art ? `<img src="${esc(x.art)}" alt="" draggable="false">` : I("vip-diamond-line", 28)}</span><div><h4>${esc(uq ? x.name : x.base || x.name)}${x.n > 1 ? ` <span class="y2 num">×${x.n}</span>` : ""}</h4>${uq ? unvan() : ""}${uq && alt ? `<p class="y2">${alt}</p>` : ""}${x.at?.length ? `<p class="eky">${I("map-pin-line", 16)}<span>${yer(x)}</span></p>` : ""}${x.mods.length ? `<ul class="ekm">${x.mods.map((m) => `<li>${esc(m)}</li>`).join("")}</ul>` : ""}${uq ? `<div class="sat">${yhMarket(`data-trade-unique="${esc(x.name)}"`, x.name)}</div>` : ""}</div></li>`; };
  const git = sonra ? `<button class="dg" data-ekgit="${sonra.from}">${T("Seviye {l} planına bak", { l: sonra.from })}</button>` : "";
  if (!s) return `<p class="t26">${T("Bu seviyede jewel, flask ya da charm planı yok")}</p>${git ? `<div class="sat">${git}</div>` : ""}`;
  return `<div class="ekl">${YOL.EK_TUR.filter((k) => s[k].length).map((k) => `<section><h3>${T(AD[k])}</h3><ul class="eku">${s[k].map(sat).join("")}</ul></section>`).join("")}</div>`;
}
const BPI = {
  ek(b) { const git = BP.t !== S.state.level; return `<div class="baslik"><h2>${T("Jewel, flask ve charm")}</h2><span class="y2 num">${T("sv {l}", { l: BP.t })}</span><span class="bos"></span>${git ? simdiDg() : ""}</div>${ekListe(b, BP.t)}`; },
  gem(b) {
    const l = S.state.level, t = BP.t, git = t !== l, G = yhGem(b, t), f = t > l ? yhFark(b, l, t) : null, A = f ? yhGem(b, l) : [], ek = git ? [] : [...new Set(G.flatMap(yhKeys))].filter((k) => !sock()[k]);
    const n = Math.min(4, Math.max(3, G.length));
    return `<div class="baslik"><h2>${trMi() ? `Seviye ${t}${atTr(t)} takılı olmalı` : `Equipped at level ${t}`}</h2><span class="y2 num">${T("{n} gem", { n: G.length })}${git ? (f?.giden.length ? `, ${f.giden.map((g) => esc(g.skill)).join(", ")} ${T("çıkar")}` : "") : G.length ? `, ${ek.length ? T("{n} parça eksik", { n: ek.length }) : T("hepsi takılı")}` : ""}</span><span class="bos"></span>${git ? simdiDg() : ek.length ? `<button class="dg" data-gemhep="*">${T("Hepsini taktım")}</button>` : YH.geri?.length ? `<button class="dg yalin" data-id="gemgeri">${I("arrow-go-back-line", 18)}${T("Geri al")}</button>` : ""}</div>
      ${G.length ? `<ul class="gm dort" style="--k:${n}">${G.map((g) => bpGem(g, git, f, A)).join("")}</ul>` : `<p class="y2 t18">${T("Bu seviyede gem planı yok.")}</p>`}${bpKurulum(b)}`;
  },
  agac(b) {
    const L = b.treeStages ?? [], s = stageNow(b, BP.t), git = BP.t !== S.state.level; if (!s) return `<h2 class="t26">${T("Bu build ağaç aşaması vermiyor")}</h2>`;
    const ana = s.notables.filter((n) => !s.set1Notables.includes(n) && !s.set2Notables.includes(n) && !s.set3Notables?.includes(n)), al = !!S.state.done[`tree:${s.part}`], u = s.to ?? s.level, sat = (ad, x) => (x.length ? `<div><dt>${ad}</dt><dd>${x.map(esc).join(", ")}</dd></div>` : "");
    return `<div class="agb"><span class="dv num">${s.points}</span><span><b class="t18">${T("puan")}<span class="y2 num"> / 123</span></b><br><span class="y2 num">${T("Aşama {a} / {n}", { a: s.part, n: L.length })}, ${trMi() ? `sv ${u}${eTr(u)} kadar` : `up to level ${u}`}</span></span><span class="bos"></span>${git ? simdiDg() : `<button class="dg ${al ? "yalin" : ""}" data-k="tree:${s.part}" aria-pressed="${al}">${al ? `${I("checkbox-circle-fill", 18)}${T("Dağıtıldı")}` : T("Dağıttım")}</button>`}${disDg(s.url, T("9SKY ağacında aç"), "ana")}</div>
      <dl class="agd num">${sat(T("{n} yeni düğüm", { n: s.newCount }), ana.length ? ana : [T("Küçük düğümler")])}${s.setPoints ? [1, 2, 3].map((k) => (s.setPoints[k - 1] ? sat(T(`Silah Seti ${k}`), s[`set${k}Notables`].length ? s[`set${k}Notables`] : [T("{n} küçük düğüm", { n: s.setPoints[k - 1] })]) : "")).join("") : sat(T("Silah Seti 1"), s.set1Notables) + sat(T("Silah Seti 2"), s.set2Notables)}</dl>${s.respec ? `<p class="uyr1">${I("alert-fill", 18)}<span>${T("Respec: birkaç düğüm silah seti ağaçlarına taşınıyor.")}</span></p>` : ""}
      <section class="blm"><h3>${T("Bütün aşamalar")}</h3><ul class="sira">${L.map((x) => `<li class="ags${x === s ? " on" : ""}"><button data-sfsv="${x.level}"${x === s ? ' aria-current="true"' : ""}><span class="nn">${x.level}</span><span class="agn">${[...new Set(x.notables)].map(esc).join(", ") || T("Küçük düğümler")}</span><span class="sag num">${S.state.done[`tree:${x.part}`] ? `<span class="drm iyi">${I("checkbox-circle-fill", 16)}</span> ` : ""}${T("{n} puan", { n: x.points })}</span></button><button class="yv" data-open="${esc(x.url)}" aria-label="${T("9SKY ağacında aç")}: ${T("Aşama {p}", { p: x.part })}" data-ip="${T("9SKY ağacında aç")}">${I("external-link-line", 18)}</button></li>`).join("")}</ul></section>
      <section class="blm"><h3>${T("Atlas ağacı")}</h3><p class="y2">${T("Haritalara geçince Atlas ağacını sitede planla.")}</p><div class="sat">${disDg(YOL.atlasUrl(S.state.lang).agac, T("Atlas planlayıcısını aç"))}${disDg(YOL.atlasUrl(S.state.lang).rehber, T("Rehberi oku"), "yalin")}</div></section>`;
  },
  asc(b) {
    const O = b.ascendancyOrder ?? [], sir = O.findIndex((_, i) => !S.state.done[`asc:${i}`]);
    return `<div class="baslik"><h2>${T("{a} sırası", { a: esc(b.ascendancy || b.class) })}</h2></div><ol class="asl">${O.map((o, i) => { const al = !!S.state.done[`asc:${i}`]; return `<li class="${i === sir ? "sm" : ""}"><span class="dv num" aria-hidden="true">${o.trial}</span><span class="asa"><b class="t26">${esc(o.name)}</b><span class="y2">${al ? T("Alındı") : esc(T(YOL.TRIALS[i]?.where ?? "{n}. deneme", { n: o.trial }))}</span></span>${al ? `<span class="drm iyi">${I("checkbox-circle-fill", 20)}</span><button class="dg yalin" data-k="asc:${i}">${T("Geri al")}</button>` : `<button class="dg ${i === sir ? "ana" : "yalin"}" data-k="asc:${i}">${T("Aldım")}</button>`}</li>`; }).join("")}</ol>`;
  },
  uncut(b) { return bpUncut(b); },
  gonder(b) {
    const n = native, a = n?.installed ?? 0, m = n?.total ?? 0, dis = /^https?:/.test(b.guide ?? "");
    return `<div class="gnd">${n?.has ? `<p class="dv num">${a}<span>/${m}</span></p><h2 class="t26">${T(a >= m && m ? "Bütün aşamalar oyunda" : a ? "Aşamaların bir kısmı oyunda" : "Aşamalar oyunda değil")}</h2>` : `<h2 class="t26">${T("Planın oyunun içinde dursun")}</h2>`}
      <p class="y2 ack">${T("Gönderince ağaç, gem'ler ve eşya önerileri oyunun Build Planner'ında görünür. Oyunda P'ye bas ve aşamanı seç.")}</p>
      <div class="sat"><button class="dg buyuk ana" data-id="native">${T("Hepsini oyuna gönder")}</button><button class="dg yalin" data-id="native-clear" data-ip="${T("Oyunun Build Planner listesinden bütün 9SKY rehberlerini siler")}">${T("Oyundan temizle")}</button></div>
      <section class="blm"><h3>${T("PoB ve rehber")}</h3><div class="sat">${b.pob ? `<button class="dg" data-id="pob">${I("file-copy-line", 18)}${T("PoB kodunu kopyala")}</button>` : ""}${dis ? `<button class="dg yalin" data-id="guidebtn">${T("Rehberi aç")}${I("external-link-line", 18)}</button>` : ""}</div></section></div>`;
  },
};
/* An uncut gem dropped: its kind, its level, then one answer and what else that level is good for. */
const UD = { simdi: 0, takili: 1, sonra: 2, yok: 3 };
function bpUncutHal(b, p) {
  const l = S.state.level, n = p.gem;
  if (/^support$/i.test(p.kind)) {
    const m = new Map(); for (const g of b.gems) if (g.supports.includes(n)) { const y = m.get(g.skill); if (!y || inR(g, l)) m.set(g.skill, g); }
    const h = [...m.values()], simdi = h.filter((g) => inR(g, l)), ek = simdi.filter((g) => !sock()[`${g.skill}|${n}`]), sonra = h.filter((g) => g.from > l);
    return { n, p, h: ek.length ? ek : simdi.length ? simdi : sonra, d: ek.length ? "simdi" : simdi.length ? "takili" : sonra.length ? "sonra" : p.from > l ? "sonra" : inR(p, l) ? "simdi" : "yok", f: Math.min(...sonra.map((g) => g.from), sonra.length ? 101 : p.from) };
  }
  const L = b.gems.filter((g) => g.skill === n), a = L.find((g) => inR(g, l)), s = L.filter((g) => g.from > l).sort((x, y) => x.from - y.from)[0];
  return { n, p, h: [], g: a ?? s, d: a ? (sock()[`${n}|*`] ? "takili" : "simdi") : s || p.from > l ? "sonra" : "simdi", f: s?.from ?? p.from };
}
const uTemiz = (w) => { const s = String(w ?? "").replace(/ — /g, ", ").replace(/ → /g, ": "); return esc(s[0] ? s[0].toLocaleUpperCase(trMi() ? "tr" : "en") + s.slice(1) : ""); };
function bpUncut(b) {
  const l = S.state.level, P0 = (b.gemPicks ?? []).filter((p) => inR(p, l) || p.from > l), kd = (p) => String(p.kind).toLowerCase(), tr = ["skill", "spirit", "support"].filter((k) => P0.some((p) => kd(p) === k));
  if (!tr.length) return `<h2 class="t26">${T("Bu build uncut gem önerisi vermiyor")}</h2>`;
  if (!tr.includes(BP.tur)) BP.tur = tr[0];
  const P = P0.filter((p) => kd(p) === BP.tur), lvs = [...new Set(P.map((p) => p.tier))].sort((a, c) => a - c);
  const hep = (t) => { const m = new Map(); P.filter((p) => p.tier === t).forEach((p) => { if (!m.has(p.gem)) m.set(p.gem, bpUncutHal(b, p)); }); return [...m.values()].sort((a, c) => UD[a.d] - UD[c.d] || a.f - c.f); };
  if (!lvs.includes(BP.dlv)) BP.dlv = lvs.find((x) => hep(x).some((y) => y.d === "simdi")) ?? lvs[0];
  const R = hep(BP.dlv), ilk = R[0]?.d === "simdi" ? R[0] : null, kalan = ilk ? R.slice(1) : R;
  const bag = (x, s) => (x.h.length ? `${OKK(s > 50 ? 32 : 20)}${x.h.map((g) => `<span class="kay">${gemR(g.skill, s)}<b>${esc(g.skill)}</b></span>`).join("")}` : x.g?.supports.length ? `<span class="icn">${x.g.supports.map((n) => `<span data-ip="${esc(n)}">${gemR(n, s > 50 ? 32 : 24)}</span>`).join("")}</span>` : "");
  const hal = (x) => ({ simdi: `<button class="dg" data-sfyap="${esc(x.n)}">${T("Taktım")}</button>`, takili: `<span class="drm iyi">${I("checkbox-circle-fill", 18)}${T("Takılı")}</span>`, sonra: `<span class="y2 num">${trMi() ? `sv ${x.f}${atTr(x.f)}` : `at level ${x.f}`}</span>`, yok: `<span class="y2">${T("Boşta kalabilir")}</span>` })[x.d];
  return `<div class="dus"><div><h2 class="t26">${T("Ne düştü?")}</h2><div class="sec" role="group" aria-label="${T("Uncut gem türü")}">${tr.map((k) => `<button data-sftur="${k}" aria-pressed="${k === BP.tur}">${k[0].toUpperCase() + k.slice(1)}</button>`).join("")}</div></div><div class="lvs" role="group" aria-label="${T("Düşen gem'in seviyesi")}">${lvs.map((x) => `<button class="num" data-sflv="${x}" aria-pressed="${x === BP.dlv}" aria-label="${T("Seviye {l}", { l: x })}">${x}</button>`).join("")}</div></div>
    ${ilk ? `<section class="cvp"><p class="y2">${T("Bunu yap")}</p><div class="iliski buy"><span class="kay">${gemR(ilk.n, 72)}<b>${esc(ilk.n)}</b></span>${bag(ilk, 72)}</div><p class="y2">${uTemiz(ilk.p.why)}</p><div class="sat"><button class="dg buyuk ana" data-sfyap="${esc(ilk.n)}">${T("Taktım")}</button></div></section>` : `<section class="cvp"><h3 class="t26">${T("Şu an işine yarayan yok")}</h3><p class="y2">${T(kalan.some((x) => x.d === "sonra") ? "Sakla, aşağıdakilerden biri için lazım olacak." : "Bu seviyeden ihtiyacın olan her şey takılı.")}</p></section>`}
    <ul class="dsl">${kalan.map((x) => `<li class="h-${x.d}"><span class="dsm"><span class="iliski"><span class="kay">${gemR(x.n, 36)}<b>${esc(x.n)}</b></span>${bag(x, 36)}</span><span class="y2 dsw">${uTemiz(x.p.why)}</span></span>${hal(x)}</li>`).join("")}</ul>`;
}
SAYFALAR_ALEM.build = {
  ciz() {
    const b = S.build, ilk = sfKur("build", `<div class="yan" data-sf="build"><section class="sah"><div class="adb"></div></section><section class="yor"><div class="yol"></div><div class="sek" role="tablist" aria-label="Build"></div><div class="govde kyd" role="tabpanel" tabindex="-1"></div></section></div>`);
    if (BP.bid !== b.id) { BP.tur = null; BP.dlv = 0; }
    const dis = /^https?:/.test(b.guide ?? ""), sinif = [b.class, b.ascendancy].filter((x, i, a) => x && a.indexOf(x) === i).map(esc).join(", ");
    sfYaz($("#main .adb"), `<h1 class="${uzun(esc(b.name))}">${esc(b.name)}</h1><p class="y2 num">${sinif}${b.patch ? ` · PoE2 ${esc(b.patch)}` : ""}</p><div class="sat"><button class="dg" data-tab="pick">${T("Build değiştir")}</button>${dis ? disDg(b.guide, T(/ninthskygames\.com/.test(b.guide) ? "Rehberi oku" : "Kaynağı aç"), "yalin") : ""}</div>`);
    const SEK = [["gem", T("Gem'ler")], ["agac", T("Pasif ağaç")], ...(b.extras?.length ? [["ek", T("Jewel ve flask")]] : []), ["asc", "Ascendancy"], ["uncut", "Uncut gem"], ["gonder", T("Oyuna gönder")]].filter(([k]) => k !== "asc" || b.ascendancyOrder?.length);
    if (!SEK.some(([k]) => k === BP.sek)) BP.sek = "gem";
    sfYaz($("#main .sek"), sekmeler(SEK, BP.sek, "data-sfsek"));
    sfYol($("#main .yol"), b, BP, { y: 74, yuk: 26, cx: 0.5 }, () => bpGovde());
    bpGovde(); if (ilk) this.yer();
  },
  yer() { const w = $("#main .sah").clientWidth, dar = innerWidth < 900; sahneYer(dar ? w * 0.72 : w * 0.56, dar ? 300 : 370, dar ? 640 : 860, dar ? `linear-gradient(to right,var(--gece),${sfG(70)} 45%,transparent 80%),linear-gradient(to top,${sfG(80)} calc(100% - 306px),transparent calc(100% - 160px)),linear-gradient(to bottom,${sfG(82)},transparent 124px)` : `linear-gradient(to top,var(--gece) 90px,${sfG(78)} 300px,transparent 470px),linear-gradient(to bottom,${sfG(82)},transparent 124px)`); },
};
const bpGovde = (bas) => { const g = $("#main [data-sf=build] .govde"); if (g) sfYaz(g, BPI[BP.sek](S.build), bas); };

/* ==================================================== Build seç ==================================================== */
const PS = { suz: null, sec: null, ekle: false, cls: null };
const rehberAd = (x) => ((!trMi() && x.titleEn) || x.title).replace(/\s*[:(].*$/, "").replace(/\s+(Build\s+)?(Rehberi|Guide)$/i, "");
const dunyaId = (...n) => n.map(kimlik).find((k) => ALEMLER[k]) ?? "baslangic";
const renkStr = (id, r = kapiRenk()) => Object.entries(alemPalet(id, r)).map(([k, v]) => `--${k}:${v}`).join(";");
/** The same painting side by side: each card looks at another part of it. */
const KDR = ["", "--z:1.55;--tx:-3%;--ty:8%", "--z:1.5;--tx:16%;--ty:-6%", "--z:1.5;--tx:-16%;--ty:-6%"];
/** A guide the player already has: the added copy (9sky-<slug>) or the bundled one with the same name. */
const bende = (slug) => S.builds.find((b) => b.id === `9sky-${slug}`) ?? S.builds.find((b) => b.id === slug);
const psSite = (x) => { const v = bende(x.slug); return { k: `s:${x.slug}`, ad: rehberAd(x), id: dunyaId(x.ascendancy, x.class), alt: [x.ascendancy || T("Leveling"), x.stages ? T("{n} aşama", { n: x.stages }) : ""], uzun: [x.class, x.ascendancy, x.stages ? T("{n} aşama", { n: x.stages }) : ""], url: x.url, slug: x.slug, var: v, cls: x.class }; };
const psOwn = (b) => { const x = (siteList ?? []).find((y) => bende(y.slug)?.id === b.id); return { k: `b:${b.id}`, ad: b.name, id: dunyaId(b.asc, x?.class), alt: [b.asc, b.source ? T(b.source) : ""], uzun: [b.asc, b.source ? T(b.source) : ""], url: x?.url, var: b, sil: b.imported }; };
/** The base class of what the log calls the character ("Lich" → Witch). */
const anaSinif = (c) => (SNF.includes(c) ? c : c === "Abyssal Lich" ? "Witch" : (siteList ?? []).find((x) => x.ascendancy === c)?.class ?? (S.build && [S.build.ascendancy, S.build.class].includes(c) ? S.build.class : null));
function psListe(suz) {
  const L = siteList ?? [], c = String(S.state.cls ?? ""), a = c ? anaSinif(c) : null;
  if (suz === "ben") return S.builds.map(psOwn);
  if (suz === "sana") return [...L.filter((x) => x.ascendancy === c), ...L.filter((x) => x.class === a && x.ascendancy !== c)].map(psSite);
  return L.filter((x) => suz === "hepsi" || x.class === suz).map(psSite);
}
function psKart(x, gor) {
  const kd = KDR[(gor[x.id] = (gor[x.id] ?? -1) + 1) % 4], oy = x.var && x.var.id === S.state.build, r = alemResim(x.id, "-k", kapiRenk());
  return `<li><button class="kpi" style="${renkStr(x.id)};${kd}" data-kpi="${esc(x.k)}" aria-pressed="${PS.sec === x.k}">${r ? `<img src="${r}" alt="" loading="lazy">` : ""}${oy ? `<span class="oy">${I("check-line", 16)}${T("Oynuyorsun")}</span>` : ""}<span><b>${esc(x.ad)}</b><em class="num">${x.alt.filter(Boolean).map(esc).join(", ")}</em></span></button>${x.sil ? `<button class="yv kps" data-del="${esc(x.var.id)}" aria-label="${T("{x} build'ini sil", { x: esc(x.ad) })}" data-ip="${T("Sil")}">${I("delete-bin-line", 18)}</button>` : ""}</li>`;
}
const pobEkle = () => `<div class="pbe"><div class="pbs"><input class="aln" id="pobin" aria-label="${T("PoB kodu ya da link")}" placeholder="${T("PoB kodu ya da pobb.in, poe.ninja, Maxroll linki")}" autocomplete="off" spellcheck="false"><input class="aln pba" id="pobname" aria-label="${T("Ad (isteğe bağlı)")}" placeholder="${T("Ad (isteğe bağlı)")}" autocomplete="off"><button class="dg ana" id="addpob">${T("Ekle")}</button></div><p class="y2">${T("PoB'daki aşamalardan gem planı, ağaç ve slot hedefleri çıkar.")}</p><div class="brk" id="drop"><span>${T("Oyunun .build dosyalarını buraya bırak. Aynı build'in aşamalarını birlikte bırak.")}</span><button class="dg" data-bdosya>${T("Dosya seç")}</button></div></div>`;
SAYFALAR_ALEM.pick = {
  ciz() {
    const ilk = sfKur("pick", `<div data-sf="pick"><div class="gal kyd" tabindex="-1"></div><div class="ony"></div></div>`), st = S.state, now = S.builds.find((b) => b.id === st.build), c = String(st.cls ?? "");
    if (snfSec) { PS.suz = snfSec; PS.sec = null; snfSec = null; } // the class pressed on the start road
    if (ownBuild) { PS.ekle = true; ownBuild = false; setTimeout(() => $("#pobin")?.focus(), 60); }
    const L = siteList ?? [], sana = c && L.some((x) => x.ascendancy === c || x.class === anaSinif(c));
    if (PS.cls !== c) { PS.cls = c; if (!SNF.includes(PS.suz)) PS.suz = null; }
    const TB = [sana ? ["sana", T("Sana uygun")] : null, ["hepsi", T("Hepsi")], ...SNF.filter((s) => !siteList || L.some((x) => x.class === s)).map((s) => [s, s]), S.builds.length ? ["ben", T("Eklediklerin")] : null].filter(Boolean);
    // Until a tab is pressed the one that fits the character is open; it can change when the list arrives.
    const suz = TB.some(([k]) => k === PS.suz) ? PS.suz : TB[0][0], K = psListe(suz), gor = {}, bek = !siteList && suz !== "ben";
    sfYaz($("#main .gal"), `<h1>${T("Hangi build'i oynuyorsun?")}</h1><p class="y2 num psa">${st.char ? T("Oyundaki karakterin {c}: {s}, seviye {l}.", { c: esc(st.char), s: esc(c || "?"), l: st.level }) : T("Oyuna girince karakterini tanır, sana uygun olanları öne alırız.")}</p>
      <div class="cps">${TB.map(([k, t]) => `<button class="cp" data-suz="${k}" aria-pressed="${k === suz}">${t}</button>`).join("")}<button class="cp pbd" data-pobac aria-expanded="${PS.ekle}">${I(PS.ekle ? "close-line" : "add-line", 18)}${T("PoB ekle")}</button></div>${PS.ekle ? pobEkle() : ""}
      ${bek ? `<div class="psb" role="status"><p class="y2">${T("Build'ler yükleniyor")}</p><div class="gs gzr"><i></i></div></div>` : !siteList?.length && suz !== "ben" ? `<div class="psb"><p class="t18">${T("Build listesi alınamadı")}</p><p class="y2">${T("İnternet bağlantını kontrol et. PoB ile build ekleyebilirsin.")}</p><div class="sat"><button class="dg" data-psyeni>${T("Tekrar dene")}</button></div></div>` : `<ul class="kpl">${K.map((x) => psKart(x, gor)).join("")}</ul>`}
      <div class="psd"><button class="dg yalin" id="pkskip">${T(now ? "Build'i bırak, build'siz devam et" : "Şimdilik build seçmeden devam et")}</button></div>`, ilk);
    const s = K.find((x) => x.k === PS.sec) ?? null;
    sfYaz($("#main .ony"), s ? `<section class="onay" style="${renkStr(s.id)}" aria-label="${T("Seçilen build")}">${portre(s.id)}<span class="onm"><b>${esc(s.ad)}</b><span class="y2 num">${s.uzun.filter((x, i, a) => x && a.indexOf(x) === i).map(esc).join(", ")}</span></span><span class="bos"></span>${s.url ? disDg(s.url, T("Rehberi oku"), "yalin") : ""}${s.var?.id === st.build ? `<span class="drm iyi">${I("checkbox-circle-fill", 20)}${T("Oynuyorsun")}</span><button class="dg" data-tab="build">${T("Build'ini aç")}</button>` : `<button class="dg buyuk ana" ${s.var ? `data-b="${esc(s.var.id)}"` : `data-site="${esc(s.slug)}"`}>${T("Bunu oynuyorum")}</button>`}</section>` : "");
    this.yer();
  },
  yer() { $("#tablo").style.cssText = "width:1px;height:1px"; $("#golge").style.background = "none"; },
};
/** .build files, dropped or picked: the stages of one build. */
async function buildDosya(files) {
  const L = [...(files ?? [])].filter((f) => /\.build$/i.test(f.name)); if (!L.length) return flash(T(".build dosyası bırak."));
  const r = await sky.call("import-native", await Promise.all(L.map(async (f) => ({ name: f.name, text: await f.text() }))));
  if (r) flash(r.msg); if (r?.ok) { S = r.snap; PS.ekle = false; PS.sec = null; if (tab === "pick") go("build"); else render(); }
}
/** Deleting says how much goes with the build. */
async function buildSil(id) {
  const b = S.builds.find((x) => x.id === id), k = id === S.state.build ? S.state : S.state.byBuild?.[id] ?? {}, g = Object.values(k.socketed ?? {}).filter(Boolean).length, e = Object.keys(k.pinned ?? {}).length;
  const n = g || e ? T("İşaretlediğin {g} gem ve destek ile kayıtlı {e} eşya da silinir. Bu geri alınamaz.", { g, e }) : T("Bu geri alınamaz.");
  if (!(await sor({ h: T("{x} silinsin mi?", { x: b?.name ?? id }), p: [n, T("Oyuna gönderdiysen Build Planner'dan da silinir.")], ok: T("Build'i sil") }))) return;
  S = await sky.call("delete-build", id); PS.sec = null; render(); loadSite();
}

/* ====================================================== Eşya ====================================================== */
const EP = { t: null, lv: null, bid: null, im: null, sec: null, kay: null, son: null };
const KSIRA = ["wand", "weapon", "focus", "offhand", "staff", "weapon2", "offhand2", "weapon3", "offhand3", "gloves", "ring", "ring2", "charm", "flask", "helmet", "amulet", "body", "belt", "boots", "jewel"];
/** The slots around the painting: the build's targets, then anything worn it has no target for. */
function epSlot() {
  const b = S.build, simdi = !b || EP.t === S.state.level, E = b ? yhEsya(b, EP.t) : [], P = S.state.pinned ?? {}, v = new Set(E.map((x) => x.key));
  if (simdi) for (const [k, w] of Object.entries(P)) if (w && !v.has(k) && !(k === "ring2" && E.find((x) => x.key === "ring")?.worn?.includes(w))) E.push({ key: k, id: k, ad: YOL.SLOT_TR[k] ?? k, worn: [w], tone: null, hedefsiz: true, stale: !!w.stale });
  return E.sort((a, c) => KSIRA.indexOf(a.key) - KSIRA.indexOf(c.key));
}
const epBilinmez = (E) => E.filter((x) => x.tone === "none").length;
const wantL = (x) => (x.st?.want ?? []).slice().sort((a, c) => c.weight - a.weight).map((w) => [w.target ? `${w.target}+` : "", T(YOL.STAT_LBL[w.stat] ?? w.stat)]);
const epRes = (x, simdi) => (x.hedefsiz ? S.arts?.[x.worn[0].name] ?? yhSlotRes(x) : yhRes(x, simdi));
function epKusam(E) {
  const s = $("#main .sah"), w = s.clientWidth, h = s.clientHeight, dar = innerWidth < 900, simdi = !S.build || EP.t === S.state.level, n = Math.ceil(E.length / 2), ic = h - 170, sk = n > 1 ? (ic - 96) / (n - 1) : 104;
  const d = dar ? Math.min(84, Math.floor((w - 48) / Math.max(1, n)) - 4) : Math.round(Math.min(104, Math.max(60, sk * 1.12)));
  const but = E.map((x, i) => {
    const sol = i < n, k = sol ? i : i - n, m = sol ? n : E.length - n; let X, Y;
    if (dar) { X = 24 + k * ((w - 48 - d) / Math.max(1, n - 1)); Y = sol ? 22 : h - d - 14; } else { const a = (k + 0.5) / m * 2 - 1, r = (1 - Math.sqrt(1 - a * a * 0.72)) * Math.min(150, w * 0.18); Y = 26 + k * ((ic - d) / Math.max(1, m - 1)); X = sol ? 40 + r : w - 40 - d - r; }
    const dr = simdi ? (x.tone ? T(YDRM[x.tone][1]) : T("Takılı")) : T("Seviye {l} hedefi", { l: EP.t }), ust = simdi && x.worn?.length ? x.worn.map((y) => y.name).join(" + ") : "", hd = x.uq ? x.name : wantL(x).slice(0, 4).map((y) => y.reverse().join(" ").trim()).join(", ");
    return `<button data-eslot="${esc(x.id)}" class="${EP.kay && EP.kay.has(x.key) ? "var" : ""}" aria-pressed="${x.id === EP.sec}" aria-label="${esc(T(x.ad))}, ${esc(dr)}" data-ip="${esc([T(x.ad), dr, ust, hd].filter(Boolean).join("|"))}" style="left:${Math.round(X)}px;top:${Math.round(Y)}px;width:${d}px;height:${d}px;--m:${Math.round(d * 0.64)}px">${yhImg(epRes(x, simdi))}${simdi && x.tone ? yhDrm(x.tone) : ""}</button>`;
  }).join("");
  if (!S.build) return `${but}<div class="kyt"><p><b>${T("Slot hedefleri build'inle gelir")}</b><span>${T("Build seçince burada ne takacağın ve üstündekilerin durumu görünür.")}</span></p><button class="dg ana" data-tab="pick">${T("Build seç")}</button></div>`;
  if (EP.kay || !simdi || !E.length) return but;
  const bl = epBilinmez(E);
  return `${but}<div class="kyt"><p><b>${bl ? T(bl === 1 ? "1 slot bilinmiyor" : "{n} slot bilinmiyor", { n: bl }) : T("Bütün slotlar kayıtlı")}</b><span>${T(bl ? "Bilmediğimiz slotta karşılaştırma yapamayız" : "Üstündekiler değiştiyse yenile")}</span></p><button class="dg${bl ? " ana" : ""}" data-id="capture">${T(bl ? "Taktıklarımı kaydet" : "Yenile")}</button></div>`;
}
/* A verdict line as on the Ctrl+C card (kart.mjs says what it means). */
const epSatir = (l) => { const [k, t] = KART.satir(l), [c, ik] = KART.IK[k]; return `<li><span class="${c === "yap" ? "not" : c}">${I(ik)}</span><span>${esc(t)}</span></li>`; };
function epFiyat(v) {
  const p = v.price;
  if (!p) return v.slot || v.rarity === "Unique" ? `<section class="blk"><p class="y2">${T("Canlı fiyat aranıyor")}</p><div class="gs gzr"><i></i></div></section>` : "";
  if (p.own && p.retryAt) return `<section class="blk"><p class="y2">${p.near ? `${T("Piyasadaki kopyaları")} ≈ ${curText(esc(p.near), 18)}. ` : ""}${T("Fiyatı sırada")}</p></section>`;
  if (p.error || p.note) return `<section class="blk"><p class="y2">${esc(p.error ?? p.note)}</p></section>`;
  const yok = p.kind !== "ninja" && (!p.total || p.low == null), g = { high: ["iyi", "Güvenilir", "checkbox-circle-fill"], medium: ["idare", "Orta güvenilir", "alert-fill"] }[p.reliability] ?? ["zayif", "Az güvenilir", "spam-fill"];
  return `<section class="blk"><p class="y2">${T(p.kind === "ninja" ? "Currency Exchange değeri" : "Tahmini değer")}</p><p class="fyt num${yok ? " yok" : ""}">${yok ? T("Benzer ilan yok") : curText(esc(p.text), 34)}</p>${yok || p.kind === "ninja" ? "" : `<p class="y2 num"><span class="drm ${g[0]}">${I(g[2], 16)}${T(g[1])}</span> · ${p.sellers ? T("{a} ilan, {b} satıcı", { a: p.total, b: p.sellers }) : T("{n} ilan", { n: p.total })}</p>`}</section>`;
}
let SIRA = []; // copied items still waiting for their price (main.js priceLine)
/** Below the panel's subject: the last prices and every unique of the build. */
function epGecmis() {
  const H = S.state.priceHistory ?? [], b = S.build, l = S.state.level, R = { high: "iyi", medium: "idare", low: "zayif" }, RI = { high: "checkbox-circle-fill", medium: "alert-fill", low: "spam-fill" };
  const res = (a, i) => (a ? yhImg(a) : `<span class="gyok">${I(i, 20)}</span>`);
  // Copied and not priced yet: what is known without a search stands in for the price.
  const sira = SIRA.length ? `<section class="blm"><h3>${T("Sırada")} <span class="num">${SIRA.length}</span></h3><ul class="sfl">${SIRA.slice(0, 3).map((x) => `<li><span class="im">${res(x.art, "t-shirt-line")}</span><span class="ad"><b>${esc(x.name ?? "?")}</b><span class="y2">${x.strong.length ? esc(x.strong.slice(0, 2).join(", ")) : x.weak ? T("Üst seviye mod'u yok") : esc(x.rarity ?? "")}</span></span><span class="fy num">${x.text ? `≈ ${curText(esc(x.text), 18)}` : `<span class="y2">${T("Aranıyor")}</span>`}</span></li>`).join("")}</ul>${SIRA.length > 3 ? `<p class="y2 dip1 num">${T("ve {n} eşya daha", { n: SIRA.length - 3 })}</p>` : ""}</section>` : "";
  return `${sira}${H.length ? `<section class="blm"><h3>${T("Son fiyatlar")}</h3><ul class="sfl">${H.map((h) => `<li><span class="im">${res(h.art, "t-shirt-line")}</span><span class="ad"><b>${esc(h.name ?? "?")}</b><span class="y2 num">${h.rarity ? `${esc(h.rarity)} · ` : ""}${ago(h.at)}</span></span><span class="fy num">${R[h.reliability] ? `<span class="drm ${R[h.reliability]}">${I(RI[h.reliability], 16)}</span>` : ""}${h.none ? `<span class="y2">${T("Benzer ilan yok")}</span>` : curText(esc(h.text ?? "?"), 18)}</span>${h.url ? `<button class="yv" data-open="${esc(h.url)}" aria-label="${T("Trade'de aç")}: ${esc(h.name ?? "")}" data-ip="${T("Trade'de aç")}">${I("external-link-line", 18)}</button>` : ""}</li>`).join("")}</ul><p class="y2 dip1">${T("Son fiyatlanan 40 eşya. Aynı eşyayı 10 dakika içinde tekrar kopyalarsan fiyat yeniden aranmaz, buradan gelir.")}</p></section>` : ""}
    ${b?.uniques?.length ? `<section class="blm"><h3>${T("Unique'ler")}</h3><ul class="sfl">${b.uniques.map((u) => { const w = giyili(u); return `<li class="${inR(u, l) ? "" : "uzk"}"><span class="im">${res(u.art, "vip-diamond-line")}</span><span class="ad"><b>${esc(u.name)}</b><span class="y2 num">${svAralik(u)}${w ? ` · <span class="drm iyi">${I("checkbox-circle-fill", 16)}${T("Takılı")}${w.q != null ? `, ${T("roll %{q}", { q: w.q })}` : ""}</span>` : ""}</span>${u.why ? `<span class="y2">${esc(whyT(u.why))}</span>` : ""}</span><button class="yv" data-trade-unique="${esc(u.name)}" aria-label="${esc(u.name)}: ${T("Markette ara")}" data-ip="${T("Markette ara")}">${I("search-line", 18)}</button></li>`; }).join("")}</ul></section>` : ""}`;
}
function epSon() {
  const v = last;
  if (!v) return `<div class="huk"><h2 class="krb">${T("Son eşya")}</h2><p class="ack">${T("Oyunda bir eşyanın üstüne gel ve Ctrl+C yap. Takmalı mısın, kaç eder ve takılı eşyandan farkı burada görünür.")}</p>${epGecmis()}</div>`;
  const [k, uzun, r = ""] = KART.karar(v, T), P = S.state.pinned ?? {}, ad = v.name && v.name !== v.base ? v.name : v.base ?? v.title, yer = Object.keys(P).find((q) => P[q] && (P[q].text && v.text ? P[q].text === v.text : P[q].name === (v.name || v.base))), kayitli = !!yer, eski = v.worn ? S.arts?.[v.worn] : null, rr = /^(Rare|Unique|Magic)$/.test(v.rarity ?? "") ? `<span class="nad ${v.rarity.toLowerCase()}">${I("vip-diamond-fill", 14)}${v.rarity}</span>` : "", kr = v.compare ?? [];
  return `<div class="huk"><div class="ust1">${v.art ? `<span class="im">${yhImg(v.art)}</span>` : ""}<span><b>${esc(ad)}</b>${v.base && v.base !== ad ? `<span class="y2">${esc(v.base)}</span><br>` : ""}${rr}</span></div>${k ? `<p class="karar k-${r}${uzun || k.length > 8 ? " uz" : ""}">${esc(k)}</p>` : `<p class="t18 krt">${esc(v.title)}</p>`}
    ${v.worn ? `<div class="iliski eyy">${eski ? `<span class="kay"><img class="k44" src="${esc(eski)}" alt="" data-ys="t-shirt-line"></span>${OKK()}${v.art ? `<span class="kay"><img class="k44" src="${esc(v.art)}" alt="" data-ys="t-shirt-line"></span>` : ""}` : ""}<span class="y2">${T("{x} yerine", { x: esc(v.worn) })}</span></div>` : ""}
    <ul class="nd">${(v.lines ?? []).map(epSatir).join("")}</ul>
    <div class="sat">${v.slot ? (kayitli ? `<span class="drm iyi">${I("checkbox-circle-fill", 20)}${T("Kaydedildi")}</span>` : `<button class="dg buyuk ana" id="pin">${T("Bunu giyiyorum")}</button>`) : ""}<button class="dg" data-epmarket>${I("search-line", 18)}${T("Markette ara")}</button>${v.craftable ? `<button class="dg yalin" data-epcraft>Craft</button>` : ""}</div>
    ${kayitli && v.hands?.length > 1 ? `<div class="sat elsc" role="group" aria-label="${T("Nereye taktın?")}"><span class="y2">${T("Nereye taktın?")}</span>${v.hands.map((h) => `<button class="dg${h === yer ? " ana" : " yalin"}" data-pinhand="${h}" aria-pressed="${h === yer}">${T(YOL.SLOT_TR[h])}</button>`).join("")}</div>` : ""}
    ${kr.length ? `<section class="blk"><table class="krt1 num"><thead><tr><th>${T("Fark")}</th><th>${T("Takılı")}</th><th>${T("Bu")}</th><th></th></tr></thead><tbody>${kr.map((c) => `<tr><td>${esc(c.label)}</td><td>${c.worn}</td><td>${c.now}</td><td><span class="yn1 ${c.diff > 0 ? "u" : c.diff < 0 ? "a" : ""}">${c.diff ? I(c.diff > 0 ? "arrow-up-line" : "arrow-down-line", 16) : ""}${c.diff > 0 ? "+" : ""}${c.diff}</span></td></tr>`).join("")}</tbody></table></section>` : ""}
    ${epFiyat(v)}${v.price?.url ? `<div class="sat">${disDg(v.price.url, T("Trade'de aç"), "yalin sola")}</div>` : ""}
    ${v.advice?.length || v.potential?.length ? `<ul class="nd">${(v.advice ?? []).map((x) => `<li><span class="not">${I("arrow-right-line")}</span><span>${esc(x)}</span></li>`).join("")}${(v.potential ?? []).map((x) => `<li><span class="not">${I("sparkling-line")}</span><span>${esc(x)}</span></li>`).join("")}</ul>` : ""}${epGecmis()}</div>`;
}
function epSlotD(E) {
  const x = E.find((y) => y.id === EP.sec); if (!x) return null;
  const b = S.build, l = S.state.level, simdi = !b || EP.t === l, u = x.uq ? (b.uniques ?? []).find((y) => y.name === x.name) : null, rs = x.st?.runes ?? u?.runes, W = simdi ? x.worn ?? [] : [], P = S.state.pinned ?? {};
  // The other uniques planned for this slot, now or later.
  const pl = b ? (b.gear ?? []).filter((g) => g.slot === x.key && (g.to ?? 100) >= EP.t && g.name !== x.name).concat((b.uniques ?? []).filter((y) => y.slot === x.key && (y.to ?? 100) >= EP.t && y.name !== x.name)).filter((g, i, a) => a.findIndex((y) => y.name === g.name) === i).slice(0, 4) : [];
  const ara = x.hedefsiz ? "" : x.uq ? yhMarket(`data-trade-unique="${esc(x.name)}"`, x.name, 1) : yhMarket(`data-trade-slot="${esc(x.key)}" data-title="${esc(T(YOL.SLOT_TR[x.key] ?? x.ad ?? x.key))}"`, T(x.ad), 1);
  return `<div class="huk"><button class="dg yalin sola" data-epson>${I("arrow-left-line", 18)}${T("Son eşya")}</button><div class="esb">${yhImg(epRes(x, simdi))}</div><h2 class="krb">${esc(T(x.ad))}</h2>${simdi ? (x.tone ? `<p class="esd">${yhDrm(x.tone)}</p>` : "") : `<p class="y2 esd">${T("Seviye {l} hedefi", { l: EP.t })}</p>`}
    ${simdi ? (W.length ? `<ul class="esw">${W.map((w) => { const sl = Object.keys(P).find((k) => P[k] === w); return `<li><span><span class="y2">${T("Üstünde:")}</span> <b>${esc(w.name)}</b> ${w.unique ? unvan() : w.score != null && !w.stale && !x.hedefsiz ? `<span class="y2 num">${T("{n} puan", { n: Math.round(w.score * 10) / 10 })}</span>` : ""}${w.unique && w.q != null ? ` <span class="y2 num">${T("roll %{q}", { q: w.q })}</span>` : ""}</span><button class="yv" data-unpin="${esc(sl ?? x.key)}" aria-label="${esc(w.name)}: ${T("Kaydı sil")}" data-ip="${T("Kaydı sil")}">${I("delete-bin-line", 18)}</button></li>`; }).join("")}</ul>` : `<p class="y2 esd">${T("Üstündekini bilmiyoruz")}</p>`) : ""}
    ${x.stale && simdi ? `<p class="uyr1">${I("alert-fill", 18)}<span>${T("Ctrl+C ile bir kez daha tanıt")}</span></p>` : ""}
    ${x.uq ? `<div class="usc2"><b>${esc(x.name)}</b>${unvan()}${x.from > EP.t ? `<p>${T("{l}. seviyeden", { l: x.from })}, ${T("o zamana kadar elindekiyle devam")}</p>` : ""}${u?.why ? `<p>${esc(whyT(u.why))}</p>` : ""}</div>` : x.hedefsiz ? `<p class="ack">${T("Bu build bu slota hedef vermiyor.")}</p>` : `<dl class="hd">${wantL(x).map(([n, a]) => `<dt>${n || I("add-line", 22)}</dt><dd>${esc(a)}</dd>`).join("")}</dl>${x.st?.note ? `<p class="y2 esn">${esc((!trMi() && x.st.noteEn) || x.st.note)}</p>` : ""}`}
    ${rs?.length ? `<p class="rn1"><b>${T("Rünler")}</b> ${esc(runeTxt(rs))}</p>` : ""}<div class="sat">${ara}</div>
    ${pl.length ? `<section class="blm"><h3>${T("Bu slot için unique'ler")}</h3><ul class="sfl">${pl.map((g) => { const q = (b.uniques ?? []).find((y) => y.name === g.name), a = q?.art ?? S.arts?.[g.name]; return `<li><span class="im">${a ? yhImg(a) : `<span class="gyok">${I("vip-diamond-line", 20)}</span>`}</span><span class="ad"><b>${esc(g.name)}</b><span class="y2 num">${svAralik(q ?? g)}</span></span><button class="yv" data-trade-unique="${esc(g.name)}" aria-label="${esc(g.name)}: ${T("Markette ara")}" data-ip="${T("Markette ara")}">${I("search-line", 18)}</button></li>`; }).join("")}</ul></section>` : ""}</div>`;
}
/** Capture mode: while it is on, Ctrl+C saves what is worn instead of asking for a price. */
function epKayit(E) {
  const K = [...new Set(E.map((x) => x.key))], n = K.filter((k) => EP.kay.has(k)).length, bit = K.length > 0 && n >= K.length, P = S.state.pinned ?? {}, w = EP.son ? P[EP.son] : null, a = w ? S.arts?.[w.name] ?? yhSlotRes({ key: EP.son }) : null;
  return `<div class="huk"><h2 class="krb">${T(bit ? "Hepsi kayıtlı" : "Kayıt açık")}</h2><p class="ack">${T(bit ? "Yeni bulduğun her eşya artık bunlarla karşılaştırılır." : "Açıkken Ctrl+C fiyat aramaz, eşyayı üstünde diye kaydeder.")}</p>${bit ? "" : `<ol class="kad"><li><b>1</b><span>${T("Oyunda {k} ile karakter ekranını aç", { k: "<kbd>I</kbd>" })}</span></li><li><b>2</b><span>${T("Taktığın her eşyada {k} yap", { k: "<kbd>Ctrl+C</kbd>" })}</span></li><li><b>3</b><span>${T("Bitince {k} ya da Bitirdim", { k: "<kbd>Ctrl+Alt+G</kbd>" })}</span></li></ol>`}<p class="fyt num kys">${n} / ${K.length}</p><div class="gs" role="progressbar" aria-valuemin="0" aria-valuemax="${K.length}" aria-valuenow="${n}"><i style="width:${K.length ? n / K.length * 100 : 0}%"></i></div><p class="snk" aria-live="polite">${w ? `<img class="k44" src="${esc(a)}" alt="" data-ys="t-shirt-line"><span>${esc(T(YOL.SLOT_TR[EP.son] ?? EP.son))}<span class="y2">${T("{x} kaydedildi", { x: esc(w.name) })}</span></span>` : `<span class="y2">${T("İlk eşya bekleniyor")}</span>`}</p><div class="sat sonda"><button class="dg buyuk ana" data-id="capture">${T("Bitirdim")}</button></div></div>`;
}
/** Follows the capture mode on every snapshot and copied item (it can start in game with Ctrl+Alt+G). */
function epIzle(v) {
  if (!S) return;
  if (!S.state.capture) { EP.kay = null; EP.son = null; return; }
  if (!EP.kay) {
    const t = EP.t; EP.t = S.state.level; const E = epSlot(); EP.t = t;
    // Slots already known count as done, unless everything is known: then the round starts over.
    EP.kay = new Set(epBilinmez(E) ? E.filter((x) => x.worn?.length && !x.stale).map((x) => x.key) : []); EP.sec = null;
    if (EP.t !== S.state.level && SF.yol && $("#main [data-sf=items]")) SF.yol.git(S.state.level, 1);
  }
  if (!v?.slot) return;
  const P = S.state.pinned ?? {}, ad = v.name || v.base, halka = ["ring", "ring2"].filter((k) => P[k]?.name === ad), k = P[v.savedTo] ? v.savedTo : v.slot === "ring" ? halka.find((x) => !EP.kay.has(x)) ?? halka[0] : v.slot;
  if (k && P[k]) { EP.kay.add(k); EP.son = k; }
}
SAYFALAR_ALEM.items = {
  ciz() {
    const b = S.build; sfKur("items", `<div class="yan es" data-sf="items"><section class="sah"><div class="kus"></div><div class="yol esy"></div></section><section class="yor"><div class="ylk"></div><div class="govde kyd" tabindex="-1"></div></section></div>`);
    epIzle();
    const y = $("#main .yol"), dar = innerWidth < 900, yuva = dar ? $("#main .ylk") : $("#main .sah"); if (y.parentElement !== yuva) yuva.append(y); y.hidden = !b;
    if (b) sfYol(y, b, EP, { y: 76, yuk: 40, cx: 0.5 }, () => { if (S.state.capture && EP.t !== S.state.level) return SF.yol.git(S.state.level, 1); if (!EP.sec && EP.t !== S.state.level) EP.sec = epSlot()[0]?.id ?? null; epCiz(); }); else Object.assign(EP, { t: S.state.level, lv: S.state.level, bid: null, im: null });
    this.yer(); epCiz(); SF.yol?.ciz();
  },
  yer() { const s = $("#main .sah"), w = s.clientWidth, dar = innerWidth < 900; sahneYer(w / 2, dar ? 215 : 380, dar ? 600 : 900, `linear-gradient(to bottom,${sfG(82)},transparent 124px),${dar ? "linear-gradient(transparent,transparent)" : `linear-gradient(to top,var(--gece) 60px,${sfG(80)} 150px,transparent 320px)`},linear-gradient(to right,${sfG(60)},transparent 220px)`); $("#main .yol").style.top = dar ? "" : `${s.clientHeight - 140}px`; },
};
function epCiz(bas) {
  const k = $("#main [data-sf=items] .kus"); if (!k) return;
  const E = epSlot(); if (EP.sec && !E.some((x) => x.id === EP.sec)) EP.sec = null;
  k.classList.toggle("kyda", !!EP.kay); sfYaz(k, epKusam(E)); sfYaz($("#main .govde"), EP.kay ? epKayit(E) : (EP.sec && epSlotD(E)) || epSon(), bas);
}

/* ===================================================== Ayarlar ===================================================== */
const AY = { b: "renk" };
const TONAD = { alem: ["Ascendancy'ne göre", "Karakterin değişince renkler de değişir."], orijinal: ["Orijinal", "Her karakterde aynı sıcak koyu ton."], monokrom: ["Monokrom", "Siyah, beyaz ve gri. Yalnızca durumlar ve eşyalar renkli."] };
/** A small live Yol Haritası in each colour choice: the real palette on the real painting. */
function ayMini(r) {
  const c = dunyaId(S.build?.ascendancy, S.build?.class, S.state.cls), id = c === "baslangic" ? "lich" : c, sec = (S.state.renk ?? "alem") === r;
  return `<button role="radio" aria-checked="${sec}" data-ton="${r}" tabindex="${sec ? 0 : -1}"><span class="mnh" style="${renkStr(id, r)}"><img src="${alemResim(id, "-k", r)}" alt=""><i class="h">${T("Gem'leri tamamla")}</i><i class="d">${T("Taktım")}</i><i class="n num">${S.state.level}</i><svg viewBox="0 0 220 28" preserveAspectRatio="none" aria-hidden="true"><path d="M8 4Q80 20 142 21" fill="none" stroke="var(--isik)" stroke-width="3"/><path d="M142 21Q190 20 214 8" fill="none" stroke="var(--cizgi)" stroke-width="2"/><circle cx="142" cy="21" r="5" fill="#fff"/></svg><i class="o"></i></span><b>${TIK()}${T(TONAD[r][0])}</b><p class="y2">${T(TONAD[r][1])}</p></button>`;
}
const ayAnh = (id, ad, a, v, kapali) => `<li><div><h3>${ad}</h3>${a ? `<p>${a}</p>` : ""}</div><button class="anh" role="switch" data-anh="${id}" aria-checked="${!!v}" aria-label="${ad}"${kapali ? " disabled" : ""}></button></li>`;
const aySec = (a, L, v, ad) => `<div class="sec" role="group" aria-label="${ad}">${L.map(([k, t]) => `<button ${a}="${k}" aria-pressed="${k === v}">${t}</button>`).join("")}</div>`;
const surumDurum = () => { const u = INFO?.update ?? { state: "idle" }, v = u.version ?? ""; return { dev: T("Geliştirme sürümü: güncelleme denetimi yalnızca kurulu uygulamada çalışır."), idle: T("Henüz denetlenmedi."), checking: T("Yeni sürüm aranıyor…"), downloading: T("Yeni sürüm iniyor: {v} · %{p}", { v, p: u.percent ?? 0 }), ready: T("{v} indi. Şimdi kurabilirsin; kapatıp açtığında da kurulur.", { v }), available: T("Yeni sürüm var: {v}. İndirmek için butona bas.", { v }), latest: T("En güncel sürümü kullanıyorsun."), error: T("Güncelleme tamamlanamadı. Tekrar dene ya da kurulum dosyasını siteden indir: üzerine kurulur, ayarların ve build'lerin korunur.") }[u.state] ?? ""; };
/** The one button the update's state asks for; new versions in the update colour (--gnc). */
const surumDg = () => { const s = INFO?.update?.state; return s === "ready" ? `<button class="dg gncd" data-id="updinstall">${I("download-line", 18)}${T("Şimdi kur ve yeniden başlat")}</button>` : s === "available" ? `<button class="dg gncd" data-id="upddl">${I("download-line", 18)}${T("İndir")}</button>` : `<button class="dg" data-id="updcheck"${/^(checking|downloading)$/.test(s) ? " disabled" : ""}>${T("Güncellemeleri denetle")}</button>${s === "error" ? `<button class="dg ana" data-id="updsite">${T("Siteden indir")}${I("external-link-line", 18)}</button>` : ""}`; };
/** destek: also the support link (Updates and the what's-new window; in Settings it is a row of its own). */
const baglar = (destek) => `<div class="bag2${ACIK_KAYNAK ? "" : " tek"}">${ACIK_KAYNAK ? `<button data-open="${GITHUB}">${I("github-fill", 26)}<span><b>${T("GitHub'da yıldız ver")}</b>berkayerdinc/9sky-overlay</span></button>` : ""}${destek ? `<button data-open="${KAHVE}">${I("heart-3-line", 26)}<span><b>${T("Destek ol")}</b>${T("Buy Me a Coffee'de")}</span></button>` : ""}<button data-open="${DISCORD}">${I("discord-fill", 26)}<span><b>${T("Discord'a katıl")}</b>${T("Soru, öneri ve duyurular")}</span></button></div>`;
const TUSLAR = [["Ctrl+C", "Eşyanın üstünde: değerlendir + fiyat"], ["Ctrl+Alt+E", "Son eşyayı takılı olarak kaydet"], ["Ctrl+Alt+G", "Taktıklarını kaydet: Ctrl+C fiyat aramadan kaydeder"], ["Ctrl+Alt+H", "Paneli gizle / göster"]];
const AYB = {
  renk: ["Görünüm", () => `<h3 class="ayh">${T("Renk")}</h3><div class="rsc" role="radiogroup" aria-label="${T("Renk")}">${Object.keys(TONAD).map(ayMini).join("")}</div><p class="y2 ayn">${T("Karakterinin tablosu üçünde de kalır. Gem, eşya ve unique resimleri hep kendi renginde.")}${S.build || S.state.renk ? "" : ` ${T("Build seçene kadar pencere Orijinal renkte durur.")}`}</p>`],
  uyg: ["Genel", () => `<ul class="ay"><li><div><h3>${T("Dil")}</h3></div>${aySec("data-lang", [["tr", "Türkçe"], ["en", "English"]], trMi() ? "tr" : "en", T("Dil"))}</li>${ayAnh("autostart", T("Windows açılınca başlat"), INFO?.packaged ? "" : T("Yalnızca kurulu uygulamada çalışır."), INFO?.autostart, !INFO?.packaged)}${ayAnh("closetray", T("Kapatınca simgeye küçült"), T("Kapat düğmesine basınca kapanmaz, sağ alttaki 9SKY simgesine iner."), S.state.closeToTray)}
      <li class="alt"><div><h3>${T("Oyunun kayıt dosyası")}</h3><p>${T("Bölgeni ve seviyeni Client.txt'den okuruz.")}</p><p class="yolu">${esc(S.state.logFile ?? T("Bulunamadı"))}</p></div><button class="dg" data-id="pick">${T("Client.txt seç")}</button></li>
      <li><div><h3>${T("Tanıtım")}</h3><p>${T("Pencerenin nasıl çalıştığını birkaç adımda gösterir.")}</p></div><button class="dg" data-tour>${T("Tanıtımı başlat")}</button></li>
      <li><div><h3>${T("Destek")}</h3><p>${T("Overlay ücretsiz ve reklamsız. Sürmesine katkı vermek istersen bir kahve ısmarlayabilirsin.")}</p></div><button class="dg" data-open="${KAHVE}">${I("heart-3-line", 18)}${T("Destek ol")}</button></li>
      <li class="alt"><div><h3>${T("Kısayollar")}</h3></div><dl class="tus">${TUSLAR.map(([k, a]) => `<dt><kbd>${k}</kbd></dt><dd>${T(a)}</dd>`).join("")}</dl></li></ul><p class="uyr1">${I("alert-fill", 18)}<span>${T("Oyunda pencere modu Windowed Fullscreen olmalı; tam ekranda overlay görünmez.")}</span></p>`],
  ctrl: ["Ctrl+C penceresi", () => `<ul class="ay"><li class="alt"><div><h3>${T("Kendiliğinden kapansın")}</h3><p>${T("Pencereyi istediğin an Esc, köşedeki kapat düğmesi ya da aynı eşyada tekrar Ctrl+C ile kapatabilirsin.")}</p></div>${aySec("data-popsecs", [5, 8, 12, 20, 30, 0].map((n) => [n, n ? T("{n} sn", { n }) : T("Kapanmasın")]), INFO?.popupSecs ?? 12, T("Kapanma süresi"))}</li>${ayAnh("autoprice", T("Her zaman fiyat sorgulasın"), T("Kapalıyken eşya yalnızca taktığınla karşılaştırılır, trade sitesine sorgu gitmez. Fiyat için Markette ara ya da Ctrl+Alt+D. Currency fiyatları yine poe.ninja'dan gelir."), S.state.autoPrice !== false)}</ul>`],
  fiyat: ["Fiyat ligi", () => `<ul class="ay"><li class="alt"><div><h3>${T("Fiyatlar hangi ligden gelsin?")}</h3><p>${T("Hardcore, Standard ya da etkinlik liginde oynuyorsan onu seç.")}</p></div>${LEAGUES?.list ? acilir("lig", [["", T("Güncel lig")], ...LEAGUES.list.map((x) => [x, x])], LEAGUES.chosen ?? "", T("Fiyat ligi")) : `<p>${T("yükleniyor…")}</p>`}${LEAGUES?.current ? `<p>${T("Şu an: {l}", { l: esc(LEAGUES.current) })}</p>` : ""}</li></ul>`],
  trade: ["Trade", () => `<ul class="ay">${ayAnh("tradewin", T("İstek gelince trade penceresini aç"), T("Pencere oyunun üstünde açılır. Her buton oyuna tek bir komut yazar."), S.state.tradeWin !== false)}<li><div><h3>${T("Resmî trade sitesi")}</h3><p>${T("Hideout'a gitmek ve Live Search için pathofexile.com hesabınla giriş yap.")}</p></div><span class="ikd"><button class="dg ana" data-id="poelogin">${T("Giriş yap")}</button><button class="dg yalin" data-id="poelogout">${T("Çıkış yap")}</button></span></li></ul>`],
  build: ["Build'lerin", () => `${S.builds.length ? `<ul class="byl" role="group" aria-label="${T("Build'lerin")}">${S.builds.map((b) => { const x = psOwn(b), oy = b.id === S.state.build; return `<li><button class="bys" data-b="${esc(b.id)}" aria-pressed="${oy}">${portre(x.id)}<span><b>${esc(b.name)}</b><span class="y2">${x.alt.filter(Boolean).map(esc).join(", ")}</span></span>${oy ? `<span class="drm iyi">${I("checkbox-circle-fill", 18)}${T("Oynuyorsun")}</span>` : ""}</button>${b.imported ? `<button class="yv" data-del="${esc(b.id)}" aria-label="${T("{x} build'ini sil", { x: esc(b.name) })}" data-ip="${T("Sil")}">${I("delete-bin-line")}</button>` : ""}</li>`; }).join("")}</ul>` : `<p class="t18">${T("Henüz build eklemedin")}</p>`}<p class="y2 ayn">${T("Seçtiğin build'e geçersin; her build'in işaretlediğin gem'leri ve takılı eşyaları ayrı saklanır.")}</p><section class="blm"><h3>${T("Build ekle")}</h3>${pobEkle()}<div class="sat"><button class="dg" data-tab="pick">${T("9SKY build'lerine bak")}</button></div></section>`],
  hak: ["Hakkında", () => `<p class="dv num srm">${esc(INFO?.version ?? "")}</p><p class="t18">${esc(surumDurum())}</p><div class="sat">${surumDg()}<button class="dg yalin" data-tab="updates">${T("Yenilikler")}</button><button class="dg yalin" data-tab="feedback">${T("Geri bildirim")}</button><button class="dg yalin" data-tab="security">${T("Güvenlik")}</button></div>${baglar()}<p class="y2 ayn">${T("9SKY Overlay bağımsız bir hayran aracıdır. Resmî bir araç değildir; Grinding Gear Games ile bağlantısı ve GGG onayı yoktur.")}</p>`],
};
SAYFALAR_ALEM.set = {
  ciz() {
    sfKur("set", `<div class="yan ayr" data-sf="set" style="--sh:206px"><section class="sah"><div class="bolum" role="tablist" aria-orientation="vertical" aria-label="${T("Ayarlar")}"></div></section><section class="yor"><div class="govde kyd" role="tabpanel" tabindex="-1"></div></section></div>`);
    sfYaz($("#main .bolum"), sekmeler(Object.entries(AYB).map(([k, [t]]) => [k, T(t)]), AY.b, "data-ayb"));
    ayGovde(); this.yer();
  },
  yer() { const w = $("#main .sah").clientWidth, dar = innerWidth < 900; sahneYer(dar ? w * 0.8 : w * 0.62, dar ? 230 : 620, dar ? 560 : 800, dar ? `linear-gradient(to right,var(--gece) 40%,${sfG(70)} 60%,transparent),linear-gradient(to bottom,${sfG(82)},transparent 124px)` : `linear-gradient(to bottom,var(--gece) 260px,${sfG(80)} 400px,transparent 560px)`); },
};
const ayGovde = (bas) => sfYaz($("#main [data-sf=set] .govde"), `<h1 class="ayb">${T(AYB[AY.b][0])}</h1>${AYB[AY.b][1]()}`, bas);
/** Switches: the same calls the check boxes made. */
const AYK = {
  autostart: async (v) => { INFO = { ...INFO, autostart: await sky.call("set-autostart", v) }; },
  closetray: async (v) => { S = (await sky.call("set-close-to-tray", v)) ?? S; },
  autoprice: async (v) => { S = (await sky.call("set-autoprice", v)) ?? S; },
  tradewin: async (v) => { S.state.tradeWin = (await sky.call("set-tradewin", v)) ?? v; },
  updauto: async (v) => { INFO = { ...INFO, ...(await sky.call("set-auto-update", v)) }; },
};

/* ================================================== Güncellemeler ================================================== */
const GP = { i: 0 };
SAYFALAR_ALEM.updates = {
  ciz() {
    sfKur("updates", `<div class="yan gnl" data-sf="updates"><section class="sah"><div class="adb"></div></section><section class="yor"><div class="yol"></div><div class="govde kyd" tabindex="-1"></div></section></div>`);
    const V = CL?.versions ?? [], L = trMi() ? "tr" : "en", u = INFO?.update ?? {}, gn = /^(available|downloading|ready)$/.test(u.state), fmt = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString(trMi() ? "tr-TR" : "en-GB", { day: "numeric", month: "long", year: "numeric" });
    sfYaz($("#main .adb"), `<p class="y2">${T("Kullandığın sürüm")}</p><p class="dv num srm">${esc(INFO?.version ?? "")}</p>${gn ? `<div class="gncb"><b>${esc(surumDurum())}</b>${u.state === "downloading" ? `<span class="cz"><i style="width:${u.percent ?? 0}%"></i></span>` : ""}</div>` : `<p class="srd${u.state === "error" ? " hata" : ""}">${u.state === "error" ? I("spam-fill", 18) : u.state === "latest" ? I("checkbox-circle-fill", 18) : ""}<span>${esc(surumDurum())}</span></p>`}<div class="sat">${surumDg()}<button class="dg yalin" data-open="${KAHVE}">${I("heart-3-line", 18)}${T("Destek ol")}</button></div>`);
    // The road: the last versions, the newest at the end; the light stands on the one being read.
    const N = V.slice(0, 10).reverse(), y = $("#main .yol"), im = N.map((v) => v.version).join(); y.hidden = N.length < 2;
    if (N.length > 1 && (SF.yol?.el !== y || SF.yol.im !== im)) { SF.yol?.sok(); SF.yol = new Yol(y, { etiket: T("Sürüm"), duraklar: N.map((_, i) => i + 1), bas0: 0, deger: N.length, simdi: null, son: N.length, y: 74, yuk: 26, cx: 0.5, dar: 80, ara: 58, sag: 52, yaz: (i) => N[i - 1]?.version ?? "", etk: (i) => N[i - 1].version, ad: (i) => `${T("Sürüm")} ${N[i - 1].version}`, degis: (i) => { const e = $(`#main [data-surum="${N[i - 1].version}"]`); if (e) $("#main .govde").scrollTo({ top: e.offsetTop - 18, behavior: "smooth" }); } }); SF.yol.sonL = N.length; SF.yol.im = im; }
    const oto = INFO?.autoUpdate !== false;
    sfYaz($("#main .govde"), `<ul class="ay">${ayAnh("updauto", T("Otomatik güncelleme"), T(oto ? "Uygulama açılışta ve 4 saatte bir yeni sürüm arar, arka planda indirir. Kapatıp açtığında ya da butona basınca kurulur; ayarların ve build'lerin korunur." : "Otomatik güncelleme kapalı: uygulama kendiliğinden sürüm aramaz ve hiçbir şey indirmez. Denetle'ye bastığında yeni sürüm varsa indirip indirmeyeceğine sen karar verirsin."), oto)}</ul>
      ${CL ? V.map((v) => `<section class="srs" data-surum="${esc(v.version)}"><header><h2 class="num">${esc(v.version)}</h2><span class="y2 num">${fmt(v.date)}</span>${v.version === INFO?.version ? `<span class="drm iyi">${I("checkbox-circle-fill", 16)}${T("kullandığın sürüm")}</span>` : ""}</header><ul>${(v.notes?.[L] ?? v.notes?.tr ?? []).map((n) => `<li>${esc(n)}</li>`).join("")}</ul></section>`).join("") : `<p class="y2 blm">${T("Yükleniyor…")}</p>`}
      <div class="sat">${disDg(`https://ninthskygames.com/${L}/overlay/${L === "en" ? "updates" : "guncellemeler"}`, T("Tüm sürüm notları sitede"), "yalin sola")}</div>`);
    this.yer();
  },
  yer() { SAYFALAR_ALEM.build.yer(); },
};

/* ==================================== Yenilikler: once, after the new interface arrives ==================================== */
const YENI_KEY = "yeni-arayuz-1";
// A profile that has finished the old tour used the app before; a new player meets this interface first and needs no news.
if (!localStorage.getItem(YENI_KEY) && !localStorage.getItem("tour-done-1")) localStorage.setItem(YENI_KEY, "1");
function yenilikler() {
  if (localStorage.getItem(YENI_KEY) || !S || S.state.collapsed || S.state.charAsk || $("#yenilik") || $(".hole")) return;
  const c = dunyaId(S.build?.ascendancy, S.build?.class, S.state.cls), id = c === "baslangic" ? "lich" : c, e = document.createElement("div"); e.id = "yenilik"; e.className = "perde";
  e.innerHTML = `<section class="kutu yn1k" role="dialog" aria-modal="true" aria-label="${T("Yenilikler")}"><div class="ynt"><img src="${alemResim(id)}" alt=""><svg viewBox="0 0 320 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 12Q110 46 200 44" fill="none" stroke="var(--isik)" stroke-width="5"/><path d="M200 44Q270 42 320 22" fill="none" stroke="var(--cizgi)" stroke-width="3"/></svg><i></i></div><div class="ynm"><button class="yv" data-yn="0" aria-label="${T("Kapat")}">${I("close-line", 20)}</button><h2>${T("Yeni arayüz geldi")}</h2><p class="y2">${T("Overlay baştan çizildi: renkler ve tablo artık karakterinin. Sıradaki işin en büyük yazı, fiyat ve karar tek kartta.")}</p>${ACIK_KAYNAK ? `<h3>${T("Artık açık kaynağız")}</h3><p class="y2">${T("Uygulamanın kodu GitHub'da. Beğendiysen yıldız vererek destek ol, bir hata görürsen Discord'da yaz.")}</p>` : ""}${baglar(true)}<div class="sat"><button class="dg buyuk ana" data-yn="1">${T("Yeni arayüzü gez")}</button><button class="dg yalin" data-yn="0">${T("Oynamaya başla")}</button></div></div></section>`;
  const bit = (tur) => { localStorage.setItem(YENI_KEY, "1"); e.remove(); removeEventListener("keydown", tus, true); if (tur) window.startTour?.(); };
  const tus = (k) => { if (k.key === "Escape") { k.preventDefault(); k.stopImmediatePropagation(); bit(); } else if (k.key === "Tab") { const L = [...e.querySelectorAll("button")], i = L.indexOf(document.activeElement); k.preventDefault(); L[(i + (k.shiftKey ? -1 : 1) + L.length) % L.length].focus(); } };
  e.addEventListener("click", (k) => { const b = k.target.closest("[data-yn]"); if (b) { k.stopPropagation(); bit(b.dataset.yn === "1"); } });
  addEventListener("keydown", tus, true); $("#app").append(e); e.querySelector(".ana").focus({ focusVisible: false });
}

/* ---------- clicks of these pages; true when handled ---------- */
async function sfTikla(t) {
  const d = t.dataset ?? {};
  if (d.sfsek) { BP.sek = d.sfsek; if (d.sfsek === "gonder") refreshNative(); SAYFALAR_ALEM.build.ciz(); bpGovde(true); return true; }
  if (d.ekgit) { SF.yol?.git(+d.ekgit); return true; }
  if (d.sfsv) { SF.yol?.git(+d.sfsv); $("#main .govde")?.scrollTo({ top: 0, behavior: "smooth" }); return true; }
  if (d.sfsimdi != null) { SF.yol?.git(S.state.level); return true; }
  if (d.sftur) { BP.tur = d.sftur; BP.dlv = 0; bpGovde(); return true; }
  if (d.sflv) { BP.dlv = +d.sflv; bpGovde(); return true; }
  if (d.sfyap) { // the dropped gem went in: its skill, or the support in every skill that takes it now
    const l = S.state.level, n = d.sfyap, G = yhGem(S.build, l), k = BP.tur === "support" ? G.filter((g) => g.supports.includes(n)).map((g) => `${g.skill}|${n}`) : [`${n}|*`];
    for (const x of k) if (!sock()[x]) S = (await sky.call("toggle-gem", x)) ?? S; render(); return true;
  }
  if (d.suz) { PS.suz = d.suz; PS.sec = null; render(); $("#main .gal").scrollTop = 0; return true; }
  if (d.kpi) { PS.sec = PS.sec === d.kpi ? null : d.kpi; render(); return true; }
  if (d.pobac != null) { PS.ekle = !PS.ekle; render(); $("#pobin")?.focus(); return true; }
  if (d.psyeni != null) { siteList = null; loadSite(); render(); return true; }
  if (d.bdosya != null) { const i = document.createElement("input"); i.type = "file"; i.multiple = true; i.accept = ".build"; i.onchange = () => buildDosya(i.files); i.click(); return true; }
  if (d.del) { await buildSil(d.del); return true; }
  if (d.eslot) { if (EP.kay) return true; EP.sec = EP.sec === d.eslot ? null : d.eslot; epCiz(true); return true; }
  if (d.epson != null) { EP.sec = null; if (EP.t !== S.state.level) SF.yol?.git(S.state.level, 1); EP.sec = null; epCiz(true); return true; }
  if (d.epmarket != null) { sky.call("pop-market"); return true; }
  if (d.epcraft != null) { sky.call("pop-craft"); return true; }
  if (d.ayb) { AY.b = d.ayb; SAYFALAR_ALEM.set.ciz(); ayGovde(true); return true; }
  if (d.ton) { const r = d.ton === "alem" ? null : d.ton; S = (await sky.call("set-renk", r)) ?? S; S.state.renk = r; render(); return true; }
  if (d.anh) { await AYK[d.anh](t.getAttribute("aria-checked") !== "true"); render(); return true; }
  return false;
}
