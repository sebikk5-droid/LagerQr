"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Plus, QrCode } from "lucide-react";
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
  const id = params.id;

  const [shelf, setShelf] = useState<Shelf | null>(null);
  const [boxes, setBoxes] = useState<Box[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/shelves/${id}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Nie znaleziono regału.");
      setShelf(data.shelf as Shelf);
      setBoxes(data.boxes as Box[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Błąd ładowania");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function createBox(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const res = await fetch("/api/boxes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shelf_id: id, name, notes }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Nie udało się dodać.");
      setBoxes((prev) =>
        [...prev, data as Box].sort((a, b) => a.code.localeCompare(b.code)),
      );
      setOpen(false);
      setName("");
      setNotes("");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Błąd zapisu");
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
          Regały
        </Link>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="font-heading text-2xl font-semibold tracking-tight">
              {loading ? "Ładowanie…" : shelf?.name || "Regał"}
            </h1>
            <p className="text-sm text-muted-foreground">
              {shelf?.location || "Bez lokalizacji"}
            </p>
          </div>
          <Button type="button" onClick={() => setOpen(true)} disabled={!shelf}>
            <Plus data-icon="inline-start" />
            Pojemnik
          </Button>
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
          <p className="font-medium">Brak pojemników na tym regale</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Dodaj pudło — automatycznie dostanie kod QR (np. BOX-A-01).
          </p>
        </div>
      ) : (
        <ul className="space-y-2">
          {boxes.map((box) => (
            <li key={box.id}>
              <Link
                href={`/pudlo/${encodeURIComponent(box.code)}`}
                className="flex items-center justify-between gap-3 rounded-2xl border border-border/80 bg-card/80 px-4 py-3 transition hover:border-primary/30 hover:bg-card"
              >
                <div>
                  <p className="font-mono text-sm font-semibold tracking-wide text-amber-800">
                    {box.code}
                  </p>
                  <p className="font-medium">{box.name}</p>
                  {box.notes ? (
                    <p className="text-sm text-muted-foreground">{box.notes}</p>
                  ) : null}
                </div>
                <span className="inline-flex items-center gap-1 rounded-lg bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">
                  <QrCode className="size-3.5" />
                  {box.part_count ?? 0} części
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <form onSubmit={(e) => void createBox(e)}>
            <DialogHeader>
              <DialogTitle>Nowy pojemnik</DialogTitle>
              <DialogDescription>
                Kod QR zostanie nadany automatycznie.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3 py-3">
              <div className="space-y-1.5">
                <Label htmlFor="box-name">Nazwa / etykieta</Label>
                <Input
                  id="box-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="np. Pojemnik D-01"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="box-notes">Notatka</Label>
                <Textarea
                  id="box-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="np. Śruby specjalne"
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
                Anuluj
              </button>
              <Button type="submit" disabled={saving || !name.trim()}>
                {saving ? "Zapisywanie…" : "Dodaj"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
