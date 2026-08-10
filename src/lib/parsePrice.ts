/**
 * Sdílený parser cen z DB/API — vrací null pro prázdné, neplatné nebo ≤ 0.
 * Zaokrouhluje na 2 des. místa (konzistence výpočtů úspor).
 */
export function parsePrice(v: unknown): number | null {
  if (v == null || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n * 100) / 100;
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
