// All offline checks, a few seconds, no game and no trade searches: `npm test`. scripts/release.mjs runs
// this first and refuses to publish when anything fails.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const files = [
  ...fs.readdirSync(path.join(ROOT, "test")).filter((f) => f.endsWith(".test.mjs")).map((f) => `test/${f}`),
  ...fs.readdirSync(path.join(ROOT, "src/features")).map((d) => `src/features/${d}/test.mjs`).filter((f) => fs.existsSync(path.join(ROOT, f))),
];
let failed = [];
for (const f of files) {
  const t = Date.now(), r = spawnSync(process.execPath, [f], { cwd: ROOT, encoding: "utf8" });
  const ok = r.status === 0;
  if (!ok) failed.push(f);
  const tail = (r.stdout + r.stderr).trim().split("\n");
  console.log(`${ok ? "ok  " : "FAIL"} ${f} (${Date.now() - t} ms)${ok ? "" : "\n" + tail.slice(-40).join("\n")}`);
}
console.log(failed.length ? `\n${failed.length} of ${files.length} failed` : `\nall ${files.length} passed`);
process.exit(failed.length ? 1 : 0);
