import { redirect } from "next/navigation";
import { safeInternalPath } from "@/lib/access";
import { hasPageAccess } from "@/lib/viewer-access";

/** Allow Cursor-signed Private viewers, else require firm-PIN session. */
export async function requirePageAccess(nextPath: string = "/") {
  if (await hasPageAccess()) return;

  const next = safeInternalPath(nextPath);
  redirect(`/login?next=${encodeURIComponent(next)}`);
}
