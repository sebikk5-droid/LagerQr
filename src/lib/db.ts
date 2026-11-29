import { mkdir } from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";
import { SCHEMA_MIGRATIONS } from "@/lib/schema-sql";

const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";

type GlobalDb = {
  __lagerQrPool?: pg.Pool;
  __lagerQrLocal?: Promise<PGlite>;
  __lagerQrSeeded?: boolean;
  __lagerQrMigrated?: Promise<void>;
};

const g = globalThis as unknown as GlobalDb;

function needsSsl(url: string) {
  return (
    url.includes("sslmode=require") ||
    url.includes("neon.tech") ||
    url.includes("supabase.co")
  );
}

function pgSsl(url: string) {
  return needsSsl(url) ? { rejectUnauthorized: false } : undefined;
}

export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  if (databaseUrl !== "") {
    await ensurePostgresMigrations();
    g.__lagerQrPool ??= new pg.Pool({
      connectionString: databaseUrl,
      max: 2,
      ssl: pgSsl(databaseUrl),
      connectionTimeoutMillis: 10_000,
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
  const connectionString =
    process.env.DATABASE_URL_UNPOOLED?.trim() || databaseUrl;

  let lastError: unknown;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const client = new pg.Client({
      connectionString,
      ssl: pgSsl(connectionString),
      connectionTimeoutMillis: 10_000,
    });
    try {
      await client.connect();
      const locked = await client.query<{ locked: boolean }>(
        "select pg_try_advisory_lock(7272741) as locked",
      );
      await client.query(
        "create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())",
      );

      if (locked.rows[0]?.locked) {
        const done = new Set(
          (await client.query("select name from schema_migrations")).rows.map(
            (row: { name: string }) => row.name,
          ),
        );
        for (const migration of SCHEMA_MIGRATIONS.filter(
          (row) => !done.has(row.name),
        )) {
          await client.query("begin");
          try {
            await client.query(migration.sql);
            await client.query(
              "insert into schema_migrations (name) values ($1)",
              [migration.name],
            );
            await client.query("commit");
          } catch (error) {
            await client.query("rollback");
            throw error;
          }
        }
        await client.query("select pg_advisory_unlock(7272741)");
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
        await new Promise((resolve) => setTimeout(resolve, attempt * 1000));
      }
    }
  }
  throw lastError;
}

async function startLocal(): Promise<PGlite> {
  const dataDir = path.join(process.cwd(), "data", "local-pg");
  await mkdir(dataDir, { recursive: true });
  const db = new PGlite(dataDir);
  for (const migration of SCHEMA_MIGRATIONS) {
    await db.exec(migration.sql);
  }
  return db;
}
