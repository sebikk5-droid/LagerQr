import { sql } from "@/lib/db";
import { makePartCode } from "@/lib/ids";
import type { Part } from "@/lib/types";

/** Assign TEIL-… codes to parts that still miss one (Neon/Postgres). */
export async function ensurePartCodesOnServer() {
  const missing = await sql<Part>(
    `select * from parts where code is null or code = '' order by updated_at asc, name asc`,
  );
  if (missing.length === 0) return;
  const existing = await sql<{ code: string }>(
    `select code from parts where code is not null and code <> ''`,
  );
  const used = existing.map((r) => r.code);
  for (const part of missing) {
    const code = makePartCode(used);
    used.push(code);
    await sql(`update parts set code = $1 where id = $2`, [code, part.id]);
  }
}
