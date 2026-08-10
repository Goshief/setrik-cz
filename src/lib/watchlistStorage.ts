/** Klíč v localStorage — při změně struktury zvyš verzi. */
export const WATCHLIST_STORAGE_KEY = "setrik_watchlist_v1";
export const WATCHLIST_COOKIE_KEY = "setrik_watchlist_ids";

export function getWatchlistIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(WATCHLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((x): x is string => typeof x === "string");
  } catch {
    return [];
  }
}

export function setWatchlistIds(ids: string[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(WATCHLIST_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    /* quota / private mode */
  }
}

export function toggleWatchlistId(id: string): string[] {
  const cur = getWatchlistIds();
  const next = cur.includes(id)
    ? cur.filter((x) => x !== id)
    : [...cur, id];
  setWatchlistIds(next);
  return next;
}
