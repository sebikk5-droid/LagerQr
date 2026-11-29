export function newId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

export function makeBoxCode(shelfName: string, existingCodes: string[]): string {
  const letter =
    shelfName
      .replace(/^rega[łl]\s*/i, "").replace(/^regal\s*/i, "")
      .trim()
      .charAt(0)
      .toUpperCase() || "X";
  const prefix = `BOX-${letter}-`;
  let max = 0;
  for (const code of existingCodes) {
    if (!code.startsWith(prefix)) continue;
    const n = Number.parseInt(code.slice(prefix.length), 10);
    if (!Number.isNaN(n) && n > max) max = n;
  }
  return `${prefix}${String(max + 1).padStart(2, "0")}`;
}
