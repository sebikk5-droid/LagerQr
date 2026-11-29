"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  ClipboardList,
  Plus,
  QrCode,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { PartAdjustDialog } from "@/components/part-adjust-dialog";
import { QrCodeCard } from "@/components/qr-code-card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "cn";
import type { BoxDetail, Part } from "@/lib/types";

export default function BoxPage() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const code = decodeURIComponent(params.code);

  const [box, setBox] = useState<BoxDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showQr, setShowQr] = useState(false);
  const [adjustPart, setAdjustPart] = useState<Part | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [partName, setPartName] = useState("");
  const [sku, setSku] = useState("");
  const [quantity, setQuantity] = useState("0");
  const [unit, setUnit] = useState("Stk");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deletingBox, setDeletingBox] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/boxes/${encodeURIComponent(code)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Behälter nicht gefunden.");
      setBox(data as BoxDetail);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ladefehler");
      setBox(null);
    } finally {
      setLoading(false);
    }
  }, [code]);

  useEffect(() => {
    void load();
  }, [load]);

  async function addPart(e: React.FormEvent) {
    e.preventDefault();
    if (!box) return;
    setSaving(true);
    setFormError(null);
    try {
      const res = await fetch("/api/parts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          box_id: box.id,
          name: partName,
          sku,
          quantity: Number(quantity),
          unit,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Hinzufügen fehlgeschlagen.");
      setBox((prev) =>
        prev
          ? {
              ...prev,
              parts: [...prev.parts, data as Part].sort((a, b) =>
                a.name.localeCompare(b.name, "de"),
              ),
            }
          : prev,
      );
      setAddOpen(false);
      setPartName("");
      setSku("");
      setQuantity("0");
      setUnit("Stk");
      setNotes("");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Speicherfehler");
    } finally {
      setSaving(false);
    }
  }

  async function deleteBox() {
    if (!box) return;
    const ok = window.confirm(
      `Behälter „${box.name}“ (${box.code}) wirklich löschen?\nAlle Teile darin werden mitgelöscht.`,
    );
    if (!ok) return;
    setDeletingBox(true);
    setError(null);
    try {
      const res = await fetch(`/api/boxes/${encodeURIComponent(box.code)}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Löschen fehlgeschlagen.");
      router.push(`/regaly/${box.shelf_id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Löschfehler");
      setDeletingBox(false);
    }
  }

  async function deletePart(part: Part) {
    const ok = window.confirm(
      `Teil „${part.name}“ (Artikel-Nr. ${part.sku || "—"}) wirklich löschen?`,
    );
    if (!ok) return;
    setDeletingId(part.id);
    setError(null);
    try {
      const res = await fetch(`/api/parts/${part.id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Löschen fehlgeschlagen.");
      setBox((prev) =>
        prev
          ? {
              ...prev,
              parts: prev.parts.filter((p) => p.id !== part.id),
              recent_adjustments: prev.recent_adjustments.filter(
                (a) => a.part_id !== part.id,
              ),
            }
          : prev,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Löschfehler");
    } finally {
      setDeletingId(null);
    }
  }

  function onAdjusted(updated: Part) {
    setBox((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        parts: prev.parts.map((p) => (p.id === updated.id ? updated : p)),
        recent_adjustments: [
          {
            id: `local-${Date.now()}`,
            part_id: updated.id,
            old_quantity: Number(
              prev.parts.find((p) => p.id === updated.id)?.quantity ?? 0,
            ),
            new_quantity: Number(updated.quantity),
            note: "Bestandskorrektur",
            created_at: new Date().toISOString(),
            part_name: updated.name,
          },
          ...prev.recent_adjustments,
        ].slice(0, 20),
      };
    });
    void load();
  }

  if (loading) {
    return (
      <div className="space-y-3">
        <div className="h-8 w-40 animate-pulse rounded-lg bg-muted/70" />
        <div className="h-28 animate-pulse rounded-2xl bg-muted/70" />
        <div className="h-40 animate-pulse rounded-2xl bg-muted/70" />
      </div>
    );
  }

  if (error || !box) {
    return (
      <div className="space-y-4">
        <Link
          href="/skan"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          Zurück zum Scanner
        </Link>
        <div className="rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-6">
          <p className="font-medium text-destructive">
            {error || "Behälter nicht gefunden"}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Prüfe den Code <span className="font-mono">{code}</span> oder scanne
            erneut.
          </p>
          <Link
            href="/skan"
            className={cn(buttonVariants(), "mt-4 inline-flex")}
          >
            Erneut scannen
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Link
          href={`/regaly/${box.shelf_id}`}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          {box.shelf_name || "Regal"}
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-mono text-sm font-semibold tracking-wide text-amber-800">
              {box.code}
            </p>
            <h1 className="font-heading text-2xl font-semibold tracking-tight">
              {box.name}
            </h1>
            {box.notes ? (
              <p className="text-sm text-muted-foreground">{box.notes}</p>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowQr((v) => !v)}
            >
              <QrCode data-icon="inline-start" />
              {showQr ? "QR ausblenden" : "QR anzeigen"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={deletingBox}
              onClick={() => void deleteBox()}
            >
              <Trash2 data-icon="inline-start" />
              {deletingBox ? "Löschen…" : "Löschen"}
            </Button>
            <Button type="button" onClick={() => setAddOpen(true)}>
              <Plus data-icon="inline-start" />
              Teil
            </Button>
          </div>
        </div>
      </div>

      {showQr ? (
        <QrCodeCard code={box.code} name={box.name} shelfName={box.shelf_name} />
      ) : null}

      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <ClipboardList className="size-4 text-muted-foreground" />
          <h2 className="font-semibold tracking-tight">Inhalt</h2>
        </div>

        {box.parts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card/50 px-4 py-8 text-center">
            <p className="font-medium">Behälter ist leer</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Füge das erste Teil hinzu, um den Bestand zu führen.
            </p>
          </div>
        ) : (
          <ul className="space-y-2">
            {box.parts.map((part) => (
              <li
                key={part.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-border/80 bg-card/80 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{part.name}</p>
                  <p className="font-mono text-sm text-amber-800">
                    Artikel-Nr. {part.sku || "—"}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {Number(part.quantity)} {part.unit}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setAdjustPart(part)}
                  >
                    <SlidersHorizontal data-icon="inline-start" />
                    Korrektur
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="text-muted-foreground hover:text-destructive"
                    disabled={deletingId === part.id}
                    aria-label={`Teil ${part.name} löschen`}
                    onClick={() => void deletePart(part)}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {box.recent_adjustments.length > 0 ? (
        <section className="space-y-3">
          <h2 className="font-semibold tracking-tight">Letzte Korrekturen</h2>
          <ul className="space-y-2">
            {box.recent_adjustments.map((adj) => (
              <li
                key={adj.id}
                className="rounded-xl border border-border/60 bg-muted/40 px-3 py-2 text-sm"
              >
                <p className="font-medium">{adj.part_name}</p>
                <p className="text-muted-foreground">
                  {Number(adj.old_quantity)} → {Number(adj.new_quantity)}
                  {adj.note ? ` · ${adj.note}` : ""}
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatDate(adj.created_at)}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <PartAdjustDialog
        part={adjustPart}
        open={!!adjustPart}
        onOpenChange={(open) => {
          if (!open) setAdjustPart(null);
        }}
        onSaved={onAdjusted}
      />

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <form onSubmit={(e) => void addPart(e)}>
            <DialogHeader>
              <DialogTitle>Teil hinzufügen</DialogTitle>
              <DialogDescription>
                Neue Position im Behälter {box.code}.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3 py-3">
              <div className="space-y-1.5">
                <Label htmlFor="part-sku">Artikel-Nr.</Label>
                <Input
                  id="part-sku"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  placeholder="z. B. 100234"
                  required
                  className="font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="part-name">Name</Label>
                <Input
                  id="part-name"
                  value={partName}
                  onChange={(e) => setPartName(e.target.value)}
                  placeholder="z. B. Schraube M5x16"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="part-unit">Einheit</Label>
                <Input
                  id="part-unit"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="Stk"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="part-qty">Anfangsmenge</Label>
                <Input
                  id="part-qty"
                  type="number"
                  min={0}
                  step="any"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="part-notes">Notiz</Label>
                <Textarea
                  id="part-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                />
              </div>
              {formError ? (
                <p className="text-sm text-destructive">{formError}</p>
              ) : null}
            </div>
            <DialogFooter>
              <button
                type="button"
                className={cn(buttonVariants({ variant: "outline" }))}
                onClick={() => setAddOpen(false)}
              >
                Abbrechen
              </button>
              <Button
                type="submit"
                disabled={saving || !partName.trim() || !sku.trim()}
              >
                {saving ? "Speichern…" : "Hinzufügen"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function formatDate(value: string) {
  try {
    return new Intl.DateTimeFormat("de-DE", {
      dateStyle: "short",
      timeStyle: "short",
    }).format(new Date(value));
  } catch {
    return value;
  }
}
