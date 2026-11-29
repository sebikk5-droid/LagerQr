import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { newId } from "@/lib/ids";
import type { Shelf } from "@/lib/types";

export async function GET() {
  const shelves = await sql<Shelf>(
    `select s.*,
            (select count(*)::int from boxes b where b.shelf_id = s.id) as box_count
     from shelves s
     order by s.name asc`,
  );
  return NextResponse.json(shelves);
}

export async function POST(request: Request) {
  const body = (await request.json()) as { name?: string; location?: string };
  const name = body.name?.trim();
  if (!name) {
    return NextResponse.json({ error: "Bitte Regalnamen angeben." }, { status: 400 });
  }
  const id = newId("shelf");
  const location = body.location?.trim() ?? "";
  await sql(
    `insert into shelves (id, name, location) values ($1, $2, $3)`,
    [id, name, location],
  );
  const [shelf] = await sql<Shelf>(
    `select s.*, 0 as box_count from shelves s where s.id = $1`,
    [id],
  );
  return NextResponse.json(shelf, { status: 201 });
}
