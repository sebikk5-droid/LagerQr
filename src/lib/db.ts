import { readdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";

const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
let pool: pg.Pool | undefined;
let local: Promise<PGlite> | undefined;
let seeded = false;

export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  if (databaseUrl !== "") {
    pool ??= new pg.Pool({ connectionString: databaseUrl, max: 5 });
    return (await pool.query(text, params)).rows as T[];
  }
  local ??= startLocal().catch((error: unknown) => {
    local = undefined;
    throw error;
  });
  const db = await local;
  if (!seeded) {
    await seedIfEmpty(db);
    seeded = true;
  }
  return (await db.query<T>(text, params)).rows;
}

async function startLocal(): Promise<PGlite> {
  const db = new PGlite();
  const files = (await readdir("migrations").catch(() => []))
    .filter((f) => f.endsWith(".sql"))
    .sort();
  for (const file of files) {
    await db.exec(await readFile(`migrations/${file}`, "utf8"));
  }
  return db;
}

async function seedIfEmpty(db: PGlite) {
  const rows = await db.query<{ count: number }>(
    "select count(*)::int as count from shelves",
  );
  if ((rows.rows[0]?.count ?? 0) > 0) return;

  await db.exec(`
    insert into shelves (id, name, location) values
      ('shelf-a', 'Regał A', 'Magazyn główny — ściana lewa'),
      ('shelf-b', 'Regał B', 'Magazyn główny — ściana prawa'),
      ('shelf-c', 'Regał C', 'Warsztat — przy stanowisku montażu');

    insert into boxes (id, shelf_id, code, name, notes) values
      ('box-a1', 'shelf-a', 'BOX-A-01', 'Pojemnik A-01', 'Śruby metryczne'),
      ('box-a2', 'shelf-a', 'BOX-A-02', 'Pojemnik A-02', 'Podkładki i nakrętki'),
      ('box-a3', 'shelf-a', 'BOX-A-03', 'Pojemnik A-03', 'Kołki i nity'),
      ('box-b1', 'shelf-b', 'BOX-B-01', 'Pojemnik B-01', 'Łożyska'),
      ('box-b2', 'shelf-b', 'BOX-B-02', 'Pojemnik B-02', 'Uszczelki'),
      ('box-c1', 'shelf-c', 'BOX-C-01', 'Pojemnik C-01', 'Elektronika — złącza');

    insert into parts (id, box_id, name, sku, quantity, unit, notes) values
      ('p1', 'box-a1', 'Śruba M6x20', 'SR-M6-20', 480, 'szt', 'Ocynkowana'),
      ('p2', 'box-a1', 'Śruba M8x30', 'SR-M8-30', 210, 'szt', ''),
      ('p3', 'box-a1', 'Śruba M10x40', 'SR-M10-40', 95, 'szt', ''),
      ('p4', 'box-a2', 'Nakrętka M6', 'NK-M6', 600, 'szt', ''),
      ('p5', 'box-a2', 'Podkładka M8', 'PD-M8', 350, 'szt', ''),
      ('p6', 'box-a3', 'Nit aluminiowy 4mm', 'NT-AL-4', 120, 'szt', ''),
      ('p7', 'box-b1', 'Łożysko 6204-2RS', 'LZ-6204', 24, 'szt', ''),
      ('p8', 'box-b1', 'Łożysko 6001-ZZ', 'LZ-6001', 18, 'szt', ''),
      ('p9', 'box-b2', 'Uszczelka O-ring 20x2', 'US-OR-20', 80, 'szt', 'NBR'),
      ('p10', 'box-c1', 'Złącze XT60', 'ZL-XT60', 42, 'szt', ''),
      ('p11', 'box-c1', 'Złącze Dupont 2.54', 'ZL-DP-254', 200, 'szt', 'Żeńskie');
  `);
}
