/*
 * MONTIS service worker.
 *
 * Что изменилось (v5):
 *  - больше НЕ скачивает в фоне видео (9,6 + 1,8 МБ) и PNG-оригиналы (~15 МБ):
 *    раньше это происходило у каждого посетителя, включая мобильный интернет;
 *  - видео не перехватывается вообще (Range-запросы обслуживает браузер);
 *  - картинки и хэшированные файлы сборки (/assets/) отдаются из кэша
 *    мгновенно, а картинки при этом обновляются в фоне (stale-while-revalidate);
 *  - HTML и /api/ не кэшируются — контент из админки виден сразу.
 */
const VERSION = "v5";
const ASSET_CACHE = `montis-assets-${VERSION}`;
const IMAGE_CACHE = `montis-images-${VERSION}`;
const MAX_IMAGES = 80;

const CRITICAL_ASSETS = ["/media/logo-montis.png", "/media/logo-montis-icon.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(IMAGE_CACHE)
      .then((cache) => cache.addAll(CRITICAL_ASSETS))
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== ASSET_CACHE && key !== IMAGE_CACHE).map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

const trimCache = async (cacheName, maxEntries) => {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  for (const key of keys.slice(0, Math.max(0, keys.length - maxEntries))) {
    await cache.delete(key);
  }
};

const cacheFirst = async (request, cacheName) => {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok && response.status === 200) {
    void cache.put(request, response.clone()).then(() => trimCache(cacheName, 40));
  }
  return response;
};

const staleWhileRevalidate = async (request, cacheName) => {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request, { ignoreVary: true });
  const network = fetch(request)
    .then((response) => {
      if (response.ok && response.status === 200) {
        void cache.put(request, response.clone()).then(() => trimCache(cacheName, MAX_IMAGES));
      }
      return response;
    })
    .catch(() => cached);
  return cached ?? network;
};

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/admin")) return;

  // Видео и аудио — без перехвата (частичные Range-ответы нельзя класть в Cache API).
  if (request.headers.has("range") || /\.(mp4|webm|mov|mp3|wav|ogg)$/i.test(url.pathname)) return;

  if (url.pathname.startsWith("/assets/")) {
    event.respondWith(cacheFirst(request, ASSET_CACHE));
    return;
  }

  if (request.destination === "image" || /\.(png|jpe?g|webp|avif|gif|svg)$/i.test(url.pathname)) {
    event.respondWith(staleWhileRevalidate(request, IMAGE_CACHE));
  }
});
