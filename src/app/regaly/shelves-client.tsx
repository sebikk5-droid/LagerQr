"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Package, Plus } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "cn";
import type { Shelf } from "@/lib/types";

export default function ShelvesPage() {
  const [shelves, setShelves] = useState<Shelf[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/shelves");
      if (!res.ok) throw new Error("Regale konnten nicht geladen werden.");
      setShelves((await res.json()) as Shelf[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ladefehler");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function createShelf(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const res = await fetch("/api/shelves", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, location }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Hinzufügen fehlgeschlagen.");
      setShelves((prev) =>
        [...prev, data as Shelf].sort((a, b) =>
          a.name.localeCompare(b.name, "de"),
        ),
      );
      setOpen(false);
      setName("");
      setLocation("");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Speicherfehler");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold tracking-tight">
            Regale
          </h1>
          <p className="text-sm text-muted-foreground">
            Lager organisieren: Regal → Behälter mit QR → Teile.
          </p>
        </div>
        <Button type="button" onClick={() => setOpen(true)}>
          <Plus data-icon="inline-start" />
          Neues Regal
        </Button>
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
      ) : shelves.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card/50 px-4 py-10 text-center">
          <p className="font-medium">Keine Regale</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Lege das erste Regal an, um mit der Inventur zu starten.
          </p>
        </div>
      ) : (
        <ul className="space-y-2">
          {shelves.map((shelf) => (
            <li key={shelf.id}>
              <Link
                href={`/regaly/${shelf.id}`}
                className="flex items-center justify-between gap-3 rounded-2xl border border-border/80 bg-card/80 px-4 py-3 transition hover:border-primary/30 hover:bg-card"
              >
                <div>
                  <p className="font-medium">{shelf.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {shelf.location || "Ohne Standort"}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-lg bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">
                  <Package className="size-3.5" />
                  {shelf.box_count ?? 0} Beh.
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <form onSubmit={(e) => void createShelf(e)}>
            <DialogHeader>
              <DialogTitle>Neues Regal</DialogTitle>
              <DialogDescription>
                Name und Standort im Lager / in der Werkstatt.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3 py-3">
              <div className="space-y-1.5">
                <Label htmlFor="shelf-name">Name</Label>
                <Input
                  id="shelf-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="z. B. Regal D"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="shelf-loc">Standort</Label>
                <Input
                  id="shelf-loc"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="z. B. Lager — Rückwand"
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
              <Button type="submit" disabled={saving || !name.trim()}>
                {saving ? "Speichern…" : "Hinzufügen"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
