import { cookies, headers } from "next/headers";
import { ACCESS_COOKIE, verifySessionCookie } from "@/lib/access";

/**
 * On Cursor Private apps, signed identity can unlock access.
 * On Vercel/public hosts there is no Cursor identity — firm password session only.
 */
export async function hasViewerAccess(
  request?: Request,
  sessionCookie?: string,
): Promise<boolean> {
  if (process.env.CURSOR_APP_ID?.trim()) {
    try {
      const { getIdentity } = await import("../../cursor/identity");
      const identity = request
        ? await getIdentity(request)
        : await getIdentity(await headers());
      if (identity.verified) return true;
    } catch {
      // Fall through to session cookie.
    }
  }
  return verifySessionCookie(sessionCookie);
}

export async function hasPageAccess(): Promise<boolean> {
  const jar = await cookies();
  return hasViewerAccess(undefined, jar.get(ACCESS_COOKIE)?.value);
}
