import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { newId } from "@/lib/ids";
import type { Part } from "@/lib/types";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    box_id?: string;
    name?: string;
    sku?: string;
    quantity?: number;
    unit?: string;
    notes?: string;
  };
  const boxId = body.box_id?.trim();
  const name = body.name?.trim();
  const sku = body.sku?.trim() ?? "";
  if (!boxId || !name) {
    return NextResponse.json(
      { error: "Bitte Behälter und Teilename angeben." },
      { status: 400 },
    );
  }
  if (!sku) {
    return NextResponse.json(
      { error: "Bitte Artikel-Nr. angeben." },
      { status: 400 },
    );
  }
  const quantity = Number(body.quantity ?? 0);
  if (Number.isNaN(quantity) || quantity < 0) {
    return NextResponse.json({ error: "Ungültige Menge." }, { status: 400 });
  }

  const boxes = await sql<{ id: string }>(`select id from boxes where id = $1`, [
    boxId,
  ]);
  if (boxes.length === 0) {
    return NextResponse.json(
      { error: "Behälter nicht gefunden." },
      { status: 404 },
    );
  }

  const id = newId("part");
  await sql(
    `insert into parts (id, box_id, name, sku, quantity, unit, notes)
     values ($1, $2, $3, $4, $5, $6, $7)`,
    [
      id,
      boxId,
      name,
      sku,
      quantity,
      body.unit?.trim() || "Stk",
      body.notes?.trim() ?? "",
    ],
  );
  const [part] = await sql<Part>(`select * from parts where id = $1`, [id]);
  return NextResponse.json(part, { status: 201 });
}
