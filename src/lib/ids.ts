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

/** Regal-Code, z. B. REGAL-01 */
export function makeShelfCode(existingCodes: string[]): string {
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
