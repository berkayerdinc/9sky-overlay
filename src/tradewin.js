// The in-game trade window: incoming requests (people buying from you) and outgoing ones (you buying).
// Every trade is a short road of four stops; the big button is always the next command. Every button sends
// exactly one chat command, or only changes the card here.
var S = { state: { lang: "tr" } };
Object.assign(EN, {
  "Takas tamamlandı": "Trade completed", "İstek": "Request", "Davet": "Invite", "Hideout": "Hideout", "Takas et": "Trade", "Teşekkür et": "Say thanks", "Partiden çıkar": "Kick", "Partiden ayrıl": "Leave party", "Kartı kapat": "Close card", "Senden almak istiyor": "Wants to buy from you", "Yanıt bekleniyor": "Waiting for an answer",
  "Satıcıdasın": "You're at the seller", "Sitedeki Hideout'a git düğmesine bas.": "Press the site's Travel to Hideout button.", "Eşyayı aldıysan tamamlandı diye işaretle.": "Mark it completed once you have the item.", "Davet gönderildi": "Invite sent", "{tab} sekmesi, soldan {x}, üstten {y}": "{tab} tab, left {x}, top {y}",
  "Gelen istek yok": "No incoming requests", "Giden istek yok": "No outgoing requests", "Biri eşyanı almak isteyince burada görünür.": "They show here when someone wants to buy your item.", "Markette bir ilana gidince burada görünür.": "They show here when you go for a listing in the Market.", "Komut gitmedi.": "The command wasn't sent.", "Tamamlandı": "Completed", "Genişlet": "Expand", "Sen": "You",
});
let D = { open: [] }, dir = "in", folded = false, sec = { in: null, out: null }, hata = "", davet = new Set();
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const ago = (t) => { const s = Math.max(0, Math.floor((Date.now() - t) / 1000)); return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; };
const para = (r, s) => `${esc(r.amount)} ${curIco(r.currency, s) || esc(r.currency)}`;
const AD = { in: ["İstek", "Davet", "Takas", "Teşekkür"], out: ["İstek", "Hideout", "Takas", "Teşekkür"] };
/** Which stop the trade is at (1 = invite / go, 2 = trade, 3 = thank). */
const adim = (r) => (r.status === "done" ? 3 : r.status === "here" || r.status === "atseller" || davet.has(r.id) ? 2 : 1);
const durum = (r) => T(r.status === "done" ? "Takas tamamlandı" : r.status === "cancelled" ? "İptal edildi" : r.status === "here" ? "Oyuncu geldi" : r.status === "visit" ? "Sitede açıldı" : r.status === "atseller" ? "Satıcıdasın" : r.dir === "in" ? (davet.has(r.id) ? "Davet gönderildi" : "Senden almak istiyor") : "Yanıt bekleniyor");
const KOMUT = {
  invite: ["Davet et", "İsteği kabul et: partiye davet et (/invite)"], wait: ["Bekle", "\"Birazdan davet edeceğim\" yaz"], sold: ["Satıldı", "\"Eşya satıldı\" yaz"], hideout: ["Hideout'a git", "Satıcının hideout'una git (/hideout)"], still: ["Hâlâ satılık mı?", "Satıcıya sor"],
  trade: ["Takas et", "Takas penceresini aç (/tradewith)"], thanks: ["Teşekkür et", "Teşekkür mesajı gönder"], kick: ["Partiden çıkar", "Partiden çıkar (/kick)"], leave: ["Partiden ayrıl", "Partiden ayrıl (/leave)"], close: ["Kartı kapat", "Kartı kapat"],
};
function kart(r) {
  const a = adim(r), son = r.status === "cancelled", bit = r.status === "done", b = (c, cls) => `<button class="dg ${cls}" data-cmd="${c}" data-id="${r.id}" title="${esc(T(KOMUT[c][1]))}">${T(KOMUT[c][0])}</button>`;
  const ana = son ? "close" : bit ? "thanks" : a === 2 ? "trade" : r.dir === "in" ? "invite" : "hideout";
  const hep = bit ? [r.dir === "in" ? "kick" : "leave", "close"] : son ? [] : r.dir === "in" ? ["invite", "wait", "trade", "sold", "thanks", "kick"] : ["hideout", "still", "trade", "thanks", "leave"];
  const ip = r.status === "visit" ? T("Sitedeki Hideout'a git düğmesine bas.") : r.status === "atseller" ? T("Eşyayı aldıysan tamamlandı diye işaretle.") : "";
  const yv = (c, i, t) => `<button class="yv by" data-cmd="${c}" data-id="${r.id}" aria-label="${T(t)}" title="${T(t)}">${I(i, 22)}</button>`;
  return `<article class="tk1"><div class="es">${r.art ? `<img src="${esc(r.art)}" alt="">` : ""}<div><p class="fyt num">${para(r, 36)}</p><p class="ead">${esc(r.item)}</p></div></div>
    <p class="kim"><b>${esc(r.name)}</b><span class="y2">${durum(r)}</span><span class="y2 num sre" data-at="${r.at}">${ago(r.at)}</span></p>
    ${r.tab ? `<p class="y2 num">${T("{tab} sekmesi, soldan {x}, üstten {y}", { tab: esc(r.tab), x: r.left, y: r.top })}${r.note ? `<br>${esc(r.note)}` : ""}</p>` : r.note ? `<p class="y2">${esc(r.note)}</p>` : ""}
    ${r.last ? `<p class="msj">${r.last.dir === "in" ? "" : `${T("Sen")}: `}“${esc(r.last.text)}”</p>` : ""}${ip ? `<p class="y2">${ip}</p>` : ""}
    ${son ? "" : `<ol class="adm" style="--p:${Math.min(3, a) / 3}">${AD[r.dir].map((t, i) => `<li class="${i < a ? "gc" : i === a ? "sm" : ""}">${T(t)}</li>`).join("")}</ol>`}
    <div class="sat" style="margin-top:16px">${b(ana, "buyuk ana")}${bit || son ? "" : yv("done", "check-line", "Tamamlandı") + yv("cancel", "close-line", "İptal edildi")}</div>
    <div class="cps">${hep.filter((c) => c !== ana).map((c) => b(c, "yalin")).join("")}</div></article>`;
}
function render() {
  const n = (d) => D.open.filter((r) => r.dir === d && r.status !== "done" && r.status !== "cancelled").length, list = D.open.filter((r) => r.dir === dir), bir = list.find((r) => r.id === sec[dir]) ?? list[0], el = $("#w"), rs = alemResim();
  const tb = (d, t) => `<button class="tb" role="tab" data-dir="${d}" aria-selected="${dir === d}">${T(t)}${n(d) ? `<i class="num">${n(d)}</i>` : ""}</button>`, y = $(".tkay")?.scrollTop ?? 0;
  el.innerHTML = `<header class="tbas" role="tablist">${rs ? `<img class="rs" src="${rs}" alt="">` : ""}${tb("in", "Gelen")}${tb("out", "Giden")}<span class="bos"></span><button class="yv" id="tmin" aria-label="${T(folded ? "Genişlet" : "Küçült")}" title="${T(folded ? "Genişlet" : "Küçült")}">${I(folded ? "arrow-down-s-line" : "subtract-line", 18)}</button><button class="yv" id="tclose" aria-label="${T("Gizle (yeni istek gelince yine açılır)")}" title="${T("Gizle (yeni istek gelince yine açılır)")}">${I("close-line", 18)}</button></header>${folded ? "" : bir
    ? `<div class="kyd tkay">${kart(bir)}${list.length > 1 ? `<div class="tdig">${list.filter((r) => r !== bir).map((r) => `<button class="str" data-sec="${r.id}">${r.art ? `<img src="${esc(r.art)}" alt="">` : "<i></i>"}<span><b>${esc(r.name)}</b><br><span class="y2">${durum(r)}</span></span><span class="p num">${para(r, 20)}</span></button>`).join("")}</div>` : ""}</div>${hata ? `<p class="talt hatm">${I("spam-fill", 18)}<span><b>${T("Komut gitmedi.")}</b> ${esc(hata)}</span></p>` : `<p class="talt">${T("Her buton oyuna tek bir komut yazar.")}</p>`}`
    : `<div class="tk1" style="padding:26px 20px 30px"><h2 class="t26">${T(dir === "in" ? "Gelen istek yok" : "Giden istek yok")}</h2><p class="y2" style="margin-top:8px;font-size:16px;line-height:22px">${T(dir === "in" ? "Biri eşyanı almak isteyince burada görünür." : "Markette bir ilana gidince burada görünür.")}</p></div>`}`;
  if ($(".tkay")) $(".tkay").scrollTop = y;
  // Fit the window to its content (longer lists scroll).
  requestAnimationFrame(sigdir);
}
const sigdir = () => sky.call("tradewin-size", ($(".tbas")?.offsetHeight ?? 0) + (folded ? 0 : $(".tkay") ? $(".tkay").scrollHeight + $(".talt").offsetHeight : $(".tk1")?.offsetHeight ?? 0));
document.addEventListener("load", (e) => { if (e.target.tagName === "IMG") sigdir(); }, true);
document.addEventListener("error", (e) => { if (e.target.tagName === "IMG") e.target.remove(); }, true);
document.fonts?.ready.then(() => requestAnimationFrame(sigdir));
document.addEventListener("click", async (e) => {
  const t = e.target.closest("button"); if (!t) return;
  if (t.dataset.dir) { dir = t.dataset.dir; hata = ""; return render(); }
  if (t.dataset.sec) { sec[dir] = Number(t.dataset.sec); hata = ""; return render(); }
  if (t.id === "tmin") { folded = !folded; return render(); }
  if (t.id === "tclose") return sky.call("tradewin-hide");
  if (t.dataset.cmd) {
    const id = Number(t.dataset.id), r = await sky.call("trade-act", id, t.dataset.cmd);
    hata = r && !r.ok ? r.msg ?? "" : "";
    if (r?.ok && t.dataset.cmd === "invite") davet.add(id);
    render();
  }
});
sky.on("trades", (d) => {
  const before = new Set(D.open.map((r) => r.id));
  D = d; S.state.lang = d.lang ?? "tr"; document.documentElement.lang = S.state.lang; alemKur(d.alem);
  // A new request switches to its tab and comes first.
  const fresh = d.open.find((r) => !before.has(r.id) && r.dir === "in") ?? d.open.find((r) => !before.has(r.id));
  if (fresh) { if (!before.size || fresh.dir !== dir) sec[fresh.dir] = fresh.id; dir = fresh.dir; folded = false; }
  render();
});
setInterval(() => document.querySelectorAll(".sre").forEach((x) => (x.textContent = ago(Number(x.dataset.at)))), 1000);
render();
