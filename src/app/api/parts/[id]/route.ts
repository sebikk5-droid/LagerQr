import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { newId } from "@/lib/ids";
import type { Part } from "@/lib/types";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  const { id } = await params;
  const body = (await request.json()) as {
    name?: string;
    sku?: string;
    unit?: string;
    notes?: string;
    quantity?: number;
    adjustment_note?: string;
  };

  const [part] = await sql<Part>(`select * from parts where id = $1`, [id]);
  if (!part) {
    return NextResponse.json({ error: "Nie znaleziono części." }, { status: 404 });
  }

  const name = body.name?.trim() ?? part.name;
  const sku = body.sku?.trim() ?? part.sku;
  const unit = body.unit?.trim() || part.unit;
  const notes = body.notes?.trim() ?? part.notes;
  let quantity = Number(part.quantity);

  if (body.quantity !== undefined) {
    const next = Number(body.quantity);
    if (Number.isNaN(next) || next < 0) {
      return NextResponse.json(
        { error: "Nieprawidłowa ilość." },
        { status: 400 },
      );
    }
    if (next !== quantity) {
      await sql(
        `insert into adjustments (id, part_id, old_quantity, new_quantity, note)
         values ($1, $2, $3, $4, $5)`,
        [
          newId("adj"),
          id,
          quantity,
          next,
          body.adjustment_note?.trim() ?? "Korekta stanu",
        ],
      );
      quantity = next;
    }
  }

  await sql(
    `update parts
     set name = $1, sku = $2, unit = $3, notes = $4, quantity = $5, updated_at = now()
     where id = $6`,
    [name, sku, unit, notes, quantity, id],
  );

  const [updated] = await sql<Part>(`select * from parts where id = $1`, [id]);
  return NextResponse.json(updated);
}

export async function DELETE(_request: Request, { params }: Params) {
  const { id } = await params;
  const result = await sql<{ id: string }>(
    `delete from parts where id = $1 returning id`,
    [id],
  );
  if (result.length === 0) {
    return NextResponse.json({ error: "Nie znaleziono części." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
