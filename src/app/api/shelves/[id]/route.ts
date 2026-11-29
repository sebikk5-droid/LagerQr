import { NextResponse } from "next/server";
import { requireAccess, requireWriteAccess } from "@/lib/api-guard";
import { sql } from "@/lib/db";
import type { Box, Shelf } from "@/lib/types";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Params) {
  const denied = await requireAccess(request);
  if (denied) return denied;

  const { id } = await params;
  const [shelf] = await sql<Shelf>(
    `select s.*,
            (select count(*)::int from boxes b where b.shelf_id = s.id) as box_count
     from shelves s where s.id = $1`,
    [id],
  );
  if (!shelf) {
    return NextResponse.json({ error: "Regal nicht gefunden." }, { status: 404 });
  }
  const boxes = await sql<Box>(
    `select b.*,
            (select count(*)::int from parts p where p.box_id = b.id) as part_count
     from boxes b
     where b.shelf_id = $1
     order by b.code asc`,
    [id],
  );
  return NextResponse.json({ shelf, boxes });
}

export async function PATCH(request: Request, { params }: Params) {
  const denied = await requireWriteAccess(request);
  if (denied) return denied;

  const { id } = await params;
  const body = (await request.json()) as {
    name?: string;
    location?: string;
    code?: string;
  };
  const name = body.name?.trim();
  if (!name) {
    return NextResponse.json(
      { error: "Bitte einen Regalnamen angeben." },
      { status: 400 },
    );
  }
  const location = body.location?.trim() ?? "";
  const code = body.code?.trim().toUpperCase();

  const rows = await sql<Shelf>(
    code
      ? `update shelves
         set name = $1, location = $2, code = $3
         where id = $4
         returning *`
      : `update shelves
         set name = $1, location = $2
         where id = $3
         returning *`,
    code ? [name, location, code, id] : [name, location, id],
  );
  if (rows.length === 0) {
    return NextResponse.json({ error: "Regal nicht gefunden." }, { status: 404 });
  }
  return NextResponse.json({ shelf: rows[0] });
}

export async function DELETE(request: Request, { params }: Params) {
  const denied = await requireWriteAccess(request);
  if (denied) return denied;

  const { id } = await params;
  const result = await sql<{ id: string }>(
    `delete from shelves where id = $1 returning id`,
    [id],
  );
  if (result.length === 0) {
    return NextResponse.json({ error: "Regal nicht gefunden." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
