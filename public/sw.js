/* LagerQR service worker — enables offline shell after first online visit. */
const CACHE = "lagerqr-app-v7";
const PRECACHE = [
  "/",
  "/regaly",
  "/bestand",
  "/skan",
  "/suchen",
  "/login",
  "/offline.html",
  "/manifest.webmanifest",
  "/icon-192.png",
  "/icon-512.png",
  "/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        Promise.all(
          PRECACHE.map((url) =>
            cache.add(url).catch(() => undefined),
          ),
        ),
      )
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || data.type !== "PRECACHE") return;
  const urls = Array.isArray(data.urls) ? data.urls : PRECACHE;
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.all(urls.map((url) => cache.add(url).catch(() => undefined))),
    ),
  );
});

function isSameOrigin(url) {
  return url.origin === self.location.origin;
}

function isDocumentRequest(request) {
  return (
    request.mode === "navigate" ||
    request.destination === "document" ||
    (request.headers.get("accept") || "").includes("text/html")
  );
}

function isStaticAsset(url) {
  return (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icon-") ||
    url.pathname === "/manifest.webmanifest" ||
    url.pathname === "/offline.html" ||
    url.pathname === "/apple-touch-icon.png"
  );
}

function isRscRequest(request, url) {
  return (
    url.searchParams.has("_rsc") ||
    request.headers.get("rsc") === "1" ||
    request.headers.get("next-router-prefetch") === "1"
  );
}

async function matchCached(cache, request) {
  const exact = await cache.match(request);
  if (exact) return exact;
  // Navigations often differ by search/RSC params — fall back to pathname.
  try {
    const url = new URL(request.url);
    const byPath = await cache.match(url.pathname);
    if (byPath) return byPath;
  } catch {
    // ignore
  }
  return cache.match(request, { ignoreSearch: true });
}

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response && response.ok) {
      void cache.put(request, response.clone());
      // Also store clean pathname for offline navigations.
      try {
        const url = new URL(request.url);
        if (isDocumentRequest(request) && url.origin === self.location.origin) {
          void cache.put(url.pathname, response.clone());
        }
      } catch {
        // ignore
      }
    }
    return response;
  } catch {
    const cached = await matchCached(cache, request);
    if (cached) return cached;
    if (isDocumentRequest(request)) {
      return (
        (await cache.match("/offline.html")) ||
        new Response("Offline", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        })
      );
    }
    return new Response("Offline", { status: 503 });
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (response && response.ok) {
      void cache.put(request, response.clone());
    }
    return response;
  } catch {
    return new Response("Offline", { status: 503 });
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (!isSameOrigin(url)) return;
  if (url.pathname === "/sw.js") return;

  // API: network only (inventory writes go through IndexedDB outbox when offline).
  if (url.pathname.startsWith("/api/")) {
    event.respondWith(
      fetch(request).catch(
        () =>
          new Response(JSON.stringify({ error: "offline" }), {
            status: 503,
            headers: { "Content-Type": "application/json" },
          }),
      ),
    );
    return;
  }

  if (isStaticAsset(url)) {
    event.respondWith(cacheFirst(request));
    return;
  }

  if (isDocumentRequest(request) || isRscRequest(request, url)) {
    event.respondWith(networkFirst(request));
    return;
  }

  // Other same-origin GETs (fonts, etc.): stale-while-revalidate style.
  event.respondWith(networkFirst(request));
});
