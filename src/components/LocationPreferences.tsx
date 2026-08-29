"use client";

import { LocationPicker } from "@/components/LocationPicker";

export {
  DEFAULT_LOCATION_PREFERENCES,
  LOCATION_STORAGE_KEY,
  normalizeLocationPreferences,
  readLocationPreferences,
  writeLocationPreferences,
  type LocationPreferencesValue,
} from "@/lib/locationPreferences";

export function LocationPreferences() {
  return <LocationPicker />;
}
