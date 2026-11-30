type LabelPayload = {
  code: string;
  name: string;
  shelfName?: string;
  /** Existing QR SVG markup from the on-screen card (preferred). */
  svgMarkup?: string;
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildLabelHtml(payload: LabelPayload): string {
  const code = escapeHtml(payload.code.toUpperCase());
  const name = escapeHtml(payload.name);
  const shelf = payload.shelfName
    ? `<p class="shelf">${escapeHtml(payload.shelfName)}</p>`
    : "";
  const qr = payload.svgMarkup?.trim()
    ? payload.svgMarkup
    : `<div class="fallback">QR: ${code}</div>`;

  return `<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Etikett ${code}</title>
  <style>
    @page { margin: 8mm; size: auto; }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      font-family: ui-sans-serif, system-ui, -apple-system, sans-serif;
      color: #0f172a;
      background: #fff;
    }
    body {
      display: grid;
      place-items: center;
      min-height: 100vh;
    }
    .label {
      width: min(100%, 90mm);
      text-align: center;
      padding: 8mm 6mm;
    }
    .qr { display: flex; justify-content: center; margin-bottom: 4mm; }
    .qr svg { width: 55mm; height: 55mm; max-width: 100%; }
    .code {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 18pt;
      font-weight: 700;
      letter-spacing: 0.04em;
      margin: 0 0 2mm;
      word-break: break-all;
    }
    .name { font-size: 12pt; margin: 0; }
    .shelf { font-size: 10pt; color: #475569; margin: 2mm 0 0; }
    .fallback {
      font-family: ui-monospace, monospace;
      font-size: 14pt;
      padding: 12mm 4mm;
      border: 1px dashed #94a3b8;
    }
  </style>
</head>
<body>
  <div class="label">
    <div class="qr">${qr}</div>
    <p class="code">${code}</p>
    <p class="name">${name}</p>
    ${shelf}
  </div>
</body>
</html>`;
}

/**
 * Print a QR label without opening a new browser tab/window
 * (new windows are hard to leave on phones / PWA).
 */
export function printQrLabel(payload: LabelPayload): { ok: boolean; reason?: string } {
  if (typeof window === "undefined") {
    return { ok: false, reason: "Kein Browser." };
  }

  // Prefer printing the current page when we are already on /etikett.
  if (window.location.pathname.startsWith("/etikett")) {
    try {
      window.print();
      return { ok: true };
    } catch {
      return { ok: false, reason: "Drucken nicht möglich." };
    }
  }

  const html = buildLabelHtml(payload);

  // Hidden iframe only — never window.open (traps users on mobile).
  try {
    const existing = document.getElementById("lagerqr-print-frame");
    existing?.remove();

    const iframe = document.createElement("iframe");
    iframe.id = "lagerqr-print-frame";
    iframe.setAttribute("title", "Etikett drucken");
    iframe.setAttribute("aria-hidden", "true");
    iframe.style.cssText =
      "position:fixed;right:0;bottom:0;width:1px;height:1px;opacity:0;border:0;pointer-events:none;";
    document.body.appendChild(iframe);

    const frameWindow = iframe.contentWindow;
    const frameDoc = frameWindow?.document;
    if (!frameWindow || !frameDoc) {
      iframe.remove();
      return { ok: false, reason: "Druckrahmen fehlgeschlagen." };
    }

    frameDoc.open();
    frameDoc.write(html);
    frameDoc.close();

    const cleanup = () => {
      window.setTimeout(() => iframe.remove(), 1500);
    };

    const trigger = () => {
      try {
        frameWindow.focus();
        frameWindow.print();
      } catch {
        // ignore
      } finally {
        cleanup();
      }
    };

    frameWindow.addEventListener("afterprint", cleanup);
    // Wait for SVG/layout, then print.
    window.setTimeout(trigger, 200);
    return { ok: true };
  } catch {
    return {
      ok: false,
      reason: "Drucken nicht möglich — „Teilen“ nutzen.",
    };
  }
}
