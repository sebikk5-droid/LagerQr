import { sql } from "@/lib/db";
import { makeShelfCode } from "@/lib/ids";
import type { Shelf } from "@/lib/types";

/** Assign REGAL-… codes to shelves that still miss one (Neon/Postgres). */
export async function ensureShelfCodesOnServer() {
  const missing = await sql<Shelf>(
    `select * from shelves where code is null or code = '' order by created_at asc, name asc`,
  );
  if (missing.length === 0) return;
  const existing = await sql<{ code: string }>(
    `select code from shelves where code is not null and code <> ''`,
  );
  const used = existing.map((r) => r.code);
  for (const shelf of missing) {
    const code = makeShelfCode(used);
    used.push(code);
    await sql(`update shelves set code = $1 where id = $2`, [code, shelf.id]);
  }
}
