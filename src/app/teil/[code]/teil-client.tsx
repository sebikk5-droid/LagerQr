"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  Minus,
  PackageMinus,
  Pencil,
  QrCode,
  ScanLine,
  Trash2,
} from "lucide-react";
import { PartEditDialog } from "@/components/part-edit-dialog";
import { QrCodeCard } from "@/components/qr-code-card";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "cn";
import type { Part } from "@/lib/types";
import {
  adjustPart,
  deletePart,
  getPartByCode,
  syncNow,
} from "@/lib/inventory";
import { getLocalDb } from "@/lib/local-db";
import { useOffline } from "@/components/offline-provider";

export default function TeilClient() {
  const params = useParams<{ code: string }>();
  const search = useSearchParams();
  const router = useRouter();
  const { lastMessage } = useOffline();
  const code = decodeURIComponent(params.code || "");
  const fromScan = search.get("from") === "skan";

  const [part, setPart] = useState<Part | null>(null);
  const [backHref, setBackHref] = useState("/skan");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [takeQty, setTakeQty] = useState("1");
  const [saving, setSaving] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await syncNow();
      const data = await getPartByCode(code);
      if (!data) throw new Error("Teil nicht gefunden.");
      setPart(data);
      if (fromScan) {
        setBackHref("/skan");
      } else if (data.box_id) {
        const box = await getLocalDb().boxes.get(data.box_id);
        setBackHref(
          box
            ? `/behaelter/${encodeURIComponent(box.code)}`
            : "/regaly",
        );
      } else if (data.shelf_id) {
        setBackHref(`/regaly?open=${encodeURIComponent(data.shelf_id)}`);
      } else {
        setBackHref("/skan");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ladefehler");
      setPart(null);
    } finally {
      setLoading(false);
    }
  }, [code, fromScan]);

  useEffect(() => {
    void load();
  }, [load, lastMessage]);

  async function take() {
    if (!part || saving) return;
    const amount = Number(takeQty);
    if (Number.isNaN(amount) || amount <= 0) {
      setMsg("Bitte eine gültige Menge eingeben.");
      return;
    }
    const current = Number(part.quantity);
    if (amount > current) {
      setMsg(`Nur ${current} ${part.unit} verfügbar.`);
      return;
    }
    setSaving(true);
    setMsg(null);
    try {
      const next = current - amount;
      const updated = await adjustPart({
        id: part.id,
        quantity: next,
        adjustment_note: `Entnahme ${amount} ${part.unit}`,
      });
      setPart(updated);
      setMsg(
        next === 0
          ? "Alles entnommen — Bestand ist 0."
          : `${amount} ${part.unit} entnommen. Neu: ${next} ${part.unit}`,
      );
      setTakeQty("1");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Fehler bei Entnahme");
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!part) return;
    const ok = window.confirm(
      `Teil „${part.name}“ (${part.code}) wirklich löschen?`,
    );
    if (!ok) return;
    setSaving(true);
    try {
      await deletePart(part.id);
      router.push("/skan");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Löschfehler");
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-3">
        <div className="h-8 w-40 animate-pulse rounded-lg bg-muted/70" />
        <div className="h-40 animate-pulse rounded-2xl bg-muted/70" />
      </div>
    );
  }

  if (error || !part) {
    return (
      <div className="space-y-4">
        <Link
          href="/skan"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          Scanner
        </Link>
        <div className="rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-6">
          <p className="font-medium text-destructive">
            {error || "Teil nicht gefunden"}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Code <span className="font-mono">{code}</span> prüfen.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href={backHref}
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" />
            {fromScan ? "Zurück zum Scanner" : "Zurück"}
          </Link>
          <Link
            href="/skan"
            className={cn(
              buttonVariants({ variant: fromScan ? "default" : "outline", size: "sm" }),
              "inline-flex",
            )}
          >
            <ScanLine className="size-3.5" />
            Weiter scannen
          </Link>
        </div>
        <div>
          <p className="font-mono text-sm font-semibold tracking-wide text-amber-800">
            {part.code}
          </p>
          <h1 className="font-heading text-2xl font-semibold tracking-tight">
            {part.name}
          </h1>
          <p className="font-mono text-sm text-muted-foreground">
            Art.-Nr. {part.sku || "—"}
          </p>
          <p className="mt-1 text-lg font-semibold tabular-nums">
            Bestand: {Number(part.quantity)} {part.unit}
          </p>
        </div>
      </div>

      <section className="space-y-3 rounded-2xl border border-border/80 bg-card/80 px-4 py-4">
        <h2 className="flex items-center gap-2 font-semibold tracking-tight">
          <PackageMinus className="size-4" />
          Entnehmen
        </h2>
        <p className="text-sm text-muted-foreground">
          Wenn jemand das Teil mitnimmt — Menge abziehen.
        </p>
        <div className="flex items-end gap-2">
          <div className="min-w-0 flex-1 space-y-1.5">
            <Label htmlFor="take-qty">Menge</Label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className={cn(buttonVariants({ variant: "outline", size: "icon" }))}
                onClick={() =>
                  setTakeQty((q) => String(Math.max(1, Number(q || 1) - 1)))
                }
                aria-label="Verringern"
              >
                <Minus className="size-4" />
              </button>
              <Input
                id="take-qty"
                type="number"
                min={1}
                step="any"
                value={takeQty}
                onChange={(e) => setTakeQty(e.target.value)}
                className="text-center font-mono text-lg"
              />
            </div>
          </div>
          <button
            type="button"
            className={cn(buttonVariants({ size: "lg" }))}
            disabled={saving || Number(part.quantity) <= 0}
            onClick={() => void take()}
          >
            {saving ? "…" : "Entnehmen"}
          </button>
        </div>
        {msg ? (
          <p className="text-sm text-muted-foreground">{msg}</p>
        ) : null}
      </section>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={cn(buttonVariants({ variant: "outline" }))}
          onClick={() => setEditOpen(true)}
        >
          <Pencil className="size-4" />
          Bearbeiten
        </button>
        <button
          type="button"
          className={cn(buttonVariants({ variant: "outline" }))}
          onClick={() => setShowQr((v) => !v)}
        >
          <QrCode className="size-4" />
          {showQr ? "QR ausblenden" : "QR anzeigen"}
        </button>
        <button
          type="button"
          className={cn(buttonVariants({ variant: "outline" }))}
          disabled={saving}
          onClick={() => void remove()}
        >
          <Trash2 className="size-4" />
          Teil löschen
        </button>
      </div>

      {showQr ? <QrCodeCard code={part.code} name={part.name} /> : null}

      <PartEditDialog
        part={part}
        open={editOpen}
        onOpenChange={setEditOpen}
        onSaved={(updated) => setPart(updated)}
      />
    </div>
  );
}
