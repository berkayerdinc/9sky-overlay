// The sheet window: shows one sheet at a time. Only the toolbar and the corner buttons take the mouse;
// the main process makes the rest click-through, so the game under the sheet stays playable.
var S = { state: { lang: "tr" } };
Object.assign(EN, { "Taşı": "Move", "Önceki sayfa": "Previous sheet", "Sonraki sayfa": "Next sheet", "Daha saydam": "More transparent", "Daha belirgin": "Less transparent", "Saydamlık": "Opacity", "Kapat": "Close", "Yukarı kaydır": "Scroll up", "Aşağı kaydır": "Scroll down", "Boyutlandır": "Resize", "Not sayfaları": "Cheat sheets", "Sayfa yok": "No sheet", "Panelde Not sayfaları'ndan bir sayfa aç, burada oyunun üstünde kalsın.": "Switch a sheet on in the panel's Cheat sheets page and it stays here over the game." });
const $ = (id) => document.getElementById(id);
document.querySelectorAll("[data-ik]").forEach((b) => (b.innerHTML = I(b.dataset.ik, 20)));
let P = null;
function draw() {
  const c = $("content"), s = P?.sheet;
  document.querySelectorAll("[data-ad]").forEach((el) => { el.title = T(el.dataset.ad); if (el.tagName === "BUTTON") el.setAttribute("aria-label", el.title); });
  $("ttl").textContent = s?.title ?? T("Not sayfaları");
  $("n").textContent = P?.count ? `${P.idx + 1} / ${P.count}` : "";
  $("prev").hidden = $("next").hidden = !(P?.count > 1);
  $("op").querySelector("i").textContent = ((n) => (S.state.lang === "en" ? `${n}%` : `%${n}`))(Math.round((P?.opacity ?? 1) * 100));
  $("w").style.setProperty("--say", P?.opacity ?? 1);
  if (!s) { c.className = "gv"; c.innerHTML = `<h1>${T("Sayfa yok")}</h1><p class="y2">${T("Panelde Not sayfaları'ndan bir sayfa aç, burada oyunun üstünde kalsın.")}</p>`; }
  else if (s.type === "img") { c.className = "img"; c.innerHTML = s.img ? `<img alt="">` : ""; if (s.img) c.querySelector("img").src = s.img; }
  else { c.className = "gv"; c.innerHTML = s.html; }
  $("body").scrollTop = 0;
  scrollBtns();
}
function scrollBtns() { const b = $("body"), over = b.scrollHeight > b.clientHeight + 2; $("up").hidden = $("down").hidden = !over; $("up").disabled = b.scrollTop <= 0; $("down").disabled = b.scrollTop + b.clientHeight >= b.scrollHeight - 2; }
sky.on("sheet", (p) => { if (p.alem) alemKur(p.alem); S.state.lang = p.lang ?? "tr"; document.documentElement.lang = S.state.lang; const same = P?.sheet?.id === p.sheet?.id && P?.sheet?.html === p.sheet?.html && P?.sheet?.img === p.sheet?.img; const top = $("body").scrollTop; P = p; draw(); if (same) { $("body").scrollTop = top; scrollBtns(); } });
window.addEventListener("resize", scrollBtns);

// Mouse: the window takes clicks only while the pointer is over a .hot part (or while dragging).
let hot = false, dragging = null;
const setHot = (on) => { if (on !== hot) { hot = on; sky.call("cheatsheet:hover", on); } };
document.addEventListener("mousemove", (e) => { if (!dragging) setHot(!!e.target.closest?.(".hot")); });
document.addEventListener("mouseleave", () => { if (!dragging) setHot(false); });
for (const [id, mode] of [["grip", "move"], ["ttl", "move"], ["rs", "size"]]) {
  $(id).addEventListener("pointerdown", (e) => { e.preventDefault(); $(id).setPointerCapture(e.pointerId); dragging = { mode, x: e.screenX, y: e.screenY }; sky.call("cheatsheet:drag", "start"); });
  $(id).addEventListener("pointermove", (e) => { if (dragging) sky.call("cheatsheet:drag", dragging.mode, e.screenX - dragging.x, e.screenY - dragging.y); });
  $(id).addEventListener("pointerup", () => { if (!dragging) return; dragging = null; sky.call("cheatsheet:drag", "end"); });
}
$("prev").onclick = () => sky.call("cheatsheet:step", -1);
$("next").onclick = () => sky.call("cheatsheet:step", 1);
$("opd").onclick = () => sky.call("cheatsheet:opacity", -0.1);
$("opu").onclick = () => sky.call("cheatsheet:opacity", 0.1);
$("x").onclick = () => { setHot(false); sky.call("cheatsheet:close"); };
$("up").onclick = () => { $("body").scrollBy({ top: -$("body").clientHeight * 0.8, behavior: "smooth" }); setTimeout(scrollBtns, 350); };
$("down").onclick = () => { $("body").scrollBy({ top: $("body").clientHeight * 0.8, behavior: "smooth" }); setTimeout(scrollBtns, 350); };
sky.call("cheatsheet:page").then((p) => { if (!P && p) { if (p.alem) alemKur(p.alem); S.state.lang = p.lang ?? "tr"; P = p; draw(); } });
