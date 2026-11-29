import { sql } from "@/lib/db";
import { makeShelfCodeFromName } from "@/lib/ids";
import type { Shelf } from "@/lib/types";

/** Assign codes from shelf name when missing or still REGAL-01 style. */
export async function ensureShelfCodesOnServer() {
  const toFix = await sql<Shelf>(
    `select * from shelves
     where code is null or code = '' or code ~* '^REGAL-[0-9]+$'
     order by created_at asc, name asc`,
  );
  if (toFix.length === 0) return;

  const keep = await sql<{ code: string }>(
    `select code from shelves
     where code is not null and code <> '' and code !~* '^REGAL-[0-9]+$'`,
  );
  const used = keep.map((r) => r.code);
  for (const shelf of toFix) {
    const code = makeShelfCodeFromName(shelf.name, used);
    used.push(code);
    if (code === shelf.code) continue;
    await sql(`update shelves set code = $1 where id = $2`, [code, shelf.id]);
  }
}
