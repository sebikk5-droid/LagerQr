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

async function svgMarkupToPngDataUrl(
  svgMarkup: string,
  pixelSize = 1600,
): Promise<string | null> {
  try {
    let svg = svgMarkup.trim();
    if (!svg) return null;
    if (!/\sxmlns=/.test(svg)) {
      svg = svg.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
    }
    // Normalize intrinsic size so rasterization is sharp.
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

function buildLabelHtml(
  payload: LabelPayload,
  qrImageDataUrl: string | null,
): string {
  const code = escapeHtml(payload.code.toUpperCase());
  const name = escapeHtml(payload.name);
  const shelf = payload.shelfName
    ? `<p class="shelf">${escapeHtml(payload.shelfName)}</p>`
    : "";

  const qr = qrImageDataUrl
    ? `<img class="qr-img" src="${qrImageDataUrl}" alt="QR ${code}" width="1600" height="1600" />`
    : `<div class="fallback">QR: ${code}</div>`;

  return `<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Etikett ${code}</title>
  <style>
    @page { margin: 12mm; size: A4; }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      font-family: ui-sans-serif, system-ui, -apple-system, sans-serif;
      color: #0f172a;
      background: #fff;
    }
    body {
      display: flex;
      align-items: flex-start;
      justify-content: center;
      padding-top: 10mm;
    }
    .label {
      width: 90mm;
      text-align: center;
    }
    .qr {
      display: flex;
      justify-content: center;
      margin: 0 0 5mm;
    }
    .qr-img {
      width: 70mm !important;
      height: 70mm !important;
      max-width: 70mm !important;
      max-height: 70mm !important;
      image-rendering: crisp-edges;
    }
    .code {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 48pt;
      font-weight: 800;
      letter-spacing: 0.03em;
      margin: 0 0 4mm;
      word-break: break-word;
      line-height: 0.95;
      max-width: 70mm;
      margin-left: auto;
      margin-right: auto;
    }
    .name {
      font-size: 34pt;
      font-weight: 700;
      margin: 0 auto;
      line-height: 1.05;
      max-width: 70mm;
      word-break: break-word;
    }
    .shelf {
      font-size: 22pt;
      color: #475569;
      margin: 3mm auto 0;
      font-weight: 600;
      max-width: 70mm;
      word-break: break-word;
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
 * Print a QR label at real label size (~70mm), without a new browser tab.
 * Uses a full-page iframe (1×1px iframes print QR at ~1cm on phones).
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

  const png = svgMarkup ? await svgMarkupToPngDataUrl(svgMarkup, 1600) : null;
  const html = buildLabelHtml(payload, png);

  try {
    document.getElementById("lagerqr-print-frame")?.remove();

    const iframe = document.createElement("iframe");
    iframe.id = "lagerqr-print-frame";
    iframe.setAttribute("title", "Etikett drucken");
    // Full viewport size is required — tiny iframes print content at ~1cm.
    iframe.style.cssText = [
      "position:fixed",
      "inset:0",
      "width:100vw",
      "height:100vh",
      "border:0",
      "margin:0",
      "padding:0",
      "background:#fff",
      "z-index:2147483647",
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
      window.setTimeout(() => {
        iframe.remove();
      }, 800);
    };

    await new Promise<void>((resolve) => {
      const img = frameDoc.querySelector("img");
      if (!img) {
        window.setTimeout(resolve, 150);
        return;
      }
      if (img.complete) {
        window.setTimeout(resolve, 50);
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
    // Safety cleanup if afterprint never fires (iOS).
    window.setTimeout(cleanup, 60_000);
    return { ok: true };
  } catch {
    return {
      ok: false,
      reason: "Drucken nicht möglich — „Teilen“ nutzen.",
    };
  }
}
