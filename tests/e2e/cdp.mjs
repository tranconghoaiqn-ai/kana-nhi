// Minimal Chrome DevTools Protocol client (no npm packages): launch Chrome or Edge headless and drive one page.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CANDIDATES = [process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"];
export function findBrowser() { return CANDIDATES.find(p => p && existsSync(p)) || null; }

export async function launch() {
  const exe = findBrowser(); if (!exe) throw new Error("Không tìm thấy Chrome hoặc Edge. Đặt biến CHROME_PATH.");
  const dir = mkdtempSync(join(tmpdir(), "conhi-e2e-"));
  const proc = spawn(exe, ["--headless=new", "--no-sandbox", "--no-first-run", "--disable-gpu", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
    "--remote-debugging-port=0", "--user-data-dir=" + dir, "--autoplay-policy=no-user-gesture-required", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const wsUrl = await new Promise((res, rej) => {
    let buf = ""; const t = setTimeout(() => rej(new Error("Chrome did not start")), 20000);
    proc.stderr.on("data", d => { buf += d; const m = buf.match(/DevTools listening on (ws:\/\/\S+)/); if (m) { clearTimeout(t); res(m[1]); } });
  });
  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0; const pending = new Map(), listeners = [];
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); }
    else listeners.forEach(f => f(m));
  };
  const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
  const page = {
    send: (m, p) => send(m, p, sessionId),
    on: f => listeners.push(m => { if (m.sessionId === sessionId) f(m); }),
    async eval(expr) {
      const r = await page.send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error("eval failed: " + (r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text));
      return r.result.value;
    },
    async size(w, h, mobile) { await page.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: !!mobile }); },
    async shot() { const r = await page.send("Page.captureScreenshot", { format: "png" }); return Buffer.from(r.data, "base64"); },
    async goto(url) { const done = new Promise(r => page.on(m => { if (m.method === "Page.loadEventFired") r(); })); await page.send("Page.navigate", { url }); await done; }
  };
  await page.send("Page.enable"); await page.send("Runtime.enable");
  return { page, async close() { try { await send("Browser.close"); } catch (e) {} ws.close(); proc.kill(); setTimeout(() => { try { rmSync(dir, { recursive: true, force: true }); } catch (e) {} }, 500); } };
}
