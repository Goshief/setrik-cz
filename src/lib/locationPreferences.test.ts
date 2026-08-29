import { describe, expect, it, vi } from "vitest";
import {
  LOCATION_STORAGE_KEY,
  normalizeLocationPreferences,
  readLocationPreferencesFromStorage,
  writeLocationPreferencesToStorage,
} from "./locationPreferences";

describe("location preferences", () => {
  it("migrates the legacy city/postcode shape into a canonical label", () => {
    const storage = {
      getItem: vi.fn(() =>
        JSON.stringify({
          city: "Vyškov",
          postcode: "682 01",
          latitude: 49.2775,
          longitude: 16.9989,
          radiusKm: 3,
          maxStores: 1,
        }),
      ),
    };
    expect(readLocationPreferencesFromStorage(storage)).toMatchObject({
      city: "Vyškov",
      postcode: "682 01",
      label: "Vyškov, 682 01",
      latitude: 49.2775,
      longitude: 16.9989,
      radiusKm: 3,
      maxStores: 1,
    });
  });

  it("bounds malformed coordinates and radius safely", () => {
    expect(
      normalizeLocationPreferences({
        latitude: 100,
        longitude: "invalid",
        radiusKm: 999,
      }),
    ).toMatchObject({
      latitude: null,
      longitude: null,
      radiusKm: 50,
    });
  });

  it("persists the canonical site-wide value under the existing key", () => {
    let persisted: string | null = null;
    const storage = {
      getItem: vi.fn(() => persisted),
      setItem: vi.fn((_key: string, value: string) => {
        persisted = value;
      }),
    };
    const saved = writeLocationPreferencesToStorage(
      storage,
      normalizeLocationPreferences({
        label: "Praha 1",
        latitude: 50.087,
        longitude: 14.421,
        radiusKm: 7.4,
      }),
      new Date("2026-08-29T09:00:00.000Z"),
    );
    expect(saved.updatedAt).toBe("2026-08-29T09:00:00.000Z");
    expect(storage.setItem).toHaveBeenCalledWith(
      LOCATION_STORAGE_KEY,
      JSON.stringify(saved),
    );
    expect(readLocationPreferencesFromStorage(storage)).toEqual(saved);
  });
});
