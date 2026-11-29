"use client";

import Dexie, { type EntityTable } from "dexie";
import type { Adjustment, Box, Part, Shelf } from "@/lib/types";

export type OutboxItem = {
  id: string;
  method: "POST" | "PATCH" | "DELETE";
  path: string;
  body?: unknown;
  created_at: string;
};

class InventoryDB extends Dexie {
  shelves!: EntityTable<Shelf, "id">;
  boxes!: EntityTable<Box, "id">;
  parts!: EntityTable<Part, "id">;
  adjustments!: EntityTable<Adjustment, "id">;
  outbox!: EntityTable<OutboxItem, "id">;
  meta!: EntityTable<{ key: string; value: string }, "key">;

  constructor() {
    super("lagerqr");
    this.version(1).stores({
      shelves: "id, name",
      boxes: "id, shelf_id, code",
      parts: "id, box_id, sku",
      adjustments: "id, part_id, created_at",
      outbox: "id, created_at",
      meta: "key",
    });
    this.version(2)
      .stores({
        shelves: "id, name",
        boxes: "id, shelf_id, code",
        parts: "id, box_id, shelf_id, sku",
        adjustments: "id, part_id, created_at",
        outbox: "id, created_at",
        meta: "key",
      })
      .upgrade(async (tx) => {
        const boxes = await tx.table("boxes").toArray();
        const byId = new Map(boxes.map((b: Box) => [b.id, b.shelf_id]));
        await tx
          .table("parts")
          .toCollection()
          .modify((part: Part) => {
            if (!part.shelf_id && part.box_id) {
              part.shelf_id = byId.get(part.box_id) ?? null;
            }
            if (part.box_id === undefined) part.box_id = null;
            if (part.shelf_id === undefined) part.shelf_id = null;
          });
      });
  }
}

let db: InventoryDB | null = null;

export function getLocalDb() {
  if (typeof window === "undefined") {
    throw new Error("Local DB is browser-only");
  }
  db ??= new InventoryDB();
  return db;
}

/** Wipe offline warehouse copy on logout so shared devices stay clean. */
export async function clearLocalInventory() {
  if (typeof window === "undefined") return;
  const local = getLocalDb();
  await local.shelves.clear();
  await local.boxes.clear();
  await local.parts.clear();
  await local.adjustments.clear();
  await local.outbox.clear();
  await local.meta.clear();
}
