/** Alphabetical + numeric sort (e.g. 2 before 11, A before B). */
export function naturalCompare(a: string, b: string): number {
  return (a || "").localeCompare(b || "", "de", {
    numeric: true,
    sensitivity: "base",
  });
}
