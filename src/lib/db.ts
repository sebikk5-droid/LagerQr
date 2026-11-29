import { mkdir, readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";

const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";

type GlobalDb = {
  __lagerQrPool?: pg.Pool;
  __lagerQrLocal?: Promise<PGlite>;
  __lagerQrSeeded?: boolean;
  __lagerQrMigrated?: Promise<void>;
};

const g = globalThis as unknown as GlobalDb;

export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  if (databaseUrl !== "") {
    await ensurePostgresMigrations();
    g.__lagerQrPool ??= new pg.Pool({
      connectionString: databaseUrl,
      max: 3,
      ssl: databaseUrl.includes("sslmode=require")
        ? { rejectUnauthorized: false }
        : undefined,
      connectionTimeoutMillis: 20_000,
    });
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

async function ensurePostgresMigrations() {
  g.__lagerQrMigrated ??= runPostgresMigrations().catch((error: unknown) => {
    g.__lagerQrMigrated = undefined;
    throw error;
  });
  await g.__lagerQrMigrated;
}

async function runPostgresMigrations() {
  const files = (await readdir("migrations").catch(() => []))
    .filter((f) => f.endsWith(".sql"))
    .sort();
  if (files.length === 0) return;

  const connectionString =
    process.env.DATABASE_URL_UNPOOLED?.trim() || databaseUrl;

  let lastError: unknown;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const client = new pg.Client({
      connectionString,
      ssl: connectionString.includes("sslmode=require")
        ? { rejectUnauthorized: false }
        : undefined,
      connectionTimeoutMillis: 20_000,
    });
    try {
      await client.connect();
      await client.query("select pg_advisory_lock(7272741)");
      await client.query(
        "create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())",
      );
      const done = new Set(
        (await client.query("select name from schema_migrations")).rows.map(
          (row: { name: string }) => row.name,
        ),
      );
      for (const file of files.filter((name) => !done.has(name))) {
        await client.query("begin");
        try {
          await client.query(await readFile(`migrations/${file}`, "utf8"));
          await client.query(
            "insert into schema_migrations (name) values ($1)",
            [file],
          );
          await client.query("commit");
        } catch (error) {
          await client.query("rollback");
          throw error;
        }
      }
      await client.end();
      return;
    } catch (error) {
      lastError = error;
      try {
        await client.end();
      } catch {
        // ignore
      }
      if (attempt < 3) {
        await new Promise((resolve) => setTimeout(resolve, attempt * 1500));
      }
    }
  }
  throw lastError;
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
