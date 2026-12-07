type LabelPayload = {
  code: string;
  name: string;
  shelfName?: string;
  /** Existing QR SVG markup from the on-screen card (preferred). */
  svgMarkup?: string;
};

/**
 * MarkLife common gap label (P15 etc.): 40×12mm.
 * At 203 DPI ≈ 8 px/mm → 320×96 px bitmap.
 */
export const STRIP_WIDTH_MM = 40;
export const STRIP_HEIGHT_MM = 12;
export const STRIP_QR_MM = 10;
export const MARKLIFE_DPI = 203;
export const MARKLIFE_PX_PER_MM = MARKLIFE_DPI / 25.4; // ~8
export const MARKLIFE_WIDTH_PX = Math.round(STRIP_WIDTH_MM * MARKLIFE_PX_PER_MM); // ~320
export const MARKLIFE_HEIGHT_PX = Math.round(
  STRIP_HEIGHT_MM * MARKLIFE_PX_PER_MM,
); // ~96
export const MARKLIFE_QR_PX = Math.round(STRIP_QR_MM * MARKLIFE_PX_PER_MM); // ~80

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function loadSvgAsImage(svgMarkup: string): Promise<HTMLImageElement> {
  let svg = svgMarkup.trim();
  if (!/\sxmlns=/.test(svg)) {
    svg = svg.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  svg = svg.replace(/\s(width|height)="[^"]*"/gi, "");
  const size = 512;
  svg = svg.replace(/<svg\b/i, `<svg width="${size}" height="${size}"`);

  const url = URL.createObjectURL(
    new Blob([svg], { type: "image/svg+xml;charset=utf-8" }),
  );
  try {
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("QR raster failed"));
      image.src = url;
    });
  } finally {
    // Revoke after decode — Image keeps decoded pixels.
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}

function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  font: string,
  x: number,
  y: number,
  maxWidth: number,
) {
  ctx.font = font;
  let out = text;
  while (out.length > 1 && ctx.measureText(out).width > maxWidth) {
    out = `${out.slice(0, -2)}…`;
  }
  ctx.fillText(out, x, y);
}

/**
 * Build a MarkLife-ready 40×12mm label bitmap (~320×96 px, hard B/W).
 */
export async function renderMarklifeStripPng(payload: {
  code: string;
  name: string;
  shelfName?: string;
  svgMarkup: string;
}): Promise<Blob> {
  const img = await loadSvgAsImage(payload.svgMarkup);
  const w = MARKLIFE_WIDTH_PX;
  const h = MARKLIFE_HEIGHT_PX;
  const qr = MARKLIFE_QR_PX;
  const pad = 4;
  const gap = 6;

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas nicht verfügbar.");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);

  // QR left, vertically centered
  const qrY = Math.round((h - qr) / 2);
  ctx.drawImage(img, pad, qrY, qr, qr);

  const textX = pad + qr + gap;
  const textMax = w - textX - pad;
  ctx.fillStyle = "#000000";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";

  const code = payload.code.toUpperCase();
  fitText(
    ctx,
    code,
    `800 ${Math.round(h * 0.36)}px ui-monospace, Menlo, monospace`,
    textX,
    h * 0.3,
    textMax,
  );
  fitText(
    ctx,
    payload.name,
    `700 ${Math.round(h * 0.26)}px system-ui, sans-serif`,
    textX,
    h * (payload.shelfName ? 0.58 : 0.68),
    textMax,
  );
  if (payload.shelfName) {
    fitText(
      ctx,
      payload.shelfName,
      `500 ${Math.round(h * 0.2)}px system-ui, sans-serif`,
      textX,
      h * 0.82,
      textMax,
    );
  }

  // Threshold to hard black/white — better for MarkLife thermal heads.
  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;
  for (let i = 0; i < data.length; i += 4) {
    const lum = 0.299 * data[i]! + 0.587 * data[i + 1]! + 0.114 * data[i + 2]!;
    const v = lum < 180 ? 0 : 255;
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
    data[i + 3] = 255;
  }
  ctx.putImageData(imageData, 0, 0);

  const pngUrl = canvas.toDataURL("image/png");
  const res = await fetch(pngUrl);
  return res.blob();
}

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
  <title>MarkLife ${code}</title>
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
      font-family: system-ui, sans-serif;
    }
    .strip {
      width: ${STRIP_WIDTH_MM}mm;
      height: ${STRIP_HEIGHT_MM}mm;
      display: flex;
      align-items: center;
      gap: 1.2mm;
      padding: 0.8mm 1mm;
    }
    .qr { flex: 0 0 ${STRIP_QR_MM}mm; width: ${STRIP_QR_MM}mm; height: ${STRIP_QR_MM}mm; }
    .qr-img {
      width: ${STRIP_QR_MM}mm !important;
      height: ${STRIP_QR_MM}mm !important;
      display: block;
      image-rendering: pixelated;
    }
    .text { flex: 1; min-width: 0; overflow: hidden; line-height: 1.05; }
    .code {
      font-family: ui-monospace, monospace;
      font-size: 5.5pt;
      font-weight: 800;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .name {
      font-size: 4.2pt;
      font-weight: 650;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .shelf {
      font-size: 3.4pt;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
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

/** System print fallback (MarkLife usually needs its own app + PNG). */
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

  let pngDataUrl: string | null = null;
  if (svgMarkup) {
    try {
      const blob = await renderMarklifeStripPng({
        code: payload.code,
        name: payload.name,
        shelfName: payload.shelfName,
        svgMarkup,
      });
      pngDataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("read failed"));
        reader.readAsDataURL(blob);
      });
    } catch {
      pngDataUrl = null;
    }
  }

  const html = buildStripLabelHtml(payload, pngDataUrl);

  try {
    document.getElementById("lagerqr-print-frame")?.remove();
    const iframe = document.createElement("iframe");
    iframe.id = "lagerqr-print-frame";
    iframe.setAttribute("title", "MarkLife Etikett");
    iframe.style.cssText = [
      "position:fixed",
      "left:0",
      "top:0",
      `width:${STRIP_WIDTH_MM}mm`,
      `height:${STRIP_HEIGHT_MM}mm`,
      "border:0",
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
      if (!img || img.complete) {
        window.setTimeout(resolve, 80);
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
      return {
        ok: false,
        reason: "Besser: „An MarkLife senden“ (App).",
      };
    }
    window.setTimeout(cleanup, 60_000);
    return { ok: true };
  } catch {
    return {
      ok: false,
      reason: "Besser: „An MarkLife senden“ (App).",
    };
  }
}
