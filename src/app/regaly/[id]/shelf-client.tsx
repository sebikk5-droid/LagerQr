"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Plus, QrCode, Trash2 } from "lucide-react";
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
import type { Box, Shelf } from "@/lib/types";

export default function ShelfDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params.id;

  const [shelf, setShelf] = useState<Shelf | null>(null);
  const [boxes, setBoxes] = useState<Box[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deletingBoxId, setDeletingBoxId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/shelves/${id}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Regal nicht gefunden.");
      setShelf(data.shelf as Shelf);
      setBoxes(data.boxes as Box[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ladefehler");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function deleteShelf() {
    if (!shelf) return;
    const ok = window.confirm(
      `Regal „${shelf.name}“ wirklich löschen?\nAlle Behälter und Teile darin werden mitgelöscht.`,
    );
    if (!ok) return;
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch(`/api/shelves/${shelf.id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Löschen fehlgeschlagen.");
      router.push("/regaly");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Löschfehler");
      setDeleting(false);
    }
  }

  async function deleteBox(box: Box) {
    const ok = window.confirm(
      `Behälter „${box.name}“ (${box.code}) wirklich löschen?\nAlle Teile darin werden mitgelöscht.`,
    );
    if (!ok) return;
    setDeletingBoxId(box.id);
    setError(null);
    try {
      const res = await fetch(`/api/boxes/${encodeURIComponent(box.code)}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Löschen fehlgeschlagen.");
      setBoxes((prev) => prev.filter((b) => b.id !== box.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Löschfehler");
    } finally {
      setDeletingBoxId(null);
    }
  }

  async function createBox(e?: { preventDefault?: () => void }) {
    e?.preventDefault?.();
    if (!name.trim() || saving) return;
    setSaving(true);
    setFormError(null);
    try {
      const res = await fetch("/api/boxes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shelf_id: id, name, notes }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Hinzufügen fehlgeschlagen.");
      setBoxes((prev) =>
        [...prev, data as Box].sort((a, b) => a.code.localeCompare(b.code)),
      );
      setOpen(false);
      setName("");
      setNotes("");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Speicherfehler");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <Link
          href="/regaly"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          Regale
        </Link>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="font-heading text-2xl font-semibold tracking-tight">
              {loading ? "Laden…" : shelf?.name || "Regal"}
            </h1>
            <p className="text-sm text-muted-foreground">
              {shelf?.location || "Ohne Standort"}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={!shelf || deleting}
              onClick={() => void deleteShelf()}
            >
              <Trash2 data-icon="inline-start" />
              {deleting ? "Löschen…" : "Löschen"}
            </Button>
            <Button type="button" onClick={() => setOpen(true)} disabled={!shelf}>
              <Plus data-icon="inline-start" />
              Behälter
            </Button>
          </div>
        </div>
      </div>

      {error ? (
        <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-2xl bg-muted/70" />
          ))}
        </div>
      ) : boxes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card/50 px-4 py-10 text-center">
          <p className="font-medium">Keine Behälter in diesem Regal</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Behälter hinzufügen — er bekommt automatisch einen QR-Code (z. B.
            BOX-A-01).
          </p>
        </div>
      ) : (
        <ul className="space-y-2">
          {boxes.map((box) => (
            <li
              key={box.id}
              className="flex items-stretch gap-2 rounded-2xl border border-border/80 bg-card/80 pr-2 transition hover:border-primary/30 hover:bg-card"
            >
              <Link
                href={`/pudlo/${encodeURIComponent(box.code)}`}
                className="flex min-w-0 flex-1 items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="font-mono text-sm font-semibold tracking-wide text-amber-800">
                    {box.code}
                  </p>
                  <p className="font-medium">{box.name}</p>
                  {box.notes ? (
                    <p className="text-sm text-muted-foreground">{box.notes}</p>
                  ) : null}
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">
                  <QrCode className="size-3.5" />
                  {box.part_count ?? 0} Teile
                </span>
              </Link>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="my-auto text-muted-foreground hover:text-destructive"
                disabled={deletingBoxId === box.id}
                aria-label={`Behälter ${box.code} löschen`}
                onClick={() => void deleteBox(box)}
              >
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Neuer Behälter</DialogTitle>
            <DialogDescription>
              Der QR-Code wird automatisch vergeben.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-3">
            <div className="space-y-1.5">
              <Label htmlFor="box-name">Name / Etikett</Label>
              <Input
                id="box-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="z. B. Behälter D-01"
                autoFocus
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="box-notes">Notiz</Label>
              <Textarea
                id="box-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="z. B. Sonderschrauben"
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
              onClick={() => setOpen(false)}
            >
              Abbrechen
            </button>
            <button
              type="button"
              className={cn(buttonVariants())}
              disabled={saving || !name.trim()}
              onClick={(e) => void createBox(e)}
            >
              {saving ? "Speichern…" : "Hinzufügen"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
