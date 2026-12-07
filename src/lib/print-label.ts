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

/** Force printable physical size — pixel width/height on SVG prints tiny. */
function prepareSvgForPrint(svgMarkup: string): string {
  let svg = svgMarkup.trim();
  svg = svg.replace(/\s(width|height)="[^"]*"/gi, "");
  svg = svg.replace(
    /<svg\b/i,
    '<svg width="70mm" height="70mm" style="width:70mm;height:70mm;max-width:70mm;max-height:70mm"',
  );
  if (!/\sxmlns=/.test(svg)) {
    svg = svg.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  return svg;
}

function buildLabelHtml(payload: LabelPayload): string {
  const code = escapeHtml(payload.code.toUpperCase());
  const name = escapeHtml(payload.name);
  const shelf = payload.shelfName
    ? `<p class="shelf">${escapeHtml(payload.shelfName)}</p>`
    : "";
  const qr = payload.svgMarkup?.trim()
    ? prepareSvgForPrint(payload.svgMarkup)
    : `<div class="fallback">QR: ${code}</div>`;

  return `<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Etikett ${code}</title>
  <style>
    @page { margin: 10mm; size: auto; }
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
      width: 90mm;
      text-align: center;
      padding: 6mm;
    }
    .qr { display: flex; justify-content: center; margin-bottom: 5mm; }
    .qr svg {
      width: 70mm !important;
      height: 70mm !important;
      max-width: 70mm !important;
      max-height: 70mm !important;
    }
    .code {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 28pt;
      font-weight: 800;
      letter-spacing: 0.04em;
      margin: 0 0 3mm;
      word-break: break-all;
      line-height: 1.15;
    }
    .name {
      font-size: 18pt;
      font-weight: 650;
      margin: 0;
      line-height: 1.2;
    }
    .shelf {
      font-size: 14pt;
      color: #475569;
      margin: 3mm 0 0;
      font-weight: 500;
    }
    .fallback {
      font-family: ui-monospace, monospace;
      font-size: 18pt;
      padding: 16mm 4mm;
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

  // On /etikett, still use a sized iframe so QR prints at ~70mm, not ~1cm.
  const html = buildLabelHtml({
    ...payload,
    svgMarkup:
      payload.svgMarkup ||
      document.querySelector(".etikett-qr svg")?.outerHTML,
  });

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
    window.setTimeout(trigger, 250);
    return { ok: true };
  } catch {
    return {
      ok: false,
      reason: "Drucken nicht möglich — „Teilen“ nutzen.",
    };
  }
}
