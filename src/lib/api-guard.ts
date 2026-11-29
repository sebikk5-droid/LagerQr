import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ACCESS_COOKIE, verifyAccessCookie } from "@/lib/access";

const writeAttempts = new Map<string, { count: number; resetAt: number }>();

function clientKey(request: Request): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local"
  );
}

/** Every inventory API handler must call this before reading or writing data. */
export async function requireAccess(): Promise<NextResponse | null> {
  const jar = await cookies();
  const token = jar.get(ACCESS_COOKIE)?.value;
  if (!(await verifyAccessCookie(token))) {
    return NextResponse.json({ error: "Nicht autorisiert." }, { status: 401 });
  }
  return null;
}

/**
 * Auth + per-IP rate limit for create/update/delete.
 * Caps unbounded inserts that could exhaust Postgres storage.
 */
export async function requireWriteAccess(
  request: Request,
): Promise<NextResponse | null> {
  const denied = await requireAccess();
  if (denied) return denied;

  const key = `write:${clientKey(request)}`;
  const now = Date.now();
  const row = writeAttempts.get(key);
  if (!row || row.resetAt < now) {
    writeAttempts.set(key, { count: 1, resetAt: now + 60_000 });
    return null;
  }
  row.count += 1;
  if (row.count > 60) {
    return NextResponse.json(
      { error: "Zu viele Änderungen. Bitte kurz warten." },
      { status: 429 },
    );
  }
  return null;
}
