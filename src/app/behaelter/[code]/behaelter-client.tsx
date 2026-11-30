"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  ClipboardList,
  Pencil,
  Plus,
  QrCode,
  ScanLine,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { PartAdjustDialog } from "@/components/part-adjust-dialog";
import { PartEditDialog } from "@/components/part-edit-dialog";
import { QrCodeCard } from "@/components/qr-code-card";
import { buttonVariants } from "@/components/ui/button";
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
import {
  createPart,
  deleteBox,
  deletePart,
  getBoxByCode,
  updateBox,
} from "@/lib/inventory";
import { naturalCompare } from "@/lib/sort";
import { useOffline } from "@/components/offline-provider";

export default function BehaelterPage() {
  const params = useParams<{ code: string }>();
  const search = useSearchParams();
  const router = useRouter();
  const { lastMessage } = useOffline();
  const code = decodeURIComponent(params.code);
  const fromScan = search.get("from") === "skan";

  const [box, setBox] = useState<BoxDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showQr, setShowQr] = useState(false);
  const [adjustPart, setAdjustPart] = useState<Part | null>(null);
  const [editPart, setEditPart] = useState<Part | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editNotes, setEditNotes] = useState("");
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
      const data = await getBoxByCode(code);
      if (!data) throw new Error("Behälter nicht gefunden.");
      setBox(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ladefehler");
      setBox(null);
    } finally {
      setLoading(false);
    }
  }, [code]);

  useEffect(() => {
    void load();
  }, [load, lastMessage]);

  async function savePart() {
    if (!box || !partName.trim() || !sku.trim() || saving) return;
    setSaving(true);
    setFormError(null);
    try {
      const part = await createPart({
        box_id: box.id,
        name: partName,
        sku,
        quantity: Number(quantity),
        unit,
        notes,
      });
      setBox((prev) =>
        prev
          ? {
              ...prev,
              parts: [...prev.parts, part].sort((a, b) =>
                naturalCompare(a.name, b.name),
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

  function openEditBox() {
    if (!box) return;
    setEditName(box.name);
    setEditNotes(box.notes || "");
    setFormError(null);
    setEditOpen(true);
  }

  async function saveBoxEdit() {
    if (!box || !editName.trim() || saving) return;
    setSaving(true);
    setFormError(null);
    try {
      const updated = await updateBox({
        code: box.code,
        name: editName,
        notes: editNotes,
      });
      setBox((prev) =>
        prev
          ? { ...prev, name: updated.name, notes: updated.notes }
          : prev,
      );
      setEditOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Speicherfehler");
    } finally {
      setSaving(false);
    }
  }

  async function removeBox() {
    if (!box) return;
    const ok = window.confirm(
      `Behälter „${box.name}“ (${box.code}) wirklich löschen?\nAlle Teile darin werden mitgelöscht.`,
    );
    if (!ok) return;
    setDeletingBox(true);
    setError(null);
    try {
      await deleteBox(box.code);
      router.push(`/regaly?open=${encodeURIComponent(box.shelf_id)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Löschfehler");
      setDeletingBox(false);
    }
  }

  async function removePart(part: Part) {
    const ok = window.confirm(
      `Teil „${part.name}“ (Artikel-Nr. ${part.sku || "—"}) wirklich löschen?`,
    );
    if (!ok) return;
    setDeletingId(part.id);
    setError(null);
    try {
      await deletePart(part.id);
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
            erneut. Offline? Zuerst online synchronisieren.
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
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href={
              fromScan
                ? "/skan"
                : `/regaly?open=${encodeURIComponent(box.shelf_id)}`
            }
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" />
            {fromScan ? "Zurück zum Scanner" : box.shelf_name || "Regale"}
          </Link>
          <Link
            href="/skan"
            className={cn(
              buttonVariants({
                variant: fromScan ? "default" : "outline",
                size: "sm",
              }),
              "inline-flex",
            )}
          >
            <ScanLine className="size-3.5" />
            Weiter scannen
          </Link>
        </div>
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
            <button
              type="button"
              className={cn(buttonVariants({ variant: "outline" }))}
              onClick={openEditBox}
            >
              <Pencil className="size-4" />
              Umbenennen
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
              disabled={deletingBox}
              onClick={() => void removeBox()}
            >
              <Trash2 className="size-4" />
              {deletingBox ? "Löschen…" : "Löschen"}
            </button>
            <button
              type="button"
              className={cn(buttonVariants())}
              onClick={() => setAddOpen(true)}
            >
              <Plus className="size-4" />
              Teil
            </button>
          </div>
        </div>
      </div>

      {error ? (
        <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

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
                <Link
                  href={`/teil/${encodeURIComponent(part.code || part.id)}`}
                  className="min-w-0 flex-1"
                >
                  <p className="truncate font-medium">{part.name}</p>
                  <p className="font-mono text-sm text-amber-800">
                    {part.code || "—"} · Art.-Nr. {part.sku || "—"}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {Number(part.quantity)} {part.unit}
                  </p>
                </Link>
                <div className="flex shrink-0 items-center gap-1.5">
                  <Link
                    href={`/teil/${encodeURIComponent(part.code || part.id)}`}
                    className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                    title="QR / Entnehmen"
                  >
                    <QrCode className="size-3.5" />
                  </Link>
                  <button
                    type="button"
                    className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                    onClick={() => setEditPart(part)}
                    title="Art.-Nr. ändern"
                  >
                    <Pencil className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                    onClick={() => setAdjustPart(part)}
                  >
                    <SlidersHorizontal className="size-3.5" />
                    Korrektur
                  </button>
                  <button
                    type="button"
                    className={cn(
                      buttonVariants({ variant: "ghost", size: "icon-sm" }),
                      "text-muted-foreground hover:text-destructive",
                    )}
                    disabled={deletingId === part.id}
                    aria-label={`Teil ${part.name} löschen`}
                    onClick={() => void removePart(part)}
                  >
                    <Trash2 className="size-4" />
                  </button>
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

      <PartEditDialog
        part={editPart}
        open={!!editPart}
        onOpenChange={(open) => {
          if (!open) setEditPart(null);
        }}
        onSaved={(updated) => {
          setEditPart(null);
          setBox((prev) =>
            prev
              ? {
                  ...prev,
                  parts: prev.parts.map((p) =>
                    p.id === updated.id ? updated : p,
                  ),
                }
              : prev,
          );
        }}
      />

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Behälter bearbeiten</DialogTitle>
            <DialogDescription>
              Code {box.code} bleibt gleich — nur Name und Notiz.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-3">
            <div className="space-y-1.5">
              <Label htmlFor="edit-box-name">Name</Label>
              <Input
                id="edit-box-name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void saveBoxEdit();
                  }
                }}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-box-notes">Notiz</Label>
              <Textarea
                id="edit-box-notes"
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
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
              onClick={() => setEditOpen(false)}
            >
              Abbrechen
            </button>
            <button
              type="button"
              className={cn(buttonVariants())}
              disabled={saving || !editName.trim()}
              onClick={() => void saveBoxEdit()}
            >
              {saving ? "Speichern…" : "Speichern"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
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
                className="font-mono"
                autoFocus
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="part-name">Name</Label>
              <Input
                id="part-name"
                value={partName}
                onChange={(e) => setPartName(e.target.value)}
                placeholder="z. B. Schraube M5x16"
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
            <button
              type="button"
              className={cn(buttonVariants())}
              disabled={saving || !partName.trim() || !sku.trim()}
              onClick={() => void savePart()}
            >
              {saving ? "Speichern…" : "Hinzufügen"}
            </button>
          </DialogFooter>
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
