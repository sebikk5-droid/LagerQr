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

    // Ensure xmlns so browsers can rasterize the SVG.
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

      const pad = 48;
      const qrSize = Math.max(img.width || 360, 360);
      const canvas = document.createElement("canvas");
      canvas.width = qrSize + pad * 2;
      canvas.height = qrSize + pad * 2 + 120;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas nicht verfügbar.");

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, pad, pad, qrSize, qrSize);

      ctx.fillStyle = "#0f172a";
      ctx.textAlign = "center";
      ctx.font = "700 28px ui-monospace, Menlo, monospace";
      ctx.fillText(code, canvas.width / 2, pad + qrSize + 40);
      ctx.font = "500 20px system-ui, -apple-system, sans-serif";
      ctx.fillText(name, canvas.width / 2, pad + qrSize + 72);
      if (shelfName) {
        ctx.fillStyle = "#64748b";
        ctx.font = "400 16px system-ui, -apple-system, sans-serif";
        ctx.fillText(shelfName, canvas.width / 2, pad + qrSize + 98);
      }

      const pngUrl = canvas.toDataURL("image/png");
      const res = await fetch(pngUrl);
      return res.blob();
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function handlePrint() {
    setMsg(null);
    // Same-tab print only — never open a new window on the phone.
    try {
      window.print();
      setMsg("Wenn kein Dialog erscheint: „Teilen“ nutzen.");
    } catch {
      const svgMarkup = qrRef.current?.querySelector("svg")?.outerHTML;
      const result = printQrLabel({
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

      <div className="rounded-3xl border border-border/80 bg-white p-6 text-center text-slate-900 shadow-sm print:border-0 print:shadow-none">
        <div ref={qrRef} className="flex justify-center">
          <QRCodeSVG
            value={code}
            size={220}
            level="M"
            includeMargin
            bgColor="#ffffff"
            fgColor="#0f172a"
          />
        </div>
        <p className="mt-4 font-mono text-xl font-semibold tracking-wide">
          {title}
        </p>
        <p className="mt-1 text-sm text-slate-600">{name}</p>
        {shelfName ? (
          <p className="mt-1 text-xs text-slate-500">{shelfName}</p>
        ) : null}
      </div>

      <div className="space-y-2 print:hidden">
        <Button type="button" className="w-full" onClick={handlePrint}>
          <Printer data-icon="inline-start" />
          Jetzt drucken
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
            Am iPhone oft am besten: <strong>Teilen</strong> → Drucker / Fotos.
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
