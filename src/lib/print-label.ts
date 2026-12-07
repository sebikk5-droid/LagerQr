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
  pixelSize = 1400,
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
 * A4 sheet with a large QR (~80mm). Tiny label-roll paper sizes scale
 * everything down to ~1×4cm — we explicitly request A4.
 */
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
    ? `<img class="qr-img" src="${qrImageDataUrl}" alt="QR ${code}" />`
    : `<div class="fallback">QR: ${code}</div>`;

  return `<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Etikett ${code}</title>
  <style>
    /* Force A4 — label printers with 12×40mm tape shrink content to ~1×4cm. */
    @page {
      size: A4 portrait;
      margin: 18mm;
    }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      width: 210mm;
      min-height: 297mm;
      font-family: ui-sans-serif, system-ui, -apple-system, sans-serif;
      color: #0f172a;
      background: #fff;
    }
    body {
      display: flex;
      align-items: flex-start;
      justify-content: center;
      padding-top: 20mm;
    }
    .label {
      width: 120mm;
      text-align: center;
    }
    .hint {
      font-size: 9pt;
      color: #64748b;
      margin: 0 0 8mm;
    }
    .qr {
      display: flex;
      justify-content: center;
      margin: 0 0 8mm;
    }
    .qr-img {
      width: 80mm;
      height: 80mm;
      max-width: 80mm;
      max-height: 80mm;
      image-rendering: pixelated;
    }
    .code {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 36pt;
      font-weight: 800;
      letter-spacing: 0.04em;
      margin: 0 0 4mm;
      word-break: break-all;
      line-height: 1.1;
    }
    .name {
      font-size: 22pt;
      font-weight: 700;
      margin: 0;
      line-height: 1.2;
    }
    .shelf {
      font-size: 16pt;
      color: #475569;
      margin: 4mm 0 0;
      font-weight: 500;
    }
    .fallback {
      font-family: ui-monospace, monospace;
      font-size: 22pt;
      padding: 20mm 4mm;
      border: 1px dashed #94a3b8;
    }
    @media screen {
      html, body {
        width: 100%;
        min-height: 100%;
      }
    }
  </style>
</head>
<body>
  <div class="label">
    <p class="hint">Papier im Dialog: <strong>A4</strong> (nicht Etikettenrolle 12×40&nbsp;mm)</p>
    <div class="qr">${qr}</div>
    <p class="code">${code}</p>
    <p class="name">${name}</p>
    ${shelf}
  </div>
</body>
</html>`;
}

/**
 * Print a large A4 QR label. Uses a full-page iframe (never 1×1px —
 * that printed at ~1cm) and an 80mm PNG.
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

  const png = svgMarkup ? await svgMarkupToPngDataUrl(svgMarkup, 1400) : null;
  const html = buildLabelHtml(payload, png);

  try {
    document.getElementById("lagerqr-print-frame")?.remove();

    const iframe = document.createElement("iframe");
    iframe.id = "lagerqr-print-frame";
    iframe.setAttribute("title", "Etikett drucken");
    iframe.style.cssText = [
      "position:fixed",
      "inset:0",
      "width:100vw",
      "height:100vh",
      "min-width:210mm",
      "min-height:297mm",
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
      window.setTimeout(() => iframe.remove(), 800);
    };

    await new Promise<void>((resolve) => {
      const img = frameDoc.querySelector("img");
      if (!img) {
        window.setTimeout(resolve, 150);
        return;
      }
      if (img.complete) {
        window.setTimeout(resolve, 80);
        return;
      }
      img.onload = () => resolve();
      img.onerror = () => resolve();
      window.setTimeout(resolve, 1000);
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
