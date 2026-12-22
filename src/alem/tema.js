// The look every window shares: icons and the character's world (alemler.js: a palette per ascendancy and class).
// alemKur({ id, renk }) paints the window; the ids come from main.js alem().
const I = (n, s = 20) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${IKON[n] ?? ""}</svg>`;
let ALEM = { id: "baslangic", renk: "alem" };
const alemVar = (id) => (ALEMLER[id] ? id : "baslangic");
const alemResim = (id = ALEM.id, k = "", renk = ALEM.renk) => (id === "baslangic" ? "" : `alem/alem/${{ orijinal: "o/", monokrom: "m/" }[renk] ?? ""}${id}${k}.webp`);
const alemPalet = (id = ALEM.id, renk = ALEM.renk) => ({ ...(renk === "alem" ? ALEMLER[alemVar(id)].r : TONLAR[renk].r), ...ANLAM });
/** The update colour never matches the interface: turquoise, or pink where the world's light is blue. */
const guncelRenk = (h) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255), M = Math.max(r, g, b), d = M - Math.min(r, g, b);
  const t = d < 0.05 ? -1 : 60 * (M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4);
  return t > 150 && t < 232 ? "#ff86b8" : "#00e5ff";
};
function alemKur(a) {
  if (a) ALEM = { id: alemVar(a.id), renk: TONLAR[a.renk] ? a.renk : "alem" };
  const p = alemPalet(), el = document.documentElement;
  for (const [k, v] of Object.entries(p)) el.style.setProperty(`--${k}`, v);
  el.style.setProperty("--gnc", guncelRenk(p.isik));
}
