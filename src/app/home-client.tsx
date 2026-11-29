"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Boxes, Package, ScanLine, Sparkles } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "cn";
import type { Shelf } from "@/lib/types";

export default function HomePage() {
  const [shelves, setShelves] = useState<Shelf[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch("/api/shelves");
        if (!res.ok) throw new Error("Nie udało się wczytać regałów.");
        const data = (await res.json()) as Shelf[];
        if (!cancelled) setShelves(data);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Błąd ładowania");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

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
            Inwentaryzacja firmowa
          </p>
          <h1 className="max-w-xl font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
            Zeskanuj pudło — od razu wiesz, co w nim jest
          </h1>
          <p className="max-w-lg text-sm leading-relaxed text-slate-200/90 sm:text-base">
            Każdy pojemnik ma kod QR. Po skanowaniu widzisz części i możesz
            od razu zrobić korektę stanu.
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
              Skanuj QR
            </Link>
            <Link
              href="/regaly"
              className={cn(
                buttonVariants({ size: "lg", variant: "outline" }),
                "border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white",
              )}
            >
              <Boxes data-icon="inline-start" />
              Przeglądaj regały
            </Link>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat label="Regały" value={loading ? "…" : String(shelves.length)} />
        <Stat label="Pojemniki" value={loading ? "…" : String(boxTotal)} />
        <Stat
          label="Szybka akcja"
          value="Skan"
          className="col-span-2 sm:col-span-1"
          href="/skan"
        />
      </section>

      <section className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">Regały</h2>
            <p className="text-sm text-muted-foreground">
              Wybierz regał, żeby zobaczyć pojemniki i ich kody QR.
            </p>
          </div>
          <Link
            href="/regaly"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            Wszystkie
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
                  href={`/regaly/${shelf.id}`}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-border/80 bg-card/80 px-4 py-3 transition hover:border-primary/30 hover:bg-card"
                >
                  <div>
                    <p className="font-medium">{shelf.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {shelf.location || "Bez lokalizacji"}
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
      <p className="font-medium">Brak regałów</p>
      <p className="mt-1 text-sm text-muted-foreground">
        Dodaj pierwszy regał, potem pojemniki z kodami QR.
      </p>
      <Link href="/regaly" className={cn(buttonVariants(), "mt-4 inline-flex")}>
        Dodaj regał
      </Link>
    </div>
  );
}
