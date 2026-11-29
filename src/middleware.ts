import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { ACCESS_COOKIE, isPinConfigured, verifyAccessCookie } from "@/lib/access";

/**
 * Edge middleware only gates API routes when APP_ACCESS_PIN is visible here.
 * Page auth runs in Node via requirePageAccess — avoids redirect loops when
 * the Edge runtime cannot read the secret (cookie verifies as false forever).
 */
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    !pathname.startsWith("/api/") ||
    pathname === "/api/login" ||
    pathname === "/api/logout"
  ) {
    return NextResponse.next();
  }

  // If the secret is not available on Edge, let Node route handlers enforce auth.
  if (!isPinConfigured()) {
    return NextResponse.next();
  }

  const cookie = request.cookies.get(ACCESS_COOKIE)?.value;
  if (await verifyAccessCookie(cookie)) {
    return NextResponse.next();
  }

  return NextResponse.json({ error: "Nicht autorisiert." }, { status: 401 });
}

export const config = {
  matcher: ["/api/:path*"],
};
