// The quick menu in the game: the ring opens around the mouse, one click opens that page in the panel.
var S = { state: { lang: "tr" } };
Object.assign(EN, { "Kapat": "Close" });
const kok = document.getElementById("kok");
let L = [];
const isaret = (t) => {
  for (const p of kok.querySelectorAll("path[data-t]")) p.classList.toggle("on", !!t && p.dataset.t === t);
  for (const b of kok.querySelectorAll(".hl1")) b.classList.toggle("on", !!t && b.dataset.t === t);
};
sky.on("wheel", (d) => {
  S.state.lang = d.lang ?? "tr"; document.documentElement.lang = S.state.lang; alemKur(d.alem); L = d.items;
  const yuz = alemResim(undefined, "-k");
  kok.innerHTML = halka(L, { orta: `${yuz ? `<img src="../../${yuz}" alt="">` : ""}<button id="kapat" aria-label="${T("Kapat")}">${I("close-line", 26)}</button>` });
});
const hangi = (e) => e.target.closest?.("[data-t]")?.dataset.t ?? null;
document.addEventListener("mousemove", (e) => isaret(hangi(e)));
document.addEventListener("mouseleave", () => isaret(null));
document.addEventListener("click", (e) => { const t = hangi(e); sky.call(...(t ? ["wheel:pick", t] : ["wheel:close"])); });
