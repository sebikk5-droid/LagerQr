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
    body {
      margin: 0;
      font-family: ui-sans-serif, system-ui, -apple-system, sans-serif;
      color: #0f172a;
      background: #fff;
      display: grid;
      place-items: center;
      min-height: 100vh;
    }
    .label {
      width: min(100%, 90mm);
      text-align: center;
      padding: 8mm 6mm;
      border: 1px solid #cbd5e1;
      border-radius: 4mm;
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
    .hint {
      display: none;
      margin-top: 6mm;
      font-size: 10pt;
      color: #64748b;
    }
    @media screen {
      .hint { display: block; }
      body { background: #f8fafc; }
    }
  </style>
</head>
<body>
  <div class="label">
    <div class="qr">${qr}</div>
    <p class="code">${code}</p>
    <p class="name">${name}</p>
    ${shelf}
    <p class="hint">Druckdialog sollte sich öffnen. Falls nicht: Menü → Drucken.</p>
  </div>
  <script>
    window.addEventListener("load", function () {
      setTimeout(function () {
        try { window.focus(); window.print(); } catch (e) {}
      }, 120);
    });
  </script>
</body>
</html>`;
}

function writeAndPrint(doc: Document, html: string): void {
  doc.open();
  doc.write(html);
  doc.close();
}

/**
 * Print a QR label. Uses a popup or hidden iframe so dialogs/PWA shell
 * don't block the browser print dialog.
 */
export function printQrLabel(payload: LabelPayload): { ok: boolean; reason?: string } {
  if (typeof window === "undefined") {
    return { ok: false, reason: "Kein Browser." };
  }

  const html = buildLabelHtml(payload);

  // 1) Dedicated tab/window — best on desktop and many phones.
  try {
    const popup = window.open("", "_blank");
    if (popup) {
      writeAndPrint(popup.document, html);
      return { ok: true };
    }
  } catch {
    // fall through
  }

  // 2) Hidden iframe — works when popups are blocked.
  try {
    const iframe = document.createElement("iframe");
    iframe.setAttribute("title", "Etikett drucken");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    iframe.style.opacity = "0";
    iframe.style.pointerEvents = "none";
    document.body.appendChild(iframe);

    const frameWindow = iframe.contentWindow;
    const frameDoc = frameWindow?.document;
    if (!frameWindow || !frameDoc) {
      iframe.remove();
      return { ok: false, reason: "Druckfenster konnte nicht geöffnet werden." };
    }

    writeAndPrint(frameDoc, html);

    const cleanup = () => {
      window.setTimeout(() => iframe.remove(), 60_000);
    };
    frameWindow.addEventListener("afterprint", cleanup);
    window.setTimeout(cleanup, 60_000);
    return { ok: true };
  } catch {
    return {
      ok: false,
      reason:
        "Drucken nicht möglich. Seite im Safari/Chrome-Tab öffnen (nicht nur Home-Bildschirm) und erneut versuchen.",
    };
  }
}
