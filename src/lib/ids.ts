export function newId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

/** Behälter-Code, z. B. BEHÄLTER-A-01 (alte BOX-/BH- Codes bleiben gültig). */
export function makeBoxCode(shelfName: string, existingCodes: string[]): string {
  const letter =
    shelfName
      .replace(/^rega[łl]\s*/i, "")
      .replace(/^regal\s*/i, "")
      .trim()
      .charAt(0)
      .toUpperCase() || "X";
  const prefix = `BEHÄLTER-${letter}-`;
  const legacy = new RegExp(
    `^(?:BEHÄLTER|BEHAELTER|BH|BOX)-${letter}-(\\d+)$`,
    "i",
  );
  let max = 0;
  for (const code of existingCodes) {
    const match = code.match(legacy);
    if (!match) continue;
    const n = Number.parseInt(match[1], 10);
    if (!Number.isNaN(n) && n > max) max = n;
  }
  return `${prefix}${String(max + 1).padStart(2, "0")}`;
}

/**
 * Regal-Code = Name (z. B. „11C“ → „11C“).
 * Nur bei Kollision: 11C-2, 11C-3, …
 */
export function makeShelfCodeFromName(
  name: string,
  existingCodes: string[],
): string {
  const base = name.trim().toUpperCase().replace(/\s+/g, "-");
  if (!base) {
    return makeShelfCodeFallback(existingCodes);
  }
  const used = new Set(existingCodes.map((c) => c.trim().toUpperCase()));
  if (!used.has(base)) return base;
  let n = 2;
  while (used.has(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}

/** Fallback only if name is empty. */
export function makeShelfCodeFallback(existingCodes: string[]): string {
  const prefix = "REGAL-";
  let max = 0;
  for (const code of existingCodes) {
    const match = code.match(/^REGAL-(\d+)$/i);
    if (!match) continue;
    const n = Number.parseInt(match[1], 10);
    if (!Number.isNaN(n) && n > max) max = n;
  }
  return `${prefix}${String(max + 1).padStart(2, "0")}`;
}

/** @deprecated use makeShelfCodeFromName — kept for older call sites */
export function makeShelfCode(existingCodes: string[]): string {
  return makeShelfCodeFallback(existingCodes);
}

/** Teil-Code, z. B. TEIL-01 */
export function makePartCode(existingCodes: string[]): string {
  const prefix = "TEIL-";
  let max = 0;
  for (const code of existingCodes) {
    const match = code.match(/^TEIL-(\d+)$/i);
    if (!match) continue;
    const n = Number.parseInt(match[1], 10);
    if (!Number.isNaN(n) && n > max) max = n;
  }
  return `${prefix}${String(max + 1).padStart(2, "0")}`;
}
