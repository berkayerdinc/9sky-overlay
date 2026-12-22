// Art mode drawing layer. Every mark is an op in a list; undo / redo keep earlier lists, and the
// committed canvas is redrawn from the list. The live canvas shows the mark being drawn.
var S = { state: { lang: "tr" } };
Object.assign(EN, {
  "Kalem": "Pen", "Fosforlu kalem": "Marker", "Ok": "Arrow", "Dikdörtgen": "Rectangle", "Elips": "Ellipse", "Yazı": "Text", "Görsel": "Picture",
  "Geri al": "Undo", "Yinele": "Redo", "Temizle": "Clear", "PNG olarak kaydet": "Save as PNG", "Kapat": "Close", "Boyut": "Size", "Renk": "Colour",
  "Esc ya da {k} kapatır. Shift ile düz çizgi, kare, daire": "Esc or {k} closes it. Shift for a straight line, square or circle",
  "Ctrl+V ile yapıştır ya da düğmeyle seç. Sürükleyince taşınır, tekerlekle büyür": "Paste with Ctrl+V or pick one with the button. Drag to move, scroll to resize",
  "Tıkla ve yaz. Enter bitirir, Shift+Enter yeni satır": "Click and type. Enter finishes, Shift+Enter adds a line",
  "Kaydedildi: {p}": "Saved: {p}", "Kaydedilemedi.": "Couldn't save.", "Klasörü aç": "Open folder", "Çizecek bir şey yok.": "Nothing drawn yet.",
});
const $ = (id) => document.getElementById(id);
const cv = $("cv"), live = $("live"), g = cv.getContext("2d"), lg = live.getContext("2d");
const TOOLS = [["pen", "Kalem", "pencil-line"], ["marker", "Fosforlu kalem", "brush-line"], ["arrow", "Ok", "arrow-right-up-line"], ["rect", "Dikdörtgen", "checkbox-blank-line"], ["ellipse", "Elips", "circle-line"], ["text", "Yazı", "text"], ["image", "Görsel", "image-line"]];

let A = { key: "Control+Alt+P", colors: ["#ff4b3e"], sizes: [3, 6, 12, 24], color: "#ff4b3e", size: 6, tool: "pen" };
let ops = [], past = [], future = [], cur = null, txt = null, wheelAt = 0;
const imgs = new Map(); // data URL → loaded <img>
const dpr = () => window.devicePixelRatio || 1;

/* ---------- drawing ---------- */
function fit() {
  for (const c of [cv, live]) { c.width = Math.round(innerWidth * dpr()); c.height = Math.round(innerHeight * dpr()); }
  redraw();
}
const fontPx = (size) => Math.round(16 + size * 2.6);
function stroke(c, o) {
  c.save();
  c.lineCap = "round"; c.lineJoin = "round"; c.strokeStyle = c.fillStyle = o.color;
  if (o.t === "pen" || o.t === "marker") {
    c.lineWidth = o.t === "marker" ? Math.max(14, o.size * 3) : o.size;
    if (o.t === "marker") { c.globalAlpha = 0.38; c.lineCap = "square"; }
    const p = o.pts;
    c.beginPath(); c.moveTo(p[0][0], p[0][1]);
    if (p.length === 1) c.lineTo(p[0][0] + 0.1, p[0][1]);
    for (let i = 1; i < p.length - 1; i++) c.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
    if (p.length > 1) c.lineTo(p.at(-1)[0], p.at(-1)[1]);
    c.stroke();
  } else if (o.t === "arrow") {
    const [x1, y1] = o.a, [x2, y2] = o.b, ang = Math.atan2(y2 - y1, x2 - x1), h = Math.max(16, o.size * 4.2), w = Math.PI / 7.5;
    const len = Math.hypot(x2 - x1, y2 - y1);
    c.lineWidth = o.size;
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2 - Math.cos(ang) * Math.min(h * 0.6, len), y2 - Math.sin(ang) * Math.min(h * 0.6, len)); c.stroke();
    c.beginPath(); c.moveTo(x2, y2); c.lineTo(x2 - h * Math.cos(ang - w), y2 - h * Math.sin(ang - w)); c.lineTo(x2 - h * Math.cos(ang + w), y2 - h * Math.sin(ang + w)); c.closePath(); c.fill();
  } else if (o.t === "rect") {
    c.lineWidth = o.size; c.strokeRect(Math.min(o.a[0], o.b[0]), Math.min(o.a[1], o.b[1]), Math.abs(o.b[0] - o.a[0]), Math.abs(o.b[1] - o.a[1]));
  } else if (o.t === "ellipse") {
    c.lineWidth = o.size; c.beginPath(); c.ellipse((o.a[0] + o.b[0]) / 2, (o.a[1] + o.b[1]) / 2, Math.abs(o.b[0] - o.a[0]) / 2, Math.abs(o.b[1] - o.a[1]) / 2, 0, 0, Math.PI * 2); c.stroke();
  } else if (o.t === "text") {
    const fs = fontPx(o.size);
    c.font = `700 ${fs}px "TikTok Sans", "Segoe UI", sans-serif`; c.textBaseline = "top";
    c.lineWidth = Math.max(3, fs / 7); c.strokeStyle = o.color === "#141414" ? "rgba(255,255,255,.85)" : "rgba(0,0,0,.8)";
    o.text.split("\n").forEach((l, i) => { c.strokeText(l, o.x, o.y + i * fs * 1.2); c.fillText(l, o.x, o.y + i * fs * 1.2); });
  } else if (o.t === "img") {
    const el = imgs.get(o.src);
    if (el?.complete) c.drawImage(el, o.x, o.y, o.w, o.h);
  }
  c.restore();
}
function clearCtx(c) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, c.canvas.width, c.canvas.height); c.setTransform(dpr(), 0, 0, dpr(), 0, 0); }
function redraw() { clearCtx(g); for (const o of ops) stroke(g, o); clearCtx(lg); if (cur) stroke(lg, cur); buttons(); }
function commit(next) { past.push(ops); if (past.length > 200) past.shift(); ops = next; future = []; redraw(); }
const undo = () => { if (!past.length) return; future.push(ops); ops = past.pop(); redraw(); };
const redo = () => { if (!future.length) return; past.push(ops); ops = future.pop(); redraw(); };
const clearAll = () => { if (ops.length) commit([]); };

/* ---------- images ---------- */
function loadImg(src) { return new Promise((res) => { if (imgs.get(src)?.complete) return res(imgs.get(src)); const el = new Image(); el.onload = () => res(el); el.onerror = () => res(null); el.src = src; imgs.set(src, el); }); }
async function placeImage(src) {
  const el = await loadImg(src);
  if (!el) return;
  const k = Math.min(1, (innerWidth * 0.5) / el.naturalWidth, (innerHeight * 0.5) / el.naturalHeight);
  const w = Math.round(el.naturalWidth * k), h = Math.round(el.naturalHeight * k);
  commit([...ops, { t: "img", src, x: Math.round((innerWidth - w) / 2), y: Math.round((innerHeight - h) / 2), w, h }]);
  setTool("image");
}
const imgAt = (x, y) => { for (let i = ops.length - 1; i >= 0; i--) { const o = ops[i]; if (o.t === "img" && x >= o.x && x <= o.x + o.w && y >= o.y && y <= o.y + o.h) return i; } return -1; };

/* ---------- text ---------- */
function startText(x, y) {
  endText(true);
  const fs = fontPx(A.size);
  const t = document.createElement("textarea");
  t.className = "txt"; t.rows = 1; t.spellcheck = false;
  Object.assign(t.style, { left: `${x}px`, top: `${y}px`, fontSize: `${fs}px`, color: A.color, width: "60px", height: `${fs * 1.2 + 4}px` });
  t.addEventListener("input", () => { const l = t.value.split("\n"); t.style.height = `${l.length * fs * 1.2 + 4}px`; lg.font = `700 ${fs}px "TikTok Sans", "Segoe UI", sans-serif`; t.style.width = `${Math.max(60, ...l.map((s) => lg.measureText(s).width)) + 16}px`; });
  t.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); endText(true); }
    if (e.key === "Escape") { e.preventDefault(); endText(false); }
  });
  t.addEventListener("blur", () => setTimeout(() => { if (txt?.el === t) endText(true); }, 0));
  document.body.appendChild(t);
  txt = { el: t, x, y, color: A.color, size: A.size };
  setTimeout(() => t.focus(), 0);
}
function endText(keep) {
  if (!txt) return;
  const { el, x, y, color, size } = txt; txt = null;
  const v = el.value.replace(/\s+$/, "");
  el.remove();
  if (keep && v) commit([...ops, { t: "text", x, y: y + 2, text: v, color, size }]);
}

/* ---------- input ---------- */
const pos = (e) => [e.clientX, e.clientY];
function constrain(a, b, t) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  if (t === "arrow") { const ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4), l = Math.hypot(dx, dy); return [a[0] + Math.cos(ang) * l, a[1] + Math.sin(ang) * l]; }
  const m = Math.max(Math.abs(dx), Math.abs(dy)); return [a[0] + Math.sign(dx || 1) * m, a[1] + Math.sign(dy || 1) * m];
}
let move = null;
live.addEventListener("pointerdown", (e) => {
  if (e.button !== 0) return;
  hideToast();
  const p = pos(e);
  if (A.tool === "text") { e.preventDefault(); startText(p[0], p[1] - fontPx(A.size) * 0.6); return; }
  live.setPointerCapture(e.pointerId);
  if (A.tool === "image") { const i = imgAt(...p); if (i >= 0) move = { i, from: p, o: ops[i] }; return; }
  cur = A.tool === "pen" || A.tool === "marker" ? { t: A.tool, pts: [p], color: A.color, size: A.size } : { t: A.tool, a: p, b: p, color: A.color, size: A.size };
  redraw();
});
live.addEventListener("pointermove", (e) => {
  const p = pos(e);
  if (move) { const o = move.o, n = { ...o, x: Math.round(o.x + p[0] - move.from[0]), y: Math.round(o.y + p[1] - move.from[1]) }; const next = ops.slice(); next[move.i] = n; if (!move.started) { past.push(ops); future = []; move.started = true; } ops = next; redraw(); return; }
  if (!cur) return;
  if (cur.pts) { const l = cur.pts.at(-1); if (Math.hypot(p[0] - l[0], p[1] - l[1]) >= 1.5) cur.pts.push(p); }
  else cur.b = e.shiftKey ? constrain(cur.a, p, cur.t) : p;
  clearCtx(lg); stroke(lg, cur);
});
const finish = () => {
  if (move) { move = null; return; }
  if (!cur) return;
  const o = cur; cur = null;
  const tiny = o.pts ? false : Math.hypot(o.b[0] - o.a[0], o.b[1] - o.a[1]) < 3;
  if (!tiny) commit([...ops, o]); else redraw();
};
live.addEventListener("pointerup", finish);
live.addEventListener("pointercancel", finish);
live.addEventListener("wheel", (e) => {
  if (A.tool !== "image") return;
  const i = imgAt(e.clientX, e.clientY); if (i < 0) return;
  e.preventDefault();
  const o = ops[i], k = e.deltaY < 0 ? 1.08 : 1 / 1.08;
  const w = Math.max(24, Math.round(o.w * k)), h = Math.round((o.h * w) / o.w);
  const n = { ...o, w, h, x: Math.round(e.clientX - ((e.clientX - o.x) * w) / o.w), y: Math.round(e.clientY - ((e.clientY - o.y) * h) / o.h) };
  const next = ops.slice(); next[i] = n;
  // A run of wheel ticks is one undo step.
  if (Date.now() - wheelAt > 600) { past.push(ops); future = []; }
  wheelAt = Date.now(); ops = next; redraw();
}, { passive: false });
document.addEventListener("paste", (e) => {
  for (const it of e.clipboardData?.items ?? []) {
    if (!it.type.startsWith("image/")) continue;
    const f = it.getAsFile(), r = new FileReader();
    r.onload = () => placeImage(r.result); r.readAsDataURL(f);
    e.preventDefault(); return;
  }
});
document.addEventListener("keydown", (e) => {
  if (txt) return;
  const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
  if (e.key === "Escape") { e.preventDefault(); return close(); }
  if (mod && k === "z" && !e.shiftKey) { e.preventDefault(); return undo(); }
  if (mod && (k === "y" || (k === "z" && e.shiftKey))) { e.preventDefault(); return redo(); }
  if (mod && k === "s") { e.preventDefault(); return save(); }
  if (!mod && !e.altKey && /^[1-7]$/.test(e.key)) setTool(TOOLS[Number(e.key) - 1][0]);
});

/* ---------- toolbar ---------- */
function setTool(t) { endText(true); A.tool = t; document.body.className = `t-${t}`; sky.call("art:set", { tool: t }); bar(); }
function bar() {
  const yv = (id, ad, ik, t = "", c = "") => `<button class="yv${c}" id="${id}" aria-label="${T(ad)}" title="${T(ad)}${t ? ` (${t})` : ""}">${I(ik, 20)}</button>`;
  $("tools").innerHTML = TOOLS.map(([t, l, ik], i) => `<button class="yv" data-tool="${t}" aria-pressed="${A.tool === t}" aria-label="${T(l)}" title="${T(l)} (${i + 1})">${I(ik, 22)}<i class="k">${i + 1}</i></button>`).join("");
  $("colors").innerHTML = A.colors.map((c, i) => `<button class="rn" data-color="${c}" aria-pressed="${A.color === c}" style="background:${c}" aria-label="${T("Renk")} ${i + 1}" title="${T("Renk")}"></button>`).join("");
  $("sizes").innerHTML = A.sizes.map((s) => `<button class="yv sz" data-size="${s}" aria-pressed="${A.size === s}" aria-label="${T("Boyut")} ${s}" title="${T("Boyut")} ${s}"><i style="width:${Math.min(20, 3 + s * 0.7)}px;height:${Math.min(20, 3 + s * 0.7)}px"></i></button>`).join("");
  $("acts").innerHTML = yv("undo", "Geri al", "arrow-go-back-line", "Ctrl+Z") + yv("redo", "Yinele", "arrow-go-back-line", "Ctrl+Y", " ters") + yv("clear", "Temizle", "delete-bin-line") + yv("save", "PNG olarak kaydet", "download-line", "Ctrl+S") + yv("x", "Kapat", "close-line", "Esc");
  const key = String(A.key).replace("Control", "Ctrl");
  $("hint").textContent = A.tool === "image" ? T("Ctrl+V ile yapıştır ya da düğmeyle seç. Sürükleyince taşınır, tekerlekle büyür") : A.tool === "text" ? T("Tıkla ve yaz. Enter bitirir, Shift+Enter yeni satır") : T("Esc ya da {k} kapatır. Shift ile düz çizgi, kare, daire", { k: key });
  buttons();
}
function buttons() { const u = $("undo"), r = $("redo"); if (u) u.disabled = !past.length; if (r) r.disabled = !future.length; const c = $("clear"); if (c) c.disabled = !ops.length; }
$("bar").addEventListener("click", async (e) => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.tool) { setTool(b.dataset.tool); if (b.dataset.tool === "image") { const src = await sky.call("art:pick-image"); if (src) placeImage(src); } return; }
  if (b.dataset.color) { A.color = b.dataset.color; sky.call("art:set", { color: A.color }); return bar(); }
  if (b.dataset.size) { A.size = Number(b.dataset.size); sky.call("art:set", { size: A.size }); return bar(); }
  if (b.id === "undo") return undo();
  if (b.id === "redo") return redo();
  if (b.id === "clear") return clearAll();
  if (b.id === "save") return save();
  if (b.id === "x") return close();
  if (b.id === "folder") return sky.call("art:folder");
});
$("toast").addEventListener("click", (e) => { if (e.target.closest("#folder")) sky.call("art:folder"); });

let toastT = 0;
function toast(html) { const t = $("toast"); t.innerHTML = html; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(hideToast, 6000); }
function hideToast() { $("toast").hidden = true; }
async function save() {
  endText(true);
  if (!ops.length) return toast(`<span>${T("Çizecek bir şey yok.")}</span>`);
  const r = await sky.call("art:save", cv.toDataURL("image/png"));
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  toast(r?.ok ? `<span>${esc(T("Kaydedildi: {p}", { p: r.path }))}</span><button class="dg" id="folder">${T("Klasörü aç")}</button>` : `<span>${T("Kaydedilemedi.")}</span>`);
}
function close() { endText(false); cur = null; move = null; clearCtx(lg); hideToast(); sky.call("art:close"); }

sky.on("art", (d) => { if (d.alem) alemKur(d.alem); const first = !A.lang; A = { ...A, ...d, tool: first ? d.tool : A.tool }; S.state.lang = d.lang ?? "tr"; document.documentElement.lang = S.state.lang; document.body.className = `t-${A.tool}`; bar(); });
window.addEventListener("resize", fit);
// For tests (SKY_ART_EVAL): draw ops without a mouse.
window.art = { add: (o) => commit([...ops, o]), placeImage, setTool, get ops() { return ops; } };
fit(); bar(); document.fonts?.ready.then(redraw);
