import { NextResponse } from "next/server";
import {
  ACCESS_COOKIE,
  accessTokenForPin,
  getAccessPin,
  isPinConfigured,
  pinMatches,
  safeInternalPath,
} from "@/lib/access";

const attempts = new Map<string, { count: number; resetAt: number }>();

function clientKey(request: Request) {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local"
  );
}

function rateLimited(key: string): boolean {
  const now = Date.now();
  const row = attempts.get(key);
  if (!row || row.resetAt < now) {
    attempts.set(key, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return false;
  }
  row.count += 1;
  return row.count > 20;
}

export async function GET() {
  // Do not reveal whether a fallback or secret is configured.
  return NextResponse.json({ ok: true });
}

export async function POST(request: Request) {
  const key = clientKey(request);
  if (rateLimited(key)) {
    return NextResponse.json(
      { error: "Zu viele Versuche. Bitte später erneut." },
      { status: 429 },
    );
  }

  if (!isPinConfigured()) {
    return NextResponse.json(
      { error: "Zugang-PIN ist nicht konfiguriert." },
      { status: 503 },
    );
  }

  const body = (await request.json().catch(() => ({}))) as {
    pin?: string;
    next?: string;
  };
  const pin = body.pin?.trim() ?? "";
  if (!(await pinMatches(pin))) {
    return NextResponse.json({ error: "Falscher PIN." }, { status: 401 });
  }

  const response = NextResponse.json({
    ok: true,
    next: safeInternalPath(body.next),
  });
  response.cookies.set(ACCESS_COOKIE, await accessTokenForPin(getAccessPin()), {
    httpOnly: true,
    sameSite: "lax",
    // Hosted apps are always HTTPS; local dev stays non-secure.
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return response;
}
