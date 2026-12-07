// Tiny static server for trying the app locally: node tools/serve.mjs [port]  ->  http://localhost:8080
// (Service workers and installing need http://localhost or https, not a file:// path.)
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { join, extname, normalize } from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = fileURLToPath(new URL("../app/", import.meta.url));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".webmanifest": "application/manifest+json",
  ".png": "image/png", ".woff2": "font/woff2", ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".ogg": "audio/ogg", ".wav": "audio/wav", ".webm": "audio/webm" };
export function serve(port = 8080) {
  const srv = createServer(async (req, res) => {
    try {
      let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
      if (p.endsWith("/")) p += "index.html";
      const file = normalize(join(ROOT, p));
      if (!file.startsWith(normalize(ROOT))) { res.writeHead(403).end(); return; }
      const st = await stat(file); if (!st.isFile()) throw new Error("not a file");
      res.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream", "cache-control": "no-cache" });
      res.end(await readFile(file));
    } catch (e) { res.writeHead(404).end("not found"); }
  });
  return new Promise(r => srv.listen(port, () => r(srv)));
}
if (process.argv[1] && fileURLToPath(import.meta.url) === (await import("node:path")).resolve(process.argv[1])) {
  const port = Number(process.argv[2]) || 8080;
  await serve(port); console.log("Kana Nhí: http://localhost:" + port);
}
