import { NextResponse } from "next/server";
import { requireAccess, requireWriteAccess } from "@/lib/api-guard";
import { sql } from "@/lib/db";
import { newId } from "@/lib/ids";
import type { Shelf } from "@/lib/types";

export async function GET(request: Request) {
  const denied = await requireAccess(request);
  if (denied) return denied;

  const shelves = await sql<Shelf>(
    `select s.*,
            (select count(*)::int from boxes b where b.shelf_id = s.id) as box_count
     from shelves s
     order by s.name asc`,
  );
  return NextResponse.json(shelves);
}

export async function POST(request: Request) {
  const denied = await requireWriteAccess(request);
  if (denied) return denied;

  const body = (await request.json()) as {
    id?: string;
    name?: string;
    location?: string;
  };
  const name = body.name?.trim();
  if (!name) {
    return NextResponse.json({ error: "Bitte Regalnamen angeben." }, { status: 400 });
  }
  const id = body.id?.trim() || newId("shelf");
  const location = body.location?.trim() ?? "";
  const existing = await sql<{ id: string }>(
    `select id from shelves where id = $1`,
    [id],
  );
  if (existing.length === 0) {
    await sql(
      `insert into shelves (id, name, location) values ($1, $2, $3)`,
      [id, name, location],
    );
  } else {
    await sql(`update shelves set name = $1, location = $2 where id = $3`, [
      name,
      location,
      id,
    ]);
  }
  const [shelf] = await sql<Shelf>(
    `select s.*,
            (select count(*)::int from boxes b where b.shelf_id = s.id) as box_count
     from shelves s where s.id = $1`,
    [id],
  );
  return NextResponse.json(shelf, { status: 201 });
}
