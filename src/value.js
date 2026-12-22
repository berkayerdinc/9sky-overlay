// "Senin eşyanın değeri": the four prices of a priced item (trade.mjs valueOf), for the Ctrl+C window and the
// Market. Needs T() (i18n.js), curText (currency.js) and an esc() of the page.
const VALUE_HOW = {
  similar: "aynı mod'ların çoğu, roll'lar biraz düşük ya da yüksek",
  near: "roll'larının çoğu buna yakın kopyalar",
  name: "aynı unique'in bütün kopyaları",
  core: "aynı taban, en önemli 2 mod'u taşıyanlar",
  floor: "aynı taban, mod'suz: alt sınır",
};
function valueFmt(div, exPer) {
  if (div == null) return "?";
  if (div >= 1) return `${Math.round(div * 10) / 10} div`;
  const sig = (x) => Number(x.toPrecision(2));
  if (exPer) { const ex = div * exPer; return ex >= 1 ? `${Math.round(ex * 10) / 10} ex` : `${sig(ex)} ex`; }
  return `${div >= 0.01 ? Math.round(div * 1000) / 1000 : sig(div)} div`;
}
function valueHtml(p) {
  const v = p?.value;
  if (!v || p.error || p.kind === "ninja") return "";
  const m = (d) => curText(esc(valueFmt(d, p.exaltPerDiv)), 16);
  const row = (k, label, val, note, cls = "") => `<div class="vr ${cls}"><span class="vk">${T(label)}</span><b>${val}</b><span class="vn">${note}</span></div>`;
  const rows = [];
  rows.push(v.exact
    ? row("exact", v.search ? "En ucuz satıcı" : "Kesin", m(v.exact.div), v.search ? T("bu aramada {n} satıcı", { n: v.exact.n }) : T(v.exact.n === 1 ? "1 birebir ilan" : "{n} birebir ilan", { n: v.exact.n }), v.exact.n >= 3 ? "c-good" : "")
    : row("exact", "Kesin", "—", T("birebir aynısı satılmıyor"), "c-dim"));
  if (v.similar) rows.push(row("similar", "Benzerlere göre", m(v.similar.div), `${T("{n} ilan", { n: v.similar.n })} · ${T(v.floor && p.unique ? "bu roll'lara sahip olmayan kopyalar: alt sınır" : VALUE_HOW[v.similar.basis] ?? "benzer ilanlar")}`, v.similar.basis === "floor" ? "c-warn" : ""));
  if (v.avg) rows.push(row("avg", "Ortalama", m(v.avg.div), `${T("aralık")} ${m(v.avg.low)} – ${m(v.avg.high)}`));
  // Most similar sellers ask chaos: the ask in chaos (whole numbers, as listed in game), the ex amount beside it.
  // Under 1 chaos the ask stays in ex: "1 chaos" would be a higher price than the one suggested.
  const u = v.unit?.cur === "chaos" && v.sell && v.sell.quick * v.unit.perDiv >= 1 ? v.unit : null;
  const ask = (d) => (u ? curText(esc(`${Math.max(1, Math.round(d * u.perDiv))} chaos`), 16) : m(d));
  const askNote = (base) => (u ? `${base} · ≈ ${m(v.sell.quick)}${v.sell.patient ? ` / ${m(v.sell.patient)}` : ""}` : base);
  if (v.sell && !v.floor) rows.push(row("sell", "Önerilen satış", `${ask(v.sell.quick)}${v.sell.patient ? ` <span class="vs">/ ${ask(v.sell.patient)}</span>` : ""}`, askNote(v.sell.patient ? T("hızlı satış / sabırlı satış") : T("hızlı satış")), "c-good"));
  const chaosTip = u ? `<div class="vt vc">${curIco("chaos", 16)} ${T("Benzer eşyaların satıcılarının %{p}'i chaos istiyor: ilanını chaos ile gir.", { p: u.share })}</div>` : "";
  const tip = v.floor && p.unique
    ? T("Bu roll'larla ilan yok: ucuza satma. Sitede yalnızca fiyatı belirleyen satırı arayıp en yakın ilanlara bak, yüksek başla ve satılmazsa düşür.")
    : v.floor
    ? T("Bu mod'larla ilan yok. Aynı tabanın mod'suz fiyatı alt sınır: senin eşyan bundan pahalı satılmalı. Alt sınırın birkaç katından başla, 1 günde satılmazsa düşür.")
    : !v.exact && v.similar ? T("Birebir aynısı yok: benzerlerin orta fiyatı tahmin. Sabırlı fiyatla listele, satılmazsa hızlı fiyata in.") : "";
  return `<div class="value"><div class="vh">${T(v.search ? "Bu aramaya göre değer" : "Senin eşyanın değeri")}</div>${rows.join("")}${chaosTip}${tip ? `<div class="vt">${tip}</div>` : ""}</div>`;
}

// "Unique değerlendirmesi": how a unique is valued (main.js uniqueEval): rolls, market, who uses it.
function uniqueEvalHtml(u) {
  if (!u) return "";
  const pc = (n) => (S?.state?.lang === "en" ? `${n}%` : `%${n}`); // "98%" in English, "%98" in Turkish
  const m = (d) => curText(esc(valueFmt(d, u.exaltPerDiv)), 16);
  const out = [];
  if (u.pct != null) {
    const tone = u.pct >= 75 ? "c-good" : u.pct >= 40 ? "c-warn" : "c-bad";
    out.push(`<div class="ue-row"><span class="vk">${T("Roll kalitesi")}</span><span class="ue-bar"><i class="${tone}" style="width:${u.pct}%"></i></span><b class="${tone}">${pc(u.pct)}</b></div>`);
    if (u.best && u.worst) out.push(`<div class="ue-note">${T("En iyi roll")}: ${esc(u.best.line)} <span class="c-good">${pc(u.best.pct)}</span> · ${T("en zayıf")}: ${esc(u.worst.line)} <span class="c-bad">${pc(u.worst.pct)}</span></div>`);
  } else out.push(`<div class="ue-note">${T("Roll'ları sabit ya da aralığı bilinmiyor: bütün kopyalar aynı sayılır.")}</div>`);
  if (u.all != null) out.push(`<div class="ue-row"><span class="vk">${T("Tüm kopyalar")}</span><b>${m(u.all)}</b><span class="vn">poe.ninja</span></div>`);
  if (u.close != null) out.push(`<div class="ue-row"><span class="vk">${T("Bu roll'lara yakın")}</span><b>${m(u.close)}</b><span class="vn">${T("trade ilanları")}</span></div>`);
  if (u.factor != null) out.push(`<div class="ue-note ${u.factor >= 1.3 ? "c-good" : u.factor <= 0.8 ? "c-bad" : ""}">${u.factor >= 1.3 ? T("Roll'ları fiyatını tüm kopyaların ×{f} katına çıkarıyor.", { f: u.factor }) : u.factor <= 0.8 ? T("Roll'ları ortalamanın altında: tüm kopyaların fiyatından ucuza gider.") : T("Roll'ları fiyatı pek değiştirmiyor: bu unique'te fiyatı çoğunlukla adı belirliyor.")}</div>`);
  else if (u.all != null && u.basis === "name") out.push(`<div class="ue-note c-warn">${T("Bu roll'lara yakın ilan az: fiyat tüm kopyalara göre. İyi roll'lu kopyalar daha pahalı gider.")}</div>`);
  const who = u.build ? T("Bu build kullanıyor ({b}).", { b: esc(u.build) }) : "";
  const others = u.users?.length ? T("9SKY rehberlerinde: {l}.", { l: u.users.map(esc).join(", ") }) : "";
  out.push(`<div class="ue-row"><span class="vk">${T("Kim kullanıyor")}</span><span class="ue-who">${[who, others].filter(Boolean).join(" ") || T("9SKY rehberlerinden hiçbiri kullanmıyor: değeri piyasadan gelir.")}</span></div>`);
  if (u.corrupted || u.foil) out.push(`<div class="ue-note">${[u.corrupted ? T("Corrupted: yalnızca corrupted kopyalarla karşılaştırıldı.") : "", u.foil ? T("Foil: yalnızca foil kopyalarla karşılaştırıldı.") : ""].filter(Boolean).join(" ")}</div>`);
  const how = `<details class="ue-how"><summary>${T("Unique'i nasıl değerlendiriyoruz?")}</summary><ol><li>${T("Her roll kendi aralığında ölçülür (en düşük %0, en yüksek %100); build'in kullandığı roll'lar ve life / direnç / ES / spirit iki kat sayılır.")}</li><li>${T("Fiyat önce roll'ları seninkine yakın kopyaların ilanlarından gelir; yeterli ilan yoksa aynı unique'in bütün kopyalarından.")}</li><li>${T("Bir unique'i değerli yapan: kaç build'in onu istediği, roll'ları ve durumu (corrupted, foil).")}</li></ol></details>`;
  return `<div class="value ue"><div class="vh">${T("Unique değerlendirmesi")}</div>${out.join("")}${how}</div>`;
}
