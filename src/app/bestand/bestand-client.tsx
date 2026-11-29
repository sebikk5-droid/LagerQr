"use client";

import { useEffect, useMemo, useState } from "react";
import { Printer, RefreshCw } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "cn";
import { getLocalDb } from "@/lib/local-db";
import { naturalCompare } from "@/lib/sort";
import type { Box, Part, Shelf } from "@/lib/types";
import { useOffline } from "@/components/offline-provider";

type Row = {
  shelfName: string;
  shelfLocation: string;
  boxCode: string;
  boxName: string;
  partName: string;
  sku: string;
  quantity: number;
  unit: string;
};

export default function BestandClient() {
  const { offline, lastMessage } = useOffline();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [printedAt, setPrintedAt] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const data = await loadInventory();
        if (!cancelled) setRows(buildRows(data));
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

  const totals = useMemo(() => {
    const parts = rows.length;
    const qty = rows.reduce((sum, row) => sum + Number(row.quantity || 0), 0);
    const shelves = new Set(rows.map((r) => r.shelfName)).size;
    const boxes = new Set(rows.map((r) => r.boxCode)).size;
    return { parts, qty, shelves, boxes };
  }, [rows]);

  function handlePrint() {
    setPrintedAt(
      new Date().toLocaleString("de-DE", {
        dateStyle: "medium",
        timeStyle: "short",
      }),
    );
    window.setTimeout(() => window.print(), 50);
  }

  return (
    <div className="space-y-5">
      <section className="print:hidden space-y-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
            Bestandsliste
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Alle Teile mit aktuellem Lagerstand — zum Ausdrucken oder Ablegen.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={cn(buttonVariants())}
            onClick={handlePrint}
            disabled={loading || rows.length === 0}
          >
            <Printer data-icon="inline-start" />
            Drucken
          </button>
          <button
            type="button"
            className={cn(buttonVariants({ variant: "outline" }))}
            onClick={() => window.location.reload()}
            disabled={loading}
          >
            <RefreshCw data-icon="inline-start" />
            Aktualisieren
          </button>
        </div>
        {offline ? (
          <p className="text-xs text-amber-800">
            Offline — Liste aus dem lokalen Speicher.
          </p>
        ) : null}
        {error ? (
          <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        ) : null}
      </section>

      <header className="hidden print:block mb-4 border-b border-black pb-3">
        <h1 className="text-xl font-bold">LagerQR — Bestandsliste</h1>
        <p className="text-sm">
          Stand: {printedAt ?? new Date().toLocaleString("de-DE")}
        </p>
        <p className="text-sm">
          {totals.shelves} Regale · {totals.boxes} Behälter · {totals.parts}{" "}
          Positionen · Summe Menge: {formatQty(totals.qty)}
        </p>
      </header>

      <div className="print:hidden grid grid-cols-2 gap-2 sm:grid-cols-4">
        <MiniStat label="Regale" value={loading ? "…" : String(totals.shelves)} />
        <MiniStat label="Behälter" value={loading ? "…" : String(totals.boxes)} />
        <MiniStat label="Positionen" value={loading ? "…" : String(totals.parts)} />
        <MiniStat
          label="Summe Menge"
          value={loading ? "…" : formatQty(totals.qty)}
        />
      </div>

      {loading ? (
        <div className="space-y-2 print:hidden">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-10 animate-pulse rounded-lg bg-muted/70" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card/50 px-4 py-8 text-center print:border-0">
          <p className="font-medium">Kein Bestand</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Noch keine Teile erfasst — zuerst Regale, Behälter und Teile anlegen.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border/80 bg-card/80 print:overflow-visible print:rounded-none print:border-0 print:bg-transparent">
          <table className="w-full min-w-[640px] border-collapse text-sm print:min-w-0">
            <thead>
              <tr className="border-b border-border bg-muted/50 text-left print:bg-transparent print:border-black">
                <th className="px-3 py-2 font-semibold">Regal</th>
                <th className="px-3 py-2 font-semibold">Behälter</th>
                <th className="px-3 py-2 font-semibold">Teil</th>
                <th className="px-3 py-2 font-semibold">Art.-Nr.</th>
                <th className="px-3 py-2 font-semibold text-right">Menge</th>
                <th className="px-3 py-2 font-semibold">Einheit</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr
                  key={`${row.boxCode}-${row.partName}-${index}`}
                  className="border-b border-border/70 print:border-black/40"
                >
                  <td className="px-3 py-2 align-top">
                    <div className="font-medium">{row.shelfName}</div>
                    {row.shelfLocation ? (
                      <div className="text-xs text-muted-foreground print:text-black/70">
                        {row.shelfLocation}
                      </div>
                    ) : null}
                  </td>
                  <td className="px-3 py-2 align-top">
                    <div className="font-mono text-xs">{row.boxCode}</div>
                    <div>{row.boxName}</div>
                  </td>
                  <td className="px-3 py-2 align-top font-medium">{row.partName}</td>
                  <td className="px-3 py-2 align-top text-muted-foreground print:text-black">
                    {row.sku || "—"}
                  </td>
                  <td className="px-3 py-2 align-top text-right font-mono tabular-nums">
                    {formatQty(row.quantity)}
                  </td>
                  <td className="px-3 py-2 align-top">{row.unit || "Stk"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border/80 bg-card/70 px-3 py-2">
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-0.5 font-heading text-lg font-semibold">{value}</p>
    </div>
  );
}

function formatQty(value: number) {
  return new Intl.NumberFormat("de-DE", {
    maximumFractionDigits: 3,
  }).format(Number(value) || 0);
}

async function loadInventory(): Promise<{
  shelves: Shelf[];
  boxes: Box[];
  parts: Part[];
}> {
  try {
    const res = await fetch("/api/sync");
    if (res.ok) {
      return (await res.json()) as {
        shelves: Shelf[];
        boxes: Box[];
        parts: Part[];
      };
    }
  } catch {
    // Fall through to local Dexie.
  }

  const db = getLocalDb();
  const [shelves, boxes, parts] = await Promise.all([
    db.shelves.toArray(),
    db.boxes.toArray(),
    db.parts.toArray(),
  ]);
  if (shelves.length === 0 && boxes.length === 0 && parts.length === 0) {
    throw new Error("Keine Daten — bitte online synchronisieren.");
  }
  return { shelves, boxes, parts };
}

function buildRows(data: {
  shelves: Shelf[];
  boxes: Box[];
  parts: Part[];
}): Row[] {
  const shelves = new Map(data.shelves.map((s) => [s.id, s]));
  const boxes = new Map(data.boxes.map((b) => [b.id, b]));
  const rows: Row[] = [];

  for (const part of data.parts) {
    const box = part.box_id ? boxes.get(part.box_id) : undefined;
    const shelf = box
      ? shelves.get(box.shelf_id)
      : part.shelf_id
        ? shelves.get(part.shelf_id)
        : undefined;
    rows.push({
      shelfName: shelf?.name ?? "Ohne Regal",
      shelfLocation: shelf?.location ?? "",
      boxCode: box?.code ?? "—",
      boxName: box?.name ?? "direkt am Regal",
      partName: part.name,
      sku: part.sku ?? "",
      quantity: Number(part.quantity) || 0,
      unit: part.unit || "Stk",
    });
  }

  rows.sort((a, b) => {
    const shelf = naturalCompare(a.shelfName, b.shelfName);
    if (shelf !== 0) return shelf;
    const box = naturalCompare(a.boxCode, b.boxCode);
    if (box !== 0) return box;
    return naturalCompare(a.partName, b.partName);
  });

  return rows;
}
