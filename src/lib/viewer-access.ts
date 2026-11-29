import { cookies, headers } from "next/headers";
import { getIdentity } from "../../cursor/identity";
import { ACCESS_COOKIE, verifySessionCookie } from "@/lib/access";

/**
 * Owner on a Private Cursor app arrives with a signed Cursor identity — no PIN.
 * Public visitors need a firm-PIN session cookie.
 */
export async function hasViewerAccess(
  request?: Request,
  sessionCookie?: string,
): Promise<boolean> {
  const identity = request
    ? await getIdentity(request)
    : await getIdentity(await headers());
  if (identity.verified) return true;
  return verifySessionCookie(sessionCookie);
}

export async function hasPageAccess(): Promise<boolean> {
  const jar = await cookies();
  return hasViewerAccess(undefined, jar.get(ACCESS_COOKIE)?.value);
}
