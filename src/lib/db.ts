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

async function seedIfEmpty(_db: PGlite) {
  // Start with an empty warehouse — no sample shelves/boxes/parts.
}
