/* Service worker: keeps the whole app on the device so it opens and works without a network.
   tools/stamp.mjs rewrites BUILD and FILES; do not edit them by hand. */
const BUILD = "6e69d0924f";
const FILES = ["./","css/app.css","css/ui-kit.css","fonts/baloo2-latin-ext.woff2","fonts/baloo2-latin.woff2","fonts/baloo2-vietnamese.woff2","fonts/fonts.css","icons/apple-touch-icon.png","icons/favicon-32.png","icons/icon-192.png","icons/icon-512.png","icons/icon-maskable-512.png","index.html","js/config.js","js/core/coach.js","js/core/kana.js","js/core/mnemo.js","js/core/path.js","js/core/progress.js","js/core/quiz.js","js/core/stroke.js","js/core/strokes-data.js","js/game/assistant.js","js/game/bridge.js","js/game/cu.js","js/game/helpers.js","js/game/learn.js","js/game/onboard.js","js/game/pad.js","js/game/pwa.js","js/game/quiz.js","js/game/report.js","js/game/screens.js","js/game/session.js","js/game/start.js","js/game/storage.js","js/game/voice.js","manifest.webmanifest"];
const SHELL = "kana-shell-" + BUILD;

self.addEventListener("install", e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("kana-shell-") && k !== SHELL).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("message", e => { if (e.data === "skipWaiting") self.skipWaiting(); });
self.addEventListener("fetch", e => {
  const req = e.request; if (req.method !== "GET") return;
  const url = new URL(req.url); if (url.origin !== location.origin) return;
  /* every app file: the copy installed with this version */
  e.respondWith(caches.match(req, { ignoreSearch: req.mode === "navigate" }).then(hit => hit || (req.mode === "navigate" ? caches.match("./index.html") : null)).then(hit => hit || fetch(req)));
});
