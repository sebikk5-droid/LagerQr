import { sql } from "@/lib/db";
import { newId } from "@/lib/ids";

export const ACCESS_COOKIE = "lagerqr_session";
const SESSION_DAYS = 30;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILED_LOGINS = 10;
const WRITE_WINDOW_MS = 60 * 1000;
const MAX_WRITES = 60;

/** Shared firm PIN from APP_ACCESS_PIN only. Fail closed when unset. */
export function getAccessPin(): string {
  return process.env.APP_ACCESS_PIN?.trim() ?? "";
}

export function isPinConfigured(): boolean {
  return getAccessPin().length > 0;
}

/** At least 8 chars with a letter, or 12+ digits if numeric-only. */
export function isPinStrong(pin: string): boolean {
  const value = pin.trim();
  if (value.length < 8) return false;
  if (/^\d+$/.test(value)) return value.length >= 12;
  return /[A-Za-z]/.test(value);
}

export function isConfiguredPinStrong(): boolean {
  const pin = getAccessPin();
  return pin.length > 0 && isPinStrong(pin);
}

export function safeInternalPath(next: string | null | undefined): string {
  if (!next) return "/";
  let value = next.trim();
  try {
    value = decodeURIComponent(value);
  } catch {
    return "/";
  }
  if (!value.startsWith("/")) return "/";
  if (value.startsWith("//") || value.startsWith("/\\")) return "/";
  if (value.includes("://") || value.includes("\\")) return "/";
  return value;
}

/** Prefer x-real-ip, else rightmost X-Forwarded-For hop (platform-appended). */
export function clientKeyFromRequest(request: Request): string {
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 128);

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    if (parts.length > 0) return parts[parts.length - 1]!.slice(0, 128);
  }

  return "local";
}

function toHex(buffer: ArrayBuffer): string {
  return [...new Uint8Array(buffer)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let out = 0;
  for (let i = 0; i < a.length; i += 1) {
    out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return out === 0;
}

async function sha256Hex(value: string): Promise<string> {
  const data = new TextEncoder().encode(value);
  return toHex(await crypto.subtle.digest("SHA-256", data));
}

function randomToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return toHex(bytes.buffer);
}

export async function pinMatches(input: string): Promise<boolean> {
  const pin = getAccessPin();
  if (!pin || !isPinStrong(pin)) return false;
  return safeEqual(input.trim(), pin);
}

export async function recordAuthAttempt(
  clientKey: string,
  kind: "login_fail" | "login_ok" | "write",
): Promise<void> {
  await sql(
    `insert into auth_attempts (id, client_key, kind) values ($1, $2, $3)`,
    [newId("atm"), clientKey.slice(0, 128), kind],
  );
}

export async function tooManyFailedLogins(clientKey: string): Promise<boolean> {
  const since = new Date(Date.now() - LOGIN_WINDOW_MS).toISOString();
  const rows = await sql<{ count: string }>(
    `select count(*)::text as count
     from auth_attempts
     where client_key = $1 and kind = 'login_fail' and created_at >= $2::timestamptz`,
    [clientKey.slice(0, 128), since],
  );
  return Number(rows[0]?.count ?? 0) >= MAX_FAILED_LOGINS;
}

export async function tooManyWrites(clientKey: string): Promise<boolean> {
  const since = new Date(Date.now() - WRITE_WINDOW_MS).toISOString();
  const rows = await sql<{ count: string }>(
    `select count(*)::text as count
     from auth_attempts
     where client_key = $1 and kind = 'write' and created_at >= $2::timestamptz`,
    [clientKey.slice(0, 128), since],
  );
  return Number(rows[0]?.count ?? 0) >= MAX_WRITES;
}

/** Opaque random session — not derivable from the PIN. */
export async function createSession(): Promise<string> {
  const token = randomToken();
  const tokenHash = await sha256Hex(token);
  const expires = new Date(
    Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000,
  ).toISOString();
  await sql(
    `insert into access_sessions (token_hash, expires_at, last_seen_at)
     values ($1, $2::timestamptz, now())`,
    [tokenHash, expires],
  );
  return token;
}

export async function destroySession(
  cookieValue: string | undefined,
): Promise<void> {
  if (!cookieValue) return;
  const tokenHash = await sha256Hex(cookieValue);
  await sql(`delete from access_sessions where token_hash = $1`, [tokenHash]);
}

export async function verifySessionCookie(
  cookieValue: string | undefined,
): Promise<boolean> {
  if (!cookieValue || cookieValue.length < 32) return false;
  if (!isConfiguredPinStrong()) return false;

  const tokenHash = await sha256Hex(cookieValue);
  const rows = await sql<{ token_hash: string }>(
    `select token_hash from access_sessions
     where token_hash = $1 and expires_at > now()`,
    [tokenHash],
  );
  if (rows.length === 0) return false;

  await sql(
    `update access_sessions set last_seen_at = now() where token_hash = $1`,
    [tokenHash],
  );
  return true;
}

/** @deprecated use verifySessionCookie */
export const verifyAccessCookie = verifySessionCookie;

export function sessionCookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true as const,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: maxAgeSeconds,
  };
}
