"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowLeft,
  Download,
  ExternalLink,
  ImageIcon,
  Printer,
  Share2,
} from "lucide-react";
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

/** Official app for Pristar P15 (same OEM stack as Marklife). */
const MARKLIFE_APP_STORE =
  "https://apps.apple.com/app/marklife/id1540535142";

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

  async function makeLabelBlob(): Promise<Blob> {
    return renderMarklifeStripPng({
      code,
      name,
      shelfName,
      svgMarkup: svgMarkup(),
    });
  }

  async function preparePreview(): Promise<string> {
    const blob = await makeLabelBlob();
    const url = URL.createObjectURL(blob);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return url;
    });
    return url;
  }

  /** Step 1 for Pristar P15: get PNG into Photos (Marklife is rarely in Share sheet). */
  async function handleSaveToPhotos() {
    setBusy(true);
    setMsg(null);
    try {
      const blob = await makeLabelBlob();
      const file = new File([blob], `pristar-p15-${code || "qr"}-40x12.png`, {
        type: "image/png",
      });
      const url = URL.createObjectURL(blob);
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });

      // iOS share sheet usually offers „Bilder speichern“ even without Marklife.
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `P15 ${code}`,
        });
        setMsg(
          "Im Teilen-Menü „Bilder speichern“ / „Fotos“ tippen. Danach App Marklife öffnen.",
        );
        return;
      }

      setMsg(
        "Bild unten lange drücken → „Bild sichern“. Dann Marklife öffnen und Bild einfügen.",
      );
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        setMsg(null);
        return;
      }
      setMsg(err instanceof Error ? err.message : "Speichern fehlgeschlagen.");
    } finally {
      setBusy(false);
    }
  }

  async function handleShowImage() {
    setBusy(true);
    setMsg(null);
    try {
      await preparePreview();
      setMsg(
        "Bild unten lange drücken → „Bild sichern“. Danach Marklife → Bild aus Fotos.",
      );
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Bild fehlgeschlagen.");
    } finally {
      setBusy(false);
    }
  }

  async function handleShareGeneric() {
    setBusy(true);
    setMsg(null);
    try {
      const blob = await makeLabelBlob();
      const file = new File([blob], `pristar-p15-${code || "qr"}.png`, {
        type: "image/png",
      });
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(blob);
      });

      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `P15 ${code}` });
        setMsg(
          "Marklife steht oft nicht in der Liste — „Bilder speichern“ wählen.",
        );
        return;
      }

      if (navigator.share) {
        const url = URL.createObjectURL(blob);
        try {
          await navigator.share({ title: `P15 ${code}`, url });
        } finally {
          URL.revokeObjectURL(url);
        }
        return;
      }

      setMsg("Teilen nicht verfügbar — Bild anzeigen und lange drücken.");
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
          ? "Pristar P15 braucht meist die Marklife-App — Bild in Fotos speichern."
          : "Für Pristar P15: Bild in Fotos speichern, dann Marklife.",
      );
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
          Pristar P15 · Streifen {STRIP_WIDTH_MM}&nbsp;×&nbsp;{STRIP_HEIGHT_MM}
          &nbsp;mm · PNG {MARKLIFE_WIDTH_PX}×{MARKLIFE_HEIGHT_PX}px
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
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950">
          Pristar P15 nutzt die App <strong>Marklife</strong> (nicht
          „Pristar“). Marklife erscheint oft <strong>nicht</strong> im
          Teilen-Menü — Bild zuerst in <strong>Fotos</strong> speichern.
        </p>
      </section>

      <div className="space-y-2 print:hidden">
        <Button
          type="button"
          className="w-full"
          disabled={busy}
          onClick={() => void handleSaveToPhotos()}
        >
          <Download data-icon="inline-start" />
          {busy ? "Vorbereitung…" : "1. In Fotos speichern"}
        </Button>
        <Button
          type="button"
          variant="secondary"
          className="w-full"
          disabled={busy}
          onClick={() => void handleShowImage()}
        >
          <ImageIcon data-icon="inline-start" />
          Bild zeigen (lange drücken)
        </Button>
        <a
          href={MARKLIFE_APP_STORE}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(buttonVariants({ variant: "outline" }), "w-full")}
        >
          <ExternalLink data-icon="inline-start" />
          Marklife App öffnen / laden
        </a>
        <Button
          type="button"
          variant="outline"
          className="w-full"
          disabled={busy}
          onClick={() => void handleShareGeneric()}
        >
          <Share2 data-icon="inline-start" />
          Teilen…
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="w-full"
          disabled={busy}
          onClick={() => void handlePrint()}
        >
          <Printer data-icon="inline-start" />
          System-Druck (meist ungeeignet)
        </Button>

        {msg ? (
          <p className="text-center text-xs text-muted-foreground">{msg}</p>
        ) : (
          <ol className="list-decimal space-y-1.5 pl-4 text-left text-xs text-muted-foreground">
            <li>
              <strong>In Fotos speichern</strong> → im Menü „Bilder speichern“
            </li>
            <li>
              App <strong>Marklife</strong> öffnen (für Pristar P15)
            </li>
            <li>
              Drucker in der App verbinden (nicht in iPhone-Bluetooth-Einstellungen)
            </li>
            <li>
              Neues Etikett · Größe <strong>40×12 mm</strong> · Element{" "}
              <strong>Bild</strong> · Foto aus der Mediathek wählen · Drucken
            </li>
          </ol>
        )}

        {previewUrl ? (
          <div className="space-y-2 overflow-hidden rounded-2xl border border-border bg-white p-3">
            <p className="text-center text-[11px] text-muted-foreground">
              Lange auf das Bild drücken → „Bild sichern“
            </p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt={`Pristar P15 ${code}`}
              className="mx-auto h-auto w-full max-w-[320px] border border-dashed border-slate-300"
              style={{ imageRendering: "pixelated" }}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
