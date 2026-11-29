import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  ACCESS_COOKIE,
  safeInternalPath,
  verifyAccessCookie,
} from "@/lib/access";

/** Node-runtime page guard (secrets available here — avoids Edge redirect loops). */
export async function requirePageAccess(nextPath: string = "/") {
  const jar = await cookies();
  const ok = await verifyAccessCookie(jar.get(ACCESS_COOKIE)?.value);
  if (ok) return;

  const next = safeInternalPath(nextPath);
  redirect(`/login?next=${encodeURIComponent(next)}`);
}
