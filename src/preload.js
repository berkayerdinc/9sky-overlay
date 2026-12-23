const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("sky", {
  on: (ch, fn) => ipcRenderer.on(ch, (_e, d) => fn(d)),
  call: (ch, ...a) => ipcRenderer.invoke(ch, ...a),
});

// On a Mac the pages show the keys that work there: "Ctrl+Alt+H" → "Ctrl+Shift+H" (mac.js registers that one), and a key
// drawn on its own ("Alt") too. Copying an item stays Ctrl+C: the Mac game uses Control as well.
if (process.platform === "darwin") {
  const to = (s) => (/^\s*Alt\s*$/.test(s) ? s.replace("Alt", "Shift") : s.replace(/\b(Ctrl|Control)( ?\+ ?)Alt(?= ?\+)/g, "$1$2Shift"));
  const fix = (n) => {
    if (n.nodeType === 3) { const t = to(n.data); if (t !== n.data) n.data = t; return; }
    if (n.nodeType !== 1 || /^(SCRIPT|STYLE|TEXTAREA)$/.test(n.tagName)) return;
    for (const a of ["title", "aria-label", "placeholder", "data-tip"]) { const v = n.getAttribute(a); if (v && to(v) !== v) n.setAttribute(a, to(v)); }
    n.childNodes.forEach(fix);
  };
  window.addEventListener("DOMContentLoaded", () => {
    fix(document.body);
    new MutationObserver((l) => { for (const m of l) { if (m.type === "characterData") fix(m.target); else m.addedNodes.forEach(fix); } }).observe(document.body, { subtree: true, childList: true, characterData: true });
  });
}
