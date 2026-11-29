export function newId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

/** Behälter-Code, z. B. BH-A-01 (alte BOX-… Codes bleiben gültig). */
export function makeBoxCode(shelfName: string, existingCodes: string[]): string {
  const letter =
    shelfName
      .replace(/^rega[łl]\s*/i, "")
      .replace(/^regal\s*/i, "")
      .trim()
      .charAt(0)
      .toUpperCase() || "X";
  const prefix = `BH-${letter}-`;
  const legacy = new RegExp(`^(?:BH|BOX)-${letter}-(\\d+)$`, "i");
  let max = 0;
  for (const code of existingCodes) {
    const match = code.match(legacy);
    if (!match) continue;
    const n = Number.parseInt(match[1], 10);
    if (!Number.isNaN(n) && n > max) max = n;
  }
  return `${prefix}${String(max + 1).padStart(2, "0")}`;
}
