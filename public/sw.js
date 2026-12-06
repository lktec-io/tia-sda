/* TIA SDA Church — service worker (app shell + offline fallback).
 *
 * Deliberately conservative so the live portal never shows stale data:
 *  - Only same-origin GET requests are handled. Firebase (Auth/Firestore), Cloudinary,
 *    Google Fonts and every other cross-origin request go straight to the network.
 *  - Page navigations: network first; when offline, the cached app shell is served.
 *  - /assets/* (content-hashed by Vite, immutable): cache first.
 *  - Logo + manifest: stale-while-revalidate.
 * Bump CACHE_VERSION to discard old caches after a breaking change.
 */
const CACHE_VERSION = 'v1';
const SHELL_CACHE = `tucasa-shell-${CACHE_VERSION}`;
const ASSET_CACHE = `tucasa-assets-${CACHE_VERSION}`;
const SHELL_URL = '/index.html';
const PRECACHE = [SHELL_URL, '/logo.png', '/manifest.webmanifest'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  const keep = new Set([SHELL_CACHE, ASSET_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => !keep.has(key)).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

const putInCache = async (cacheName, request, response) => {
  if (response && response.ok && response.type === 'basic') {
    const cache = await caches.open(cacheName);
    await cache.put(request, response.clone());
  }
  return response;
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // Firebase, Cloudinary, fonts: network only

  // Single-page app navigations
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => putInCache(SHELL_CACHE, SHELL_URL, response))
        .catch(async () => (await caches.match(SHELL_URL)) || Response.error())
    );
    return;
  }

  // Hashed build output never changes for a given URL
  if (url.pathname.startsWith('/assets/') && /\.(js|css|woff2?)$/.test(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => cached || fetch(request).then((res) => putInCache(ASSET_CACHE, request, res)))
    );
    return;
  }

  if (PRECACHE.includes(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const network = fetch(request)
          .then((res) => putInCache(SHELL_CACHE, request, res))
          .catch(() => cached);
        return cached || network;
      })
    );
  }
});
