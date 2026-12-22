// Tiny speedrun window: big digits, current act, delta to the personal best's act split.
let V = null, base = 0;
const $ = (s) => document.getElementById(s);
const tr = () => (V?.lang ?? "tr") !== "en";
const fmt = (ms) => { const s = Math.floor(Math.abs(ms) / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return `${h ? `${h}:` : ""}${String(m).padStart(h ? 2 : 1, "0")}:${String(s % 60).padStart(2, "0")}`; };
const sign = (ms) => `${ms < 0 ? "−" : "+"}${fmt(ms)}`;
function tick() {
  const r = V?.run;
  const t = !r ? 0 : r.end || r.pausedAt ? r.elapsed : r.elapsed + (Date.now() - base);
  $("t").textContent = fmt(t);
  $("t").className = `sr${r?.end ? " bit" : r?.pausedAt ? " dur" : ""}`;
  // The line at the bottom: how far the run is, act by act (against the best run's length when there is one).
  const o = !r ? 0 : r.end ? 100 : Math.min(99, V.pb ? (t / V.pb.total) * 100 : ((r.act - 1) / 6) * 100);
  $("ci").style.width = $("cu").style.left = `${o}%`; $("cu").hidden = !r;
  if (!r) { $("act").textContent = "Speedrun"; $("st").textContent = tr() ? "bekliyor" : "waiting"; $("d").textContent = ""; $("pb").textContent = V?.pb ? `PB ${fmt(V.pb.total)}` : ""; return; }
  $("act").textContent = r.end ? r.newPb ? (tr() ? "Yeni rekor" : "New best") : (tr() ? "Ana hikâye bitti" : "Campaign done") : `Act ${r.act}`;
  $("st").textContent = r.pausedAt ? (tr() ? "duraklatıldı" : "paused") : r.cls ?? "";
  // Delta: the last closed act against the PB's same act; while running, the live time against the PB's end of this act.
  const pb = V.pb, done = Object.keys(r.acts).map(Number).sort((a, b) => b - a)[0];
  let d = null, lbl = "";
  if (pb && r.end) { d = t - pb.total; lbl = tr() ? "toplam" : "total"; }
  else if (pb?.acts?.[r.act] != null && t > pb.acts[r.act]) { d = t - pb.acts[r.act]; lbl = `Act ${r.act}`; }
  else if (pb && done && pb.acts?.[done] != null) { d = r.acts[done] - pb.acts[done]; lbl = `Act ${done}`; }
  $("d").innerHTML = d == null ? "" : `<span class="drm ${d <= 0 ? "iyi" : "zayif"}">${I(d <= 0 ? "arrow-down-line" : "arrow-up-line", 14)}<b>${sign(d)}</b></span> ${lbl}`;
  $("pb").textContent = pb ? `PB ${fmt(pb.total)}` : tr() ? "PB yok" : "no PB";
}
sky.on("speedrun", (v) => { V = v; base = Date.now(); alemKur(v.alem ?? { id: "baslangic", renk: "orijinal" }); const r = alemResim(), b = $("bz"); b.hidden = !r; if (r) b.src = `../../${r}`; tick(); });
setInterval(tick, 250);
