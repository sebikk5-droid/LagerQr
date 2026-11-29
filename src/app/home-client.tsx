"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Boxes,
  ClipboardList,
  Download,
  Package,
  ScanLine,
  Sparkles,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "cn";
import type { Shelf } from "@/lib/types";
import { listShelves } from "@/lib/inventory";
import { useOffline } from "@/components/offline-provider";

export default function HomePage() {
  const { lastMessage } = useOffline();
  const [shelves, setShelves] = useState<Shelf[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportMsg, setExportMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const data = await listShelves();
        if (!cancelled) setShelves(data);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Ladefehler");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [lastMessage]);

  const boxTotal = shelves.reduce((sum, s) => sum + Number(s.box_count ?? 0), 0);

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-3xl border border-border/80 bg-[linear-gradient(145deg,#1b2d45_0%,#243b55_48%,#3a4d3a_100%)] px-6 py-8 text-white shadow-lg">
        <div
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 20%, rgba(251,191,36,0.35), transparent 40%), radial-gradient(circle at 80% 0%, rgba(148,163,184,0.35), transparent 35%)",
          }}
        />
        <div className="relative space-y-4">
          <p className="inline-flex items-center gap-1.5 text-sm text-amber-200/90">
            <Sparkles className="size-3.5" />
            Firmeneigene Inventur · auch offline
          </p>
          <h1 className="max-w-xl font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
            Behälter scannen — sofort sehen, was drin ist
          </h1>
          <p className="max-w-lg text-sm leading-relaxed text-slate-200/90 sm:text-base">
            Auf dem iPhone: Safari → Teilen → Zum Home-Bildschirm. Offline
            speichern, später synchronisieren.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Link
              href="/skan"
              className={cn(
                buttonVariants({ size: "lg" }),
                "bg-amber-500 text-slate-950 hover:bg-amber-400",
              )}
            >
              <ScanLine data-icon="inline-start" />
              QR scannen
            </Link>
            <Link
              href="/regaly"
              className={cn(
                buttonVariants({ size: "lg", variant: "outline" }),
                "border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white",
              )}
            >
              <Boxes data-icon="inline-start" />
              Regale ansehen
            </Link>
            <Link
              href="/bestand"
              className={cn(
                buttonVariants({ size: "lg", variant: "outline" }),
                "border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white",
              )}
            >
              <ClipboardList data-icon="inline-start" />
              Bestand drucken
            </Link>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat label="Regale" value={loading ? "…" : String(shelves.length)} />
        <Stat label="Behälter" value={loading ? "…" : String(boxTotal)} />
        <Stat
          label="Schnellaktion"
          value="Scan"
          className="col-span-2 sm:col-span-1"
          href="/skan"
        />
      </section>

      <section className="rounded-2xl border border-border/80 bg-card/70 px-4 py-4 space-y-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">
            Liste & Sicherung
          </h2>
          <p className="text-sm text-muted-foreground">
            Bestandsliste drucken oder Cloud-Daten als JSON sichern.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/bestand"
            className={cn(buttonVariants({ variant: "outline" }))}
          >
            <ClipboardList data-icon="inline-start" />
            Bestandsliste
          </Link>
          <button
            type="button"
            className={cn(buttonVariants({ variant: "outline" }))}
            disabled={exporting}
            onClick={() => {
              void (async () => {
                setExporting(true);
                setExportMsg(null);
                try {
                  const res = await fetch("/api/export");
                  if (!res.ok) {
                    throw new Error(
                      "Backup fehlgeschlagen — bitte neu anmelden.",
                    );
                  }
                  const blob = await res.blob();
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  const stamp = new Date().toISOString().slice(0, 10);
                  a.href = url;
                  a.download = `lagerqr-backup-${stamp}.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                  setExportMsg("Backup gespeichert.");
                } catch (err) {
                  setExportMsg(
                    err instanceof Error
                      ? err.message
                      : "Backup fehlgeschlagen.",
                  );
                } finally {
                  setExporting(false);
                }
              })();
            }}
          >
            <Download data-icon="inline-start" />
            {exporting ? "Wird geladen…" : "Backup herunterladen"}
          </button>
        </div>
        {exportMsg ? (
          <p className="text-xs text-muted-foreground">{exportMsg}</p>
        ) : null}
      </section>

      <section className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">Regale</h2>
            <p className="text-sm text-muted-foreground">
              Wähle ein Regal, um Behälter und QR-Codes zu sehen.
            </p>
          </div>
          <Link
            href="/regaly"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            Alle
            <ArrowRight data-icon="inline-end" />
          </Link>
        </div>

        {error ? (
          <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        ) : null}

        {loading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-16 animate-pulse rounded-2xl bg-muted/70"
              />
            ))}
          </div>
        ) : shelves.length === 0 ? (
          <EmptyShelves />
        ) : (
          <ul className="space-y-2">
            {shelves.slice(0, 5).map((shelf) => (
              <li key={shelf.id}>
                <Link
                  href={`/regaly?open=${encodeURIComponent(shelf.id)}`}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-border/80 bg-card/80 px-4 py-3 transition hover:border-primary/30 hover:bg-card"
                >
                  <div>
                    <p className="font-medium">{shelf.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {shelf.location || "Ohne Standort"}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">
                    <Package className="size-3.5" />
                    {shelf.box_count ?? 0}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Stat({
  label,
  value,
  href,
  className = "",
}: {
  label: string;
  value: string;
  href?: string;
  className?: string;
}) {
  const content = (
    <div
      className={`rounded-2xl border border-border/80 bg-card/70 px-4 py-3 ${className}`}
    >
      <p className="text-xs uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 font-heading text-2xl font-semibold tracking-tight">
        {value}
      </p>
    </div>
  );
  return href ? <Link href={href}>{content}</Link> : content;
}

function EmptyShelves() {
  return (
    <div className="rounded-2xl border border-dashed border-border bg-card/50 px-4 py-8 text-center">
      <p className="font-medium">Keine Regale</p>
      <p className="mt-1 text-sm text-muted-foreground">
        Lege zuerst ein Regal an, danach Behälter mit QR-Codes.
      </p>
      <Link href="/regaly" className={cn(buttonVariants(), "mt-4 inline-flex")}>
        Regal hinzufügen
      </Link>
    </div>
  );
}
