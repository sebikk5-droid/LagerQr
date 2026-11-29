import { NextResponse } from "next/server";
import {
  ACCESS_COOKIE,
  clientKeyFromRequest,
  createSession,
  isConfiguredPinStrong,
  isPinConfigured,
  pinMatches,
  recordAuthAttempt,
  safeInternalPath,
  sessionCookieOptions,
  tooManyFailedLogins,
} from "@/lib/access";

export async function GET() {
  // Do not reveal PIN configuration or strength publicly.
  return NextResponse.json({ ok: true });
}

export async function POST(request: Request) {
  const clientKey = clientKeyFromRequest(request);

  if (await tooManyFailedLogins(clientKey)) {
    return NextResponse.json(
      { error: "Zu viele Versuche. Bitte später erneut." },
      { status: 429 },
    );
  }

  if (!isPinConfigured()) {
    return NextResponse.json(
      { error: "Firmenpasswort ist nicht konfiguriert." },
      { status: 503 },
    );
  }

  if (!isConfiguredPinStrong()) {
    return NextResponse.json(
      {
        error:
          "Server-Passwort ist zu schwach. Mindestens 8 Zeichen mit Buchstabe, oder 12+ Ziffern.",
      },
      { status: 503 },
    );
  }

  const body = (await request.json().catch(() => ({}))) as {
    pin?: string;
    password?: string;
    next?: string;
  };
  const pin = (body.password ?? body.pin)?.trim() ?? "";

  if (!(await pinMatches(pin))) {
    await recordAuthAttempt(clientKey, "login_fail");
    return NextResponse.json({ error: "Falsches Passwort." }, { status: 401 });
  }

  try {
    await recordAuthAttempt(clientKey, "login_ok");
    const token = await createSession();
    const response = NextResponse.json({
      ok: true,
      next: safeInternalPath(body.next),
    });
    response.cookies.set(
      ACCESS_COOKIE,
      token,
      sessionCookieOptions(60 * 60 * 24 * 30),
    );
    return response;
  } catch {
    return NextResponse.json(
      {
        error:
          "Datenbank nicht erreichbar. DATABASE_URL / Neon prüfen und erneut versuchen.",
      },
      { status: 503 },
    );
  }
}
