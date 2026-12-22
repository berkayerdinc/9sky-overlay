# Feature modules

Each folder here is one feature, loaded automatically:

- `view.js` (required, renderer, classic script): registers its tab
  `FEATURES["<tab>"] = { nav: { icon, label, title }, view() { return html }, onOpen() {}, onClick(el, e) { return true if handled }, noBuild: true }`.
  Globals from `ui.js` / `i18n.js` / `currency.js`: `S` (snapshot, `S.state.lang`), `T(tr, params)` + `EN` (add your English:
  `Object.assign(EN, { "Türkçe": "English" })`), `esc`, `$`, `sky.call(channel, ...args)`, `sky.on(channel, fn)`, `render()`,
  `flash(msg)`, `go(tab)`, `curIco(currency, size)`, `curText(text)`. Reuse the panel's CSS classes (`box`, `hl`, `row`, `note`,
  `btn`, `btn pri`, `chip`, `badge`, `lst`, `steps`, `c-good`/`c-bad`/`c-warn`/`c-info`).
- `view.css` (optional): styles for the feature, prefixed with the feature's own class.
- `main.mjs` (optional, main process ESM): `export function register(ctx)`; `ctx` has `ipcMain`, `state`, `save()`,
  `send(channel, data)`, `flash(msg)`, `L(tr, en)`, `lang()`, `onLog(fn(event, live))`, `artOf(name)`, `net`, `fs`, `path`,
  `ROOT`, `SITE`, `USER()`, `load(path, default)`, `globalShortcut`, `BrowserWindow`, `screen`, `mainWindow()`, `mod`
  (`mod.trade` has the trade/poe.ninja helpers). Name IPC channels `<feature>:<action>`.
- Data the feature needs goes in `data/` of the feature folder (bundled), or is fetched from ninthskygames.com.
