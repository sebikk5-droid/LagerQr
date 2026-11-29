import { NextResponse } from "next/server";
import { requireAccess, requireWriteAccess } from "@/lib/api-guard";
import { sql } from "@/lib/db";
import type { Adjustment, Box, Part } from "@/lib/types";

type Params = { params: Promise<{ code: string }> };

export async function GET(request: Request, { params }: Params) {
  const denied = await requireAccess(request);
  if (denied) return denied;

  const { code } = await params;
  const normalized = decodeURIComponent(code).trim().toUpperCase();
  const [box] = await sql<Box>(
    `select b.*, s.name as shelf_name
     from boxes b
     join shelves s on s.id = b.shelf_id
     where upper(b.code) = $1`,
    [normalized],
  );
  if (!box) {
    return NextResponse.json(
      { error: "Kein Behälter mit diesem Code gefunden." },
      { status: 404 },
    );
  }

  const parts = await sql<Part>(
    `select * from parts where box_id = $1 order by name asc`,
    [box.id],
  );
  const recent_adjustments = await sql<Adjustment>(
    `select a.*, p.name as part_name
     from adjustments a
     join parts p on p.id = a.part_id
     where p.box_id = $1
     order by a.created_at desc
     limit 20`,
    [box.id],
  );

  return NextResponse.json({ ...box, parts, recent_adjustments });
}

export async function PATCH(request: Request, { params }: Params) {
  const denied = await requireWriteAccess(request);
  if (denied) return denied;

  const { code } = await params;
  const normalized = decodeURIComponent(code).trim().toUpperCase();
  const body = (await request.json()) as {
    name?: string;
    notes?: string;
  };
  const [box] = await sql<Box>(
    `select * from boxes where upper(code) = $1`,
    [normalized],
  );
  if (!box) {
    return NextResponse.json({ error: "Behälter nicht gefunden." }, { status: 404 });
  }
  const name = body.name?.trim() ?? box.name;
  const notes = body.notes?.trim() ?? box.notes;
  await sql(`update boxes set name = $1, notes = $2 where id = $3`, [
    name,
    notes,
    box.id,
  ]);
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request, { params }: Params) {
  const denied = await requireWriteAccess(request);
  if (denied) return denied;

  const { code } = await params;
  const normalized = decodeURIComponent(code).trim().toUpperCase();
  const result = await sql<{ id: string }>(
    `delete from boxes where upper(code) = $1 returning id`,
    [normalized],
  );
  if (result.length === 0) {
    return NextResponse.json({ error: "Behälter nicht gefunden." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
