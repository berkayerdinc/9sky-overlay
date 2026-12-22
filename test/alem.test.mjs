// Every class with an ascendancy, and every ascendancy of the game data, has its colours and pictures in the three
// tones; a build made from a PoB of each ascendancy resolves to them.
import assert from "node:assert"; import fs from "node:fs"; import { createRequire } from "node:module"; import path from "node:path";
const R = path.join(path.dirname(new URL(import.meta.url).pathname), ".."), key = (x) => String(x ?? "").toLowerCase().trim().replace(/ /g, "-");
globalThis.window = {}; createRequire(import.meta.url)(path.join(R, "src/alem/alemler.js"));
const T = JSON.parse(fs.readFileSync(path.join(R, "data/tree.json"), "utf8")), { makeBuild } = await import(path.join(R, "src/importer.mjs"));
const bak = (n) => { const id = key(n); assert(window.ALEMLER[id]?.r.isik, `no colours: ${n}`); for (const d of ["", "o/", "m/"]) for (const s of ["", "-k"]) assert(fs.existsSync(path.join(R, `src/alem/alem/${d}${id}${s}.webp`)), `no picture: ${d}${id}${s}`); };
let n = 0;
for (const c of T.classes.filter((x) => x.ascendancies.length)) {
  bak(c.name);
  for (const a of c.ascendancies) { const o = makeBuild({ id: "t", name: "t", source: "t", link: "", className: c.name, ascendancyId: a.id, stages: [{ name: "x", level: 90, ascendClassId: 0, gems: [], slots: [], nodes: [], notes: "" }] }), b = o.build ?? o; assert.equal(b.ascendancy, a.name); bak(b.ascendancy); n++; }
}
console.log(`${n} ascendancies`);
