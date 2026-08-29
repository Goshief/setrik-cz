export const LOCATION_STORAGE_KEY = "setrik-location-preferences-v1";
export const LOCATION_CHANGED_EVENT = "setrik-location-changed";

export type LocationPreferencesValue = {
  city: string;
  postcode: string;
  latitude: number | null;
  longitude: number | null;
  label: string;
  radiusKm: number;
  maxStores: 1 | 2 | 3;
  updatedAt: string | null;
};

export const DEFAULT_LOCATION_PREFERENCES: LocationPreferencesValue = {
  city: "",
  postcode: "",
  latitude: null,
  longitude: null,
  label: "",
  radiusKm: 5,
  maxStores: 2,
  updatedAt: null,
};

type StorageReader = Pick<Storage, "getItem">;
type StorageWriter = Pick<Storage, "setItem">;

function finiteCoordinate(value: unknown, min: number, max: number): number | null {
  if (value == null || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= min && number <= max ? number : null;
}

export function normalizeRadiusKm(value: unknown): number {
  const number = Number(value);
  if (!Number.isFinite(number)) return DEFAULT_LOCATION_PREFERENCES.radiusKm;
  return Math.round(Math.min(50, Math.max(0.1, number)) * 10) / 10;
}

export function normalizeLocationPreferences(
  value: unknown,
): LocationPreferencesValue {
  const source =
    value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const city = typeof source.city === "string" ? source.city.trim() : "";
  const postcode =
    typeof source.postcode === "string" ? source.postcode.trim() : "";
  const explicitLabel =
    typeof source.label === "string" ? source.label.trim() : "";
  const legacyLabel = [city, postcode].filter(Boolean).join(", ");
  const rawMaxStores = Number(source.maxStores);
  const maxStores: 1 | 2 | 3 =
    rawMaxStores === 1 || rawMaxStores === 3 ? rawMaxStores : 2;

  return {
    city,
    postcode,
    latitude: finiteCoordinate(source.latitude, -90, 90),
    longitude: finiteCoordinate(source.longitude, -180, 180),
    label: explicitLabel || legacyLabel,
    radiusKm: normalizeRadiusKm(source.radiusKm),
    maxStores,
    updatedAt:
      typeof source.updatedAt === "string" ? source.updatedAt : null,
  };
}

export function readLocationPreferencesFromStorage(
  storage: StorageReader | null | undefined,
): LocationPreferencesValue {
  if (!storage) return { ...DEFAULT_LOCATION_PREFERENCES };
  try {
    const raw = storage.getItem(LOCATION_STORAGE_KEY);
    return raw
      ? normalizeLocationPreferences(JSON.parse(raw))
      : { ...DEFAULT_LOCATION_PREFERENCES };
  } catch {
    return { ...DEFAULT_LOCATION_PREFERENCES };
  }
}

export function readLocationPreferences(): LocationPreferencesValue {
  return readLocationPreferencesFromStorage(
    typeof window === "undefined" ? null : window.localStorage,
  );
}

export function writeLocationPreferencesToStorage(
  storage: StorageWriter,
  next: LocationPreferencesValue,
  now = new Date(),
): LocationPreferencesValue {
  const stamped = normalizeLocationPreferences({
    ...next,
    updatedAt: now.toISOString(),
  });
  storage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(stamped));
  return stamped;
}

export function writeLocationPreferences(
  next: LocationPreferencesValue,
): LocationPreferencesValue {
  const stamped = writeLocationPreferencesToStorage(window.localStorage, next);
  window.dispatchEvent(
    new CustomEvent(LOCATION_CHANGED_EVENT, { detail: stamped }),
  );
  return stamped;
}
