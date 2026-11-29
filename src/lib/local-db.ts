"use client";

import Dexie, { type EntityTable } from "dexie";
import type { Adjustment, Box, Part, Shelf } from "@/lib/types";
// Shelf used in v3 upgrade for QR codes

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
    this.version(3)
      .stores({
        shelves: "id, name, code",
        boxes: "id, shelf_id, code",
        parts: "id, box_id, shelf_id, sku",
        adjustments: "id, part_id, created_at",
        outbox: "id, created_at",
        meta: "key",
      })
      .upgrade(async (tx) => {
        // Do not orderBy("created_at") — that field is not indexed on shelves.
        const shelves = (await tx.table("shelves").toArray()) as Shelf[];
        shelves.sort((a, b) =>
          (a.created_at || "").localeCompare(b.created_at || ""),
        );
        let n = 0;
        for (const shelf of shelves) {
          if (shelf.code) continue;
          n += 1;
          shelf.code = `REGAL-${String(n).padStart(2, "0")}`;
          await tx.table("shelves").put(shelf);
        }
      });
    this.version(4)
      .stores({
        shelves: "id, name, code",
        boxes: "id, shelf_id, code",
        parts: "id, box_id, shelf_id, code, sku",
        adjustments: "id, part_id, created_at",
        outbox: "id, created_at",
        meta: "key",
      })
      .upgrade(async (tx) => {
        const parts = await tx.table("parts").toArray();
        let n = 0;
        for (const part of parts as Part[]) {
          if (part.code) continue;
          n += 1;
          part.code = `TEIL-${String(n).padStart(2, "0")}`;
          await tx.table("parts").put(part);
        }
      });
    // Safety net after fixing v3 orderBy(created_at) SchemaError.
    this.version(5)
      .stores({
        shelves: "id, name, code",
        boxes: "id, shelf_id, code",
        parts: "id, box_id, shelf_id, code, sku",
        adjustments: "id, part_id, created_at",
        outbox: "id, created_at",
        meta: "key",
      })
      .upgrade(async (tx) => {
        const shelves = (await tx.table("shelves").toArray()) as Shelf[];
        shelves.sort((a, b) =>
          (a.created_at || "").localeCompare(b.created_at || ""),
        );
        const used = new Set(
          shelves.map((s) => (s.code || "").toUpperCase()).filter(Boolean),
        );
        let n = 0;
        for (const shelf of shelves) {
          if (shelf.code) continue;
          let code = "";
          do {
            n += 1;
            code = `REGAL-${String(n).padStart(2, "0")}`;
          } while (used.has(code));
          used.add(code);
          shelf.code = code;
          await tx.table("shelves").put(shelf);
        }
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
