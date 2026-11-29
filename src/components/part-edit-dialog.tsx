"use client";

import { useEffect, useState } from "react";
import type { Part } from "@/lib/types";
import { updatePartDetails } from "@/lib/inventory";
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
import { buttonVariants } from "@/components/ui/button";
import { cn } from "cn";

type Props = {
  part: Part | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (part: Part) => void;
};

export function PartEditDialog({ part, open, onOpenChange, onSaved }: Props) {
  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [unit, setUnit] = useState("Stk");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open && part) {
      setName(part.name);
      setSku(part.sku || "");
      setUnit(part.unit || "Stk");
      setNotes(part.notes || "");
      setError(null);
    }
  }, [open, part]);

  async function save() {
    if (!part || saving) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await updatePartDetails({
        id: part.id,
        name,
        sku,
        unit,
        notes,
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
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Teil bearbeiten</DialogTitle>
          <DialogDescription>
            Name und Art.-Nr. ändern
            {part?.code ? ` · QR ${part.code}` : ""}.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="edit-part-sku">Art.-Nr.</Label>
            <Input
              id="edit-part-sku"
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              className="font-mono"
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="edit-part-name">Name</Label>
            <Input
              id="edit-part-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="edit-part-unit">Einheit</Label>
            <Input
              id="edit-part-unit"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="edit-part-notes">Notiz</Label>
            <Textarea
              id="edit-part-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
            />
          </div>
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
        </div>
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
            disabled={saving || !name.trim() || !sku.trim()}
            onClick={() => void save()}
          >
            {saving ? "Speichern…" : "Speichern"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
