"use client";

import { useState } from "react";
import type { Part } from "@/lib/types";
import { adjustPart } from "@/lib/inventory";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Minus, Plus } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "cn";

type Props = {
  part: Part | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (part: Part) => void;
};

export function PartAdjustDialog({ part, open, onOpenChange, onSaved }: Props) {
  const [quantity, setQuantity] = useState(0);
  const [note, setNote] = useState("Bestandskorrektur");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function syncOpen(next: boolean) {
    if (next && part) {
      setQuantity(Number(part.quantity));
      setNote("Bestandskorrektur");
      setError(null);
    }
    onOpenChange(next);
  }

  async function save() {
    if (!part) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await adjustPart({
        id: part.id,
        quantity,
        adjustment_note: note.trim() || "Bestandskorrektur",
      });
      onSaved(updated);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Speicherfehler");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={syncOpen}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Bestandskorrektur</DialogTitle>
          <DialogDescription>
            {part
              ? `${part.name}${part.sku ? ` · Artikel-Nr. ${part.sku}` : ""}`
              : "Teil auswählen"}
          </DialogDescription>
        </DialogHeader>

        {part ? (
          <div className="space-y-4">
            <div className="rounded-xl bg-muted/60 px-3 py-2 text-sm">
              Bestand im System:{" "}
              <strong>
                {Number(part.quantity)} {part.unit}
              </strong>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="qty">Neue Menge</Label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className={cn(buttonVariants({ variant: "outline", size: "icon" }))}
                  onClick={() => setQuantity((q) => Math.max(0, q - 1))}
                  aria-label="Verringern"
                >
                  <Minus className="size-4" />
                </button>
                <Input
                  id="qty"
                  type="number"
                  min={0}
                  step="any"
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  className="text-center font-mono text-lg"
                />
                <button
                  type="button"
                  className={cn(buttonVariants({ variant: "outline", size: "icon" }))}
                  onClick={() => setQuantity((q) => q + 1)}
                  aria-label="Erhöhen"
                >
                  <Plus className="size-4" />
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="note">Korrekturnotiz</Label>
              <Textarea
                id="note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
                placeholder="z. B. Inventur 2026-03"
              />
            </div>

            {error ? <p className="text-sm text-destructive">{error}</p> : null}
          </div>
        ) : null}

        <DialogFooter>
          <button
            type="button"
            className={cn(buttonVariants({ variant: "outline" }))}
            onClick={() => onOpenChange(false)}
          >
            Abbrechen
          </button>
          <button
            type="button"
            className={cn(buttonVariants())}
            disabled={saving || !part}
            onClick={() => void save()}
          >
            {saving ? "Speichern…" : "Korrektur speichern"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
