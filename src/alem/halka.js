// The quick menu's ring, drawn once for the in-game window and for its settings page: up to 8 tools around the
// centre, the first at the top. halka([{ t, label, icon }], { orta }) → HTML of a square 440 px ring.
function halka(L, { orta = "", bos = 0 } = {}) {
  const e = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const C = 220, D = 212, Ic = 78, n = Math.max(1, L.length + bos), k = n === 1 ? 0 : 0.016, P = (r, a) => `${(C + r * Math.cos(a)).toFixed(2)} ${(C + r * Math.sin(a)).toFixed(2)}`;
  // The gap between slices keeps the same width in and out: the angle grows towards the centre.
  const dilim = (i) => {
    if (n === 1) return `M${P(D, 0)}A${D} ${D} 0 1 1 ${P(D, Math.PI)}A${D} ${D} 0 1 1 ${P(D, 0)}Z M${P(Ic, 0)}A${Ic} ${Ic} 0 1 0 ${P(Ic, Math.PI)}A${Ic} ${Ic} 0 1 0 ${P(Ic, 0)}Z`;
    const w = (2 * Math.PI) / n, a = -Math.PI / 2 + (i - 0.5) * w, b = a + w, kd = k * (150 / D), ki = k * (150 / Ic), uz = w > Math.PI - 0.1 ? 1 : 0;
    return `M${P(D, a + kd)}A${D} ${D} 0 ${uz} 1 ${P(D, b - kd)}L${P(Ic, b - ki)}A${Ic} ${Ic} 0 ${uz} 0 ${P(Ic, a + ki)}Z`;
  };
  const yer = (i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / n, r = 148; return `left:${(C + r * Math.cos(a)).toFixed(1)}px;top:${(C + r * Math.sin(a)).toFixed(1)}px`; };
  return `<div class="hlk" style="--n:${n}"><svg viewBox="0 0 440 440" width="440" height="440" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<path d="${dilim(i)}" fill-rule="evenodd" class="${i < L.length ? "" : "bosd"}"${i < L.length ? ` data-t="${e(L[i].t)}"` : ""}/>`).join("")}</svg>${L.map((x, i) => `<button class="hl1" data-t="${e(x.t)}" style="${yer(i)}">${I(x.icon, 28)}<span>${e(x.label)}</span></button>`).join("")}<div class="hlo">${orta}</div></div>`;
}
