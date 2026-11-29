import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ACCESS_COOKIE, safeInternalPath } from "@/lib/access";
import { hasPageAccess } from "@/lib/viewer-access";

export async function requirePageAccess(nextPath: string = "/") {
  try {
    if (await hasPageAccess()) return;
  } catch {
    // Neon/DB briefly unreachable: still serve the app shell if a session
    // cookie is present. API routes keep full session verification.
    const jar = await cookies();
    const token = jar.get(ACCESS_COOKIE)?.value;
    if (token && token.length >= 32) return;
  }
  const next = safeInternalPath(nextPath);
  redirect(`/login?next=${encodeURIComponent(next)}`);
}
