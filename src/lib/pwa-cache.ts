const APP_ROUTES = [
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

function sameOrigin(url: string): boolean {
  try {
    return new URL(url, window.location.href).origin === window.location.origin;
  } catch {
    return false;
  }
}

function normalizeUrl(url: string): string | null {
  try {
    const parsed = new URL(url, window.location.href);
    if (parsed.origin !== window.location.origin) return null;
    // Drop RSC/query noise for document shells; keep full URL for hashed assets.
    if (parsed.pathname.startsWith("/_next/")) {
      return parsed.pathname + parsed.search;
    }
    return parsed.pathname;
  } catch {
    return null;
  }
}

/** Collect JS/CSS/font URLs already used by the current page. */
export function collectPageAssetUrls(): string[] {
  if (typeof document === "undefined") return [];

  const found = new Set<string>();

  const add = (raw: string | null | undefined) => {
    if (!raw) return;
    const normalized = normalizeUrl(raw);
    if (normalized) found.add(normalized);
  };

  document
    .querySelectorAll("script[src], link[href], img[src], source[src]")
    .forEach((el) => {
      add(el.getAttribute("src"));
      add(el.getAttribute("href"));
    });

  try {
    for (const entry of performance.getEntriesByType("resource")) {
      add(entry.name);
    }
  } catch {
    // ignore
  }

  // Next often inlines chunk paths as absolute or relative "/_next/static/..."
  try {
    const html = document.documentElement.innerHTML;
    const re = /\/_next\/[a-zA-Z0-9._\-\/]+/g;
    for (const match of html.match(re) ?? []) {
      add(match);
    }
  } catch {
    // ignore
  }

  return [...found];
}

async function extractAssetsFromHtml(html: string): Promise<string[]> {
  const found = new Set<string>();
  const re =
    /(?:src|href)=["']([^"']+)["']|(\/_next\/[a-zA-Z0-9._\-\/]+)/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html))) {
    const raw = match[1] || match[2];
    if (!raw || !sameOrigin(raw)) continue;
    if (
      raw.includes("/_next/") ||
      raw.startsWith("/icon") ||
      raw.endsWith(".webmanifest")
    ) {
      const normalized = normalizeUrl(raw);
      if (normalized) found.add(normalized);
    }
  }
  return [...found];
}

async function warmUrls(urls: string[]): Promise<void> {
  const unique = [...new Set(urls.filter(Boolean))];
  if (unique.length === 0) return;

  try {
    const reg = await navigator.serviceWorker.ready;
    const target = reg.active || navigator.serviceWorker.controller;
    if (target) {
      target.postMessage({ type: "PRECACHE", urls: unique });
    }
  } catch {
    // ignore
  }

  // Fetch through the SW so cache-first / network-first handlers store them.
  await Promise.all(
    unique.map((url) =>
      fetch(url, { credentials: "same-origin", cache: "reload" }).catch(
        () => undefined,
      ),
    ),
  );
}

/**
 * Cache app routes + all Next assets seen on this device so offline shows
 * the real UI (CSS/JS), not bare text.
 */
export async function precacheAppShell(extraUrls: string[] = []): Promise<void> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  if (!navigator.onLine) {
    // Still remind SW about routes already known locally.
    await warmUrls([...APP_ROUTES, ...extraUrls, ...collectPageAssetUrls()]);
    return;
  }

  const pageAssets = collectPageAssetUrls();
  const routeHtmlAssets: string[] = [];

  await Promise.all(
    APP_ROUTES.map(async (route) => {
      try {
        const res = await fetch(route, {
          credentials: "same-origin",
          cache: "reload",
          headers: { Accept: "text/html" },
        });
        if (!res.ok) return;
        const contentType = res.headers.get("content-type") || "";
        if (!contentType.includes("text/html")) return;
        const html = await res.text();
        routeHtmlAssets.push(...(await extractAssetsFromHtml(html)));
      } catch {
        // ignore single route failures
      }
    }),
  );

  await warmUrls([
    ...APP_ROUTES,
    ...extraUrls,
    ...pageAssets,
    ...routeHtmlAssets,
  ]);
}

/** Keep caching assets as the user navigates (chunk splits, fonts, etc.). */
export function startAssetCacheWatcher(): () => void {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return () => undefined;
  }

  let timer: number | null = null;
  const schedule = () => {
    if (timer != null) window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      void warmUrls(collectPageAssetUrls());
    }, 700);
  };

  schedule();
  window.addEventListener("load", schedule);
  window.addEventListener("online", schedule);

  const obs =
    typeof PerformanceObserver !== "undefined"
      ? new PerformanceObserver(() => schedule())
      : null;
  try {
    obs?.observe({ type: "resource", buffered: true });
  } catch {
    // older browsers
  }

  return () => {
    if (timer != null) window.clearTimeout(timer);
    window.removeEventListener("load", schedule);
    window.removeEventListener("online", schedule);
    obs?.disconnect();
  };
}
