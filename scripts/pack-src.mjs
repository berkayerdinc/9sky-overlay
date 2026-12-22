// The app's source as it ships: .pack/src, built from src/ before every installer (npm run dist:win).
// Comments and long names go, tests stay out. Each file keeps its name, so main.js loads them as in development.
import { transformSync } from "esbuild";
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

rmSync(".pack", { recursive: true, force: true });
let n = 0, before = 0, after = 0;
const walk = (dir) => {
  for (const f of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, f.name), out = join(".pack", p);
    if (f.isDirectory()) { walk(p); continue; }
    if (/^test\.mjs$|\.test\.mjs$|^README|\.md$|^\.DS_Store$|^build-data\./.test(f.name)) continue;
    mkdirSync(dirname(out), { recursive: true });
    if (/\.(js|mjs|css)$/.test(f.name)) {
      const code = readFileSync(p, "utf8");
      const r = transformSync(code, { loader: f.name.endsWith(".css") ? "css" : "js", minify: true, legalComments: "none", target: "esnext", charset: "utf8" }).code;
      writeFileSync(out, r); n++; before += code.length; after += r.length;
    } else if (f.name.endsWith(".html")) writeFileSync(out, readFileSync(p, "utf8").replace(/<!--(?!\[)[\s\S]*?-->/g, ""));
    else cpSync(p, out);
  }
};
walk("src");
console.log(`.pack/src: ${n} files, ${Math.round(before / 1024)} KB → ${Math.round(after / 1024)} KB`);
