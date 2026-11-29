import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  ACCESS_COOKIE,
  destroySession,
  sessionCookieOptions,
} from "@/lib/access";

export async function POST() {
  const jar = await cookies();
  try {
    await destroySession(jar.get(ACCESS_COOKIE)?.value);
  } catch {
    // Session table may be missing on first boot — still clear cookie.
  }

  const response = NextResponse.json({ ok: true, clearLocal: true });
  response.cookies.set(ACCESS_COOKIE, "", sessionCookieOptions(0));
  return response;
}
