// Yol Haritası: one road, one light. The light stands on the level; drag the road and the whole page goes to that level.
// Every fact comes from the snapshot (S): build, gems, slots, uniques, notes, zone. Nothing here is remembered between runs.
/* The road. The light stays put and the world slides under it: near stops are large and wide, far ones small and narrow. */
class Yol {
  constructor(el, o) { Object.assign(this, { duz: 0, yuk: 62, cx: 0.62, y: 40, bas0: 1, yaz: (l) => l, etk: (d) => d }, o); this.el = el; this.v = this.hedef = o.deger;
    el.innerHTML = `<svg><path class="gel"/><path class="gec"/></svg>${o.duraklar.map((d, i) => `<button class="drk" tabindex="-1" data-i="${i}" aria-label="${o.ad ? o.ad(d) : `${this.etiket} ${d}`}"><i></i><b class="num">${(o.etk ?? String)(d)}</b></button>`).join("")}<div class="simdi" hidden><span>${T("şimdi {l}", { l: o.simdi })}</span></div><div class="isk" role="slider" tabindex="0" aria-label="${this.etiket}" aria-valuemin="1" aria-valuemax="${o.son}"><div class="sv num"></div></div>`;
    this.svg = el.querySelector("svg"); this.d = [...el.querySelectorAll(".drk")]; this.isk = el.querySelector(".isk"); this.sv = el.querySelector(".sv"); this.sm = el.querySelector(".simdi");
    this.bag = new AbortController(); const s = { signal: this.bag.signal };
    el.addEventListener("pointerdown", (e) => { if (e.button) return; this.bas = { x: e.clientX, u: this.u(this.v), g: 0, t: e.target.closest(".drk") }; el.setPointerCapture(e.pointerId); el.classList.add("tut"); }, s);
    el.addEventListener("pointermove", (e) => { if (!this.bas) return; const dx = e.clientX - this.bas.x; if (Math.abs(dx) > 4) this.bas.g = 1; if (this.bas.g) { this.git(this.ters(this.bas.u - dx / 95), 1); } }, s);
    const birak = (e) => { if (!this.bas) return; const b = this.bas; this.bas = null; el.classList.remove("tut"); if (b.g) this.git(Math.round(this.v)); else { const h = b.t ? o.duraklar[b.t.dataset.i] : this.xten(e.clientX - el.getBoundingClientRect().left); this.git(h); } this.isk.focus({ preventScroll: true, focusVisible: false }); };
    el.addEventListener("pointerup", birak, s); el.addEventListener("pointercancel", () => { this.bas = null; el.classList.remove("tut"); }, s);
    el.addEventListener("wheel", (e) => { e.preventDefault(); this.tk = (this.tk ?? 0) + e.deltaY + e.deltaX; if (Math.abs(this.tk) > 30) { this.git(Math.round(this.hedef) + Math.sign(this.tk)); this.tk = 0; } }, { passive: false, signal: s.signal });
    this.isk.addEventListener("keydown", (e) => { const r = Math.round(this.hedef), D = o.duraklar; const y = { ArrowRight: r + 1, ArrowUp: r + 1, ArrowLeft: r - 1, ArrowDown: r - 1, PageUp: D.find((d) => d > r) ?? o.son, PageDown: D.findLast((d) => d < r) ?? 1, Home: 1, End: o.son }[e.key]; if (y == null) return; e.preventDefault(); this.git(y); }, s);
    addEventListener("resize", () => this.ciz(), s); this.ciz(); }
  u(l) { const D = [this.bas0, ...this.duraklar]; if (l >= D.at(-1)) return D.length - 1; let i = 0; while (D[i + 1] <= l) i++; return i + (l - D[i]) / (D[i + 1] - D[i]); }
  ters(u) { const D = [this.bas0, ...this.duraklar]; u = Math.max(0, Math.min(D.length - 1, u)); const i = Math.min(D.length - 2, Math.floor(u)); return D[i] + (u - i) * (D[i + 1] - D[i]); }
  g(d) { return (Math.abs(d) + 0.12) ** 0.62 - 0.12 ** 0.62; }
  x(u) { const w = this.el.clientWidth, c = Math.round(w * this.cx), n = this.duraklar.length, d = u - this.u(this.v), yer = d < 0 ? c - (this.sol ?? 44) : w - c - (this.sag ?? 40), tam = this.g(Math.max(2.4, d < 0 ? this.u(this.v) : n - this.u(this.v))); return c + Math.sign(d) * yer * this.g(d) / tam; }
  yy(x) { const w = this.el.clientWidth, c = w * this.cx, k = (x - c) / (x < c ? c : w - c); return this.y - this.yuk * k * k * (1 - this.duz); }
  xten(px) { let en = 1, m = 1e9; for (let l = 1; l <= this.son; l++) { const a = Math.abs(this.x(this.u(l)) - px); if (a < m) { m = a; en = l; } } return en; }
  git(l, aninda) { l = Math.max(1, Math.min(this.son, l)); this.hedef = l; const az = matchMedia("(prefers-reduced-motion:reduce)").matches; cancelAnimationFrame(this.r);
    if (aninda || az) { this.v = l; this.ciz(); this.haber(); return; }
    const a = this.v, t0 = performance.now(), T = Math.min(620, 260 + Math.abs(this.u(l) - this.u(a)) * 60); const f = (t) => { const k = Math.min(1, (t - t0) / T), e = 1 - (1 - k) ** 3; this.v = k === 1 ? l : a + (l - a) * e; this.ciz(); this.haber(); if (k < 1) this.r = requestAnimationFrame(f); }; this.r = requestAnimationFrame(f); }
  haber() { const l = Math.round(this.v); this.kaydir?.(this.u(this.v) / this.duraklar.length); if (l !== this.sonL) { this.sonL = l; this.degis?.(l); } }
  duzle(k) { const a = this.duz, t0 = performance.now(); if (a === k) return; const f = (t) => { const p = Math.min(1, (t - t0) / 360); this.duz = a + (k - a) * (1 - (1 - p) ** 3); this.ciz(); if (p < 1) requestAnimationFrame(f); }; f(t0); }
  serit(a, b, buyuk) { const w = this.el.clientWidth, c = w * this.cx, N = 60, u = [], alt = []; for (let i = 0; i <= N; i++) { const x = a + (b - a) * i / N, k = Math.min(1, Math.abs(x - c) / Math.max(c, w - c)), h = (buyuk ? 3.4 : 2.4) - (buyuk ? 2.2 : 1.6) * k ** 0.6, y = this.yy(x); u.push(`${x.toFixed(1)} ${(y - h).toFixed(2)}`); alt.unshift(`${x.toFixed(1)} ${(y + h).toFixed(2)}`); } return `M${u.join("L")}L${alt.join("L")}Z`; }
  ciz() { const w = this.el.clientWidth; if (!w) return; const n = this.duraklar.length, c = Math.round(w * this.cx), L = Math.round(this.v);
    this.el.querySelector(".gec").setAttribute("d", this.serit(this.x(0), c, 1)); this.el.querySelector(".gel").setAttribute("d", this.v < this.duraklar.at(-1) ? this.serit(c, this.x(n), 0) : "");
    const X = this.duraklar.map((_, i) => this.x(i + 1)); const goster = X.map(() => false); goster[n - 1] = true;
    const sira = X.map((x, i) => i).sort((a, b) => Math.abs(X[a] - c) - Math.abs(X[b] - c)); for (const i of sira) { const a = Math.abs(X[i] - c); goster[i] = a > (this.dar ?? 26) && X.every((x, j) => j === i || !goster[j] || Math.abs(x - X[i]) >= (this.ara ?? 25)); }
    if (Math.abs(X[n - 1] - c) > 26) { goster[n - 1] = true; for (let j = 0; j < n - 1; j++) if (Math.abs(X[j] - X[n - 1]) < (this.ara ?? 25)) goster[j] = false; }
    this.d.forEach((el, i) => { const x = X[i], k = Math.min(1, Math.abs(x - c) / (w * 0.55)), l = this.duraklar[i], s = Math.round(13 - 7 * k); el.style.transform = `translate(${x.toFixed(1)}px,${this.yy(x).toFixed(1)}px)`; el.classList.toggle("gl", l > this.v); el.style.visibility = Math.abs(x - c) < 14 ? "hidden" : ""; const ii = el.children[0].style; ii.width = ii.height = s + "px"; const b = el.children[1]; b.style.opacity = goster[i] ? 1 : 0; b.style.fontSize = Math.round(24 - 10 * k ** 0.5) + "px"; b.style.fontStretch = Math.round(116 - 36 * k ** 0.5) + "%"; });
    this.isk.style.transform = `translate(${c}px,${this.y}px)`; this.sv.textContent = this.yaz(L); this.isk.setAttribute("aria-valuenow", L); this.isk.setAttribute("aria-valuetext", `${this.etiket} ${this.yaz(L)}${L === this.simdi ? `, ${T("şimdi")}` : ""}`);
    if (this.simdi != null) { const x = this.x(this.u(this.simdi)); this.sm.hidden = Math.abs(x - c) < 40; this.sm.style.transform = `translate(${x.toFixed(1)}px,${this.yy(x).toFixed(1)}px)`; } }
  sok() { this.bag.abort(); }
}

/* ---------- the build at a level ---------- */
const yhGem = (b, l) => { const g = new Set(); return b.gems.filter((x) => inR(x, l) && !g.has(`${x.skill}|${x.supports}`) && g.add(`${x.skill}|${x.supports}`)); };
const yhKeys = (g) => [`${g.skill}|*`, ...g.supports.map((s) => `${g.skill}|${s}`)];
const gemR = (n, s = 24) => { const u = S.build?.icons?.[n]; return u ? `<img class="sk" src="${esc(u)}" alt="" width="${s}" height="${s}" data-ys="vip-diamond-line" draggable="false">` : `<span class="gyok" style="width:${s}px;height:${s}px">${I("vip-diamond-line", Math.round(s * 0.55))}</span>`; };
const OKK = (s = 22) => `<span class="okk">${I("arrow-right-line", s)}</span>`;
const unvan = () => `<span class="nad unique">${I("vip-diamond-fill", 14)}Unique</span>`;
/** The Turkish "until" ending of a number, as it is read: 37'ye, 45'e, 60'a. */
const eTr = (n) => `'${n % 10 ? ["", "e", "ye", "e", "e", "e", "ya", "ye", "e", "a"][n % 10] : { 10: "a", 20: "ye", 30: "a", 40: "a", 50: "ye", 60: "a", 70: "e", 80: "e", 90: "a", 100: "e" }[n] ?? "e"}`;
/** The road's stops: the build's tree stages; a build with hardly any stage (a single PoB) takes its gem changes. */
function yhDurak(b) {
  let l = [...new Set((b.treeStages ?? []).map((s) => s.level))].filter((x) => x > 1).sort((a, c) => a - c);
  if (l.length < 3) l = [...new Set([...l, ...setups(b).map((x) => x.level)])].filter((x) => x > 1).sort((a, c) => a - c).filter((x, i, a) => !i || x - a[i - 1] > 2).slice(0, 14);
  if (l.length < 2) l = [...new Set([...l, 16, 31, 45, 54, 61, 65])].sort((a, c) => a - c);
  return l;
}
/** Gear at a level: rare targets and the uniques planned in the other slots, in the order they are worn. */
function yhEsya(b, l) {
  const u = gearRows(b, l), uk = new Set(u.map((x) => x.key));
  const r = b.slots.filter((s) => s.stages.length && (s.stages.some((x) => inR(x, l)) || !uk.has(s.slot))).map((s) => ({ key: s.slot, ad: s.label, s, ...slotState(s, l) }));
  return [...r, ...u.map((x) => ({ ...x, ad: x.label, uq: true, st: null }))].sort((a, c) => SLOT_ORDER.indexOf(a.key) - SLOT_ORDER.indexOf(c.key)).map((x, i, a) => ({ ...x, id: `${x.key}${a.slice(0, i).filter((y) => y.key === x.key).length || ""}` }));
}
const giyili = (u) => Object.values(S.state.pinned ?? {}).find((p) => p?.name?.toLowerCase() === u.name.toLowerCase());
const runeTxt = (rs) => [...new Set(rs)].map((n) => { const c = rs.filter((x) => x === n).length; return c > 1 ? `${n} ×${c}` : n; }).join(", ");
/* Pictures of gear: what is worn, the planned unique, the base the guide's stage names, else a plain picture of the slot. */
const SINIF_RES = { Staves: "staff", Staff: "staff", Quarterstaves: "quarterstaff", Wands: "wand", Wand: "wand", Bows: "bow", Crossbows: "crossbow", Spears: "spear", Sceptres: "sceptre", "One Hand Maces": "mace", "Two Hand Maces": "mace2", "One Hand Swords": "sword", "Two Hand Swords": "sword2", "One Hand Axes": "axe", "Two Hand Axes": "axe2", Daggers: "dagger", Claws: "claw", Flails: "flail", Talismans: "talisman", Quivers: "quiver", Foci: "focus", Focus: "focus", Shields: "shield", Bucklers: "buckler" };
const yhSlotRes = (x) => { const c = x.s?.classes?.map((k) => SINIF_RES[k]).find(Boolean); return `img/slot/${c ?? { ring2: "ring", weapon: "mace", offhand: "shield", weapon2: "mace", offhand2: "shield" }[x.key] ?? x.key}.webp`; };
function yhRes(x, simdi) {
  const A = S.arts ?? {}, taban = x.st?.note?.match(/: ([^:]+)$/)?.[1], uq = x.uq ? (S.build.uniques ?? []).find((u) => u.name === x.name)?.art ?? A[x.name] : null;
  return (simdi && x.worn?.length ? A[x.worn[0].name] ?? (S.build.uniques ?? []).find((u) => u.name === x.worn[0].name)?.art : null) ?? uq ?? A[taban] ?? yhSlotRes(x);
}
const yhImg = (src, k = "") => `<img src="${esc(src)}" alt="" data-ys="t-shirt-line" draggable="false"${k}>`;
const YDRM = { good: ["iyi", "İyi", "checkbox-circle-fill"], ok: ["idare", "İdare eder", "alert-fill"], bad: ["zayif", "Zayıf", "spam-fill"], none: ["yok", "Bilinmiyor", "question-line"] };
const yhDrm = (t) => `<span class="drm ${YDRM[t][0]}">${I(YDRM[t][2], 16)}${T(YDRM[t][1])}</span>`;
/** What changes on the way from level a to level b. */
function yhFark(b, a, c) {
  const A = yhGem(b, a), B = yhGem(b, c), h = (l) => Object.fromEntries(yhEsya(b, l).filter((x) => !x.uq).map((x) => [x.key, x])), ha = h(a), hc = h(c);
  return { yeni: B.filter((g) => !A.some((x) => x.skill === g.skill)), gunc: B.filter((g) => A.some((x) => x.skill === g.skill) && !A.some((x) => x.skill === g.skill && x.supports.join() === g.supports.join())), giden: A.filter((g) => !B.some((x) => x.skill === g.skill)), uniq: (b.uniques ?? []).filter((u) => u.from > a && u.from <= c && (u.to ?? 100) >= c), slot: Object.values(hc).filter((x) => ha[x.key] && JSON.stringify(ha[x.key].st?.want) !== JSON.stringify(x.st?.want)) };
}

/* ---------- the tasks, in order ---------- */
const YH = { T: null, konu: null, slot: null, cur: null, geri: null, yol: null, bid: null, lv: null, logYok: false, uyariKapali: "" };
const BEL = { Eldiven: "eldiveni", Kemer: "kemeri", Kask: "kaskı", Bot: "botu", Asa: "asayı", Focus: "focus'u", "Gövde zırhı": "gövde zırhını", "Gövde": "gövde zırhını", "Yüzük": "yüzüğü", "Yüzük 1": "birinci yüzüğü", "Yüzük 2": "ikinci yüzüğü", Kolye: "kolyeyi", Charm: "charm'ı", Silah: "silahı", "Sol el": "sol elini" };
function yhIsler(b, l) {
  const out = [], ek = yhGem(b, l).map((g) => ({ g, ana: !sock()[`${g.skill}|*`], s: g.supports.filter((s) => !sock()[`${g.skill}|${s}`]) })).filter((x) => x.ana || x.s.length);
  if (ek.length) out.push({ id: "gem", ad: T("Gem'leri tamamla"), ek });
  const ti = (b.ascendancyOrder ?? []).findIndex((a, i) => !S.state.done[`asc:${i}`] && l >= (TRIALS[i]?.lv ?? 99) - 4);
  if (ti >= 0) { const a = b.ascendancyOrder[ti]; out.push({ id: "asc", ad: `Ascendancy: ${esc(a.name)}`, alt: esc(T(TRIALS[ti]?.where ?? "{n}. deneme", { n: a.trial })), k: `asc:${ti}`, dg: "Aldım" }); }
  const ts = stageNow(b, l);
  if (ts && !S.state.done[`tree:${ts.part}`]) out.push({ id: "agac", ad: T("Pasif ağacı ilerlet"), alt: `${T("Aşama {p}: sv {l}{ek} kadar {n} puan.", { p: ts.part, l: ts.to ?? ts.level, ek: eTr(ts.to ?? ts.level), n: ts.points })}${ts.notables?.length ? ` ${T("Hedef: {x}", { x: ts.notables.slice(0, 3).map(esc).join(", ") })}` : ""}${ts.respec ? ` ${T("Respec: birkaç düğüm silah seti ağaçlarına taşınıyor.")}` : ""}`, k: `tree:${ts.part}`, dg: "Dağıttım", url: ts.url });
  const E = yhEsya(b, l), zy = E.filter((x) => x.tone === "bad"), bl = E.filter((x) => x.tone === "none").length;
  if (zy.length) { const n = zy.slice(0, 2).map((x) => T(x.ad)), tr = S.state.lang !== "en", son = tr ? BEL[n.at(-1)] ?? `${n.at(-1)} slotunu` : n.at(-1); const x = [...n.slice(0, -1), son].join(tr ? " ve " : " and "), t = T("{x} yükselt", { x }); out.push({ id: "zayif", ad: esc(t[0].toLocaleUpperCase(tr ? "tr" : "en") + t.slice(1)), alt: `${T("Bu seviye için zayıf:")} ${zy.map((y) => esc(T(y.ad))).join(", ")}`, zy }); }
  if (bl) out.push({ id: "tani", ad: S.state.capture ? T("Şimdi taktıklarını kopyala") : T("Taktıklarını kaydet"), alt: `${T("{n} slot bilinmiyor.", { n: bl })} ${T("Oyunda I ile karakter ekranını aç, taktığın her eşyada bir kez Ctrl+C. Uygulama oyunun envanterini kendisi okuyamaz.")}` });
  const act = actOf(); if (act && b.acts?.[act]) b.acts[act].map((x, i) => [x, `act${act}:${i}`]).filter(([, k]) => !S.state.done[k]).slice(0, 2).forEach(([x, k]) => out.push({ id: k, ad: esc(x), k, dg: "Yaptım" }));
  return out;
}
const yhSay = (ek) => { const a = ek.filter((x) => x.ana).length, b = ek.reduce((t, x) => t + x.s.length, 0); return [a ? T("{n} gem", { n: a }) : "", b ? T("{n} destek", { n: b }) : ""].filter(Boolean).join(", "); };
/** The folded strip's line: the same first task, with its one button. */
function seritIs() {
  const b = S.build; if (!b) return { ad: T("Build seçilmedi"), ek: `<span class="y2">${T("Yolun build'inle başlar")}</span>`, dg: "" };
  if (S.state.capture) return { ad: T("Şimdi taktıklarını kopyala"), ek: `<span class="y2">${T("Taktığın her eşyada bir kez Ctrl+C")}</span>`, dg: `<button class="dg ana" data-id="capture">${T("Bitirdim")}</button>` };
  const s = yhIsler(b, S.state.level)[0]; if (!s) return { ad: T("Her şey tamam"), ek: `<span class="y2">${esc(T(S.state.areaName ?? "Bölge bekleniyor"))}</span>`, dg: "" };
  if (s.id === "gem") { const x = s.ek[0]; return { ad: s.ad, ek: `<span class="iliski">${x.s[0] && !x.ana ? `<span class="kay">${gemR(x.s[0], 32)}<span class="ad2">${esc(x.s[0])}</span></span>${OKK(18)}` : ""}<span class="kay">${gemR(x.g.skill, 32)}<span class="ad2${x.ana ? "" : " y2"}">${esc(x.g.skill)}</span></span>${x.ana && x.s.length ? `<span class="y2 num">+ ${T("{n} destek", { n: x.s.length })}</span>` : ""}</span>`, dg: `<button class="dg ana" data-gemhep="${esc(x.g.skill)}">${T("Taktım")}</button>` }; }
  return { ad: `<span class="uz1">${s.ad}</span>`, ek: "", dg: s.id === "tani" ? `<button class="dg${S.state.capture ? " ana" : ""}" data-id="capture">${T(S.state.capture ? "Bitirdim" : "Başlat")}</button>` : s.dg ? `<button class="dg ana" data-k="${esc(s.k)}">${T(s.dg)}</button>` : "" };
}
function seritOran() { const b = S.build; if (!b) return 0; const D = [1, ...yhDurak(b)], l = S.state.level; if (l >= D.at(-1)) return 100; let i = 0; while (D[i + 1] <= l) i++; return Math.round((i + (l - D[i]) / (D[i + 1] - D[i])) / (D.length - 1) * 1000) / 10; }

/* ---------- the left block ---------- */
const uzun = (t) => { const n = t.replace(/<[^>]+>|&\w+;/g, "x").length; return n > 90 ? " u3" : n > 48 ? " u2" : n > 26 ? " u1" : ""; };
function yhYer(b) {
  const st = S.state, act = actOf(), r = S.route?.find((x) => x.id === st.areaId), ts = stageNow(b, st.level), n = b.treeStages?.length ?? 0, od = r?.rewards?.[0];
  return `<p class="yer"><b>${esc(T(st.areaName ?? "Bölge bekleniyor"))}</b><span class="num">${st.areaName ? [act ? (act >= 7 ? "Endgame" : `Act ${act}`) : "", st.areaLevel ? T("bölge seviyesi {l}", { l: st.areaLevel }) : ""].filter(Boolean).join(", ") : T("Oyunda bir bölgeye girince burada görünür")}</span></p>
    <p class="yer2 num">${esc(b.name)}${ts && n > 1 ? `, ${T("aşama {a} / {n}", { a: ts.part, n })}` : ""}</p>${od ? `<p class="odul num">${I("skull-line", 18)}<span>${esc(od.from)}: ${esc(T(od.reward))}</span></p>` : ""}`;
}
/** Only a class we know and that can't become this build's is a different one: a Witch is on her way to Infernalist, an
 *  Abyssal Lich is a Lich, and a name we can't read is never held against the player. */
function sinifFarki(b, cls) {
  const a = String(cls ?? "").replace(/^Abyssal Lich$/, "Lich"); if (!a || !b.class || a === b.class || a === b.ascendancy) return false;
  if (SNF.includes(a)) return true;
  return !!anaSinif(a); // another ascendancy
}
function yhBlok(b) {
  const st = S.state, l = st.level, tr = st.lang !== "en";
  if (YH.logYok && !localStorage.getItem("log-elle")) return `<h1 class="u1">${T("Oyunun kayıt dosyası bulunamadı")}</h1><p class="ack">${T("Bölgeni ve seviyeni Client.txt'den okuruz. Oyunun kurulu olduğu klasörü göster.")}</p><div class="sat"><button class="dg buyuk ana" data-id="pick">${T("Client.txt seç")}</button><button class="dg yalin" data-id="lvelle">${T("Seviyeyi elle gir")}</button></div>`;
  const cls = String(st.cls ?? ""), fark = sinifFarki(b, cls), uk = `${cls}|${b.id}`, bad = esc(b.ascendancy || b.class);
  if (fark && YH.uyariKapali !== uk && YH.T === l) return `<p class="yer"><b>${T("Oyundaki karakterin {c}", { c: esc(cls) })}</b></p><h1 class="u1">${T("Bu build {a} için", { a: bad })}</h1><p class="ack">${T("Seçili build {b}. Sınıfına uygun olanı seçersen yolun da değişir.", { b: esc(b.name) })}</p><div class="sat"><button class="dg buyuk ana" data-tab="pick">${T("Build değiştir")}</button><button class="dg yalin" data-id="uyarix" data-uk="${esc(uk)}">${T("Yine de kullan")}</button></div>`;
  if (YH.T !== l) return yhYolcu(b, YH.T);
  const is = yhIsler(b, l), s = is.find((x) => x.id === (st.capture ? "tani" : YH.cur)) ?? is[0], bas = yhYer(b) + (YH.logYok ? `<p class="odul uyari">${I("alert-fill", 18)}<span>${T("Oyunun kayıt dosyası bulunamadı")}</span><button class="dg yalin kck" data-id="pick">${T("Client.txt seç")}</button></p>` : "") + (fark ? `<p class="odul uyari">${I("alert-fill", 18)}<span>${T("Karakterin {c}, build {a} için.", { c: esc(cls), a: bad })}</span><button class="dg yalin kck" data-tab="pick">${T("Build değiştir")}</button></p>` : "");
  const geri = YH.geri?.length ? `<button class="dg yalin" data-id="gemgeri">${I("arrow-go-back-line", 18)}${T("Geri al")}</button>` : "";
  if (!s) { const nx = setups(b).find((x) => x.level > l); return `${bas}<h1>${T("Her şey tamam")}</h1><p class="ack">${T("Bu seviye için yapılacak iş kalmadı.")} ${nx ? "" : T("Son kurulumdasın.")}</p><div class="sat">${nx ? `<button class="dg buyuk ana" data-gitsv="${nx.level}">${T("Sıradaki durağa bak")}</button>` : ""}${geri}</div>`; }
  let ic, dg;
  if (s.id === "gem") {
    const yeni = s.ek.filter((x) => x.ana).length > 3;
    ic = yeni ? `<ul class="eks kolay">${s.ek.slice(0, s.ek.length > 6 ? 5 : 6).map((x) => `<li>${gemR(x.g.skill, 36)}<b>${esc(x.g.skill)}</b></li>`).join("")}${s.ek.length > 6 ? `<li class="y2">${T("ve {n} gem daha", { n: s.ek.length - 5 })}</li>` : ""}</ul>`
      : `<ul class="eks">${s.ek.slice(0, 3).map((x) => `<li class="iliski">${x.s.slice(0, 2).map((n) => `<span class="kay">${gemR(n, 32)}<b>${esc(n)}</b></span>`).join("")}${x.s.length > 2 ? `<span class="y2 num">+${x.s.length - 2}</span>` : ""}${x.s.length ? OKK() : ""}<span class="kay">${gemR(x.g.skill, 32)}<span class="${x.ana ? "kln" : "y2"}">${esc(x.g.skill)}</span></span></li>`).join("")}</ul>`;
    dg = `<button class="dg buyuk ana" data-gemhep="*">${T("Hepsini taktım")}</button><button class="dg yalin" data-konu="gem">${T("Tek tek işaretle")}</button>`;
  } else {
    ic = s.alt ? `<p class="ack num">${s.alt}</p>` : "";
    dg = s.id === "tani" ? `<button class="dg buyuk ana" data-id="capture">${T(st.capture ? "Bitirdim" : "Başlat")}</button><kbd>Ctrl+Alt+G</kbd>` : s.id === "zayif" ? `<button class="dg buyuk ana" data-konu="esya" data-ks="${esc(s.zy[0].id)}">${T("Ne aramalıyım")}</button>`
      : `<button class="dg buyuk ana" data-k="${esc(s.k)}">${T(s.dg)}</button>${s.url ? `<button class="dg yalin" data-open="${esc(s.url)}">${T("Ağacı aç")}${I("external-link-line", 18)}</button>` : ""}`;
  }
  return `${bas}<h1 class="${uzun(s.ad)}">${s.ad}</h1>${ic}<div class="sat">${dg}${geri}</div>${is.length > 1 ? `<ol class="son" aria-label="${T("Bu seviyedeki işler")}">${[...is.slice(is.indexOf(s) + 1), ...is.slice(0, is.indexOf(s))].map((x) => `<li><button data-is="${esc(x.id)}"><i>${is.indexOf(x) + 1}</i><span>${x.ad}</span></button></li>`).join("")}<li class="fz" hidden><button><i>${I("arrow-down-s-line", 18)}</i><span></span></button></li></ol>` : ""}`;
}
/** Travelling: what changes by that level, and the tree of its stage. */
function yhYolcu(b, t) {
  const l = S.state.level, tr = S.state.lang !== "en", ileri = t > l, ts = stageNow(b, t), n = b.treeStages?.length ?? 0, sat = [], f = ileri ? yhFark(b, l, t) : null, g = yhGem(b, t);
  if (ileri) {
    const p = (x) => x.slice(0, 3).map((y) => gemR(y.skill, 32)).join("");
    if (f.yeni.length) sat.push(`${p(f.yeni)}<span><b>${f.yeni.slice(0, 2).map((x) => esc(x.skill)).join(", ")}${f.yeni.length > 2 ? ` ${T("ve {n} gem daha", { n: f.yeni.length - 2 })}` : ""}</b> ${T("gelir")}</span>`);
    if (f.gunc.length) sat.push(`${p(f.gunc)}<span><b>${T("{n} gem", { n: f.gunc.length })}</b> ${T("güncellenir")}</span>`);
    if (f.giden.length) sat.push(`${p(f.giden)}<span><b>${f.giden.slice(0, 2).map((x) => esc(x.skill)).join(", ")}${f.giden.length > 2 ? ` ${T("ve {n} gem daha", { n: f.giden.length - 2 })}` : ""}</b> ${T("çıkar")}</span>`);
    if (f.uniq.length) sat.push(`${f.uniq.slice(0, 2).map((u) => (u.art ? yhImg(u.art) : "")).join("")}<span><b>${f.uniq.slice(0, 2).map((u) => esc(u.name)).join(", ")}</b> ${T("takılır")}</span>`);
    if (f.slot.length && sat.length < 4) sat.push(`${f.slot.slice(0, 3).map((x) => yhImg(yhRes(x))).join("")}<span><b>${f.slot.slice(0, 3).map((x) => esc(T(x.ad))).join(", ")}</b> ${T("hedefi büyür")}</span>`);
  } else if (g.length) sat.push(`${g.slice(0, 3).map((x) => gemR(x.skill, 32)).join("")}<span>${T("{x} ile oynanır", { x: g.slice(0, 3).map((x) => `<b>${esc(x.skill)}</b>`).join(", ") })}</span>`);
  if (ts) sat.push(`<span class="ok">${I("node-tree", 24)}</span><span>${T("Pasif ağaç {n} puan", { n: `<b class="num">${ts.points}</b>` })}${ts.notables?.length ? `: ${ts.notables.slice(0, 2).map(esc).join(", ")}` : ""}</span>${ts.url ? `<button class="yv" data-open="${esc(ts.url)}" aria-label="${T("Ağacı aç")}" data-ip="${T("Ağacı aç")}">${I("external-link-line", 18)}</button>` : ""}`);
  return `<p class="yer"><b>${ileri ? T("{n} seviye sonra", { n: t - l }) : T("{n} seviye önce", { n: l - t })}</b>${ts && n > 1 ? `<span class="num">${T("Aşama {a} / {n}", { a: ts.part, n })}</span>` : ""}</p><h1 class="num">${tr ? `Seviye ${t}${ileri ? atTr(t) : ""}` : `Level ${t}`}</h1><ul class="eks yk">${sat.map((x) => `<li>${x}</li>`).join("")}</ul><div class="sat"><button class="dg buyuk ana" data-id="simdi">${I("focus-3-line", 20)}${T("Şimdiye dön")}</button><button class="dg yalin" data-konu="esya">${T("Ne takacağım")}</button><button class="dg yalin" data-svayar="${t}" data-ip="${T("Oyundaki seviyen buysa bas")}">${T("Seviyem {l}", { l: t })}</button></div>`;
}

/* ---------- the four doors and what opens under them ---------- */
function yhKonu(b) {
  const l = S.state.level, t = YH.T, git = t !== l, G = yhGem(b, t), E = yhEsya(b, t), ek = git ? [] : yhGem(b, l).map((g) => ({ ana: !sock()[`${g.skill}|*`], s: g.supports.filter((s) => !sock()[`${g.skill}|${s}`]) })).filter((x) => x.ana || x.s.length), zy = E.filter((x) => x.tone === "bad"), bl = E.filter((x) => x.tone === "none").length;
  const U = b.uniques ?? [], un = U.filter((u) => inR(u, t)), uy = U.filter((u) => u.from > t && u.from <= t + 12), eks = un.filter((u) => !giyili(u)), rem = b.reminders.filter((r) => inR(r, t)), dar = innerWidth < 900, r1 = E.find((x) => ["body", "helmet", "gloves"].includes(x.key)) ?? E[0], uq = eks[0] ?? un[0] ?? uy[0];
  return [
    ["gem", T("Gem'ler"), git ? T("{n} gem", { n: G.length }) : !G.length ? T("Bu seviyede plan yok") : ek.length ? T("{x} eksik", { x: dar ? T("{n} parça", { n: ek.reduce((a, x) => a + x.s.length + (x.ana ? 1 : 0), 0) }) : yhSay(ek) }) : T("Hepsi takılı"), G[0] ? gemR(G[0].skill, 44) : `<span class="yk">${I("vip-diamond-line", 26)}</span>`],
    ["esya", T("Ne takmalıyım"), !E.length ? T("Hedef yok") : git ? T("Sv {l} hedefleri", { l: t }) : zy.length ? T("{x} zayıf", { x: dar ? T("{n} slot", { n: zy.length }) : zy.slice(0, 2).map((x) => T(x.ad)).join(", ") }) : bl ? T("{n} slot bilinmiyor", { n: bl }) : T("Hepsi yerinde"), r1 ? yhImg(yhRes(r1, !git)) : `<span class="yk">${I("t-shirt-line", 26)}</span>`],
    ["uniq", T("Unique'ler"), un.length && !eks.length && !git ? T("Hepsi takılı") : [eks.length ? T("{n} şimdi", { n: eks.length }) : "", uy.length ? T("{n} yakında", { n: uy.length }) : ""].filter(Boolean).join(", ") || T("Bu seviyede yok"), uq?.art ? yhImg(uq.art) : `<span class="yk">${I("vip-diamond-line", 26)}</span>`],
    ["not", T("Unutma"), rem.length ? T("{n} savaş notu", { n: rem.length }) : T("Not yok"), `<span class="yk">${I("sword-line", 28)}</span>`],
  ];
}
const TKK = `<span class="tk">${I("check-line", 14)}</span>`;
const yhMarket = (a, ad, ana) => `<button class="dg${ana ? " ana" : ""}" ${a}>${I("search-line", 18)}${T("Markette ara")}</button><button class="yv" ${a} data-site="1" aria-label="${esc(ad)}: ${T("Sitede aç (tarayıcı)")}" data-ip="${T("Sitede aç (tarayıcı)")}">${I("external-link-line", 18)}</button>`;
const YHI = {
  gem(b) {
    const t = YH.T, l = S.state.level, git = t !== l, G = yhGem(b, t), f = t > l ? yhFark(b, l, t) : null, A = git ? yhGem(b, l) : [];
    const kol = (g) => {
      const yeni = f?.yeni.includes(g), gu = f?.gunc.includes(g), es = gu ? A.find((x) => x.skill === g.skill)?.supports ?? [] : [], ac = !!sock()[`${g.skill}|*`];
      const bas = `<span class="gi">${gemR(g.skill, 64)}${git ? "" : TKK}</span><span><b>${esc(g.skill)}</b><em class="${yeni || gu ? "yn" : ""}">${yeni ? T("yeni") : gu ? T("güncellenir") : [setAd(g, t), g.spirit ? "Spirit" : ""].filter(Boolean).join(" · ")}</em></span>`;
      return `<li>${git ? `<div class="gb">${bas}</div>` : `<button class="gb" role="checkbox" aria-checked="${ac}" data-g="${esc(g.skill)}|*">${bas}</button>`}<ul class="ds">${g.supports.map((s) => `<li>${git ? `<span class="${gu && !es.includes(s) ? "yns" : ""}">${gemR(s, 22)}${esc(s)}</span>` : `<button role="checkbox" aria-checked="${!!sock()[`${g.skill}|${s}`]}" data-g="${esc(g.skill)}|${esc(s)}">${TKK}${gemR(s, 22)}<span>${esc(s)}</span></button>`}</li>`).join("")}</ul>${g.note ? `<p class="gn">${esc(g.note)}</p>` : ""}</li>`;
    };
    return `${G.length ? `<ul class="gm" style="--n:${Math.min(innerWidth < 1150 ? 6 : 8, Math.max(5, G.length))}">${G.map(kol).join("")}</ul>` : `<p class="t26">${T("Bu seviyede gem planı yok.")}</p>`}
      <div class="oyg"><div><b>${T("Planın oyunun içinde dursun")}</b><p>${T("Oyunda P → Build Planner: ağaç, gem'ler ve eşya notları oyunun içinde görünür.")}</p></div><span class="y2 num" id="nstat">${native?.has ? T("{a}/{b} aşama oyunda", { a: native.installed, b: native.total }) : ""}</span><button class="dg ana" data-id="native">${T("Build Planner'a gönder")}</button><button class="dg yalin" data-id="native-clear" data-ip="${T("Oyunun Build Planner listesinden bütün 9SKY rehberlerini siler")}">${T("Oyundan temizle")}</button></div>`;
  },
  esya(b) {
    const t = YH.T, git = t !== S.state.level, E = yhEsya(b, t); if (!E.length) return `<p class="t26">${T("Bu build eşya hedefi vermiyor")}</p><p class="ack">${T("Taktığın eşyayı Ctrl+C ile karşılaştırabilirsin.")}</p>`;
    const sr = { bad: 0, none: 1, ok: 2, good: 3 }, x = E.find((y) => y.id === YH.slot) ?? [...E].sort((a, c) => sr[a.tone] - sr[c.tone])[0], want = x.st?.want?.slice().sort((a, c) => c.weight - a.weight) ?? [], u = x.uq ? (b.uniques ?? []).find((y) => y.name === x.name) : null, hd = (y) => (y.uq ? y.name : (y.st?.want ?? []).slice().sort((a, c) => c.weight - a.weight).slice(0, 4).map((w) => `${T(STAT_LBL[w.stat] ?? w.stat)}${w.target ? ` ${w.target}+` : ""}`).join(", ")), rs = x.st?.runes ?? u?.runes, bl = E.filter((y) => y.tone === "none").length;
    return `<div class="gy"><div><div class="raf">${E.map((y) => `<button data-slot="${esc(y.id)}" aria-pressed="${y.id === x.id}" data-ip="${esc(T(y.ad))}|${esc(hd(y))}"><span class="im">${yhImg(yhRes(y, !git))}</span><b>${esc(T(y.ad))}</b>${git ? `<span class="t13 y3">${T("sv {l}", { l: y.uq ? y.from : y.st?.from ?? 1 })}+</span>` : yhDrm(y.tone)}</button>`).join("")}</div></div>
      <section class="dt"><div class="bi">${yhImg(yhRes(x, !git))}</div><h2>${esc(T(x.ad))}</h2>${git ? `<p class="alt">${T("Seviye {l} hedefi", { l: t })}</p>` : `<p class="alt">${x.worn?.length ? `${T("Üstünde:")} <b>${x.worn.map((w) => esc(w.name)).join(" + ")}</b>` : T("Üstündekini bilmiyoruz")}</p><p class="dr">${yhDrm(x.tone)}</p><p class="tnt"><button class="dg${S.state.capture ? " ana" : ""}" data-id="capture" data-ip="${T("Taktığın her eşyada bir kez Ctrl+C")}|Ctrl+Alt+G">${S.state.capture ? T("Bitirdim") : bl ? T("Taktıklarımı kaydet ({n} bilinmiyor)", { n: bl }) : T("Taktıklarımı yenile")}</button></p>`}${x.stale && !git ? `<p class="odul uyari">${I("alert-fill", 18)}<span>${T("Ctrl+C ile bir kez daha tanıt")}</span></p>` : ""}
        ${x.uq ? `<div class="usc2"><b>${esc(x.name)}</b>${unvan()}${x.later ? `<p>${T("{l}. seviyeden", { l: x.from })}, ${T("o zamana kadar elindekiyle devam")}</p>` : ""}${u?.why ? `<p>${esc(whyT(u.why))}</p>` : ""}</div>` : `<dl class="hd">${want.slice(0, 4).map((w) => `<dt>${w.target ? `${w.target}+` : I("add-line", 22)}</dt><dd>${esc(T(STAT_LBL[w.stat] ?? w.stat))}</dd>`).join("")}</dl>`}
        ${rs?.length ? `<p class="rn1"><b>${T("Rünler")}</b> ${esc(runeTxt(rs))}</p>` : ""}<div class="sat">${x.uq ? yhMarket(`data-trade-unique="${esc(x.name)}"`, x.name, 1) : yhMarket(`data-trade-slot="${esc(x.key)}" data-title="${esc(T(SLOT_TR[x.key] ?? x.key))}"`, T(x.ad), 1)}</div></section></div>`;
  },
  uniq(b) {
    const t = YH.T, U = b.uniques ?? [], now = U.filter((u) => inR(u, t)).sort((a, c) => !!giyili(a) - !!giyili(c)), son = U.filter((u) => u.from > t && u.from <= t + 12);
    const k = (u) => { const w = giyili(u), to = u.to ?? 100; return `<li><div class="im">${u.art ? yhImg(u.art) : `<span class="gyok" style="width:96px;height:96px">${I("vip-diamond-line", 44)}</span>`}</div><h3>${esc(u.name)}</h3>${unvan()}<div class="mini"><div class="cz"><i style="left:${u.from}%;width:${Math.max(2, Math.min(100, to) - u.from)}%"></i><u style="left:${t}%"></u></div><p class="num">${u.from > t ? T("sv {l}{ek}", { l: u.from, ek: atTr(u.from) }) : T("sv {a}–{b}", { a: u.from, b: to })}</p></div>${u.why ? `<p>${esc(whyT(u.why))}</p>` : ""}${u.runes?.length ? `<p class="rn1"><b>${T("Rünler")}</b> ${esc(runeTxt(u.runes))}</p>` : ""}<div class="sat">${w ? `<span class="drm iyi num">${I("checkbox-circle-fill", 18)}${T("Takılı")}${w.q != null ? `, ${T("roll %{q}", { q: w.q })}` : ""}</span>` : ""}${yhMarket(`data-trade-unique="${esc(u.name)}"`, u.name)}</div></li>`; };
    return now.length + son.length ? `${now.length ? "" : `<p class="ack">${T("Bu seviye için şart unique yok; rare eşyayla devam.")}</p>`}<ul class="un">${[...now, ...son].map(k).join("")}</ul>` : `<p class="t26">${T("Bu seviye için şart unique yok; rare eşyayla devam.")}</p>`;
  },
  not(b) {
    const t = YH.T, ad = [...new Set([...b.gems.map((g) => g.skill), ...b.gems.flatMap((g) => g.supports)])].filter((n) => n.length > 3).sort((a, c) => c.length - a.length), R = b.reminders.filter((r) => inR(r, t));
    const rs = [...b.slots.map((s) => { const x = s.stages.find((y) => inR(y, t)); return x?.runes?.length ? [T(s.label), x.runes] : null; }), ...(b.uniques ?? []).filter((u) => inR(u, t) && u.runes?.length).map((u) => [u.name, u.runes])].filter(Boolean);
    const m = (x) => { let s = esc(x); const y = []; for (const n of ad) { const h = esc(n); if (!s.includes(h)) continue; s = s.split(h).join(`\u0001${y.length}\u0002`); y.push(`<b>${gemR(n, 28)}${h}</b>`); } return s.replace(/\u0001(\d+)\u0002/g, (_, i) => y[i]); };
    return `${R.length ? `<ul class="nt">${R.map((r) => `<li class="${r.text.length > 150 ? "uz" : ""}"><p>${m(r.text)}</p></li>`).join("")}</ul>` : `<p class="t26">${T("Bu seviyede not yok")}</p>`}${rs.length ? `<section class="rnl"><h3>${T("Rün yuvaları · sv {l}", { l: t })}</h3><dl>${rs.map(([w, x]) => `<dt>${esc(w)}</dt><dd>${esc(runeTxt(x))}</dd>`).join("")}</dl><p class="y2">${T("Build rehberinin bu seviyede eşyalarına taktığı rünler, soul core'lar ve idol'ler.")}</p></section>` : ""}`;
  },
};

/* ---------- drawing ---------- */
const yhVar = () => !!$("#main .yhs");
function yhKur() {
  $("#main").innerHTML = `<div class="yhs"><section class="is kyd"></section><div class="yol"></div><div class="snr"></div><section class="ort" aria-label="${T("Ayrıntılar")}"><div class="kn"></div><div class="ic1 kyd" tabindex="-1"></div></section></div>`;
  YH.yol?.sok(); YH.yol = null;
}
/** Draws or refreshes the page. The road and an open drawer stay as they are when a new snapshot arrives. */
function yolHaritasi() {
  const b = S.build; if (!yhVar()) yhKur();
  const A = $("#app"); A.classList.toggle("bosd", !b);
  if (!b) return yhBos();
  $(".snf")?.remove();
  const l = S.state.level, D = yhDurak(b), im = `${b.id}|${D}|${S.state.lang}`;
  // A new level (level-up or typed) brings the light with it; a look at another level is kept only while the level stands.
  if (YH.T == null || YH.bid !== b.id) { YH.T = l; if (YH.bid !== b.id) { YH.cur = YH.slot = YH.geri = null; } }
  else if (YH.lv !== l) { YH.T = l; YH.geri = null; }
  if (YH.im !== im || !YH.yol) { YH.yol?.sok(); const e = $(".yol"); YH.yol = new Yol(e, { etiket: T("Seviye"), duraklar: D, deger: YH.T, simdi: l, son: Math.max(D.at(-1), l), y: 60, kaydir: yhKaydir, degis: (t) => { YH.T = t; yhCiz(true); } }); YH.yol.sonL = YH.T; YH.yol.duz = YH.konu ? 1 : 0; YH.im = im; }
  else if (YH.lv !== l) { YH.yol.simdi = l; YH.yol.son = Math.max(D.at(-1), l); $(".simdi span").textContent = T("şimdi {l}", { l }); YH.yol.isk.setAttribute("aria-valuemax", YH.yol.son); YH.yol.git(l); YH.yol.sonL = l; }
  YH.bid = b.id; YH.lv = l; yhCiz(true); yhKaydir(YH.yol.u(YH.yol.v) / D.length);
}
const yhSec = (e) => { const d = e?.dataset; if (!d) return null; for (const k of ["g", "slot", "konu", "is", "id", "gemhep", "gitsv"]) if (d[k] != null) return `[data-${k}="${CSS.escape(d[k])}"]`; return null; };
function yhCiz(tut) {
  if (!$(".ic1")) return; // the page was left while its light was still moving
  const b = S.build, A = $("#app"), ic = $(".ic1"), st = ic.scrollTop, od = document.activeElement, sec = od && $("#main").contains(od) ? yhSec(od) : null, kl = sec && od.matches(":focus-visible"), iskOd = od?.matches?.(".isk");
  A.classList.toggle("acik", !!YH.konu); A.classList.toggle("kapali", !YH.konu);
  $(".is").innerHTML = yhBlok(b);
  $(".kn").innerHTML = yhKonu(b).map(([id, ad, alt, im]) => `<button data-konu="${id}" aria-expanded="${YH.konu === id}">${im}<span><b>${ad}</b><span class="num">${esc(alt)}</span></span></button>`).join("") + `<button class="kp" data-id="ort" aria-label="${T(YH.konu ? "Ayrıntıları kapat" : "Ayrıntıları aç")}">${I(YH.konu ? "arrow-down-s-line" : "arrow-up-s-line", 24)}</button>`;
  if (YH.konu) { ic.innerHTML = YHI[YH.konu](b); ic.scrollTop = tut ? st : 0; }
  const l = S.state.level, nx = setups(b).find((x) => x.level > l), sat = (g, w) => (g.length ? `<span class="sr1">${g.slice(0, g.length === 1 ? 1 : 5).map((x) => gemR(x.skill, 24)).join("")}${g.length === 1 ? esc(g[0].skill) : g.length > 5 ? `+${g.length - 5}` : ""} ${T(w)}</span>` : "");
  $(".snr").innerHTML = YH.T !== l ? "" : nx ? `<button data-gitsv="${nx.level}" class="num"><b>${T("Sırada: seviye {l}", { l: nx.level })}</b>${sat(nx.added, "gelir")}${sat(nx.changed, "güncellenir")}${sat(nx.removed, "çıkar")}</button>` : `<p><b>${T("Son kurulumdasın.")}</b></p>`;
  if (sec && !$("#main").contains(document.activeElement)) ($(`#main ${sec}`) ?? (od.closest?.(".is") ? $(".is .dg") : null))?.focus({ preventScroll: true, focusVisible: !!kl });
  else if (iskOd) YH.yol.isk.focus({ preventScroll: true, focusVisible: !!kl });
  yhYerles();
}
/** Sizes follow the window: the road keeps its place above the doors, the text gets what is left. */
function yhYerles() {
  const y = YH.yol; if (!y || !yhVar()) return;
  const w = innerWidth, h = $("#main").clientHeight, dar = w < 900, A = $("#app"); A.classList.toggle("b1", h < 760); A.classList.toggle("b2", h < 620); A.classList.toggle("b3", h < 500);
  const alt = h < 500 ? 72 : 84, boy = YH.konu === "esya" && S.build.slots.length + (S.build.gear?.length ?? 0) ? 999 : YH.konu ? [...$(".ic1").children].reduce((a, x) => a + x.getBoundingClientRect().height, 0) + 60 + alt : 520, oh = Math.round(Math.min(520, Math.max(h * 0.61, h - 330), Math.max(280, boy)));
  A.style.setProperty("--oh", `${oh}px`); A.style.setProperty("--kn", `${alt}px`);
  y.cx = dar ? 0.6 : 0.64; y.yuk = h < 620 ? 34 : 62; const ust = YH.konu ? h - oh - 104 : h - (h < 500 ? 176 : h < 620 ? 206 : h < 760 ? 232 : 254);
  $(".yol").style.top = `${ust}px`; $(".snr").style.top = `${h - alt - (h < 760 ? 38 : Math.max(94, $(".snr").offsetHeight + 8))}px`; $(".is").style.maxHeight = YH.konu ? "" : `${ust + (h < 620 ? 28 : 14) - $(".is").offsetTop}px`;
  yhSigdir(); y.ciz(); yhGolge(y.cx, h, ust);
}
/** Tasks that don't fit above the road fold into "2 iş daha"; pressing it brings the first of them up. */
function yhSigdir() {
  const e = $(".is"), fz = e.querySelector(".fz"); if (!fz || YH.konu) return;
  const L = [...e.querySelectorAll(".son li:not(.fz)")]; L.forEach((x) => (x.hidden = false)); fz.hidden = true;
  if (e.scrollHeight <= e.clientHeight + 1) return;
  fz.hidden = false; let i = L.length; while (i > 0 && e.scrollHeight > e.clientHeight + 1) L[--i].hidden = true;
  const b = fz.firstElementChild; b.dataset.is = L[i]?.firstElementChild.dataset.is ?? ""; b.lastElementChild.textContent = T("{n} iş daha", { n: L.length - i });
}
/** Light and shade: the painting stays open in the middle; the four places text lands on are darkened alike in every world. */
function yhGolge(cx, h, ust) {
  const w = innerWidth, dar = w < 900, X = Math.round(w * (dar ? 0.67 : cx)), R = Math.round(w * cx), ac = !!YH.konu, H = h + 56, ry = ust + 116, dip = H - ry, m = (o) => `color-mix(in srgb,var(--gece) ${o}%,transparent)`, y = Math.round(H * (ac ? 0.24 : 0.42));
  $("#golge").style.background = [`linear-gradient(to bottom,${m(66)} 0,${m(50)} 48px,transparent 110px)`, `linear-gradient(to top,var(--gece) ${ac ? Math.max(0, dip - 60) : 84}px,${m(ac ? 84 : 80)} ${dip - 4}px,${m(ac ? 40 : 34)} ${dip + 60}px,transparent ${dip + (ac ? 150 : 200)}px)`, `radial-gradient(ellipse ${ac ? 110 : 200}px ${ac ? 60 : 110}px at ${R}px ${ry - (ac ? 34 : 60)}px,${m(74)} 40%,transparent)`, `linear-gradient(to right,var(--gece) 0,${m(dar ? 91 : 84)} ${Math.round(X * (dar ? 0.72 : 0.44))}px,transparent ${Math.round(X * (dar ? 1.06 : 0.88))}px)`, `radial-gradient(circle at ${X}px ${y}px,transparent 160px,${m(58)} 620px)`].join(",");
}
const yhKaydir = (p) => { const w = innerWidth, dar = w < 900, h = $("#main").clientHeight, X = w * (dar ? 0.67 : 0.64), b = Math.round(Math.min(1000, Math.max(780, h + 190))); $("#tablo").style.cssText = `width:${b}px;height:${b}px;transform:translate(${Math.round(X - b / 2 + 130 - 260 * p)}px,-36px)`; };
/** No build yet: the road has ten doors, one per class. */
const SNF = ["Witch", "Sorceress", "Druid", "Ranger", "Huntress", "Monk", "Shadow", "Mercenary", "Warrior", "Duelist"];
function yhBos() {
  const st = S.state, w = innerWidth, h = $("#main").clientHeight, bilinen = !!st.cls, A = $("#app"); A.classList.remove("acik", "kapali"); A.classList.toggle("b1", h < 760); A.classList.toggle("b2", h < 620); A.classList.toggle("b3", h < 500); YH.konu = null; YH.yol?.sok(); YH.yol = null; YH.bid = null; YH.im = null; $(".yol").innerHTML = ""; $(".snr").innerHTML = ""; $(".is").style.maxHeight = "";
  $(".is").innerHTML = YH.logYok && !localStorage.getItem("log-elle") ? yhBlok({}) : `<p class="yer"><b>${esc(st.char ?? T(st.areaName ?? "Bölge bekleniyor"))}</b><span class="num">${[st.cls ? esc(st.cls) : "", T("Sv {l}", { l: st.level }), st.char && st.areaName ? esc(T(st.areaName)) : ""].filter(Boolean).join(", ")}</span></p><h1>${T("Yolun build'inle başlar")}</h1><p class="ack">${bilinen ? T("Bir build seç: ne takacağın, hangi gem ve ne zaman, hepsi buraya dizilir.") : T("Sınıfını seç, sana uygun build'leri gösterelim. Oyuna girdiysen karakterini kendimiz tanırız.")}</p><div class="sat"><button class="dg buyuk ana" data-tab="pick">${T("Build seç")}</button><button class="dg yalin" data-id="pkown">${T("PoB ekle")}</button></div>`;
  const d = w < 900 ? 56 : 88, n = SNF.length, y0 = h - (h < 620 ? 96 : 150), X = (i) => 40 + d / 2 + i * ((w - 80 - d) / (n - 1)), Y = (i) => y0 - (h < 620 ? 14 : 40) * ((i - (n - 1) / 2) / ((n - 1) / 2)) ** 2; $(".snf")?.remove();
  $(".yhs").insertAdjacentHTML("beforeend", `<div class="snf"><svg width="${w}" height="${h}" aria-hidden="true"><polyline points="${SNF.map((_, i) => `${X(i)},${Y(i)}`).join(" ")}" fill="none" stroke="var(--cizgi)" stroke-width="3"/></svg>${SNF.map((s, i) => `<button data-snf="${s}" style="left:${Math.round(X(i) - d / 2)}px;top:${Math.round(Y(i) - d / 2)}px;width:${d}px"><img src="${alemResim(s.toLowerCase(), "-k", kapiRenk())}" alt="" width="${d}" height="${d}"><b>${s}</b></button>`).join("")}</div>`);
  $("#golge").style.background = "none";
}
addEventListener("resize", () => { if (!S || S.state.collapsed) return; if (yhVar()) { if (S.build) { yhYerles(); yhKaydir(YH.yol.u(YH.yol.v) / YH.yol.duraklar.length); $(".kn").childElementCount && yhCiz(true); } else yhBos(); } else bantTablo(); });
const yhKonuAc = (k) => { YH.konu = k; yhCiz(); YH.yol.duzle(k ? 1 : 0); };
/** Clicks that belong to the road; true when handled. Ticks, links and searches go on to ui.js. */
async function yhTikla(t) {
  const d = t.dataset ?? {}, id = d.id;
  if (d.konu) { if (d.ks) YH.slot = d.ks; yhKonuAc(YH.konu === d.konu && t.closest(".kn") ? null : d.konu); return true; }
  if (id === "ort") { yhKonuAc(YH.konu ? null : "gem"); return true; }
  if (d.slot && t.closest(".raf")) { YH.slot = d.slot; yhCiz(true); return true; }
  if (d.is) { YH.cur = d.is; yhCiz(true); $(".is .dg")?.focus({ focusVisible: false }); return true; }
  if (d.gitsv) { YH.yol?.git(+d.gitsv); return true; }
  if (id === "simdi") { YH.yol.git(S.state.level); YH.yol.isk.focus({ focusVisible: false }); return true; }
  if (d.svayar) { S = await sky.call("set-level", d.svayar); render(); return true; }
  if (d.gemhep) { // every missing gem and support at once (or one skill's, from the strip)
    const k = yhGem(S.build, S.state.level).filter((g) => d.gemhep === "*" || g.skill === d.gemhep).flatMap(yhKeys).filter((x, i, a) => !sock()[x] && a.indexOf(x) === i);
    for (const x of k) S = (await sky.call("toggle-gem", x)) ?? S; YH.geri = k; YH.cur = null; render(); return true;
  }
  if (id === "gemgeri") { for (const x of YH.geri ?? []) if (sock()[x]) S = (await sky.call("toggle-gem", x)) ?? S; YH.geri = null; YH.cur = "gem"; render(); return true; }
  if (id === "uyarix") { YH.uyariKapali = d.uk; yhCiz(true); return true; }
  if (id === "lvelle") { localStorage.setItem("log-elle", "1"); render(); charMenu(true); return true; }
  if (d.snf) { snfSec = d.snf; go("pick"); return true; }
  return false;
}
addEventListener("keydown", (e) => { if (e.key !== "Escape" || !S?.build || !yhVar() || !YH.yol || $("#charask:not([hidden])")) return; if (YH.T !== S.state.level) YH.yol.git(S.state.level); else if (YH.konu) yhKonuAc(null); });
