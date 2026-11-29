import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  ACCESS_COOKIE,
  clientKeyFromRequest,
  recordAuthAttempt,
  tooManyWrites,
} from "@/lib/access";
import { hasViewerAccess } from "@/lib/viewer-access";

/** Inventory APIs require firm-PIN session (or Cursor Private identity). */
export async function requireAccess(
  request?: Request,
): Promise<NextResponse | null> {
  const jar = await cookies();
  const token = jar.get(ACCESS_COOKIE)?.value;
  try {
    if (await hasViewerAccess(request, token)) return null;
  } catch {
    return NextResponse.json({ error: "Nicht autorisiert." }, { status: 401 });
  }
  return NextResponse.json({ error: "Nicht autorisiert." }, { status: 401 });
}

export async function requireWriteAccess(
  request: Request,
): Promise<NextResponse | null> {
  const denied = await requireAccess(request);
  if (denied) return denied;

  const clientKey = clientKeyFromRequest(request);
  if (await tooManyWrites(clientKey)) {
    return NextResponse.json(
      { error: "Zu viele Änderungen. Bitte kurz warten." },
      { status: 429 },
    );
  }
  await recordAuthAttempt(clientKey, "write");
  return null;
}
