"use client";

import { useEffect, useMemo, useState } from "react";
import { Download, Printer, RefreshCw, Share2 } from "lucide-react";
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
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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

  function stampNow() {
    return new Date().toLocaleString("de-DE", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  }

  function handlePrint() {
    const stamp = stampNow();
    setPrintedAt(stamp);
    setActionMsg(null);

    // Give React a tick to paint the print header, then print this page
    // (no popup — popups trap phone users).
    window.setTimeout(() => {
      try {
        window.print();
        setActionMsg(
          "Wenn kein Druckdialog erscheint: „Teilen“ oder „CSV“ nutzen (iPhone).",
        );
      } catch {
        setActionMsg("Drucken nicht möglich — „Teilen“ oder „CSV“ nutzen.");
      }
    }, 100);
  }

  async function handleShare() {
    if (rows.length === 0 || busy) return;
    setBusy(true);
    setActionMsg(null);
    const stamp = stampNow();
    setPrintedAt(stamp);

    try {
      const html = buildPrintableHtml(rows, totals, stamp);
      const file = new File(
        [html],
        `bestandsliste-${stamp.replace(/[^\d]/g, "").slice(0, 12)}.html`,
        { type: "text/html" },
      );

      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: "LagerQR Bestandsliste",
          text: `Bestandsliste Stand ${stamp}`,
        });
        setActionMsg("Geteilt — in der Teilen-Liste oft auch „Drucken“.");
        return;
      }

      if (navigator.share) {
        await navigator.share({
          title: "LagerQR Bestandsliste",
          text: buildPlainText(rows, totals, stamp),
        });
        setActionMsg("Geteilt.");
        return;
      }

      // Desktop fallback: open printable HTML in same tab via blob navigation
      // would lose the app — instead download.
      downloadBlob(file, file.name);
      setActionMsg("HTML-Datei gespeichert — öffnen und drucken.");
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        setActionMsg(null);
        return;
      }
      setActionMsg(
        err instanceof Error ? err.message : "Teilen fehlgeschlagen.",
      );
    } finally {
      setBusy(false);
    }
  }

  function handleCsv() {
    if (rows.length === 0 || busy) return;
    setBusy(true);
    setActionMsg(null);
    try {
      const stamp = stampNow();
      const csv = buildCsv(rows);
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
      const name = `bestandsliste-${stamp.replace(/[^\d]/g, "").slice(0, 12)}.csv`;
      downloadBlob(blob, name);
      setActionMsg("CSV gespeichert — in Excel / Numbers öffnen oder drucken.");
    } catch (err) {
      setActionMsg(
        err instanceof Error ? err.message : "CSV-Export fehlgeschlagen.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div data-bestand-page className="space-y-5">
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
            disabled={loading || rows.length === 0 || busy}
          >
            <Printer data-icon="inline-start" />
            Drucken
          </button>
          <button
            type="button"
            className={cn(buttonVariants({ variant: "secondary" }))}
            onClick={() => void handleShare()}
            disabled={loading || rows.length === 0 || busy}
          >
            <Share2 data-icon="inline-start" />
            Teilen
          </button>
          <button
            type="button"
            className={cn(buttonVariants({ variant: "outline" }))}
            onClick={handleCsv}
            disabled={loading || rows.length === 0 || busy}
          >
            <Download data-icon="inline-start" />
            CSV
          </button>
          <button
            type="button"
            className={cn(buttonVariants({ variant: "outline" }))}
            onClick={() => window.location.reload()}
            disabled={loading || busy}
          >
            <RefreshCw data-icon="inline-start" />
            Aktualisieren
          </button>
        </div>
        {actionMsg ? (
          <p className="text-xs text-muted-foreground">{actionMsg}</p>
        ) : (
          <p className="text-xs text-muted-foreground">
            Am iPhone: <strong>Teilen</strong> → Drucker / Dateien. CSV für Excel.
          </p>
        )}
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

      <header className="mb-4 hidden border-b border-black pb-3 print:block">
        <h1 className="text-xl font-bold">LagerQR — Bestandsliste</h1>
        <p className="text-sm">
          Stand: {printedAt ?? new Date().toLocaleString("de-DE")}
        </p>
        <p className="text-sm">
          {totals.shelves} Regale · {totals.boxes} Behälter · {totals.parts}{" "}
          Positionen · Summe Menge: {formatQty(totals.qty)}
        </p>
      </header>

      <div className="grid grid-cols-2 gap-2 print:hidden sm:grid-cols-4">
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
              <tr className="border-b border-border bg-muted/50 text-left print:border-black print:bg-transparent">
                <th className="px-3 py-2 font-semibold">Regal</th>
                <th className="px-3 py-2 font-semibold">Behälter</th>
                <th className="px-3 py-2 font-semibold">Teil</th>
                <th className="px-3 py-2 font-semibold">Art.-Nr.</th>
                <th className="px-3 py-2 text-right font-semibold">Menge</th>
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
                  <td className="px-3 py-2 align-top font-medium">
                    {row.partName}
                  </td>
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

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function csvCell(value: string | number) {
  const text = String(value ?? "");
  if (/[",\n;]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

function buildCsv(rows: Row[]) {
  const header = [
    "Regal",
    "Standort",
    "Behälter-Code",
    "Behälter",
    "Teil",
    "Art.-Nr.",
    "Menge",
    "Einheit",
  ];
  const lines = [
    header.join(";"),
    ...rows.map((row) =>
      [
        csvCell(row.shelfName),
        csvCell(row.shelfLocation),
        csvCell(row.boxCode),
        csvCell(row.boxName),
        csvCell(row.partName),
        csvCell(row.sku),
        csvCell(formatQty(row.quantity)),
        csvCell(row.unit),
      ].join(";"),
    ),
  ];
  // Excel-friendly BOM for German Excel
  return `\uFEFF${lines.join("\n")}`;
}

function buildPlainText(
  rows: Row[],
  totals: { parts: number; qty: number; shelves: number; boxes: number },
  stamp: string,
) {
  const lines = [
    "LagerQR — Bestandsliste",
    `Stand: ${stamp}`,
    `${totals.shelves} Regale · ${totals.boxes} Behälter · ${totals.parts} Positionen · Summe: ${formatQty(totals.qty)}`,
    "",
    ...rows.map(
      (row) =>
        `${row.shelfName} | ${row.boxCode} ${row.boxName} | ${row.partName} (${row.sku || "—"}) | ${formatQty(row.quantity)} ${row.unit}`,
    ),
  ];
  return lines.join("\n");
}

function buildPrintableHtml(
  rows: Row[],
  totals: { parts: number; qty: number; shelves: number; boxes: number },
  stamp: string,
) {
  const bodyRows = rows
    .map(
      (row) => `<tr>
  <td>${escapeHtml(row.shelfName)}${row.shelfLocation ? `<br/><small>${escapeHtml(row.shelfLocation)}</small>` : ""}</td>
  <td><code>${escapeHtml(row.boxCode)}</code><br/>${escapeHtml(row.boxName)}</td>
  <td>${escapeHtml(row.partName)}</td>
  <td>${escapeHtml(row.sku || "—")}</td>
  <td style="text-align:right">${escapeHtml(formatQty(row.quantity))}</td>
  <td>${escapeHtml(row.unit || "Stk")}</td>
</tr>`,
    )
    .join("\n");

  return `<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>LagerQR Bestandsliste</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #111; margin: 16px; }
    h1 { font-size: 20px; margin: 0 0 6px; }
    p { margin: 0 0 4px; font-size: 13px; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 12px; }
    th, td { border-bottom: 1px solid #ccc; padding: 6px 4px; text-align: left; vertical-align: top; }
    th { border-bottom: 2px solid #111; }
    code { font-family: ui-monospace, monospace; font-size: 11px; }
    @media print { body { margin: 8mm; } }
  </style>
</head>
<body>
  <h1>LagerQR — Bestandsliste</h1>
  <p>Stand: ${escapeHtml(stamp)}</p>
  <p>${totals.shelves} Regale · ${totals.boxes} Behälter · ${totals.parts} Positionen · Summe Menge: ${escapeHtml(formatQty(totals.qty))}</p>
  <table>
    <thead>
      <tr>
        <th>Regal</th><th>Behälter</th><th>Teil</th><th>Art.-Nr.</th><th>Menge</th><th>Einheit</th>
      </tr>
    </thead>
    <tbody>
      ${bodyRows}
    </tbody>
  </table>
  <script>
    setTimeout(function () {
      try { window.print(); } catch (e) {}
    }, 300);
  </script>
</body>
</html>`;
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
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
