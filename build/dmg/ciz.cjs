// npx electron build/dmg/ciz.cjs → build/dmg/arka.tiff (1x and 2x in one file, what Finder shows on every screen)
const { app, BrowserWindow } = require("electron"), { execFileSync } = require("node:child_process"), fs = require("node:fs"), path = require("node:path"), D = __dirname;
app.whenReady().then(async () => {
  const w = new BrowserWindow({ width: 1440, height: 960, show: false, frame: false, webPreferences: { offscreen: true, zoomFactor: 2 } });
  await w.loadFile(path.join(D, "pencere.html")); await w.webContents.executeJavaScript("document.fonts.ready.then(()=>1)"); await new Promise((r) => setTimeout(r, 900));
  const img = await w.webContents.capturePage(), two = path.join(D, "arka@2x.png"), one = path.join(D, "arka.png");
  fs.writeFileSync(two, img.toPNG()); execFileSync("/usr/bin/sips", ["-z", "480", "720", two, "--out", one]);
  execFileSync("/usr/bin/tiffutil", ["-cathidpicheck", one, two, "-out", path.join(D, "arka.tiff")]); app.exit(0);
});
