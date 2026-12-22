const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("sky", {
  on: (ch, fn) => ipcRenderer.on(ch, (_e, d) => fn(d)),
  call: (ch, ...a) => ipcRenderer.invoke(ch, ...a),
});
