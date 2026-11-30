/* LagerQR service worker — cache pages + Next CSS/JS for full offline UI. */
const CACHE = "lagerqr-app-v9";
const PRECACHE = [
  "/",
  "/regaly",
  "/bestand",
  "/skan",
  "/suchen",
  "/etikett",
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
        Promise.all(PRECACHE.map((url) => cache.add(url).catch(() => undefined))),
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
  event.waitUntil(precacheUrls(urls));
});

async function precacheUrls(urls) {
  const cache = await caches.open(CACHE);
  await Promise.all(
    [...new Set(urls)].map(async (url) => {
      try {
        const request = new Request(url, { credentials: "same-origin" });
        const response = await fetch(request);
        if (response && response.ok) {
          await cache.put(request, response.clone());
          const parsed = new URL(request.url, self.location.origin);
          if (!parsed.pathname.startsWith("/_next/")) {
            await cache.put(parsed.pathname, response.clone());
          }
        }
      } catch {
        // ignore
      }
    }),
  );
}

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

function isNextAsset(url) {
  return url.pathname.startsWith("/_next/");
}

function isStaticShell(url) {
  return (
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
    request.headers.get("next-router-prefetch") === "1" ||
    request.headers.get("next-router-state-tree") != null
  );
}

async function matchCached(cache, request) {
  const exact = await cache.match(request);
  if (exact) return exact;
  try {
    const url = new URL(request.url);
    const byPath = await cache.match(url.pathname + url.search);
    if (byPath) return byPath;
    const byPathname = await cache.match(url.pathname);
    if (byPathname) return byPathname;
  } catch {
    // ignore
  }
  return cache.match(request, { ignoreSearch: true });
}

async function putInCache(cache, request, response) {
  if (!response || !response.ok) return;
  await cache.put(request, response.clone());
  try {
    const url = new URL(request.url);
    if (isDocumentRequest(request) && !url.pathname.startsWith("/_next/")) {
      await cache.put(url.pathname, response.clone());
    }
  } catch {
    // ignore
  }
}

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    void putInCache(cache, request, response);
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
  const cached = await matchCached(cache, request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    void putInCache(cache, request, response);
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

  // CSS/JS/fonts from Next MUST be cached or offline UI is bare text.
  if (isNextAsset(url) || isStaticShell(url)) {
    event.respondWith(cacheFirst(request));
    return;
  }

  if (isDocumentRequest(request) || isRscRequest(request, url)) {
    event.respondWith(networkFirst(request));
    return;
  }

  event.respondWith(networkFirst(request));
});
