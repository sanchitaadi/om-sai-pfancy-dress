// Om Sai Fancy Dress — Security-First Service Worker (v2)
// Caches ONLY static public images/icons & the branded /offline fallback.
// NEVER caches /api/**, /admin/**, /login, /track/**, or /_next/static/** JS bundles
// (letting Next.js / browser HTTP caching handle immutable build chunks safely).

const CACHE_NAME = "osfd-static-v2";
const PRECACHE_URLS = [
  "/offline",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

function isCacheablePublicMedia(pathname) {
  return (
    pathname.startsWith("/icons/") || pathname.startsWith("/costumes/")
  );
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never intercept API calls, Next.js build chunks, or private endpoints
  if (
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/_next/")
  ) {
    return;
  }

  // Navigation requests: always try live network first; show /offline if offline
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const cachedOffline = await caches.match("/offline");
        return (
          cachedOffline ||
          new Response(
            "You are offline. Please reconnect to access Om Sai Fancy Dress.",
            { status: 503, headers: { "Content-Type": "text/plain" } }
          )
        );
      })
    );
    return;
  }

  // Stale-while-revalidate ONLY for static icons & costume illustrations
  if (isCacheablePublicMedia(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetch(request)
          .then((res) => {
            if (res && res.status === 200 && res.type === "basic") {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return res;
          })
          .catch(() => cached || Response.error());
        return cached || networkFetch;
      })
    );
  }
});
