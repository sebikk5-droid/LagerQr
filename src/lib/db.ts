import { mkdir, readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";

const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";

type GlobalDb = {
  __lagerQrPool?: pg.Pool;
  __lagerQrLocal?: Promise<PGlite>;
  __lagerQrSeeded?: boolean;
};

const g = globalThis as unknown as GlobalDb;

export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  if (databaseUrl !== "") {
    g.__lagerQrPool ??= new pg.Pool({ connectionString: databaseUrl, max: 5 });
    return (await g.__lagerQrPool.query(text, params)).rows as T[];
  }

  g.__lagerQrLocal ??= startLocal().catch((error: unknown) => {
    g.__lagerQrLocal = undefined;
    g.__lagerQrSeeded = false;
    throw error;
  });

  const db = await g.__lagerQrLocal;
  if (!g.__lagerQrSeeded) {
    await seedIfEmpty(db);
    g.__lagerQrSeeded = true;
  }
  return (await db.query<T>(text, params)).rows;
}

async function startLocal(): Promise<PGlite> {
  const dataDir = path.join(process.cwd(), "data", "local-pg");
  await mkdir(dataDir, { recursive: true });
  const db = new PGlite(dataDir);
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
      ('shelf-a', 'Regal A', 'Hauptlager — linke Wand'),
      ('shelf-b', 'Regal B', 'Hauptlager — rechte Wand'),
      ('shelf-c', 'Regal C', 'Werkstatt — am Montageplatz');

    insert into boxes (id, shelf_id, code, name, notes) values
      ('box-a1', 'shelf-a', 'BOX-A-01', 'Behälter A-01', 'Metrische Schrauben'),
      ('box-a2', 'shelf-a', 'BOX-A-02', 'Behälter A-02', 'Unterlegscheiben und Muttern'),
      ('box-a3', 'shelf-a', 'BOX-A-03', 'Behälter A-03', 'Dübel und Nieten'),
      ('box-b1', 'shelf-b', 'BOX-B-01', 'Behälter B-01', 'Lager'),
      ('box-b2', 'shelf-b', 'BOX-B-02', 'Behälter B-02', 'Dichtungen'),
      ('box-c1', 'shelf-c', 'BOX-C-01', 'Behälter C-01', 'Elektronik — Stecker');

    insert into parts (id, box_id, name, sku, quantity, unit, notes) values
      ('p1', 'box-a1', 'Schraube M6x20', 'SR-M6-20', 480, 'Stk', 'Verzinkt'),
      ('p2', 'box-a1', 'Schraube M8x30', 'SR-M8-30', 210, 'Stk', ''),
      ('p3', 'box-a1', 'Schraube M10x40', 'SR-M10-40', 95, 'Stk', ''),
      ('p4', 'box-a2', 'Mutter M6', 'NK-M6', 600, 'Stk', ''),
      ('p5', 'box-a2', 'Unterlegscheibe M8', 'PD-M8', 350, 'Stk', ''),
      ('p6', 'box-a3', 'Aluniet 4mm', 'NT-AL-4', 120, 'Stk', ''),
      ('p7', 'box-b1', 'Kugellager 6204-2RS', 'LZ-6204', 24, 'Stk', ''),
      ('p8', 'box-b1', 'Kugellager 6001-ZZ', 'LZ-6001', 18, 'Stk', ''),
      ('p9', 'box-b2', 'O-Ring 20x2', 'US-OR-20', 80, 'Stk', 'NBR'),
      ('p10', 'box-c1', 'Stecker XT60', 'ZL-XT60', 42, 'Stk', ''),
      ('p11', 'box-c1', 'Dupont-Stecker 2.54', 'ZL-DP-254', 200, 'Stk', 'Buchse');
  `);
}
