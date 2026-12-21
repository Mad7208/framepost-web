const CACHE_NAME = "framepost-v21";
const APP_SHELL = [
  "./",
  "./?app=framepost-v21",
  "index.html",
  "styles.css?v=21",
  "app.js?v=21",
  "layout-studio.js?v=19",
  "frames.js?v=19",
  "filters.js?v=19",
  "cutout.js?v=19",
  "vendor/mediabunny-1.66.5.mjs",
  "vendor/gifenc-1.0.3.mjs",
  "vendor/omggif-1.0.10.mjs",
  "manifest.webmanifest",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/apple-touch-icon.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith("framepost-v") && key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response?.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => caches.match(event.request).then((cached) => cached || caches.match("./")))
    );
    return;
  }

  // Download the on-device cutout engine only on first use.
  if (new URL(event.request.url).pathname.includes("/vendor/mediapipe/")) {
    event.respondWith(caches.open(CACHE_NAME).then(async cache => {
      const cached = await cache.match(event.request);
      if (cached) return cached;
      const response = await fetch(event.request);
      if (response.ok) await cache.put(event.request,response.clone()).catch(()=>{});
      return response;
    }));
    return;
  }
  event.respondWith(
    caches.match(event.request).then((cached) => {
      const network = fetch(event.request).then((response) => {
        if (response?.status === 200 && response.type !== "opaque") {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      }).catch(() => null);
      return cached || network.then((response) => response || new Response("Offline", { status: 503 }));
    })
  );
});
