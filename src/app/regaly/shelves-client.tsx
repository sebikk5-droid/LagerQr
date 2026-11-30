"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "cn";
import type { Box, Part, Shelf } from "@/lib/types";
import {
  createBox,
  createPart,
  createShelf,
  deleteBox,
  deletePart,
  deleteShelf,
  listShelvesWithBoxes,
  updateBox,
  updateShelf,
} from "@/lib/inventory";
import { useOffline } from "@/components/offline-provider";

type ShelfGroup = { shelf: Shelf; boxes: Box[]; parts: Part[] };

export default function ShelvesPage() {
  const { lastMessage } = useOffline();
  const search = useSearchParams();
  const openFromUrl = search.get("open");
  const fromScan = search.get("from") === "skan";
  const [groups, setGroups] = useState<ShelfGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openShelfId, setOpenShelfId] = useState<string | null>(openFromUrl);

  const [shelfOpen, setShelfOpen] = useState(false);
  const [editingShelfId, setEditingShelfId] = useState<string | null>(null);
  const [shelfName, setShelfName] = useState("");
  const [shelfLoc, setShelfLoc] = useState("");
  const [boxOpen, setBoxOpen] = useState(false);
  const [boxShelfId, setBoxShelfId] = useState<string | null>(null);
  const [editingBoxCode, setEditingBoxCode] = useState<string | null>(null);
  const [boxName, setBoxName] = useState("");
  const [boxNotes, setBoxNotes] = useState("");
  const [partOpen, setPartOpen] = useState(false);
  const [partShelfId, setPartShelfId] = useState<string | null>(null);
  const [partName, setPartName] = useState("");
  const [partSku, setPartSku] = useState("");
  const [partQty, setPartQty] = useState("0");
  const [partUnit, setPartUnit] = useState("Stk");
  const [adjustPart, setAdjustPart] = useState<Part | null>(null);
  const [editPart, setEditPart] = useState<Part | null>(null);
  const [qrShelf, setQrShelf] = useState<Shelf | null>(null);
  const [qrPart, setQrPart] = useState<Part | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const data = await listShelvesWithBoxes();
      setGroups(data);
      setOpenShelfId((prev) => {
        const preferred = openFromUrl || prev;
        if (preferred && data.some((g) => g.shelf.id === preferred)) {
          return preferred;
        }
        return data.length === 1 ? data[0].shelf.id : prev;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ladefehler");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastMessage, openFromUrl]);

  function openCreateShelf() {
    setEditingShelfId(null);
    setShelfName("");
    setShelfLoc("");
    setFormError(null);
    setShelfOpen(true);
  }

  function openEditShelf(shelf: Shelf) {
    setEditingShelfId(shelf.id);
    setShelfName(shelf.name);
    setShelfLoc(shelf.location || "");
    setFormError(null);
    setShelfOpen(true);
  }

  async function saveShelf() {
    if (!shelfName.trim() || saving) return;
    setSaving(true);
    setFormError(null);
    try {
      if (editingShelfId) {
        await updateShelf({
          id: editingShelfId,
          name: shelfName,
          location: shelfLoc,
        });
        setOpenShelfId(editingShelfId);
      } else {
        const shelf = await createShelf({ name: shelfName, location: shelfLoc });
        setOpenShelfId(shelf.id);
      }
      setShelfOpen(false);
      setEditingShelfId(null);
      setShelfName("");
      setShelfLoc("");
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Speicherfehler");
    } finally {
      setSaving(false);
    }
  }

  async function saveBox() {
    if (!boxName.trim() || saving) return;
    if (!editingBoxCode && !boxShelfId) return;
    setSaving(true);
    setFormError(null);
    try {
      if (editingBoxCode) {
        await updateBox({
          code: editingBoxCode,
          name: boxName,
          notes: boxNotes,
        });
      } else if (boxShelfId) {
        await createBox({
          shelf_id: boxShelfId,
          name: boxName,
          notes: boxNotes,
        });
        setOpenShelfId(boxShelfId);
      }
      setBoxOpen(false);
      setBoxName("");
      setBoxNotes("");
      setBoxShelfId(null);
      setEditingBoxCode(null);
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Speicherfehler");
    } finally {
      setSaving(false);
    }
  }

  async function saveShelfPart() {
    if (!partShelfId || !partName.trim() || !partSku.trim() || saving) return;
    setSaving(true);
    setFormError(null);
    try {
      await createPart({
        shelf_id: partShelfId,
        name: partName,
        sku: partSku,
        quantity: Number(partQty) || 0,
        unit: partUnit,
      });
      setPartOpen(false);
      setPartName("");
      setPartSku("");
      setPartQty("0");
      setPartUnit("Stk");
      setOpenShelfId(partShelfId);
      setPartShelfId(null);
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Speicherfehler");
    } finally {
      setSaving(false);
    }
  }

  async function removeShelf(shelf: Shelf) {
    const ok = window.confirm(
      `Regal „${shelf.name}“ löschen? Alle Behälter und Teile darin werden mitgelöscht.`,
    );
    if (!ok) return;
    setBusyId(shelf.id);
    try {
      await deleteShelf(shelf.id);
      if (openShelfId === shelf.id) setOpenShelfId(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Löschfehler");
    } finally {
      setBusyId(null);
    }
  }

  async function removeBox(box: Box) {
    const ok = window.confirm(
      `Behälter „${box.name}“ (${box.code}) löschen? Alle Teile darin werden mitgelöscht.`,
    );
    if (!ok) return;
    setBusyId(box.id);
    try {
      await deleteBox(box.code);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Löschfehler");
    } finally {
      setBusyId(null);
    }
  }

  async function removePart(part: Part) {
    const ok = window.confirm(
      `Teil „${part.name}“ (Art.-Nr. ${part.sku || "—"}) löschen?`,
    );
    if (!ok) return;
    setBusyId(part.id);
    try {
      await deletePart(part.id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Löschfehler");
    } finally {
      setBusyId(null);
    }
  }

  function openAddBox(shelfId: string) {
    setEditingBoxCode(null);
    setBoxShelfId(shelfId);
    setBoxName("");
    setBoxNotes("");
    setFormError(null);
    setBoxOpen(true);
  }

  function openEditBox(box: Box) {
    setEditingBoxCode(box.code);
    setBoxShelfId(box.shelf_id);
    setBoxName(box.name);
    setBoxNotes(box.notes || "");
    setFormError(null);
    setBoxOpen(true);
  }

  function openAddPart(shelfId: string) {
    setPartShelfId(shelfId);
    setPartName("");
    setPartSku("");
    setPartQty("0");
    setPartUnit("Stk");
    setFormError(null);
    setPartOpen(true);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          Regale
        </h1>
        <div className="flex flex-wrap gap-2">
          {fromScan ? (
            <Link
              href="/skan"
              className={cn(buttonVariants({ size: "sm" }), "inline-flex")}
            >
              <ScanLine className="size-4" />
              Weiter scannen
            </Link>
          ) : null}
          <button
            type="button"
            className={cn(buttonVariants({ size: "sm", variant: fromScan ? "outline" : "default" }))}
            onClick={openCreateShelf}
          >
            <Plus className="size-4" />
            Regal
          </button>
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
            <div key={i} className="h-12 animate-pulse rounded-xl bg-muted/70" />
          ))}
        </div>
      ) : groups.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border px-4 py-10 text-center">
          <p className="font-medium">Noch kein Regal</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Regal anlegen — danach Behälter oder direkt Teile.
          </p>
          <button
            type="button"
            className={cn(buttonVariants(), "mt-4")}
            onClick={openCreateShelf}
          >
            <Plus className="size-4" />
            Regal hinzufügen
          </button>
        </div>
      ) : (
        <ul className="divide-y divide-border/80 overflow-hidden rounded-2xl border border-border/80 bg-card/80">
          {groups.map(({ shelf, boxes, parts }) => {
            const open = openShelfId === shelf.id;
            const itemCount = boxes.length + parts.length;
            return (
              <li key={shelf.id}>
                <div className="flex items-stretch">
                  <button
                    type="button"
                    className="flex min-w-0 flex-1 items-center gap-2 px-3 py-3 text-left hover:bg-muted/40"
                    onClick={() =>
                      setOpenShelfId((prev) =>
                        prev === shelf.id ? null : shelf.id,
                      )
                    }
                    aria-expanded={open}
                  >
                    {open ? (
                      <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
                    ) : (
                      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">
                        {shelf.name}
                      </span>
                      {shelf.code ? (
                        <span className="block truncate font-mono text-xs text-amber-800">
                          {shelf.code}
                        </span>
                      ) : null}
                      {shelf.location ? (
                        <span className="block truncate text-xs text-muted-foreground">
                          {shelf.location}
                        </span>
                      ) : null}
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {itemCount}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="px-2 text-muted-foreground hover:text-foreground"
                    aria-label={`QR Regal ${shelf.name}`}
                    onClick={() => setQrShelf(shelf)}
                  >
                    <QrCode className="size-4" />
                  </button>
                  <button
                    type="button"
                    className="px-2 text-muted-foreground hover:text-foreground"
                    aria-label={`Regal ${shelf.name} umbenennen`}
                    onClick={() => openEditShelf(shelf)}
                  >
                    <Pencil className="size-4" />
                  </button>
                  <button
                    type="button"
                    className="px-3 text-muted-foreground hover:text-destructive"
                    aria-label={`Regal ${shelf.name} löschen`}
                    disabled={busyId === shelf.id}
                    onClick={() => void removeShelf(shelf)}
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>

                {open ? (
                  <div className="border-t border-border/60 bg-muted/20 pb-2">
                    {boxes.length === 0 && parts.length === 0 ? (
                      <p className="px-4 py-3 text-sm text-muted-foreground">
                        Leer — Behälter oder Teil direkt am Regal hinzufügen.
                      </p>
                    ) : null}

                    {boxes.length > 0 ? (
                      <ul>
                        {boxes.map((box) => (
                          <li key={box.id} className="flex items-stretch">
                            <Link
                              href={`/behaelter/${encodeURIComponent(box.code)}`}
                              className="flex min-w-0 flex-1 items-center gap-3 px-4 py-2.5 pl-9 hover:bg-muted/50"
                            >
                              <span className="min-w-0 flex-1">
                                <span className="block font-mono text-xs font-semibold tracking-wide text-amber-800">
                                  {box.code}
                                </span>
                                <span className="block truncate text-sm">
                                  {box.name}
                                </span>
                              </span>
                              <span className="shrink-0 text-xs text-muted-foreground">
                                {box.part_count ?? 0} Teile
                              </span>
                            </Link>
                            <button
                              type="button"
                              className="px-2 text-muted-foreground hover:text-foreground"
                              aria-label={`Behälter ${box.code} umbenennen`}
                              onClick={() => openEditBox(box)}
                            >
                              <Pencil className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              className="px-3 text-muted-foreground hover:text-destructive"
                              aria-label={`Behälter ${box.code} löschen`}
                              disabled={busyId === box.id}
                              onClick={() => void removeBox(box)}
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : null}

                    {parts.length > 0 ? (
                      <div className="mt-1 border-t border-border/40 pt-1">
                        <p className="px-4 py-1.5 pl-9 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                          Direkt am Regal
                        </p>
                        <ul>
                          {parts.map((part) => (
                            <li
                              key={part.id}
                              className="flex items-stretch gap-1 px-2 pl-9"
                            >
                              <Link
                                href={`/teil/${encodeURIComponent(part.code || part.id)}`}
                                className="min-w-0 flex-1 px-2 py-2 hover:bg-muted/40"
                              >
                                <p className="truncate text-sm font-medium">
                                  {part.name}
                                </p>
                                <p className="font-mono text-xs text-amber-800">
                                  {part.code || "—"} · Art.-Nr. {part.sku || "—"}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {Number(part.quantity)} {part.unit || "Stk"}
                                </p>
                              </Link>
                              <button
                                type="button"
                                className="px-2 text-muted-foreground hover:text-foreground"
                                aria-label={`QR ${part.name}`}
                                onClick={() => setQrPart(part)}
                              >
                                <QrCode className="size-3.5" />
                              </button>
                              <button
                                type="button"
                                className="px-2 text-muted-foreground hover:text-foreground"
                                aria-label={`Art.-Nr. ${part.name}`}
                                onClick={() => setEditPart(part)}
                              >
                                <Pencil className="size-3.5" />
                              </button>
                              <button
                                type="button"
                                className="px-2 text-muted-foreground hover:text-foreground"
                                aria-label={`Bestand ${part.name}`}
                                onClick={() => setAdjustPart(part)}
                              >
                                <SlidersHorizontal className="size-3.5" />
                              </button>
                              <button
                                type="button"
                                className="px-2 text-muted-foreground hover:text-destructive"
                                aria-label={`Teil ${part.name} löschen`}
                                disabled={busyId === part.id}
                                onClick={() => void removePart(part)}
                              >
                                <Trash2 className="size-3.5" />
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}

                    <div className="flex gap-2 px-4 pt-2 pb-1">
                      <button
                        type="button"
                        className={cn(
                          buttonVariants({ variant: "outline", size: "sm" }),
                          "flex-1",
                        )}
                        onClick={() => openAddBox(shelf.id)}
                      >
                        <Plus className="size-3.5" />
                        Behälter
                      </button>
                      <button
                        type="button"
                        className={cn(
                          buttonVariants({ variant: "outline", size: "sm" }),
                          "flex-1",
                        )}
                        onClick={() => openAddPart(shelf.id)}
                      >
                        <Plus className="size-3.5" />
                        Teil
                      </button>
                    </div>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      <PartAdjustDialog
        part={adjustPart}
        open={!!adjustPart}
        onOpenChange={(next) => {
          if (!next) setAdjustPart(null);
        }}
        onSaved={() => {
          setAdjustPart(null);
          void load();
        }}
      />

      <PartEditDialog
        part={editPart}
        open={!!editPart}
        onOpenChange={(next) => {
          if (!next) setEditPart(null);
        }}
        onSaved={() => {
          setEditPart(null);
          void load();
        }}
      />

      <Dialog open={!!qrShelf} onOpenChange={(next) => !next && setQrShelf(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Regal-QR</DialogTitle>
            <DialogDescription>
              Aufkleben und scannen — öffnet dieses Regal.
            </DialogDescription>
          </DialogHeader>
          {qrShelf?.code ? (
            <QrCodeCard code={qrShelf.code} name={qrShelf.name} />
          ) : (
            <p className="text-sm text-muted-foreground">Kein Code — Sync tippen.</p>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!qrPart} onOpenChange={(next) => !next && setQrPart(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Teil-QR</DialogTitle>
            <DialogDescription>
              Scannen zum Entnehmen, wenn jemand das Teil mitnimmt.
            </DialogDescription>
          </DialogHeader>
          {qrPart?.code ? (
            <QrCodeCard
              code={qrPart.code}
              name={qrPart.name}
              shelfName={qrPart.sku ? `Art.-Nr. ${qrPart.sku}` : undefined}
            />
          ) : (
            <p className="text-sm text-muted-foreground">Kein Code — Sync tippen.</p>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={shelfOpen}
        onOpenChange={(next) => {
          setShelfOpen(next);
          if (!next) setEditingShelfId(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingShelfId ? "Regal bearbeiten" : "Neues Regal"}
            </DialogTitle>
            <DialogDescription>
              {editingShelfId
                ? "Name = QR-Code (z. B. 11C)."
                : "Name wird der QR-Code (z. B. 11C — nicht REGAL-01)."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-3">
            <div className="space-y-1.5">
              <Label htmlFor="shelf-name">Name</Label>
              <Input
                id="shelf-name"
                value={shelfName}
                onChange={(e) => setShelfName(e.target.value)}
                placeholder="z. B. 11C"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void saveShelf();
                  }
                }}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="shelf-loc">Standort (optional)</Label>
              <Input
                id="shelf-loc"
                value={shelfLoc}
                onChange={(e) => setShelfLoc(e.target.value)}
                placeholder="z. B. Halle links"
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
              onClick={() => setShelfOpen(false)}
            >
              Abbrechen
            </button>
            <button
              type="button"
              className={cn(buttonVariants())}
              disabled={saving || !shelfName.trim()}
              onClick={() => void saveShelf()}
            >
              {saving
                ? "Speichern…"
                : editingShelfId
                  ? "Speichern"
                  : "Hinzufügen"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={boxOpen}
        onOpenChange={(next) => {
          setBoxOpen(next);
          if (!next) {
            setBoxShelfId(null);
            setEditingBoxCode(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingBoxCode ? "Behälter bearbeiten" : "Neuer Behälter"}
            </DialogTitle>
            <DialogDescription>
              {editingBoxCode
                ? `Code ${editingBoxCode} bleibt gleich.`
                : "QR-Code wird automatisch vergeben."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-3">
            <div className="space-y-1.5">
              <Label htmlFor="box-name">Name</Label>
              <Input
                id="box-name"
                value={boxName}
                onChange={(e) => setBoxName(e.target.value)}
                placeholder="z. B. Behälter 1"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void saveBox();
                  }
                }}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="box-notes">Notiz (optional)</Label>
              <Input
                id="box-notes"
                value={boxNotes}
                onChange={(e) => setBoxNotes(e.target.value)}
                placeholder="z. B. Schrauben"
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
              onClick={() => setBoxOpen(false)}
            >
              Abbrechen
            </button>
            <button
              type="button"
              className={cn(buttonVariants())}
              disabled={saving || !boxName.trim()}
              onClick={() => void saveBox()}
            >
              {saving
                ? "Speichern…"
                : editingBoxCode
                  ? "Speichern"
                  : "Hinzufügen"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={partOpen}
        onOpenChange={(next) => {
          setPartOpen(next);
          if (!next) setPartShelfId(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Teil am Regal</DialogTitle>
            <DialogDescription>
              Ohne Behälter — Artikel liegt direkt auf dem Regal.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-3">
            <div className="space-y-1.5">
              <Label htmlFor="shelf-part-sku">Art.-Nr.</Label>
              <Input
                id="shelf-part-sku"
                value={partSku}
                onChange={(e) => setPartSku(e.target.value)}
                placeholder="z. B. 100234"
                className="font-mono"
                autoFocus
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="shelf-part-name">Name</Label>
              <Input
                id="shelf-part-name"
                value={partName}
                onChange={(e) => setPartName(e.target.value)}
                placeholder="z. B. Filterpatrone"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="shelf-part-qty">Menge</Label>
                <Input
                  id="shelf-part-qty"
                  type="number"
                  min={0}
                  step="any"
                  value={partQty}
                  onChange={(e) => setPartQty(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="shelf-part-unit">Einheit</Label>
                <Input
                  id="shelf-part-unit"
                  value={partUnit}
                  onChange={(e) => setPartUnit(e.target.value)}
                  placeholder="Stk"
                />
              </div>
            </div>
            {formError ? (
              <p className="text-sm text-destructive">{formError}</p>
            ) : null}
          </div>
          <DialogFooter>
            <button
              type="button"
              className={cn(buttonVariants({ variant: "outline" }))}
              onClick={() => setPartOpen(false)}
            >
              Abbrechen
            </button>
            <button
              type="button"
              className={cn(buttonVariants())}
              disabled={saving || !partName.trim() || !partSku.trim()}
              onClick={() => void saveShelfPart()}
            >
              {saving ? "Speichern…" : "Hinzufügen"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
