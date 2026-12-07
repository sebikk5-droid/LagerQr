"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { ArrowLeft, Download, Printer, Share2 } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Button } from "@/components/ui/button";
import { cn } from "cn";
import {
  STRIP_HEIGHT_MM,
  STRIP_QR_MM,
  STRIP_WIDTH_MM,
  printQrLabel,
} from "@/lib/print-label";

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

  /** High-DPI PNG of the 40×10mm strip (4×1cm) for share / save. */
  async function makePngBlob(): Promise<Blob> {
    const svg = qrRef.current?.querySelector("svg");
    if (!svg) throw new Error("QR nicht gefunden.");

    if (!svg.getAttribute("xmlns")) {
      svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    }

    const serializer = new XMLSerializer();
    const svgText = serializer.serializeToString(svg);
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

      // 40mm × 10mm at ~20 px/mm → 800 × 200
      const pxPerMm = 20;
      const w = Math.round(STRIP_WIDTH_MM * pxPerMm);
      const h = Math.round(STRIP_HEIGHT_MM * pxPerMm);
      const qrPx = Math.round(STRIP_QR_MM * pxPerMm);
      const pad = Math.round(0.6 * pxPerMm);
      const gap = Math.round(1 * pxPerMm);

      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas nicht verfügbar.");

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, pad, (h - qrPx) / 2, qrPx, qrPx);

      const textX = pad + qrPx + gap;
      const textMax = w - textX - pad;
      ctx.fillStyle = "#0f172a";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";

      const fitText = (text: string, font: string, y: number) => {
        ctx.font = font;
        let out = text;
        while (out.length > 1 && ctx.measureText(out).width > textMax) {
          out = `${out.slice(0, -2)}…`;
        }
        ctx.fillText(out, textX, y);
      };

      fitText(code, `800 ${Math.round(h * 0.34)}px ui-monospace, Menlo, monospace`, h * 0.32);
      fitText(name, `650 ${Math.round(h * 0.26)}px system-ui, sans-serif`, h * 0.62);
      if (shelfName) {
        ctx.fillStyle = "#475569";
        fitText(
          shelfName,
          `500 ${Math.round(h * 0.2)}px system-ui, sans-serif`,
          h * 0.84,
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
      // Full-page print sheet with PNG @ ~70mm (tiny iframe printed ~1cm).
      const svgMarkup = qrRef.current?.querySelector("svg")?.outerHTML;
      const result = await printQrLabel({
        code,
        name,
        shelfName,
        svgMarkup,
      });
      setMsg(
        result.ok
          ? "Wenn kein Dialog erscheint: „Teilen“ nutzen."
          : result.reason || "Drucken nicht möglich — „Teilen“ nutzen.",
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

      {/* Hidden high-res QR source for print/share rasterization */}
      <div ref={qrRef} className="etikett-qr pointer-events-none absolute -left-[9999px] opacity-0" aria-hidden>
        <QRCodeSVG
          value={code}
          size={512}
          level="M"
          includeMargin
          bgColor="#ffffff"
          fgColor="#0f172a"
        />
      </div>

      <div className="space-y-2 print:hidden">
        <p className="text-xs font-medium text-muted-foreground">
          Vorschau Etikettenstreifen {STRIP_WIDTH_MM}&nbsp;×&nbsp;{STRIP_HEIGHT_MM}&nbsp;mm
          (4&nbsp;×&nbsp;1&nbsp;cm)
        </p>
        <div
          className="etikett-label flex items-center gap-2 rounded-lg border border-border bg-white px-2 py-1.5 text-slate-900 shadow-sm"
          style={{ width: "100%", maxWidth: "20rem", aspectRatio: `${STRIP_WIDTH_MM} / ${STRIP_HEIGHT_MM}` }}
        >
          <div className="shrink-0" style={{ width: "21%", maxWidth: "2.6rem" }}>
            <QRCodeSVG
              value={code}
              size={96}
              level="M"
              includeMargin={false}
              bgColor="#ffffff"
              fgColor="#0f172a"
              className="h-auto w-full"
            />
          </div>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate font-mono text-sm font-bold tracking-wide">
              {title}
            </p>
            <p className="truncate text-xs font-semibold text-slate-700">
              {name}
            </p>
            {shelfName ? (
              <p className="truncate text-[10px] text-slate-500">{shelfName}</p>
            ) : null}
          </div>
        </div>
      </div>

      <div className="space-y-2 print:hidden">
        <Button
          type="button"
          className="w-full"
          disabled={busy}
          onClick={() => void handlePrint()}
        >
          <Printer data-icon="inline-start" />
          {busy ? "Vorbereitung…" : "Streifen drucken (4×1 cm)"}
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
            Format: <strong>40×10&nbsp;mm</strong> — im Druckdialog die
            Etikettenrolle / 4×1&nbsp;cm wählen.
          </p>
        )}
        {previewUrl ? (
          <div className="overflow-hidden rounded-2xl border border-border bg-white p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt={`Etikett ${code}`}
              className="mx-auto h-auto w-full max-w-[320px]"
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
