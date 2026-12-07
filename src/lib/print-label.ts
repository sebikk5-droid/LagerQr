type LabelPayload = {
  code: string;
  name: string;
  shelfName?: string;
  /** Existing QR SVG markup from the on-screen card (preferred). */
  svgMarkup?: string;
};

function isAppleTouchDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  // iPhone/iPod, classic iPad, and iPadOS desktop-UA (“Macintosh” + touch).
  if (/iPad|iPhone|iPod/.test(ua)) return true;
  return (
    navigator.platform === "MacIntel" &&
    typeof navigator.maxTouchPoints === "number" &&
    navigator.maxTouchPoints > 1
  );
}

/**
 * Print the current etikett page in-place.
 * Never opens a full-screen iframe/tab on iOS — that traps users with no way back.
 */
export async function printQrLabel(
  _payload?: LabelPayload,
): Promise<{ ok: boolean; reason?: string }> {
  if (typeof window === "undefined") {
    return { ok: false, reason: "Kein Browser." };
  }

  // Always prefer same-document print on Apple devices.
  // Desktop also uses same-document print to avoid any overlay traps.
  try {
    // Remove any leftover print frame from older app versions.
    document.getElementById("lagerqr-print-frame")?.remove();
    window.print();
    return { ok: true };
  } catch {
    return {
      ok: false,
      reason: "Drucken nicht möglich — „Teilen“ oder „Als Bild öffnen“ nutzen.",
    };
  }
}

export { isAppleTouchDevice };
