import type { ActiveLeaflet } from "@/lib/activeLeaflet";
import { isValidLeafletYmd } from "@/lib/activeLeaflet";

const DAY_MS = 24 * 60 * 60 * 1000;

export type ActiveLeafletWithExpiry = ActiveLeaflet & {
  expiryLabel: string | null;
};

function ymdToUtcMs(value: string): number | null {
  if (!isValidLeafletYmd(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

function dayWord(days: number): string {
  if (days >= 2 && days <= 4) return "dny";
  return "dní";
}

/**
 * Human-friendly validity countdown based only on calendar dates.
 * Expired, invalid or future-start-only inputs never produce a countdown.
 */
export function leafletExpiryLabel(
  validFrom: string,
  validTo: string,
  todayYmd: string,
): string | null {
  const fromMs = ymdToUtcMs(validFrom);
  const toMs = ymdToUtcMs(validTo);
  const todayMs = ymdToUtcMs(todayYmd);
  if (fromMs == null || toMs == null || todayMs == null) return null;
  if (fromMs > toMs || todayMs < fromMs || todayMs > toMs) return null;

  const daysLeft = Math.round((toMs - todayMs) / DAY_MS);
  if (daysLeft === 0) return "Končí dnes";
  if (daysLeft === 1) return "Končí zítra";
  return `Končí za ${daysLeft} ${dayWord(daysLeft)}`;
}

export function attachLeafletExpiry(
  leaflet: ActiveLeaflet,
  todayYmd: string,
): ActiveLeafletWithExpiry {
  return {
    ...leaflet,
    expiryLabel: leafletExpiryLabel(leaflet.validFrom, leaflet.validTo, todayYmd),
  };
}

export function leafletExpiryText(leaflet: ActiveLeaflet): string | null {
  const value = (leaflet as ActiveLeaflet & { expiryLabel?: unknown }).expiryLabel;
  return typeof value === "string" && value.trim() ? value : null;
}
