export const ACCESS_COOKIE = "lagerqr_access";

/** Shared firm PIN. Set APP_ACCESS_PIN in Cursor app secrets for production. */
export function getAccessPin(): string {
  const fromEnv = process.env.APP_ACCESS_PIN?.trim();
  if (fromEnv) return fromEnv;
  return "1234";
}

export function isUsingFallbackPin(): boolean {
  return !process.env.APP_ACCESS_PIN?.trim();
}

function toHex(buffer: ArrayBuffer): string {
  return [...new Uint8Array(buffer)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function accessTokenForPin(pin: string): Promise<string> {
  const data = new TextEncoder().encode(`lagerqr-access-v1:${pin}`);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return toHex(hash);
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let out = 0;
  for (let i = 0; i < a.length; i += 1) {
    out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return out === 0;
}

export async function verifyAccessCookie(
  cookieValue: string | undefined,
): Promise<boolean> {
  if (!cookieValue) return false;
  const expected = await accessTokenForPin(getAccessPin());
  return safeEqual(cookieValue, expected);
}

export async function pinMatches(input: string): Promise<boolean> {
  return safeEqual(input.trim(), getAccessPin());
}
