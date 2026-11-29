export const ACCESS_COOKIE = "lagerqr_access";

/**
 * Shared firm PIN from APP_ACCESS_PIN only.
 * No shipped default — fail closed when the secret is unset.
 */
export function getAccessPin(): string {
  return process.env.APP_ACCESS_PIN?.trim() ?? "";
}

export function isPinConfigured(): boolean {
  return getAccessPin().length > 0;
}

/** Only same-origin relative paths; blocks //evil.example open redirects. */
export function safeInternalPath(next: string | null | undefined): string {
  if (!next) return "/";
  let value = next.trim();
  try {
    value = decodeURIComponent(value);
  } catch {
    return "/";
  }
  if (!value.startsWith("/")) return "/";
  if (value.startsWith("//") || value.startsWith("/\\")) return "/";
  if (value.includes("://") || value.includes("\\")) return "/";
  return value;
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
  const pin = getAccessPin();
  if (!pin) return false;
  const expected = await accessTokenForPin(pin);
  return safeEqual(cookieValue, expected);
}

export async function pinMatches(input: string): Promise<boolean> {
  const pin = getAccessPin();
  if (!pin) return false;
  return safeEqual(input.trim(), pin);
}
