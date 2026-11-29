import { NextResponse } from "next/server";
import { requireWriteAccess } from "@/lib/api-guard";
import { sql } from "@/lib/db";
import { makeBoxCode, newId } from "@/lib/ids";
import type { Box, Shelf } from "@/lib/types";

export async function POST(request: Request) {
  const denied = await requireWriteAccess(request);
  if (denied) return denied;

  const body = (await request.json()) as {
    id?: string;
    shelf_id?: string;
    name?: string;
    notes?: string;
    code?: string;
  };
  const shelfId = body.shelf_id?.trim();
  const name = body.name?.trim();
  if (!shelfId || !name) {
    return NextResponse.json(
      { error: "Bitte Regal und Behälternamen angeben." },
      { status: 400 },
    );
  }

  const [shelf] = await sql<Shelf>(`select * from shelves where id = $1`, [
    shelfId,
  ]);
  if (!shelf) {
    return NextResponse.json({ error: "Regal nicht gefunden." }, { status: 404 });
  }

  const existing = await sql<{ code: string }>(`select code from boxes`);
  const code =
    body.code?.trim().toUpperCase() ||
    makeBoxCode(shelf.name, existing.map((r) => r.code));

  const id = body.id?.trim() || newId("box");
  const byId = await sql<{ id: string }>(`select id from boxes where id = $1`, [
    id,
  ]);
  const clash = await sql<{ id: string }>(
    `select id from boxes where code = $1 and id <> $2`,
    [code, id],
  );
  if (clash.length > 0) {
    return NextResponse.json(
      { error: `Code ${code} existiert bereits.` },
      { status: 409 },
    );
  }

  const notes = body.notes?.trim() ?? "";
  if (byId.length === 0) {
    await sql(
      `insert into boxes (id, shelf_id, code, name, notes) values ($1, $2, $3, $4, $5)`,
      [id, shelfId, code, name, notes],
    );
  } else {
    await sql(
      `update boxes set shelf_id = $1, code = $2, name = $3, notes = $4 where id = $5`,
      [shelfId, code, name, notes, id],
    );
  }
  const [box] = await sql<Box>(
    `select b.*, s.name as shelf_name,
            (select count(*)::int from parts p where p.box_id = b.id) as part_count
     from boxes b join shelves s on s.id = b.shelf_id
     where b.id = $1`,
    [id],
  );
  return NextResponse.json(box, { status: 201 });
}
