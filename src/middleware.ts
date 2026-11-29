import { NextResponse } from "next/server";

/**
 * Page and API auth run in Node (DB sessions). Edge must not verify cookies —
 * it cannot reach Postgres and previously caused redirect loops.
 */
export function middleware() {
  return NextResponse.next();
}

export const config = {
  matcher: ["/api/:path*"],
};
