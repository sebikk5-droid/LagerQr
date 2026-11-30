"use client";

import { useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Button } from "@/components/ui/button";
import { Download, Printer } from "lucide-react";
import { printQrLabel } from "@/lib/print-label";

type Props = {
  code: string;
  name: string;
  shelfName?: string;
  size?: number;
  showPrint?: boolean;
};

export function QrCodeCard({
  code,
  name,
  shelfName,
  size = 180,
  showPrint = true,
}: Props) {
  const value = code.toUpperCase();
  const qrRef = useRef<HTMLDivElement>(null);
  const [printMsg, setPrintMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function handlePrint() {
    setPrintMsg(null);
    const svgMarkup = qrRef.current?.querySelector("svg")?.outerHTML;
    const result = printQrLabel({
      code: value,
      name,
      shelfName,
      svgMarkup,
    });
    if (!result.ok) {
      setPrintMsg(
        result.reason ||
          "Drucken fehlgeschlagen — „Als Bild speichern“ nutzen.",
      );
      return;
    }
    setPrintMsg("Druckvorschau geöffnet…");
    window.setTimeout(() => setPrintMsg(null), 2500);
  }

  async function handleSaveImage() {
    setSaving(true);
    setPrintMsg(null);
    try {
      const svg = qrRef.current?.querySelector("svg");
      if (!svg) throw new Error("QR nicht gefunden.");

      const serializer = new XMLSerializer();
      const svgText = serializer.serializeToString(svg);
      const blob = new Blob([svgText], {
        type: "image/svg+xml;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("Bild konnte nicht geladen werden."));
        img.src = url;
      });

      const pad = 48;
      const canvas = document.createElement("canvas");
      const qrSize = Math.max(img.width, 360);
      canvas.width = qrSize + pad * 2;
      canvas.height = qrSize + pad * 2 + 110;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas nicht verfügbar.");

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, pad, pad, qrSize, qrSize);

      ctx.fillStyle = "#0f172a";
      ctx.textAlign = "center";
      ctx.font = "700 28px ui-monospace, monospace";
      ctx.fillText(value, canvas.width / 2, pad + qrSize + 40);
      ctx.font = "500 20px system-ui, sans-serif";
      ctx.fillText(name, canvas.width / 2, pad + qrSize + 72);
      if (shelfName) {
        ctx.fillStyle = "#64748b";
        ctx.font = "400 16px system-ui, sans-serif";
        ctx.fillText(shelfName, canvas.width / 2, pad + qrSize + 96);
      }

      URL.revokeObjectURL(url);

      const pngUrl = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = pngUrl;
      a.download = `etikett-${value.replace(/[^\w.-]+/g, "_")}.png`;
      a.click();
      setPrintMsg("Bild gespeichert — zum Drucken öffnen.");
    } catch (err) {
      setPrintMsg(
        err instanceof Error ? err.message : "Speichern fehlgeschlagen.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      data-print-label
      className="flex flex-col items-center gap-3 rounded-2xl border border-border bg-white p-5 text-center text-slate-900 shadow-sm print:border-0 print:shadow-none"
    >
      <div ref={qrRef}>
        <QRCodeSVG
          value={value}
          size={size}
          level="M"
          includeMargin
          className="rounded-md"
        />
      </div>
      <div>
        <p className="font-mono text-lg font-semibold tracking-wide">{value}</p>
        <p className="text-sm text-slate-600">{name}</p>
        {shelfName ? (
          <p className="text-xs text-slate-500">{shelfName}</p>
        ) : null}
      </div>
      {showPrint ? (
        <div className="flex w-full flex-col items-stretch gap-2 print:hidden sm:items-center">
          <Button
            type="button"
            variant="outline"
            className="w-full sm:w-auto"
            onClick={handlePrint}
          >
            <Printer data-icon="inline-start" />
            Etikett drucken
          </Button>
          <Button
            type="button"
            variant="secondary"
            className="w-full sm:w-auto"
            disabled={saving}
            onClick={() => void handleSaveImage()}
          >
            <Download data-icon="inline-start" />
            {saving ? "Speichert…" : "Als Bild speichern"}
          </Button>
          {printMsg ? (
            <p className="text-xs text-muted-foreground">{printMsg}</p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
