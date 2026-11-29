import {
  getBoxByCode,
  getPartByCode,
  getShelfByCode,
} from "@/lib/inventory";

export function normalizeScanPayload(raw: string): string {
  const trimmed = raw.trim();
  try {
    const url = new URL(trimmed);
    const parts = url.pathname.split("/").filter(Boolean);
    const idx = parts.findIndex((p) =>
      ["behaelter", "pudlo", "regal", "teil"].includes(p),
    );
    if (idx >= 0 && parts[idx + 1]) {
      return decodeURIComponent(parts[idx + 1]).toUpperCase();
    }
  } catch {
    // not a URL
  }
  return trimmed.toUpperCase();
}

/** Sync path guess from prefixes (no DB). Prefer resolveScannedCode(). */
export function routeForScannedCode(raw: string): string {
  const code = raw.trim().toUpperCase();
  if (!code) return "/skan";

  if (code.startsWith("TEIL-") || code.startsWith("PART-")) {
    return `/teil/${encodeURIComponent(code)}`;
  }

  if (
    code.startsWith("BEHÄLTER-") ||
    code.startsWith("BEHAELTER-") ||
    code.startsWith("BOX-") ||
    code.startsWith("BH-")
  ) {
    return `/behaelter/${encodeURIComponent(code)}`;
  }

  if (code.startsWith("REGAL-") || code.startsWith("SHELF-")) {
    return `/regal/${encodeURIComponent(code)}`;
  }

  // Name-based Regal codes (z. B. 11C) — try Regal route; page resolves.
  return `/regal/${encodeURIComponent(code)}`;
}

/**
 * Look up local inventory and open the right page.
 * Order: Teil → Behälter → Regal → prefix fallback.
 */
export async function resolveScannedCode(raw: string): Promise<string> {
  const code = normalizeScanPayload(raw);
  if (!code) return "/skan";

  try {
    const part = await getPartByCode(code);
    if (part) return `/teil/${encodeURIComponent(part.code || code)}`;

    const box = await getBoxByCode(code);
    if (box) return `/behaelter/${encodeURIComponent(box.code)}`;

    const shelf = await getShelfByCode(code);
    if (shelf) return `/regal/${encodeURIComponent(shelf.code || code)}`;
  } catch {
    // fall through to prefix routing
  }

  return routeForScannedCode(code);
}
