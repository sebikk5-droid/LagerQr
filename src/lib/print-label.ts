type LabelPayload = {
  code: string;
  name: string;
  shelfName?: string;
  /** Existing QR SVG markup from the on-screen card (preferred). */
  svgMarkup?: string;
};

/** Physical label strip: 4cm wide × 1cm tall. */
export const STRIP_WIDTH_MM = 40;
export const STRIP_HEIGHT_MM = 10;
/** QR fills most of the strip height, with a small margin. */
export const STRIP_QR_MM = 8.5;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function svgMarkupToPngDataUrl(
  svgMarkup: string,
  pixelSize = 512,
): Promise<string | null> {
  try {
    let svg = svgMarkup.trim();
    if (!svg) return null;
    if (!/\sxmlns=/.test(svg)) {
      svg = svg.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
    }
    svg = svg.replace(/\s(width|height)="[^"]*"/gi, "");
    svg = svg.replace(
      /<svg\b/i,
      `<svg width="${pixelSize}" height="${pixelSize}"`,
    );

    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error("QR raster failed"));
        image.src = url;
      });
      const canvas = document.createElement("canvas");
      canvas.width = pixelSize;
      canvas.height = pixelSize;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, pixelSize, pixelSize);
      ctx.drawImage(img, 0, 0, pixelSize, pixelSize);
      return canvas.toDataURL("image/png");
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch {
    return null;
  }
}

/**
 * Compact strip label 40×10mm (4×1cm): QR left, text right.
 */
function buildStripLabelHtml(
  payload: LabelPayload,
  qrImageDataUrl: string | null,
): string {
  const code = escapeHtml(payload.code.toUpperCase());
  const name = escapeHtml(payload.name);
  const shelf = payload.shelfName
    ? `<span class="shelf">${escapeHtml(payload.shelfName)}</span>`
    : "";

  const qr = qrImageDataUrl
    ? `<img class="qr-img" src="${qrImageDataUrl}" alt="QR" />`
    : `<div class="fallback">QR</div>`;

  return `<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Etikett ${code}</title>
  <style>
    @page {
      size: ${STRIP_WIDTH_MM}mm ${STRIP_HEIGHT_MM}mm;
      margin: 0;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: ${STRIP_WIDTH_MM}mm;
      height: ${STRIP_HEIGHT_MM}mm;
      overflow: hidden;
      background: #fff;
      color: #000;
      font-family: ui-sans-serif, system-ui, -apple-system, sans-serif;
    }
    .strip {
      width: ${STRIP_WIDTH_MM}mm;
      height: ${STRIP_HEIGHT_MM}mm;
      display: flex;
      flex-direction: row;
      align-items: center;
      gap: 1mm;
      padding: 0.6mm 0.8mm;
    }
    .qr {
      flex: 0 0 ${STRIP_QR_MM}mm;
      width: ${STRIP_QR_MM}mm;
      height: ${STRIP_QR_MM}mm;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .qr-img {
      width: ${STRIP_QR_MM}mm !important;
      height: ${STRIP_QR_MM}mm !important;
      max-width: ${STRIP_QR_MM}mm !important;
      max-height: ${STRIP_QR_MM}mm !important;
      display: block;
      image-rendering: pixelated;
    }
    .text {
      flex: 1 1 auto;
      min-width: 0;
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: 0.2mm;
      overflow: hidden;
      line-height: 1.05;
    }
    .code {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 5.2pt;
      font-weight: 800;
      letter-spacing: 0.02em;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .name {
      font-size: 4pt;
      font-weight: 600;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .shelf {
      font-size: 3.2pt;
      color: #333;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .fallback {
      font-size: 4pt;
      border: 0.2mm solid #999;
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    @media screen {
      html, body {
        width: 100%;
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        background: #e2e8f0;
      }
      .strip {
        background: #fff;
        box-shadow: 0 2px 12px rgb(0 0 0 / 15%);
        /* Preview scale so the 1×4cm strip is visible on screen */
        transform: scale(4);
        transform-origin: center center;
      }
    }
  </style>
</head>
<body>
  <div class="strip">
    <div class="qr">${qr}</div>
    <div class="text">
      <div class="code">${code}</div>
      <div class="name">${name}</div>
      ${shelf}
    </div>
  </div>
</body>
</html>`;
}

/**
 * Print a 40×10mm (4×1cm) strip label. Full-page iframe sized to the strip
 * so phones/label printers do not scale an A4 sheet down.
 */
export async function printQrLabel(
  payload: LabelPayload,
): Promise<{ ok: boolean; reason?: string }> {
  if (typeof window === "undefined") {
    return { ok: false, reason: "Kein Browser." };
  }

  const svgMarkup =
    payload.svgMarkup ||
    document.querySelector(".etikett-qr svg")?.outerHTML ||
    document.querySelector("[data-print-label] svg")?.outerHTML ||
    "";

  const png = svgMarkup ? await svgMarkupToPngDataUrl(svgMarkup, 512) : null;
  const html = buildStripLabelHtml(payload, png);

  try {
    document.getElementById("lagerqr-print-frame")?.remove();

    const iframe = document.createElement("iframe");
    iframe.id = "lagerqr-print-frame";
    iframe.setAttribute("title", "Etikett drucken");
    // Size the frame to the strip aspect so print engines keep 40×10mm.
    iframe.style.cssText = [
      "position:fixed",
      "left:0",
      "top:0",
      `width:${STRIP_WIDTH_MM}mm`,
      `height:${STRIP_HEIGHT_MM}mm`,
      "border:0",
      "margin:0",
      "padding:0",
      "background:#fff",
      "z-index:2147483647",
      "overflow:hidden",
    ].join(";");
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
      window.setTimeout(() => iframe.remove(), 800);
    };

    await new Promise<void>((resolve) => {
      const img = frameDoc.querySelector("img");
      if (!img) {
        window.setTimeout(resolve, 120);
        return;
      }
      if (img.complete) {
        window.setTimeout(resolve, 60);
        return;
      }
      img.onload = () => resolve();
      img.onerror = () => resolve();
      window.setTimeout(resolve, 800);
    });

    frameWindow.addEventListener("afterprint", cleanup);
    try {
      frameWindow.focus();
      frameWindow.print();
    } catch {
      cleanup();
      return { ok: false, reason: "Drucken nicht möglich — „Teilen“ nutzen." };
    }
    window.setTimeout(cleanup, 60_000);
    return { ok: true };
  } catch {
    return {
      ok: false,
      reason: "Drucken nicht möglich — „Teilen“ nutzen.",
    };
  }
}
