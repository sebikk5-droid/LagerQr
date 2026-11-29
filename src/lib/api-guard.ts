import { NextResponse } from "next/server";

/**
 * Temporary: no app-level PIN/session gate.
 * Private Cursor hosting already restricts who can open the app.
 * Re-enable firm-PIN checks before switching visibility to Public.
 */
export async function requireAccess(
  _request?: Request,
): Promise<NextResponse | null> {
  return null;
}

export async function requireWriteAccess(
  _request: Request,
): Promise<NextResponse | null> {
  return null;
}
