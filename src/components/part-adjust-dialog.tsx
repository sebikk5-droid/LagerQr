"use client";

import { useState } from "react";
import type { Part } from "@/lib/types";
import { Button } from "@/components/ui/button";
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

type Props = {
  part: Part | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (part: Part) => void;
};

export function PartAdjustDialog({ part, open, onOpenChange, onSaved }: Props) {
  const [quantity, setQuantity] = useState(0);
  const [note, setNote] = useState("Korekta stanu");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function syncOpen(next: boolean) {
    if (next && part) {
      setQuantity(Number(part.quantity));
      setNote("Korekta stanu");
      setError(null);
    }
    onOpenChange(next);
  }

  async function save() {
    if (!part) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/parts/${part.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quantity,
          adjustment_note: note.trim() || "Korekta stanu",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Nie udało się zapisać.");
      onSaved(data as Part);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Błąd zapisu");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={syncOpen}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Korekta stanu</DialogTitle>
          <DialogDescription>
            {part
              ? `${part.name}${part.sku ? ` · ${part.sku}` : ""}`
              : "Wybierz część"}
          </DialogDescription>
        </DialogHeader>

        {part ? (
          <div className="space-y-4">
            <div className="rounded-xl bg-muted/60 px-3 py-2 text-sm">
              Stan w systemie:{" "}
              <strong>
                {Number(part.quantity)} {part.unit}
              </strong>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="qty">Nowa ilość</Label>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => setQuantity((q) => Math.max(0, q - 1))}
                  aria-label="Zmniejsz"
                >
                  <Minus />
                </Button>
                <Input
                  id="qty"
                  type="number"
                  min={0}
                  step="any"
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  className="text-center font-mono text-lg"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => setQuantity((q) => q + 1)}
                  aria-label="Zwiększ"
                >
                  <Plus />
                </Button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="note">Notatka korekty</Label>
              <Textarea
                id="note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
                placeholder="np. Inwentaryzacja 2026-03"
              />
            </div>

            {error ? (
              <p className="text-sm text-destructive">{error}</p>
            ) : null}
          </div>
        ) : null}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Anuluj
          </Button>
          <Button type="button" disabled={saving || !part} onClick={() => void save()}>
            {saving ? "Zapisywanie…" : "Zapisz korektę"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
