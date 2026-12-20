const CACHE_NAME = "mist-island-atlas-shell-v61";
const APP_FILES = [
  "./",
  "./index.html",
  "./audio-manager.js",
  "./partner-voice-lines.js",
  "./manifest.webmanifest",
];
const OPTIONAL_FILES = [
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/apple-touch-icon.png",
];
const appURL = (path) => new URL(path, self.registration.scope).href;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(async (cache) => {
        await cache.addAll(APP_FILES.map(appURL));
        await Promise.allSettled(OPTIONAL_FILES.map((path) => cache.add(appURL(path))));
      })
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith("mist-island-atlas-shell-") && key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response.ok && response.type === "basic") cache.put(request, response.clone());
      return response;
    } catch (error) {
      if (request.mode === "navigate") {
        const app = await cache.match(appURL("index.html"));
        if (app) return app;
      }
      throw error;
    }
  })());
});
