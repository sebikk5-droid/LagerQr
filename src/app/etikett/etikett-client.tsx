"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { ArrowLeft, Download, Printer, Share2 } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Button } from "@/components/ui/button";
import { cn } from "cn";
import { printQrLabel } from "@/lib/print-label";

export default function EtikettClient() {
  const search = useSearchParams();
  const router = useRouter();
  const code = (search.get("code") || "").trim().toUpperCase();
  const name = (search.get("name") || code || "Etikett").trim();
  const shelfName = (search.get("shelf") || "").trim() || undefined;
  const back = search.get("back") || "/regaly";

  const qrRef = useRef<HTMLDivElement>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const title = useMemo(() => code || "Etikett", [code]);

  async function makePngBlob(): Promise<Blob> {
    const svg = qrRef.current?.querySelector("svg");
    if (!svg) throw new Error("QR nicht gefunden.");

    if (!svg.getAttribute("xmlns")) {
      svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    }

    // Upscale SVG to high-res before rasterizing (sharper share/print PNG).
    const pixelSize = 1600;
    let svgText = new XMLSerializer().serializeToString(svg);
    svgText = svgText.replace(/\s(width|height)="[^"]*"/gi, "");
    svgText = svgText.replace(
      /<svg\b/i,
      `<svg width="${pixelSize}" height="${pixelSize}"`,
    );

    const url = URL.createObjectURL(
      new Blob([svgText], { type: "image/svg+xml;charset=utf-8" }),
    );

    try {
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () =>
          reject(new Error("QR-Bild konnte nicht geladen werden."));
        img.src = url;
      });

      const pad = 72;
      const qrSize = pixelSize;
      // Caption almost as tall as the QR block.
      const textBlock = Math.round(qrSize * (shelfName ? 0.95 : 0.78));
      const canvas = document.createElement("canvas");
      canvas.width = qrSize + pad * 2;
      canvas.height = qrSize + pad * 2 + textBlock;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas nicht verfügbar.");

      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, pad, pad, qrSize, qrSize);

      const maxTextWidth = canvas.width - pad * 2;
      const fitCentered = (text: string, weight: number, targetPx: number, y: number) => {
        let size = targetPx;
        ctx.font = `${weight} ${size}px ui-monospace, Menlo, system-ui, sans-serif`;
        while (size > 24 && ctx.measureText(text).width > maxTextWidth) {
          size -= 4;
          ctx.font = `${weight} ${size}px ui-monospace, Menlo, system-ui, sans-serif`;
        }
        ctx.fillText(text, canvas.width / 2, y);
      };

      ctx.fillStyle = "#0f172a";
      ctx.textAlign = "center";
      fitCentered(code, 800, Math.round(qrSize * 0.22), pad + qrSize + Math.round(qrSize * 0.2));
      fitCentered(name, 700, Math.round(qrSize * 0.16), pad + qrSize + Math.round(qrSize * 0.42));
      if (shelfName) {
        ctx.fillStyle = "#64748b";
        fitCentered(
          shelfName,
          600,
          Math.round(qrSize * 0.11),
          pad + qrSize + Math.round(qrSize * 0.6),
        );
      }

      const pngUrl = canvas.toDataURL("image/png");
      const res = await fetch(pngUrl);
      return res.blob();
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function handlePrint() {
    setMsg(null);
    setBusy(true);
    try {
      // Same-page print only (no iframe/popup — iPhone/iPad could not go back).
      const result = await printQrLabel({ code, name, shelfName });
      setMsg(
        result.ok
          ? "Druckdialog geschlossen? Du bleibst auf dieser Seite."
          : result.reason ||
              "Drucken nicht möglich — „Teilen“ oder „Als Bild öffnen“ nutzen.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleShare() {
    setBusy(true);
    setMsg(null);
    try {
      const blob = await makePngBlob();
      const file = new File([blob], `etikett-${code || "qr"}.png`, {
        type: "image/png",
      });

      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `Etikett ${code}`,
          text: name,
        });
        setMsg("Geteilt.");
        return;
      }

      if (navigator.share) {
        const url = URL.createObjectURL(blob);
        try {
          await navigator.share({
            title: `Etikett ${code}`,
            text: `${name} (${code})`,
            url,
          });
          setMsg("Geteilt.");
        } finally {
          URL.revokeObjectURL(url);
        }
        return;
      }

      // Fallback: show image in-page (no new window).
      const url = URL.createObjectURL(blob);
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });
      setMsg("Bild unten — lange drücken → Sichern / Drucken.");
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        setMsg(null);
        return;
      }
      setMsg(err instanceof Error ? err.message : "Teilen fehlgeschlagen.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSave() {
    setBusy(true);
    setMsg(null);
    try {
      const blob = await makePngBlob();
      const url = URL.createObjectURL(blob);
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });
      // Try download attribute (desktop); on iOS user long-presses the preview.
      const a = document.createElement("a");
      a.href = url;
      a.download = `etikett-${code || "qr"}.png`;
      a.click();
      setMsg("Bild unten — lange drücken → Sichern / Drucken.");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Speichern fehlgeschlagen.");
    } finally {
      setBusy(false);
    }
  }

  if (!code) {
    return (
      <div className="space-y-4">
        <p className="rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-6 text-destructive">
          Kein Code angegeben.
        </p>
        <Link href="/regaly" className={cn(buttonVariants(), "inline-flex")}>
          Zu den Regalen
        </Link>
      </div>
    );
  }

  return (
    <div data-etikett-page className="mx-auto max-w-sm space-y-5">
      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <button
          type="button"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          onClick={() => router.push(back)}
        >
          <ArrowLeft className="size-3.5" />
          Zurück
        </button>
      </div>

      <div className="etikett-label mx-auto w-full max-w-[360px] rounded-3xl border border-border/80 bg-white p-5 text-center text-slate-900 shadow-sm print:border-0 print:p-0 print:shadow-none">
        <div ref={qrRef} className="etikett-qr flex justify-center">
          <QRCodeSVG
            value={code}
            size={360}
            level="H"
            includeMargin
            bgColor="#ffffff"
            fgColor="#0f172a"
            className="h-auto w-full max-w-[360px]"
          />
        </div>
        <p className="etikett-code mt-4 break-words font-mono text-[clamp(2.5rem,14vw,4.5rem)] leading-[0.95] font-extrabold tracking-wide">
          {title}
        </p>
        <p className="etikett-name mt-3 break-words text-[clamp(1.85rem,10vw,3.25rem)] leading-tight font-bold text-slate-700">
          {name}
        </p>
        {shelfName ? (
          <p className="etikett-shelf mt-2 break-words text-[clamp(1.35rem,7vw,2.25rem)] leading-tight text-slate-500">
            {shelfName}
          </p>
        ) : null}
      </div>

      <div className="space-y-2 print:hidden">
        <Button
          type="button"
          className="w-full"
          disabled={busy}
          onClick={() => void handlePrint()}
        >
          <Printer data-icon="inline-start" />
          {busy ? "Vorbereitung…" : "Jetzt drucken"}
        </Button>
        <Button
          type="button"
          variant="secondary"
          className="w-full"
          disabled={busy}
          onClick={() => void handleShare()}
        >
          <Share2 data-icon="inline-start" />
          Teilen (AirDrop / Drucker)
        </Button>
        <Button
          type="button"
          variant="outline"
          className="w-full"
          disabled={busy}
          onClick={() => void handleSave()}
        >
          <Download data-icon="inline-start" />
          Als Bild öffnen
        </Button>
        {msg ? (
          <p className="text-center text-xs text-muted-foreground">{msg}</p>
        ) : (
          <p className="text-center text-xs text-muted-foreground">
            iPhone/iPad: nach dem Druck bleibst du hier. Wenn der Dialog fehlt:{" "}
            <strong>Teilen</strong> oder <strong>Als Bild öffnen</strong>.
          </p>
        )}
        {previewUrl ? (
          <div className="overflow-hidden rounded-2xl border border-border bg-white p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt={`Etikett ${code}`}
              className="mx-auto h-auto w-full max-w-[280px]"
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
