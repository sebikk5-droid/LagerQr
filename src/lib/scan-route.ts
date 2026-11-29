/** Decide which app page a scanned code should open. */
export function routeForScannedCode(raw: string): string {
  const code = raw.trim().toUpperCase();
  if (!code) return "/skan";

  if (
    code.startsWith("REGAL-") ||
    code.startsWith("SHELF-")
  ) {
    return `/regal/${encodeURIComponent(code)}`;
  }

  if (code.startsWith("TEIL-") || code.startsWith("PART-")) {
    return `/teil/${encodeURIComponent(code)}`;
  }

  // Behälter (inkl. alte BOX-/BH- Codes)
  return `/behaelter/${encodeURIComponent(code)}`;
}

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
