// Lists every file of the app in sw.js and stamps a build id made from their content, so installed copies update.
// Run after any change, before uploading: node tools/stamp.mjs   (npm test checks that it was run)
import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep, resolve } from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
export const APP = fileURLToPath(new URL("../app/", import.meta.url));
const SKIP = new Set(["sw.js"]);
function walk(dir) { return readdirSync(dir).flatMap(n => { const p = join(dir, n); return statSync(p).isDirectory() ? walk(p) : [p]; }); }
export function appFiles() {
  return walk(APP).map(p => relative(APP, p).split(sep).join("/")).filter(f => !SKIP.has(f) && !f.endsWith(".csv") && !f.endsWith(".md") && !f.split("/").some(x => x.startsWith("."))).sort();
}
export function buildId(files = appFiles()) {
  const h = createHash("sha256");
  for (const f of files) {
    let b = readFileSync(join(APP, f));
    if (f === "js/config.js") b = Buffer.from(b.toString("utf8").replace(/build: "[^"]*"/, 'build: ""'));
    h.update(f + "\n"); h.update(b);
  }
  return h.digest("hex").slice(0, 10);
}
export function precacheList(files = appFiles()) { return ["./"].concat(files); }
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const files = appFiles(), id = buildId(files), list = precacheList(files);
  let sw = readFileSync(join(APP, "sw.js"), "utf8");
  sw = sw.replace(/const BUILD = "[^"]*";/, `const BUILD = "${id}";`).replace(/const FILES = \[[\s\S]*?\];/, "const FILES = " + JSON.stringify(list) + ";");
  writeFileSync(join(APP, "sw.js"), sw);
  const cfg = join(APP, "js", "config.js");
  writeFileSync(cfg, readFileSync(cfg, "utf8").replace(/build: "[^"]*"/, `build: "${id}"`));
  console.log(`sw.js: ${list.length} files, build ${id}`);
}
