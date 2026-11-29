const APP_ROUTES = [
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

/** Ask the service worker to cache the main app shell for offline use. */
export async function precacheAppShell(extraUrls: string[] = []): Promise<void> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

  const urls = [...new Set([...APP_ROUTES, ...extraUrls])];

  try {
    const reg = await navigator.serviceWorker.ready;
    const target = reg.active || navigator.serviceWorker.controller;
    if (target) {
      target.postMessage({ type: "PRECACHE", urls });
    }
  } catch {
    // Ignore — offline cache is best-effort.
  }

  // Also warm the browser HTTP cache / SW via real navigable fetches.
  if (!navigator.onLine) return;
  await Promise.all(
    urls.map((url) =>
      fetch(url, { credentials: "same-origin", cache: "reload" }).catch(
        () => undefined,
      ),
    ),
  );
}
