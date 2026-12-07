"use strict";
/* Installable app: offline cache through sw.js, install button, and updates that apply on the home screen. */
const Pwa = (() => {
  let deferred = null, waiting = null;
  const standalone = () => matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches || navigator.standalone === true;
  function note() {
    $("installBtn").hidden = !deferred;
    $("installNote").textContent = standalone() ? "Đang chạy như ứng dụng, dùng được khi không có mạng." : deferred ? "Có thể cài thành ứng dụng." : "Cài: menu trình duyệt → Thêm vào màn hình chính.";
    $("appVersion").textContent = "Phiên bản " + APP.version + " (" + APP.build + ")";
  }
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e; note(); });
  window.addEventListener("appinstalled", () => { deferred = null; note(); });
  $("installBtn").onclick = async () => { if (!deferred) return; deferred.prompt(); try { await deferred.userChoice; } catch (e) {} deferred = null; note(); };
  const idle = () => (!on("learn") && !on("quiz")) || document.visibilityState === "hidden";
  function apply() { if (waiting && idle()) waiting.postMessage("skipWaiting"); }
  function offer(w) { waiting = w; $("updateBtn").hidden = false; apply(); }
  document.addEventListener("visibilitychange", apply);
  new MutationObserver(apply).observe($("learn"), { attributes: true, attributeFilter: ["class"] });
  $("updateBtn").onclick = () => { if (waiting) waiting.postMessage("skipWaiting"); else location.reload(); };
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    let reloading = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (!reloading && waiting) { reloading = true; location.reload(); } });
    navigator.serviceWorker.register("sw.js").then(reg => {
      if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
      reg.addEventListener("updatefound", () => { const w = reg.installing; if (w) w.addEventListener("statechange", () => { if (w.state === "installed" && navigator.serviceWorker.controller) offer(w); }); });
      document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") reg.update().catch(() => {}); });
    }).catch(() => {});
  }
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persisted().then(p => p || navigator.storage.persist()).catch(() => {}); } catch (e) {}
  /* keep the screen on while writing */
  let lock = null;
  async function wake() {
    const want = on("learn") && document.visibilityState === "visible";
    try { if (want && !lock && navigator.wakeLock) { lock = await navigator.wakeLock.request("screen"); lock.addEventListener("release", () => { lock = null; }); } else if (!want && lock) { await lock.release(); lock = null; } } catch (e) { lock = null; }
  }
  document.addEventListener("visibilitychange", wake);
  new MutationObserver(wake).observe($("learn"), { attributes: true, attributeFilter: ["class"] });
  return { note, standalone };
})();
