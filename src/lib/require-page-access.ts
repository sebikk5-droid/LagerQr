import { redirect } from "next/navigation";
import { safeInternalPath } from "@/lib/access";
import { hasPageAccess } from "@/lib/viewer-access";

export async function requirePageAccess(nextPath: string = "/") {
  try {
    if (await hasPageAccess()) return;
  } catch {
    // Fall through to login if session/DB check fails.
  }
  const next = safeInternalPath(nextPath);
  redirect(`/login?next=${encodeURIComponent(next)}`);
}
