"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Html5Qrcode, Html5QrcodeSupportedFormats } from "html5-qrcode";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Camera, Keyboard } from "lucide-react";
import { resolveScannedCode } from "@/lib/scan-route";

const REGION_ID = "qr-reader";

export function QrScanner() {
  const router = useRouter();
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const handlingRef = useRef(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [manual, setManual] = useState("");
  const [mode, setMode] = useState<"camera" | "manual">("camera");

  useEffect(() => {
    return () => {
      const scanner = scannerRef.current;
      scannerRef.current = null;
      if (scanner?.isScanning) {
        void scanner.stop().catch(() => undefined);
      }
    };
  }, []);

  // Start camera only after the reader element is mounted (mode === camera).
  useEffect(() => {
    if (mode !== "camera") return;
    let cancelled = false;

    const timer = window.setTimeout(() => {
      if (!cancelled) void startCamera();
    }, 50);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  async function startCamera() {
    setError(null);
    handlingRef.current = false;

    const region = document.getElementById(REGION_ID);
    if (!region) {
      setError("Scanner-Bereich noch nicht bereit. Nochmal „Kamera“ tippen.");
      return;
    }

    try {
      if (!scannerRef.current) {
        scannerRef.current = new Html5Qrcode(REGION_ID, {
          formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
          verbose: false,
        });
      }
      const scanner = scannerRef.current;
      if (scanner.isScanning) {
        setRunning(true);
        return;
      }

      await scanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (decoded) => {
          if (handlingRef.current) return;
          handlingRef.current = true;
          void scanner
            .stop()
            .catch(() => undefined)
            .finally(() => {
              setRunning(false);
              void resolveScannedCode(decoded).then((href) => {
                router.push(withFromScan(href));
              });
            });
        },
        () => undefined,
      );
      setRunning(true);
    } catch {
      setError(
        "Kamera konnte nicht gestartet werden. Prüfe die Berechtigungen oder gib den Code manuell ein.",
      );
      setMode("manual");
      setRunning(false);
    }
  }

  async function stopCamera() {
    const scanner = scannerRef.current;
    if (scanner?.isScanning) {
      await scanner.stop().catch(() => undefined);
    }
    setRunning(false);
  }

  async function switchToManual() {
    await stopCamera();
    setMode("manual");
    setError(null);
  }

  function switchToCamera() {
    setError(null);
    setMode("camera");
  }

  function goManual(e: React.FormEvent) {
    e.preventDefault();
    if (!manual.trim()) return;
    void resolveScannedCode(manual).then((href) => {
      router.push(withFromScan(href));
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Button
          type="button"
          variant={mode === "camera" ? "default" : "outline"}
          onClick={switchToCamera}
        >
          <Camera data-icon="inline-start" />
          Kamera
        </Button>
        <Button
          type="button"
          variant={mode === "manual" ? "default" : "outline"}
          onClick={() => void switchToManual()}
        >
          <Keyboard data-icon="inline-start" />
          Code eingeben
        </Button>
      </div>

      {/* Keep reader node mounted so Html5Qrcode can restart after manual mode. */}
      <div className={mode === "camera" ? "space-y-3" : "hidden"}>
        <div
          id={REGION_ID}
          className="min-h-[260px] overflow-hidden rounded-2xl border border-border bg-slate-950/90"
        />
        {!running ? (
          <Button
            type="button"
            className="w-full"
            onClick={() => void startCamera()}
          >
            Scanner starten
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={() => void stopCamera()}
          >
            Kamera stoppen
          </Button>
        )}
        <p className="text-sm text-muted-foreground">
          QR von Regal, Behälter oder Teil scannen.
        </p>
      </div>

      {mode === "manual" ? (
        <form onSubmit={goManual} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="manual-code">Code</Label>
            <Input
              id="manual-code"
              value={manual}
              onChange={(e) => setManual(e.target.value)}
              placeholder="z. B. TEIL-01 / 11C / BEHÄLTER-A-01"
              autoCapitalize="characters"
              className="font-mono uppercase"
              autoFocus
            />
          </div>
          <Button type="submit" className="w-full" disabled={!manual.trim()}>
            Öffnen
          </Button>
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={switchToCamera}
          >
            <Camera data-icon="inline-start" />
            Zurück zur Kamera
          </Button>
        </form>
      ) : null}

      {error ? (
        <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function withFromScan(href: string): string {
  const [path, query = ""] = href.split("?");
  const params = new URLSearchParams(query);
  params.set("from", "skan");
  const q = params.toString();
  return q ? `${path}?${q}` : path;
}
