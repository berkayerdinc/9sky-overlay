// Ana Hikâye, Rota and Ticaret geçmişi in the Alem look (SAYFALAR_ALEM.guide, .route, .trades), and the item picture
// finder the feature pages share (esyaRes). Styles: sayfa-rehber.css. ui.js owns the snapshot and the shared clicks.

/* ---------- pictures beside names ---------- */
const RSITE = "https://ninthskygames.com";
const rhSlug = (s) => String(s).toLowerCase().replace(/\(.*?\)/g, "").replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const rhGyok = (i, s = 32) => `<span class="gyok" style="width:${s}px;height:${s}px">${I(i, Math.round(s * 0.55))}</span>`;
const rhImg = (u, s = 32, ys = "vip-diamond-line") => `<img src="${esc(u)}" alt="" width="${s}" height="${s}" loading="lazy" draggable="false" data-ys="${ys}">`;
// The last words of a base name tell its kind; the order matters (a Crossbow is not a Bow, a Ruby Ring not a jewel).
const TUR_RES = [[/\brings?$/, "ring"], [/\bamulet$|\btalisman of/, "amulet"], [/\b(belt|sash)$/, "belt"], [/crossbow$/, "crossbow"], [/bow$/, "bow"], [/quiver$/, "quiver"], [/quarterstaff$|\bwarstaff$/, "quarterstaff"], [/staff$/, "staff"], [/\bwand$/, "wand"], [/\bsceptre$/, "sceptre"], [/spear$|javelin$|\bpike$/, "spear"], [/talisman$/, "talisman"], [/focus$/, "focus"], [/\bcharm$/, "charm"], [/flask$/, "flask"], [/buckler$/, "buckler"], [/shield$|\btarge$/, "shield"], [/\b(ruby|emerald|sapphire|diamond|jewel)$/, "jewel"], [/greathammer$|\bmaul$|greatclub$/, "mace2"], [/mace$|hammer$|\bclub$|\bmorning star$/, "mace"], [/greataxe$/, "axe2"], [/axe$|hatchet$/, "axe"], [/greatsword$/, "sword2"], [/sword$|\bblade$/, "sword"], [/dagger$|\bknife$|\bdirk$/, "dagger"], [/claw$/, "claw"], [/flail$/, "flail"], [/\b(gloves|gauntlets|mitts|wraps|cuffs|bracers|mitten|mittens|manchettes)$/, "gloves"], [/\b(boots|sandals|greaves|shoes|sabatons|leggings|slippers|footwraps)$/, "boots"], [/\b(circlet|helm|helmet|cap|hood|mask|crown|tiara|greathelm|visage|cowl|headband|headgear|barbute|bascinet|visor|coif)$/, "helmet"], [/\b(robe|vest|plate|armour|coat|jacket|raiment|cuirass|mail|garb|vestments?|tunic|mantle|brigandine|surcoat|wraps?|shroud|jerkin|doublet|gown|hauberk|cloak|sark)$/, "body"]];
const turRes = (ad) => { const n = String(ad ?? "").toLowerCase().trim(), k = TUR_RES.find(([r]) => r.test(n))?.[1]; return k ? `img/slot/${k}.webp` : null; };
/** The picture of a named thing: a currency, one of the build's own items, else the kind of its base; else an icon. */
function esyaRes(ad, s = 40, ys = "vip-diamond-line") {
  const n = String(ad ?? "").replace(/^\d+\s*x?\s+/i, "").trim(), c = curIco(n, s); if (c) return c;
  const a = S?.arts ?? {}, k = Object.keys(a).find((x) => n.toLowerCase().startsWith(x.toLowerCase())), u = k ? a[k] : turRes(n);
  return u ? rhImg(u, s, ys) : rhGyok(ys, s);
}
let odulAd = null;
/** Quest rewards all have a picture; in a longer line ("Ngakanu · Tribal Medicine · …") the first known one is used. */
function odulRes(metin, s = 32) {
  odulAd ??= [...new Set(S.quests.flatMap((q) => q.rewards.map((r) => r.replace(/\s*\(.*\)$/, ""))))].filter((r) => r !== "Waystone").sort((a, b) => b.length - a.length);
  const n = odulAd.find((r) => String(metin).toLowerCase().includes(r.toLowerCase()));
  return n ? rhImg(`${RSITE}/img/poe2/quest/${rhSlug(n)}.webp`, s) : "";
}
const rhMetin = (s) => esc(String(s ?? "").replace(/ — /g, ", "));

/* ==================================================== Ana Hikâye ==================================================== */
/* The zone you are in over the painting, the act's zones as the road under it, and one sheet with everything to do. */
const RH = { i: null, im: null, alan: null };
const rhL = (act) => S.route.filter((x) => x.act === act);
/** A zone's place in the act, towns not counted. */
const rhNo = (L, i) => L.slice(0, i + 1).filter((x) => !x.town).length;
const rhSec = (r) => Object.entries(S.build?.choices ?? {}).filter(([k]) => CHOICE_ZONE[k]?.test(r.name));
const rhSecMetin = (c) => rhMetin(c.text.replace(/^Act \d+ → [^·]+· /, ""));
const rhUyum = (r, burada) => { const d = ((burada ? S.state.areaLevel : null) ?? r.level) - S.state.level, [c, i, t] = d > 2 ? ["zayif", "spam-fill", "Bölge senden yüksek: dikkat"] : d >= -2 ? ["iyi", "checkbox-circle-fill", "Seviyene uygun"] : ["iyi", "checkbox-circle-fill", "Bölge senden düşük: rahat"]; return `<span class="drm ${c}">${I(i, 16)}${T(t)}${d ? `<span class="num rh-fr">${d > 0 ? "+" : "−"}${Math.abs(d)}</span>` : ""}</span>`; };
const rhSat = (res, html, c = "") => `<li class="${c}"><span class="rh-im">${res}</span><span class="rh-mt">${html}</span></li>`;
/** Everything there is to do in a zone, in the order of the page before: town, bosses, rewards, note, waypoint, quests, the build's pick. */
function rhIsler(r, k = 40) {
  const h = rhSec(r), ic = Math.round(k * 0.55), g = (i, c = "") => `<span class="gyok ${c}" style="width:${k}px;height:${k}px">${I(i, ic)}</span>`, out = [];
  if (r.town) out.push(rhSat(g("shopping-cart-line"), `<b>${T("Satıcılara bak, gem'lerini kontrol et")}</b>${r.waypoint ? `<span class="y2">${T("Waypoint burada")}</span>` : ""}`));
  for (const b of r.bosses) out.push(rhSat(g("skull-fill", "rh-bs"), `<span class="y2">${T("Öldür")}</span><b>${esc(b)}</b>`));
  for (const w of r.rewards) if (!(h.length && /Seçmeli/.test(w.reward))) out.push(rhSat(odulRes(w.reward, k) || g("sparkling-line", "rh-od"), `<span class="y2">${esc(w.from)}</span><b>${esc(T(w.reward))}${w.points ? `<span class="y2 num"> ${T("+{n} pasif", { n: w.points })}</span>` : ""}</b>`));
  if (r.note) out.push(rhSat(odulRes(r.note, k) || g("sticky-note-line"), `<span class="y2">${T("Bu bölgenin getirisi")}</span><b>${rhMetin(T(r.note))}</b>`));
  if (r.waypoint && !r.town) out.push(rhSat(g("pushpin-line"), `<b>${T("Waypoint'i al")}</b>`));
  for (const s of r.steps ?? []) out.push(rhSat(g(s.main ? "book-open-line" : "add-line"), `<span class="y2">${esc(s.quest)}${s.main ? "" : `, ${T("yan görev")}`}</span><span>${esc(stepText(s))}</span>`));
  for (const [key, c] of h) out.push(rhSat(odulRes(c.text, k) || g("vip-diamond-fill", "rh-od"), `<span class="y2">${T("Build seçimi")}, ${esc(T(CHOICE_LABEL[key]))}</span><b>${rhSecMetin(c)}</b>`, "rh-sc"));
  return out;
}
const rhBuild = () => {
  const b = S.build, l = S.state.level; if (!b) return `<section class="blm"><h3>Build</h3><p class="y2">${T("Build seçersen eksik gem'lerin ve ana hikâye seçimlerin burada görünür.")}</p><div class="sat"><button class="dg" data-tab="pick">${T("Build seç")}</button></div></section>`;
  const G = yhGem(b, l).map((g) => ({ g, ana: !sock()[`${g.skill}|*`], d: g.supports.filter((s) => !sock()[`${g.skill}|${s}`]) })).filter((x) => x.ana || x.d.length), n = G.reduce((t, x) => t + x.ana + x.d.length, 0), nx = setups(b).find((x) => x.level > l), R = b.reminders.filter((r) => inR(r, l)).slice(0, 2);
  const kay = (n, c = "") => `<span class="kay ${c}">${gemR(n, 28)}<b>${esc(n)}</b></span>`;
  return `<section class="blm"><h3>${esc(b.name)}</h3>${n ? `<p class="rh-say"><b class="num">${n}</b> ${T("eksik gem")}</p><ul class="rh-ek">${G.map((x) => `<li><span class="rh-im${x.ana ? "" : " rh-tk"}">${gemR(x.g.skill, 40)}${x.ana ? "" : TIK(12)}</span><span class="rh-mt"><b>${esc(x.g.skill)}</b>${x.d.length ? `<span class="rh-ds">${x.d.map((s) => `<span class="kay">${gemR(s, 20)}${esc(s)}</span>`).join("")}</span>` : ""}</span></li>`).join("")}</ul><button class="dg" data-tab="build">${T("Gem'lere git")}</button>` : `<p class="drm iyi rh-tm">${I("checkbox-circle-fill", 20)}${T("Gem'lerin tamam")}</p>`}</section>
    ${nx ? `<section class="blm"><h3 class="num">${trMi() ? `Seviye ${nx.level}${atTr(nx.level)} değişecek` : `Changes at level ${nx.level}`}</h3><ul class="rh-gm">${[["gelir", nx.added], ["güncellenir", nx.changed], ["çıkar", nx.removed]].flatMap(([t, x]) => x.map((g) => `<li class="${t === "çıkar" ? "rh-ck" : ""}"><span class="iliski">${kay(g.skill)}</span><span class="y2">${T(t)}</span></li>`)).join("")}</ul></section>` : ""}
    ${R.length ? `<section class="blm"><h3>${T("Unutma")}</h3>${R.map((r) => `<p class="uyr1 rh-ht">${I("alert-fill", 18)}<span>${rhMetin(r.text)}</span></p>`).join("")}</section>` : ""}`;
};
/** Every campaign choice of the build, by act: earlier ones ticked, this act's in the light. */
const rhSecimler = (act) => { const L = Object.entries(S.build?.choices ?? {}).sort((a, b) => a[1].act - b[1].act); return L.length ? `<section class="blm"><h3>${T("Ana hikâye seçimlerin")}</h3><ul class="rh-sl">${L.map(([k, c]) => `<li class="${c.act === act ? "on" : c.act < act ? "gc" : ""}"><span class="rh-im">${odulRes(c.text, 40) || rhGyok("vip-diamond-fill", 40)}</span><span class="rh-mt"><span class="y2">Act ${c.act}, ${esc(T(CHOICE_LABEL[k]))}</span><b>${rhSecMetin(c)}</b></span></li>`).join("")}</ul></section>` : ""; };
const rhAdim = (act) => { const A = S.build?.acts?.[act]; if (!A?.length) return ""; const n = A.filter((_, i) => S.state.done[`act${act}:${i}`]).length;
  return `<section class="blm"><h3>${act >= 7 ? "Endgame" : `Act ${act}`} ${T("build adımları")}<span class="y2 num"> ${n} / ${A.length}</span></h3><ul class="rh-ad">${A.map((t, i) => { const k = `act${act}:${i}`, d = !!S.state.done[k]; return `<li><button role="checkbox" aria-checked="${d}" data-k="${k}">${TIK()}<span>${rhMetin(t)}</span></button></li>`; }).join("")}</ul></section>`; };
/** Every zone of the act, open: what to kill and take, in walking order. Pressing one moves the light there. */
function rhHepsi(act, L, yol) {
  const at = L.findIndex((x) => x.id === S.state.areaId);
  return `<section class="blm"><h3>${T("Act {n} baştan sona", { n: act })}</h3><ol class="rh-hp">${L.map((r, i) => { const I1 = rhIsler(r, 28), bas = `<span class="nn num">${r.town ? I("shopping-cart-line", 20) : rhNo(L, i)}</span><b>${esc(r.name)}</b><span class="y2 num">${r.town ? T("kasaba") : T("sv {l}", { l: r.level })}</span>${i === at ? `<span class="rh-br">${T("buradasın")}</span>` : ""}${rhSec(r).length ? `<span class="rh-bd">${I("vip-diamond-fill", 14)}${T("Build seçimi")}</span>` : ""}${r.rewards.length ? `<span class="rh-bd">${I("sparkling-line", 14)}${T("ödül")}</span>` : ""}`;
    return `<li class="${i === at ? "on" : at >= 0 && i < at ? "gc" : ""}">${yol ? `<button class="rh-hb" data-rhgit="${i + 1}">${bas}</button>` : `<div class="rh-hb">${bas}</div>`}${I1.length ? `<ul class="rh-is kc">${I1.join("")}</ul>` : `<p class="y2 rh-gec">${T("Yapacak bir şey yok, geç.")}</p>`}</li>`; }).join("")}</ol></section>`;
}
/** The last judged item, as in Eşya but without its price history. */
const rhEsya = () => (last ? `<section class="blm rh-se"><h3>${T("Son eşya")}</h3>${epSon().replace(epGecmis(), "")}</section>` : `<section class="blm"><h3>${T("Son eşya")}</h3><p class="y2">${T("Oyunda bir eşyanın üstüne gel ve Ctrl+C yap. Takmalı mısın, kaç eder ve takılı eşyandan farkı burada görünür.")}</p></section>`);
SAYFALAR_ALEM.guide = {
  ciz() {
    sfKur("guide", `<div class="rh" data-sf="guide"><section class="rh-sah"><div class="rh-bas"></div><div class="yol"></div></section><div class="rh-ort kyd" tabindex="-1"><div class="rh-ic"></div></div></div>`);
    const st = S.state, act = actOf(), L = act && act < 7 ? rhL(act) : [], at = L.findIndex((x) => x.id === st.areaId), y = $("#main .yol"), im = `${act}|${st.lang}|${L.length}`;
    y.hidden = at < 0; $("#main .rh").classList.toggle("yolsuz", at < 0);
    this.yer();
    if (at < 0) { SF.yol?.sok(); SF.yol = null; RH.i = RH.im = null; } else if (SF.yol?.el !== y || RH.im !== im) {
      SF.yol?.sok(); RH.i = at + 1; RH.im = im;
      SF.yol = new Yol(y, { etiket: T("Bölge"), duraklar: L.map((_, i) => i + 1), bas0: 0, deger: at + 1, simdi: at + 1, son: L.length, y: 66, yuk: 34, cx: 0.5, dar: 46, ara: 34, yaz: (i) => (!L[i - 1] ? "" : L[i - 1].town ? T("Kasaba") : rhNo(L, i - 1)), etk: (i) => (L[i - 1].town ? "" : rhNo(L, i - 1)), ad: (i) => `${L[i - 1].name}, ${T("sv {l}", { l: L[i - 1].level })}`, degis: (i) => { RH.i = i; rhYaz(true); } });
      SF.yol.sonL = at + 1; y.querySelectorAll(".drk").forEach((d, i) => (d.dataset.ip = `${L[i].name}|${T("sv {l}", { l: L[i].level })}`)); y.querySelector(".simdi span").textContent = T("buradasın");
    } else if (RH.alan !== st.areaId) { SF.yol.simdi = at + 1; SF.yol.git(at + 1); }
    RH.alan = st.areaId; rhYaz();
  },
  yer() {
    const w = innerWidth, dar = w < 900, h = $("#main .rh-sah")?.clientHeight ?? 330, b = dar ? 620 : 860;
    sahneYer(w * (dar ? 0.76 : 0.74), h * 0.62 + (dar ? 40 : 90), b, `linear-gradient(to right,var(--gece) ${dar ? 30 : 34}%,${sfG(55)} ${dar ? 58 : 56}%,transparent 82%),linear-gradient(to bottom,${sfG(82)},transparent 124px),linear-gradient(to top,transparent calc(100% - ${h + 30}px),transparent),linear-gradient(to bottom,transparent ${h - 150}px,${sfG(78)} ${h - 10}px)`);
  },
};
function rhYaz(git) {
  const el = $("#main .rh-bas"); if (!el) return;
  const st = S.state, act = actOf(), L = act && act < 7 ? rhL(act) : [], r = RH.i ? L[RH.i - 1] : null, bur = r?.id === st.areaId, son = act >= 7 || /Map|Atlas/i.test(st.areaName ?? "");
  const next = r ? L.slice(RH.i).find((x) => !x.town) : null, ni = next ? L.indexOf(next) + 1 : 0;
  sfYaz(el, r ? `<p class="yer"><b>Act ${act}</b><span class="num">${r.town ? T("Kasaba") : T("Bölge seviyesi {l}", { l: (bur ? st.areaLevel : null) ?? r.level })}</span>${r.town ? "" : rhUyum(r, bur)}</p><h1 class="${uzun(r.name)}">${esc(r.name)}</h1><div class="sat">${next ? `<button class="dg" data-rhgit="${ni}">${T("Sonra")}${I("arrow-right-line", 18)}<b>${esc(next.name)}</b><span class="y2 num">${T("sv {l}", { l: next.level })}</span></button>` : act < 6 ? `<span class="t18">${T("Act {n} bitti sayılır, sırada Act {m}", { n: act, m: act + 1 })}</span>` : `<span class="t18">${T("Ana hikâyenin sonu, sırada Atlas")}</span>`}${bur ? "" : `<button class="dg yalin" data-rhgit="${L.findIndex((x) => x.id === st.areaId) + 1}">${I("focus-3-line", 18)}${T("Bulunduğun bölgeye dön")}</button>`}</div>`
    : `<p class="yer"><b>${son ? "Endgame" : act ? `Act ${act}` : T("Ana hikâye")}</b>${son && st.areaLevel ? `<span class="num">${T("Bölge seviyesi {l}", { l: st.areaLevel })}</span>` : ""}</p><h1 class="${uzun(T(st.areaName ?? "Bölge bekleniyor"))}">${esc(T(st.areaName ?? (son ? "Endgame" : "Bölge bekleniyor")))}</h1><p class="ack">${T(son ? "Atlas haritalarındasın. Build sayfasından son kurulumu ve ağacın son aşamasını kontrol et." : "Oyunda bir bölgeye girince rehber kendiliğinden açılır.")}</p><div class="sat">${son && S.build ? `<button class="dg" data-tab="build">${T("Build'e bak")}</button>` : `<button class="dg" data-tab="route">${T("Act act rotaya bak")}</button>`}</div>`);
  const I1 = r ? rhIsler(r) : [];
  const sol = `${r ? `<section><h2 class="t26">${T(bur ? "Burada yapacakların" : "Bu bölgede yapacakların")}</h2>${I1.length ? `<ul class="rh-is">${I1.join("")}</ul>` : `<p class="y2 t18">${T("Yapacak bir şey yok, geç.")}</p>`}</section>` : ""}${act ? rhAdim(act) : ""}${L.length ? rhHepsi(act, L, !!r) : ""}`;
  $("#main .rh-ic").classList.toggle("tek", !sol);
  sfYaz($("#main .rh-ic"), `${sol ? `<div class="rh-sol">${sol}</div>` : ""}<aside class="rh-sag">${rhBuild()}${act && act < 7 ? rhSecimler(act) : ""}${rhEsya()}</aside>`);
  if (git) $("#main .rh-ort").scrollTo({ top: 0, behavior: "smooth" });
}

/* ======================================================= Rota ======================================================= */
/* Six acts over the painting; the chosen act runs down the sheet as one line of zones, its quests beside it. */
const RT = { act: null };
SAYFALAR_ALEM.route = {
  ciz() {
    sfKur("route", `<div class="yan rt" data-sf="route"><section class="sah"><div class="bolum" role="tablist" aria-orientation="vertical" aria-label="Act"></div></section><section class="yor" role="tabpanel"><div class="rt-ic"><section class="rt-z kyd" tabindex="-1"></section><section class="rt-gr kyd" tabindex="-1"></section></div></section></div>`);
    const now = actOf(), sel = Number(localStorage.getItem("routeAct")) || (now && now < 7 ? now : 1), L = rhL(sel), at = L.findIndex((x) => x.id === S.state.areaId), Q = S.quests.filter((q) => q.act === sel), ana = Q.filter((q) => q.type === "main").length;
    const lv = (a) => { const l = rhL(a).filter((x) => !x.town).map((x) => x.level); return `${Math.min(...l)}–${Math.max(...l)}`; };
    sfYaz($("#main .bolum"), [1, 2, 3, 4, 5, 6].map((a) => `<button role="tab" data-act="${a}" aria-selected="${a === sel}" tabindex="${a === sel ? 0 : -1}"><span>Act ${a}<small class="num">${T("sv {l}", { l: lv(a) })}${a === now ? `, ${T("buradasın")}` : ""}</small></span></button>`).join(""));
    const zon = (r, i) => `<li class="${i === at ? "on" : (at >= 0 && i < at) || (now && sel < now) ? "gc" : ""}"><span class="nn num">${r.level}</span><div><h3>${esc(r.name)}</h3><p class="rt-et">${i === at ? `<span class="rh-br">${T("buradasın")}</span>` : ""}${r.town ? `<span>${I("shopping-cart-line", 16)}${T("Kasaba")}</span>` : ""}${r.waypoint ? `<span>${I("pushpin-line", 16)}Waypoint</span>` : ""}</p>${r.bosses.map((b) => `<p class="rt-b">${I("skull-fill", 18)}${esc(b)}</p>`).join("")}${r.rewards.map((w) => `<p class="rt-o">${I("sparkling-line", 18)}<span><b>${esc(T(w.reward))}</b></span></p>`).join("")}${r.note ? `<p class="y2">${rhMetin(T(r.note))}</p>` : ""}</div></li>`;
    const gor = (q) => `<li><p class="y2">${T(q.type === "main" ? "Ana görev" : "Yan görev")}</p><h3>${esc(q.name)}</h3>${q.summary ? `<p>${esc(String(q.summary ?? "").replace(/:?\s*\{\d\}/g, ""))}</p>` : ""}${q.rewards.length ? `<ul class="rt-od">${q.rewards.map((x) => `<li>${odulRes(x, 32) || rhGyok("vip-diamond-line", 32)}<span>${esc(x)}</span></li>`).join("")}</ul>` : ""}</li>`;
    const yeni = RT.act !== sel; RT.act = sel;
    sfYaz($("#main .rt-z"), `<h2 class="t26">${T("Act {n} rotası", { n: sel })}<span class="y2 num">${T("{n} bölge", { n: L.length })}</span></h2><ol class="rt-yl">${L.map(zon).join("")}</ol>`, yeni);
    sfYaz($("#main .rt-gr"), `<h2 class="t26">${T("Act {n} görevleri", { n: sel })}<span class="y2 num">${T("{a} ana, {b} yan", { a: ana, b: Q.length - ana })}</span></h2><ul>${Q.map(gor).join("")}</ul>`, yeni);
    this.yer();
    if (yeni && at > 1) requestAnimationFrame(() => { const e = $("#main .rt-yl .on"), g = $("#main .rt-z"); if (e) g.scrollTop = Math.max(0, e.offsetTop - 120); });
  },
  yer() { const w = $("#main .sah").clientWidth, dar = innerWidth < 900; sahneYer(dar ? w * 0.86 : w * 0.6, dar ? 190 : 640, dar ? 420 : 780, dar ? `linear-gradient(to right,var(--gece) 48%,${sfG(60)} 74%,transparent),linear-gradient(to bottom,${sfG(82)},transparent 124px)` : `linear-gradient(to bottom,var(--gece) 330px,${sfG(72)} 470px,transparent 640px)`); },
};

/* ================================================== Ticaret geçmişi ================================================== */
/* What came in and went out, the days as the road, and every trade under its day. */
const TG = { im: null };
const tgGun = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const tgDil = () => (trMi() ? "tr-TR" : "en-GB");
const tgSayi = (n) => (Math.round(n * 100) / 100).toLocaleString(tgDil());
SAYFALAR_ALEM.trades = {
  ciz() {
    sfKur("trades", `<div class="yg tg" data-sf="trades"><header class="ygb"></header><div class="tg-ort"><div class="yol"></div><div class="tg-ic"><aside class="tg-oz kyd" tabindex="-1"></aside><div class="tg-ls kyd" tabindex="-1"></div></div></div></div>`);
    const H = TH, since = TH_DAYS ? Date.now() - TH_DAYS * 864e5 : 0, R = (H?.history ?? []).filter((h) => Date.parse(h.t) >= since), gun = {};
    for (const h of R) (gun[tgGun(h.t)] ??= []).push(h); // the player's own calendar day (the times are UTC)
    const D = Object.keys(gun).sort(), ad = (d, o) => new Date(`${d}T12:00:00Z`).toLocaleDateString(tgDil(), o);
    sfYaz($("#main .ygb"), `<div><h1>${T("Ticaret geçmişi")}</h1><p class="y2 num">${!H ? T("Yükleniyor…") : R.length ? T("{n} takas, {g} gün", { n: R.length, g: D.length }) : ""}</p></div><span class="bos"></span><div class="sec" role="group" aria-label="${T("Dönem")}">${[[7, T("7 gün")], [30, T("30 gün")], [0, T("Tümü")]].map(([d, l]) => `<button data-thdays="${d}" aria-pressed="${TH_DAYS === d}">${l}</button>`).join("")}</div>`);
    const y = $("#main .yol"), im = `${D}|${S.state.lang}`; y.hidden = D.length < 2;
    if (y.hidden) { SF.yol?.sok(); SF.yol = null; TG.im = null; } else if (SF.yol?.el !== y || TG.im !== im) {
      SF.yol?.sok(); TG.im = im;
      SF.yol = new Yol(y, { etiket: T("Gün"), duraklar: D.map((_, i) => i + 1), bas0: 0, deger: D.length, simdi: null, son: D.length, y: 78, yuk: 28, cx: 0.8, dar: 96, ara: 74, sag: 52, yaz: (i) => (D[i - 1] ? ad(D[i - 1], { day: "numeric", month: "long" }) : ""), etk: (i) => ad(D[i - 1], { day: "numeric", month: "short" }), ad: (i) => ad(D[i - 1], { weekday: "long", day: "numeric", month: "long" }), degis: (i) => { const e = $(`#main [data-tggun="${D[i - 1]}"]`); if (e) $("#main .tg-ls").scrollTo({ top: e.offsetTop - 14, behavior: "smooth" }); } });
      SF.yol.sonL = D.length;
    }
    const C = Object.entries(H?.summary ?? {}).sort((a, b) => b[1].sold + b[1].bought - (a[1].sold + a[1].bought)), cad = (c) => esc(c[0].toUpperCase() + c.slice(1)), cur = (c, s) => curIco(c, s) || rhGyok("hand-coin-line", s);
    sfYaz($("#main .tg-oz"), `${C.length ? `<ul class="tg-kr">${C.map(([c, s]) => `<li><p class="y2">${T("{c} kârın", { c: cad(c) })}</p><p class="tg-n num">${cur(c, 40)}<b>${s.profit > 0 ? "+" : s.profit < 0 ? "−" : ""}${tgSayi(Math.abs(s.profit))}</b>${s.profit ? `<span class="${s.profit > 0 ? "iyi" : "zayif"}">${I(s.profit > 0 ? "arrow-up-line" : "arrow-down-line", 24)}</span>` : ""}</p><dl class="num"><div><dt>${T("Kazanç")}</dt><dd>${tgSayi(s.earned)}</dd></div><div><dt>${T("Harcama")}</dt><dd>${tgSayi(s.spent)}</dd></div><div><dt>${T("Satış")}</dt><dd>${s.sold}</dd></div><div><dt>${T("Alış")}</dt><dd>${s.bought}</dd></div></dl></li>`).join("")}</ul>` : ""}
      <section class="tg-nt"><h3>${T("Neler buraya düşer?")}</h3><ul class="nd"><li><span class="iyi">${I("check-line")}</span><span>${T("Fısıltıyla gelen ve trade penceresinde biten takaslar kendiliğinden eklenir. Overlay kapalıyken yaptıkların da açılınca gelir.")}</span></li><li><span class="iyi">${I("check-line")}</span><span>${T("Trade penceresindeki Tamamlandı butonu da kaydeder.")}</span></li><li><span class="zayif">${I("close-line")}</span><span>${T("Hideout'ta merchant sandığından anında aldıkların ve Merchant's Tab satışların kaydedilemez, çünkü oyun bunları yazmıyor.")}</span></li></ul></section>
      <div class="sat"><button class="dg" id="thexport"${H?.history.length ? "" : " disabled"}>${I("download-line", 18)}${T("CSV olarak indir")}</button>${H?.history.length ? `<button class="dg yalin" id="thclear">${I("delete-bin-line", 18)}${T("Geçmişi temizle")}</button>` : ""}</div>`);
    sfYaz($("#main .tg-ls"), !H ? `<p class="t18" role="status">${T("Yükleniyor…")}</p>` : !R.length ? `<div class="tg-bs">${I("exchange-line", 64)}<h2 class="t26">${T("Bu dönemde kayıtlı takas yok")}</h2><p class="y2 t18">${T("Biri senden bir şey satın alınca ya da sen bir satıcıdan alınca burada görünür.")}</p>${TH_DAYS && H.history.length ? `<button class="dg" data-thdays="0">${T("Bütün geçmişe bak")}</button>` : ""}</div>`
      : [...D].reverse().map((d) => `<section data-tggun="${d}"><h2 class="t26">${ad(d, { weekday: "long", day: "numeric", month: "long" })}<span class="y2 num">${T("{n} takas", { n: gun[d].length })}</span></h2><ul>${gun[d].map((h) => { const s = h.dir === "sold"; return `<li><span class="tg-yn ${s ? "s" : ""}">${I(s ? "arrow-right-up-line" : "shopping-cart-line", 18)}${s ? T("Satış") : T("Alış")}</span><span class="tg-im">${esyaRes(h.item, 40)}</span><span class="tg-ad"><b>${esc(h.item)}</b><span class="y2">${esc(h.name)}</span></span><span class="tg-fy num">${tgSayi(h.amount)} ${curIco(h.currency, 24) || esc(h.currency)}</span><span class="y2 num">${new Date(h.t).toLocaleTimeString(tgDil(), { hour: "2-digit", minute: "2-digit" })}</span></li>`; }).join("")}</ul></section>`).join(""));
    this.yer();
  },
  yer() { bantTablo(); },
};

document.addEventListener("click", (e) => { const g = e.target.closest?.("[data-rhgit]"); if (g && SF.yol) SF.yol.git(+g.dataset.rhgit); });
document.addEventListener("keydown", (e) => { // Esc: back to the zone you stand in
  if (e.key !== "Escape" || !S || $(".hole") || $(".perde:not([hidden])") || !$("#main > [data-sf=guide]") || !SF.yol || RH.i === SF.yol.simdi) return;
  SF.yol.git(SF.yol.simdi);
});

Object.assign(EN, {
  "Bölge senden yüksek: dikkat": "Zone above you: careful", "Seviyene uygun": "Right for your level", "Bölge senden düşük: rahat": "Zone below you: easy",
  "Satıcılara bak, gem'lerini kontrol et": "Check the vendors and your gems", "Waypoint burada": "Waypoint here", "Öldür": "Kill", "Bu bölgenin getirisi": "What this zone gives", "Waypoint'i al": "Take the waypoint", "yan görev": "side quest", "Build seçimi": "Build choice",
  "Build seçersen eksik gem'lerin ve ana hikâye seçimlerin burada görünür.": "Pick a build and your missing gems and campaign choices show here.", "eksik gem": "missing gems", "Gem'lere git": "Go to gems", "Gem'lerin tamam": "Your gems are complete", "gelir": "added", "güncellenir": "updated", "çıkar": "removed", "Unutma": "Don't forget",
  "Ana hikâye seçimlerin": "Your campaign choices", "build adımları": "build steps", "Act {n} baştan sona": "Act {n} start to finish", "kasaba": "town", "Kasaba": "Town", "buradasın": "you are here", "ödül": "reward", "Yapacak bir şey yok, geç.": "Nothing to do here, move on.", "Son eşya": "Last item",
  "Oyunda bir eşyanın üstüne gel ve Ctrl+C yap. Takmalı mısın, kaç eder ve takılı eşyandan farkı burada görünür.": "Hover an item in game and press Ctrl+C. Whether to wear it, what it's worth and how it differs from your own show here.",
  "Bölge": "Zone", "Bölge seviyesi {l}": "Zone level {l}", "sv {l}": "lv {l}", "Sonra": "Next", "Act {n} bitti sayılır, sırada Act {m}": "Act {n} is nearly done, Act {m} is next", "Ana hikâyenin sonu, sırada Atlas": "End of the campaign, the Atlas is next", "Bulunduğun bölgeye dön": "Back to your zone", "Ana hikâye": "Campaign", "Bölge bekleniyor": "Waiting for a zone",
  "Atlas haritalarındasın. Build sayfasından son kurulumu ve ağacın son aşamasını kontrol et.": "You are on Atlas maps. Check the final setup and the last tree stage on the Build page.", "Oyunda bir bölgeye girince rehber kendiliğinden açılır.": "Enter a zone in game and the guide opens by itself.", "Build'e bak": "Open the build", "Act act rotaya bak": "See the route by act", "Burada yapacakların": "What to do here", "Bu bölgede yapacakların": "What to do in this zone", "+{n} pasif": "+{n} passive", "Build seç": "Pick a build",
  "Act {n} rotası": "Act {n} route", "{n} bölge": "{n} zones", "Act {n} görevleri": "Act {n} quests", "{a} ana, {b} yan": "{a} main, {b} side", "Ana görev": "Main quest", "Yan görev": "Side quest",
  "Ticaret geçmişi": "Trade history", "{n} takas, {g} gün": "{n} trades, {g} days", "Dönem": "Period", "7 gün": "7 days", "30 gün": "30 days", "Tümü": "All", "Gün": "Day", "{c} kârın": "Your {c} profit", "Kazanç": "Earned", "Harcama": "Spent", "Satış": "Sold", "Alış": "Bought", "Neler buraya düşer?": "What shows up here?",
  "Fısıltıyla gelen ve trade penceresinde biten takaslar kendiliğinden eklenir. Overlay kapalıyken yaptıkların da açılınca gelir.": "Trades that start with a whisper and end in the trade window are added by themselves. Those made while the overlay was closed come in when it opens.", "Trade penceresindeki Tamamlandı butonu da kaydeder.": "The Done button in the trade window records too.",
  "Hideout'ta merchant sandığından anında aldıkların ve Merchant's Tab satışların kaydedilemez, çünkü oyun bunları yazmıyor.": "Instant purchases from a merchant chest in a hideout and your Merchant's Tab sales can't be recorded, because the game doesn't log them.",
  "CSV olarak indir": "Download as CSV", "Geçmişi temizle": "Clear history", "Bu dönemde kayıtlı takas yok": "No trades in this period", "Biri senden bir şey satın alınca ya da sen bir satıcıdan alınca burada görünür.": "When someone buys from you or you buy from a seller, it shows here.", "Bütün geçmişe bak": "See the whole history", "{n} takas": "{n} trades", "Yükleniyor…": "Loading…",
});
