"use client";

import { getLocalDb, type OutboxItem } from "@/lib/local-db";
import {
  makeBoxCode,
  makePartCode,
  makeShelfCodeFromName,
  newId,
} from "@/lib/ids";
import { naturalCompare } from "@/lib/sort";
import type { Adjustment, Box, BoxDetail, Part, Shelf } from "@/lib/types";

function nowIso() {
  return new Date().toISOString();
}

function online() {
  return typeof navigator !== "undefined" && navigator.onLine;
}

async function enqueue(
  method: OutboxItem["method"],
  path: string,
  body?: unknown,
) {
  const db = getLocalDb();
  await db.outbox.add({
    id: newId("out"),
    method,
    path,
    body,
    created_at: nowIso(),
  });
}

async function tryOnlineRequest(
  method: OutboxItem["method"],
  path: string,
  body?: unknown,
) {
  if (!online()) {
    await enqueue(method, path, body);
    return { ok: false as const, queued: true as const };
  }
  try {
    const res = await fetch(path, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) {
      await enqueue(method, path, body);
      return { ok: false as const, queued: true as const };
    }
    const data = res.status === 204 ? null : await res.json().catch(() => null);
    return { ok: true as const, data };
  } catch {
    await enqueue(method, path, body);
    return { ok: false as const, queued: true as const };
  }
}

export async function listShelves(): Promise<Shelf[]> {
  const db = getLocalDb();
  await ensureLocalShelfCodes();
  await ensureLocalPartCodes();
  const shelves = await db.shelves.toArray();
  const withCounts = await Promise.all(
    shelves.map(async (shelf) => ({
      ...shelf,
      box_count: await db.boxes.where("shelf_id").equals(shelf.id).count(),
      part_count: await db.parts.where("shelf_id").equals(shelf.id).count(),
    })),
  );
  return withCounts.sort((a, b) => naturalCompare(a.name, b.name));
}

/** Shelves with nested boxes and parts stored directly on the shelf. */
export async function listShelvesWithBoxes(): Promise<
  { shelf: Shelf; boxes: Box[]; parts: Part[] }[]
> {
  const shelves = await listShelves();
  const db = getLocalDb();
  return Promise.all(
    shelves.map(async (shelf) => {
      const boxes = await db.boxes.where("shelf_id").equals(shelf.id).toArray();
      const withCounts = await Promise.all(
        boxes.map(async (box) => ({
          ...box,
          part_count: await db.parts.where("box_id").equals(box.id).count(),
        })),
      );
      withCounts.sort((a, b) => naturalCompare(a.code, b.code));
      const parts = (
        await db.parts.where("shelf_id").equals(shelf.id).toArray()
      )
        .filter((p) => !p.box_id)
        .sort((a, b) => naturalCompare(a.name, b.name));
      return { shelf, boxes: withCounts, parts };
    }),
  );
}

export async function getShelf(id: string) {
  const db = getLocalDb();
  const shelf = await db.shelves.get(id);
  if (!shelf) return null;
  const boxes = await db.boxes.where("shelf_id").equals(id).toArray();
  const withCounts = await Promise.all(
    boxes.map(async (box) => ({
      ...box,
      part_count: await db.parts.where("box_id").equals(box.id).count(),
    })),
  );
  withCounts.sort((a, b) => naturalCompare(a.code, b.code));
  return {
    shelf: {
      ...shelf,
      box_count: withCounts.length,
    },
    boxes: withCounts,
  };
}

export async function getBoxByCode(code: string): Promise<BoxDetail | null> {
  const db = getLocalDb();
  const normalized = code.trim().toUpperCase();
  const box = await db.boxes
    .filter((b) => b.code.toUpperCase() === normalized)
    .first();
  if (!box) return null;
  const shelf = await db.shelves.get(box.shelf_id);
  const parts = (await db.parts.where("box_id").equals(box.id).toArray()).sort(
    (a, b) => naturalCompare(a.name, b.name),
  );
  const partIds = new Set(parts.map((p) => p.id));
  const recent_adjustments = (await db.adjustments.toArray())
    .filter((a) => partIds.has(a.part_id))
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 20)
    .map((a) => ({
      ...a,
      part_name: parts.find((p) => p.id === a.part_id)?.name,
    }));
  return {
    ...box,
    shelf_name: shelf?.name,
    parts,
    recent_adjustments,
  };
}

export async function ensureLocalShelfCodes(): Promise<void> {
  const db = getLocalDb();
  const shelves = await db.shelves.toArray();
  // Missing codes OR old auto REGAL-01 style → use shelf name (e.g. 11C).
  const toFix = shelves.filter(
    (s) => !s.code?.trim() || /^REGAL-\d+$/i.test(s.code.trim()),
  );
  if (toFix.length === 0) return;

  const used = shelves
    .filter((s) => !toFix.some((f) => f.id === s.id))
    .map((s) => s.code)
    .filter(Boolean);

  for (const shelf of toFix.sort((a, b) =>
    a.created_at.localeCompare(b.created_at),
  )) {
    const code = makeShelfCodeFromName(shelf.name, used);
    used.push(code);
    if (code === shelf.code) continue;
    const next = { ...shelf, code };
    await db.shelves.put(next);
    await tryOnlineRequest("PATCH", `/api/shelves/${shelf.id}`, {
      name: next.name,
      location: next.location,
      code: next.code,
    });
  }
}

export async function createShelf(input: {
  name: string;
  location?: string;
}): Promise<Shelf> {
  const db = getLocalDb();
  const existing = await db.shelves.toArray();
  const name = input.name.trim();
  const code = makeShelfCodeFromName(
    name,
    existing.map((s) => s.code).filter(Boolean),
  );
  const shelf: Shelf = {
    id: newId("shelf"),
    code,
    name,
    location: input.location?.trim() ?? "",
    created_at: nowIso(),
    box_count: 0,
  };
  await db.shelves.put(shelf);
  await tryOnlineRequest("POST", "/api/shelves", {
    id: shelf.id,
    code: shelf.code,
    name: shelf.name,
    location: shelf.location,
  });
  return shelf;
}

export async function getShelfByCode(code: string): Promise<Shelf | null> {
  await ensureLocalShelfCodes();
  const db = getLocalDb();
  const normalized = code.trim().toUpperCase();
  const shelf = await db.shelves
    .filter((s) => (s.code || "").toUpperCase() === normalized)
    .first();
  return shelf ?? null;
}

export async function updateShelf(input: {
  id: string;
  name: string;
  location?: string;
}): Promise<Shelf> {
  const db = getLocalDb();
  const existing = await db.shelves.get(input.id);
  if (!existing) throw new Error("Regal nicht gefunden.");
  const name = input.name.trim();
  const others = (await db.shelves.toArray())
    .filter((s) => s.id !== input.id)
    .map((s) => s.code)
    .filter(Boolean);
  const code = makeShelfCodeFromName(name, others);
  const shelf: Shelf = {
    ...existing,
    name,
    code,
    location: input.location?.trim() ?? "",
  };
  await db.shelves.put(shelf);
  await tryOnlineRequest("PATCH", `/api/shelves/${shelf.id}`, {
    name: shelf.name,
    location: shelf.location,
    code: shelf.code,
  });
  return shelf;
}

export async function deleteShelf(id: string) {
  const db = getLocalDb();
  const shelfParts = await db.parts.where("shelf_id").equals(id).toArray();
  for (const part of shelfParts) {
    await db.adjustments.where("part_id").equals(part.id).delete();
  }
  await db.parts.where("shelf_id").equals(id).delete();

  const boxes = await db.boxes.where("shelf_id").equals(id).toArray();
  for (const box of boxes) {
    const parts = await db.parts.where("box_id").equals(box.id).toArray();
    for (const part of parts) {
      await db.adjustments.where("part_id").equals(part.id).delete();
    }
    await db.parts.where("box_id").equals(box.id).delete();
  }
  await db.boxes.where("shelf_id").equals(id).delete();
  await db.shelves.delete(id);
  await tryOnlineRequest("DELETE", `/api/shelves/${id}`);
}

export async function createBox(input: {
  shelf_id: string;
  name: string;
  notes?: string;
}): Promise<Box> {
  const db = getLocalDb();
  const shelf = await db.shelves.get(input.shelf_id);
  if (!shelf) throw new Error("Regal nicht gefunden.");
  const existing = await db.boxes.toArray();
  const code = makeBoxCode(
    shelf.name,
    existing.map((b) => b.code),
  );
  const box: Box = {
    id: newId("box"),
    shelf_id: input.shelf_id,
    code,
    name: input.name.trim(),
    notes: input.notes?.trim() ?? "",
    created_at: nowIso(),
    shelf_name: shelf.name,
    part_count: 0,
  };
  await db.boxes.put(box);
  await tryOnlineRequest("POST", "/api/boxes", {
    id: box.id,
    shelf_id: box.shelf_id,
    code: box.code,
    name: box.name,
    notes: box.notes,
  });
  return box;
}

export async function updateBox(input: {
  code: string;
  name: string;
  notes?: string;
}): Promise<Box> {
  const db = getLocalDb();
  const normalized = input.code.trim().toUpperCase();
  const existing = await db.boxes
    .filter((b) => b.code.toUpperCase() === normalized)
    .first();
  if (!existing) throw new Error("Behälter nicht gefunden.");
  const box: Box = {
    ...existing,
    name: input.name.trim(),
    notes: input.notes?.trim() ?? "",
  };
  await db.boxes.put(box);
  await tryOnlineRequest(
    "PATCH",
    `/api/boxes/${encodeURIComponent(box.code)}`,
    { name: box.name, notes: box.notes },
  );
  return box;
}

export async function deleteBox(code: string) {
  const db = getLocalDb();
  const normalized = code.trim().toUpperCase();
  const box = await db.boxes
    .filter((b) => b.code.toUpperCase() === normalized)
    .first();
  if (!box) throw new Error("Behälter nicht gefunden.");
  const parts = await db.parts.where("box_id").equals(box.id).toArray();
  for (const part of parts) {
    await db.adjustments.where("part_id").equals(part.id).delete();
  }
  await db.parts.where("box_id").equals(box.id).delete();
  await db.boxes.delete(box.id);
  await tryOnlineRequest("DELETE", `/api/boxes/${encodeURIComponent(box.code)}`);
}

export async function ensureLocalPartCodes(): Promise<void> {
  const db = getLocalDb();
  const parts = await db.parts.toArray();
  const missing = parts.filter((p) => !p.code?.trim());
  if (missing.length === 0) return;
  const used = parts.map((p) => p.code).filter(Boolean);
  for (const part of missing.sort((a, b) =>
    a.updated_at.localeCompare(b.updated_at),
  )) {
    const code = makePartCode(used);
    used.push(code);
    const next = { ...part, code };
    await db.parts.put(next);
    await tryOnlineRequest("PATCH", `/api/parts/${part.id}`, {
      code: next.code,
    });
  }
}

export async function getPartByCode(code: string): Promise<Part | null> {
  await ensureLocalPartCodes();
  const db = getLocalDb();
  const normalized = code.trim().toUpperCase();
  const part = await db.parts
    .filter((p) => (p.code || "").toUpperCase() === normalized)
    .first();
  return part ?? null;
}

export type PartLocationHit = {
  part: Part;
  shelfName: string;
  shelfId: string | null;
  boxCode: string | null;
  boxName: string | null;
  locationLabel: string;
};

/** Live search by name, Art.-Nr., TEIL-code — with Regal / Behälter location. */
export async function searchParts(query: string): Promise<PartLocationHit[]> {
  const q = query.trim().toLowerCase();
  if (q.length < 1) return [];

  await ensureLocalPartCodes();
  const db = getLocalDb();
  const [parts, shelves, boxes] = await Promise.all([
    db.parts.toArray(),
    db.shelves.toArray(),
    db.boxes.toArray(),
  ]);
  const shelfById = new Map(shelves.map((s) => [s.id, s]));
  const boxById = new Map(boxes.map((b) => [b.id, b]));

  const hits: PartLocationHit[] = [];
  for (const part of parts) {
    const hay = [
      part.name,
      part.sku,
      part.code,
      part.notes,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    if (!hay.includes(q)) continue;

    const box = part.box_id ? boxById.get(part.box_id) : undefined;
    const shelfId = box?.shelf_id || part.shelf_id || null;
    const shelf = shelfId ? shelfById.get(shelfId) : undefined;
    const shelfName = shelf?.name || "Ohne Regal";
    const boxCode = box?.code ?? null;
    const boxName = box?.name ?? null;
    const locationLabel = box
      ? `${shelfName} · Behälter ${box.code}`
      : `${shelfName} · direkt am Regal`;

    hits.push({
      part,
      shelfName,
      shelfId,
      boxCode,
      boxName,
      locationLabel,
    });
  }

  hits.sort((a, b) => {
    const byName = naturalCompare(a.part.name, b.part.name);
    if (byName !== 0) return byName;
    return naturalCompare(a.locationLabel, b.locationLabel);
  });
  return hits.slice(0, 50);
}

export async function createPart(input: {
  box_id?: string;
  shelf_id?: string;
  name: string;
  sku: string;
  quantity?: number;
  unit?: string;
  notes?: string;
}): Promise<Part> {
  const db = getLocalDb();
  let boxId = input.box_id?.trim() || null;
  let shelfId = input.shelf_id?.trim() || null;

  if (boxId) {
    const box = await db.boxes.get(boxId);
    if (!box) throw new Error("Behälter nicht gefunden.");
    shelfId = box.shelf_id;
  } else if (shelfId) {
    const shelf = await db.shelves.get(shelfId);
    if (!shelf) throw new Error("Regal nicht gefunden.");
    boxId = null;
  } else {
    throw new Error("Bitte Behälter oder Regal angeben.");
  }

  const existingParts = await db.parts.toArray();
  const code = makePartCode(existingParts.map((p) => p.code).filter(Boolean));

  const part: Part = {
    id: newId("part"),
    code,
    box_id: boxId,
    shelf_id: shelfId,
    name: input.name.trim(),
    sku: input.sku.trim(),
    quantity: Number(input.quantity ?? 0),
    unit: input.unit?.trim() || "Stk",
    notes: input.notes?.trim() ?? "",
    updated_at: nowIso(),
  };
  await db.parts.put(part);
  await tryOnlineRequest("POST", "/api/parts", {
    id: part.id,
    code: part.code,
    box_id: part.box_id,
    shelf_id: part.shelf_id,
    name: part.name,
    sku: part.sku,
    quantity: part.quantity,
    unit: part.unit,
    notes: part.notes,
  });
  return part;
}

export async function updatePartDetails(input: {
  id: string;
  name: string;
  sku: string;
  unit?: string;
  notes?: string;
}): Promise<Part> {
  const db = getLocalDb();
  const existing = await db.parts.get(input.id);
  if (!existing) throw new Error("Teil nicht gefunden.");
  const sku = input.sku.trim();
  if (!sku) throw new Error("Bitte Artikel-Nr. angeben.");
  const name = input.name.trim();
  if (!name) throw new Error("Bitte Teilename angeben.");
  const updated: Part = {
    ...existing,
    name,
    sku,
    unit: input.unit?.trim() || existing.unit || "Stk",
    notes: input.notes?.trim() ?? existing.notes,
    updated_at: nowIso(),
  };
  await db.parts.put(updated);
  await tryOnlineRequest("PATCH", `/api/parts/${existing.id}`, {
    name: updated.name,
    sku: updated.sku,
    unit: updated.unit,
    notes: updated.notes,
  });
  return updated;
}

export async function adjustPart(input: {
  id: string;
  quantity: number;
  adjustment_note?: string;
}): Promise<Part> {
  const db = getLocalDb();
  const part = await db.parts.get(input.id);
  if (!part) throw new Error("Teil nicht gefunden.");
  const next = Number(input.quantity);
  if (Number.isNaN(next) || next < 0) throw new Error("Ungültige Menge.");
  if (next !== Number(part.quantity)) {
    const adj: Adjustment = {
      id: newId("adj"),
      part_id: part.id,
      old_quantity: Number(part.quantity),
      new_quantity: next,
      note: input.adjustment_note?.trim() || "Bestandskorrektur",
      created_at: nowIso(),
      part_name: part.name,
    };
    await db.adjustments.put(adj);
  }
  const updated: Part = { ...part, quantity: next, updated_at: nowIso() };
  await db.parts.put(updated);
  await tryOnlineRequest("PATCH", `/api/parts/${part.id}`, {
    quantity: next,
    adjustment_note: input.adjustment_note?.trim() || "Bestandskorrektur",
  });
  return updated;
}

export async function deletePart(id: string) {
  const db = getLocalDb();
  await db.adjustments.where("part_id").equals(id).delete();
  await db.parts.delete(id);
  await tryOnlineRequest("DELETE", `/api/parts/${id}`);
}

export async function syncNow(): Promise<{
  pulled: boolean;
  flushed: number;
  offline: boolean;
}> {
  const db = getLocalDb();
  if (!online()) {
    return { pulled: false, flushed: 0, offline: true };
  }

  let flushed = 0;
  const queued = await db.outbox.orderBy("created_at").toArray();
  for (const item of queued) {
    try {
      const res = await fetch(item.path, {
        method: item.method,
        headers: item.body
          ? { "Content-Type": "application/json" }
          : undefined,
        body: item.body ? JSON.stringify(item.body) : undefined,
      });
      if (res.ok || res.status === 404 || res.status === 409) {
        await db.outbox.delete(item.id);
        flushed += 1;
      }
    } catch {
      break;
    }
  }

  try {
    const res = await fetch("/api/sync");
    if (!res.ok) return { pulled: false, flushed, offline: false };
    const data = (await res.json()) as {
      shelves: Shelf[];
      boxes: Box[];
      parts: Part[];
      adjustments: Adjustment[];
    };
    await db.transaction(
      "rw",
      db.shelves,
      db.boxes,
      db.parts,
      db.adjustments,
      async () => {
        await db.shelves.clear();
        await db.boxes.clear();
        await db.parts.clear();
        await db.adjustments.clear();
        await db.shelves.bulkPut(data.shelves);
        await db.boxes.bulkPut(data.boxes);
        await db.parts.bulkPut(
          data.parts.map((p) => ({
            ...p,
            code: p.code || "",
            quantity: Number(p.quantity),
            box_id: p.box_id ?? null,
            shelf_id: p.shelf_id ?? null,
          })),
        );
        await db.adjustments.bulkPut(
          data.adjustments.map((a) => ({
            ...a,
            old_quantity: Number(a.old_quantity),
            new_quantity: Number(a.new_quantity),
          })),
        );
      },
    );
    await db.meta.put({ key: "last_sync", value: nowIso() });
    return { pulled: true, flushed, offline: false };
  } catch {
    return { pulled: false, flushed, offline: false };
  }
}
