import type { ActiveLeaflet, ActiveLeafletDocument } from "@/lib/activeLeaflet";

export const LEAFLET_NEW_WINDOW_MS = 48 * 60 * 60 * 1000;

export type ActiveLeafletWithFreshness = ActiveLeaflet & {
  isNew: boolean;
};

/**
 * A leaflet is NEW only when its persisted document row was created during
 * the last 48 hours. Invalid, missing or future timestamps never qualify.
 */
export function isNewLeafletImport(
  createdAt: string | null | undefined,
  nowMs = Date.now(),
): boolean {
  if (!createdAt || !Number.isFinite(nowMs)) return false;
  const createdMs = Date.parse(createdAt);
  if (!Number.isFinite(createdMs)) return false;

  const ageMs = nowMs - createdMs;
  return ageMs >= 0 && ageMs <= LEAFLET_NEW_WINDOW_MS;
}

export function attachLeafletFreshness(
  leaflet: ActiveLeaflet,
  document: Pick<ActiveLeafletDocument, "createdAt">,
  nowMs = Date.now(),
): ActiveLeafletWithFreshness {
  return {
    ...leaflet,
    isNew: isNewLeafletImport(document.createdAt, nowMs),
  };
}

export function leafletIsMarkedNew(leaflet: ActiveLeaflet): boolean {
  return (leaflet as ActiveLeaflet & { isNew?: unknown }).isNew === true;
}
