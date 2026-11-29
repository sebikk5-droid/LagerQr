"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Html5Qrcode, Html5QrcodeSupportedFormats } from "html5-qrcode";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Camera, Keyboard } from "lucide-react";

const REGION_ID = "qr-reader";

function normalizeCode(raw: string): string {
  const trimmed = raw.trim();
  try {
    const url = new URL(trimmed);
    const parts = url.pathname.split("/").filter(Boolean);
    const behaelterIdx = parts.findIndex(
      (p) => p === "behaelter" || p === "pudlo",
    );
    if (behaelterIdx >= 0 && parts[behaelterIdx + 1]) {
      return decodeURIComponent(parts[behaelterIdx + 1]).toUpperCase();
    }
  } catch {
    // not a URL
  }
  return trimmed.toUpperCase();
}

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

  async function startCamera() {
    setError(null);
    handlingRef.current = false;
    try {
      if (!scannerRef.current) {
        scannerRef.current = new Html5Qrcode(REGION_ID, {
          formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
          verbose: false,
        });
      }
      const scanner = scannerRef.current;
      if (scanner.isScanning) return;

      await scanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (decoded) => {
          if (handlingRef.current) return;
          handlingRef.current = true;
          const code = normalizeCode(decoded);
          void scanner
            .stop()
            .catch(() => undefined)
            .finally(() => {
              setRunning(false);
              router.push(`/behaelter/${encodeURIComponent(code)}`);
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

  function goManual(e: React.FormEvent) {
    e.preventDefault();
    const code = normalizeCode(manual);
    if (!code) return;
    router.push(`/behaelter/${encodeURIComponent(code)}`);
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Button
          type="button"
          variant={mode === "camera" ? "default" : "outline"}
          onClick={() => {
            setMode("camera");
            void startCamera();
          }}
        >
          <Camera data-icon="inline-start" />
          Kamera
        </Button>
        <Button
          type="button"
          variant={mode === "manual" ? "default" : "outline"}
          onClick={() => {
            void stopCamera();
            setMode("manual");
          }}
        >
          <Keyboard data-icon="inline-start" />
          Code eingeben
        </Button>
      </div>

      {mode === "camera" ? (
        <div className="space-y-3">
          <div
            id={REGION_ID}
            className="overflow-hidden rounded-2xl border border-border bg-slate-950/90 min-h-[260px]"
          />
          {!running ? (
            <Button type="button" className="w-full" onClick={() => void startCamera()}>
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
            Richte die Kamera auf den QR-Code am Behälter.
          </p>
        </div>
      ) : (
        <form onSubmit={goManual} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="manual-code">Behältercode</Label>
            <Input
              id="manual-code"
              value={manual}
              onChange={(e) => setManual(e.target.value)}
              placeholder="z. B. BEHÄLTER-A-01"
              autoCapitalize="characters"
              className="font-mono uppercase"
            />
          </div>
          <Button type="submit" className="w-full" disabled={!manual.trim()}>
            Behälter öffnen
          </Button>
        </form>
      )}

      {error ? (
        <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
