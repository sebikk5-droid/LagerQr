import { NextResponse } from "next/server";
import { requireAccess, requireWriteAccess } from "@/lib/api-guard";
import { sql } from "@/lib/db";
import { makeShelfCodeFromName, newId } from "@/lib/ids";
import { ensureShelfCodesOnServer } from "@/lib/shelf-codes";
import type { Shelf } from "@/lib/types";

export async function GET(request: Request) {
  const denied = await requireAccess(request);
  if (denied) return denied;

  await ensureShelfCodesOnServer();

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
    code?: string;
    name?: string;
    location?: string;
  };
  const name = body.name?.trim();
  if (!name) {
    return NextResponse.json({ error: "Bitte Regalnamen angeben." }, { status: 400 });
  }
  await ensureShelfCodesOnServer();
  const id = body.id?.trim() || newId("shelf");
  const location = body.location?.trim() ?? "";
  let code = body.code?.trim().toUpperCase() || "";
  if (!code) {
    const existing = await sql<{ code: string }>(
      `select code from shelves where code is not null and code <> ''`,
    );
    code = makeShelfCodeFromName(
      name,
      existing.map((r) => r.code),
    );
  }

  const existing = await sql<{ id: string }>(
    `select id from shelves where id = $1`,
    [id],
  );
  if (existing.length === 0) {
    await sql(
      `insert into shelves (id, code, name, location) values ($1, $2, $3, $4)`,
      [id, code, name, location],
    );
  } else {
    await sql(
      `update shelves set name = $1, location = $2, code = $3 where id = $4`,
      [name, location, code, id],
    );
  }
  const [shelf] = await sql<Shelf>(
    `select s.*,
            (select count(*)::int from boxes b where b.shelf_id = s.id) as box_count
     from shelves s where s.id = $1`,
    [id],
  );
  return NextResponse.json(shelf, { status: 201 });
}
