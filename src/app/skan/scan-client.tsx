"use client";

import { QrScanner } from "@/components/qr-scanner";

export default function ScanPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          QR scannen
        </h1>
        <p className="text-sm text-muted-foreground">
          Regal, Behälter oder Teil scannen. Bei Teilen: Entnahme, wenn jemand
          etwas mitnimmt.
        </p>
      </div>
      <div className="rounded-3xl border border-border/80 bg-card/80 p-4 shadow-sm">
        <QrScanner />
      </div>
    </div>
  );
}
