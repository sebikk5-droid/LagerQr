import { NextResponse } from "next/server";
import { requireWriteAccess } from "@/lib/api-guard";
import { sql } from "@/lib/db";
import { newId } from "@/lib/ids";
import type { Part } from "@/lib/types";

export async function POST(request: Request) {
  const denied = await requireWriteAccess(request);
  if (denied) return denied;

  const body = (await request.json()) as {
    id?: string;
    box_id?: string | null;
    shelf_id?: string | null;
    name?: string;
    sku?: string;
    quantity?: number;
    unit?: string;
    notes?: string;
  };
  const name = body.name?.trim();
  const sku = body.sku?.trim() ?? "";
  let boxId = body.box_id?.trim() || null;
  let shelfId = body.shelf_id?.trim() || null;

  if (!name) {
    return NextResponse.json(
      { error: "Bitte Teilename angeben." },
      { status: 400 },
    );
  }
  if (!sku) {
    return NextResponse.json(
      { error: "Bitte Artikel-Nr. angeben." },
      { status: 400 },
    );
  }
  if (!boxId && !shelfId) {
    return NextResponse.json(
      { error: "Bitte Behälter oder Regal angeben." },
      { status: 400 },
    );
  }

  const quantity = Number(body.quantity ?? 0);
  if (Number.isNaN(quantity) || quantity < 0) {
    return NextResponse.json({ error: "Ungültige Menge." }, { status: 400 });
  }

  if (boxId) {
    const boxes = await sql<{ id: string; shelf_id: string }>(
      `select id, shelf_id from boxes where id = $1`,
      [boxId],
    );
    if (boxes.length === 0) {
      return NextResponse.json(
        { error: "Behälter nicht gefunden." },
        { status: 404 },
      );
    }
    shelfId = boxes[0].shelf_id;
  } else if (shelfId) {
    const shelves = await sql<{ id: string }>(
      `select id from shelves where id = $1`,
      [shelfId],
    );
    if (shelves.length === 0) {
      return NextResponse.json(
        { error: "Regal nicht gefunden." },
        { status: 404 },
      );
    }
    boxId = null;
  }

  const id = body.id?.trim() || newId("part");
  const existing = await sql<{ id: string }>(
    `select id from parts where id = $1`,
    [id],
  );
  const unit = body.unit?.trim() || "Stk";
  const notes = body.notes?.trim() ?? "";
  if (existing.length === 0) {
    await sql(
      `insert into parts (id, box_id, shelf_id, name, sku, quantity, unit, notes)
       values ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [id, boxId, shelfId, name, sku, quantity, unit, notes],
    );
  } else {
    await sql(
      `update parts
       set box_id = $1, shelf_id = $2, name = $3, sku = $4, quantity = $5,
           unit = $6, notes = $7, updated_at = now()
       where id = $8`,
      [boxId, shelfId, name, sku, quantity, unit, notes, id],
    );
  }
  const [part] = await sql<Part>(`select * from parts where id = $1`, [id]);
  return NextResponse.json(part, { status: 201 });
}
