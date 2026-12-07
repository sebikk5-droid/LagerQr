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
  MARKLIFE_HEIGHT_PX,
  MARKLIFE_WIDTH_PX,
  STRIP_HEIGHT_MM,
  STRIP_WIDTH_MM,
  printQrLabel,
  renderMarklifeStripPng,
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

  function svgMarkup(): string {
    const svg = qrRef.current?.querySelector("svg");
    if (!svg) throw new Error("QR nicht gefunden.");
    if (!svg.getAttribute("xmlns")) {
      svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    }
    return svg.outerHTML;
  }

  async function makeMarklifeBlob(): Promise<Blob> {
    return renderMarklifeStripPng({
      code,
      name,
      shelfName,
      svgMarkup: svgMarkup(),
    });
  }

  async function handleMarklifeShare() {
    setBusy(true);
    setMsg(null);
    try {
      const blob = await makeMarklifeBlob();
      const file = new File(
        [blob],
        `marklife-${code || "qr"}-40x12.png`,
        { type: "image/png" },
      );

      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(blob);
      });

      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `MarkLife ${code}`,
          text: `${name} — 40×12 mm für MarkLife-App`,
        });
        setMsg(
          "Geteilt — in der Liste „Marklife“ / „Bilder“ wählen, dann in der App Größe 40×12 mm.",
        );
        return;
      }

      if (navigator.share) {
        const url = URL.createObjectURL(blob);
        try {
          await navigator.share({
            title: `MarkLife ${code}`,
            text: `${name} (${code})`,
            url,
          });
          setMsg("Geteilt — Bild in der MarkLife-App öffnen.");
        } finally {
          URL.revokeObjectURL(url);
        }
        return;
      }

      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = file.name;
      a.click();
      setMsg("PNG gespeichert — in MarkLife-App importieren (40×12 mm).");
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        setMsg(null);
        return;
      }
      setMsg(err instanceof Error ? err.message : "Senden fehlgeschlagen.");
    } finally {
      setBusy(false);
    }
  }

  async function handlePrint() {
    setMsg(null);
    setBusy(true);
    try {
      const result = await printQrLabel({
        code,
        name,
        shelfName,
        svgMarkup: svgMarkup(),
      });
      setMsg(
        result.ok
          ? "Falls leer: besser „An MarkLife senden“ (App)."
          : result.reason || "Besser: „An MarkLife senden“.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleSave() {
    setBusy(true);
    setMsg(null);
    try {
      const blob = await makeMarklifeBlob();
      const url = URL.createObjectURL(blob);
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });
      const a = document.createElement("a");
      a.href = url;
      a.download = `marklife-${code || "qr"}-40x12.png`;
      a.click();
      setMsg(
        `PNG ${MARKLIFE_WIDTH_PX}×${MARKLIFE_HEIGHT_PX} px — in MarkLife öffnen, Größe 40×12 mm.`,
      );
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

      <div
        ref={qrRef}
        className="etikett-qr pointer-events-none absolute -left-[9999px] opacity-0"
        aria-hidden
      >
        <QRCodeSVG
          value={code}
          size={512}
          level="M"
          includeMargin
          bgColor="#ffffff"
          fgColor="#000000"
        />
      </div>

      <section className="space-y-2 print:hidden">
        <p className="text-xs font-medium text-muted-foreground">
          MarkLife-Streifen {STRIP_WIDTH_MM}&nbsp;×&nbsp;{STRIP_HEIGHT_MM}&nbsp;mm
          (ca. 4&nbsp;×&nbsp;1,2&nbsp;cm)
        </p>
        <div
          className="flex items-center gap-2 rounded-lg border border-border bg-white px-2 py-1.5 text-black shadow-sm"
          style={{
            width: "100%",
            maxWidth: "20rem",
            aspectRatio: `${STRIP_WIDTH_MM} / ${STRIP_HEIGHT_MM}`,
          }}
        >
          <div className="shrink-0" style={{ width: "26%" }}>
            <QRCodeSVG
              value={code}
              size={96}
              level="M"
              includeMargin={false}
              bgColor="#ffffff"
              fgColor="#000000"
              className="h-auto w-full"
            />
          </div>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate font-mono text-sm font-bold tracking-wide">
              {title}
            </p>
            <p className="truncate text-xs font-semibold">{name}</p>
            {shelfName ? (
              <p className="truncate text-[10px] text-slate-600">{shelfName}</p>
            ) : null}
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          MarkLife druckt am besten über die <strong>Marklife-App</strong>{" "}
          (Bluetooth). PNG ist schon {MARKLIFE_WIDTH_PX}×{MARKLIFE_HEIGHT_PX}
          &nbsp;px (203&nbsp;dpi).
        </p>
      </section>

      <div className="space-y-2 print:hidden">
        <Button
          type="button"
          className="w-full"
          disabled={busy}
          onClick={() => void handleMarklifeShare()}
        >
          <Share2 data-icon="inline-start" />
          {busy ? "Vorbereitung…" : "An MarkLife senden"}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="w-full"
          disabled={busy}
          onClick={() => void handleSave()}
        >
          <Download data-icon="inline-start" />
          MarkLife-PNG speichern
        </Button>
        <Button
          type="button"
          variant="secondary"
          className="w-full"
          disabled={busy}
          onClick={() => void handlePrint()}
        >
          <Printer data-icon="inline-start" />
          System-Druck (Fallback)
        </Button>
        {msg ? (
          <p className="text-center text-xs text-muted-foreground">{msg}</p>
        ) : (
          <ol className="list-decimal space-y-1 pl-4 text-left text-xs text-muted-foreground">
            <li>„An MarkLife senden“ tippen</li>
            <li>App <strong>Marklife</strong> wählen</li>
            <li>Etikettengröße <strong>40×12 mm</strong> einstellen</li>
            <li>Drucken</li>
          </ol>
        )}
        {previewUrl ? (
          <div className="overflow-hidden rounded-2xl border border-border bg-white p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt={`MarkLife ${code}`}
              className="mx-auto h-auto w-full max-w-[320px] border border-dashed border-slate-300"
              style={{ imageRendering: "pixelated" }}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
