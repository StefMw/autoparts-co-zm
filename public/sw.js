// Autoparts.co.zm service worker.
// Strategy: only immutable, content-hashed assets are cached (cache-first).
// Filenames change whenever content changes, so a cached entry can never go
// stale within a deploy; after a deploy, new filenames are fetched fresh.
// HTML, API and everything else always go to the network, so users never run
// a stale app version against a new backend.
//
// NOTE: the SW is only registered in production builds (see src/app/layout.tsx).
// In dev it is unregistered and its caches purged, otherwise cached chunks
// break HMR and cause ChunkLoadError / missing-CSS failures after rebuilds.
const CACHE = "apzm-static-v5";
const MAX_ENTRIES = 250;

self.addEventListener("install", (event) => {
  // Precache the offline fallback so navigations never hit a browser error.
  event.waitUntil(
    (async () => {
      try {
        const cache = await caches.open(CACHE);
        await cache.addAll(["/offline"]);
      } catch {
        /* the offline page will be cached on first visit instead */
      }
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function trimCache() {
  const cache = await caches.open(CACHE);
  const keys = await cache.keys();
  if (keys.length <= MAX_ENTRIES) return;
  // keys() is in insertion order; drop the oldest entries first.
  await Promise.all(keys.slice(0, keys.length - MAX_ENTRIES).map((k) => cache.delete(k)));
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/sw.js")) return;

  // Only cache immutable, content-hashed static assets.
  const isStatic =
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname.startsWith("/splash/") ||
    url.pathname.startsWith("/demo/");
  // Offline fallback for navigations (spec Part 19): when the network is
  // unreachable, serve the static offline page instead of a browser error.
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          return await fetch(request);
        } catch {
          const cache = await caches.open(CACHE);
          return (await cache.match("/offline")) || new Response("Offline", { status: 503, headers: { "Content-Type": "text/plain" } });
        }
      })()
    );
    return;
  }

  if (!isStatic) return; // API + everything else: network only

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(request);
      if (cached) return cached;

      try {
        const res = await fetch(request);
        if (res.ok) {
          await cache.put(request, res.clone());
          trimCache();
        } else if (res.status === 404) {
          // Asset no longer exists (old deploy hash): make sure no stale
          // entry is ever served for it again.
          await cache.delete(request);
        }
        return res;
      } catch {
        // Network unreachable: fall back to whatever we have (or a network error).
        const fallback = await cache.match(request);
        if (fallback) return fallback;
        throw new Error("network-unreachable");
      }
    })()
  );
});
