"use client";

import { useEffect, useState } from "react";
import {
  LocationPreferences,
  readLocationPreferences,
  writeLocationPreferences,
} from "@/components/LocationPreferences";

type Suggestion = {
  name: string;
  location: string;
  city: string;
  postcode: string;
  latitude: number;
  longitude: number;
};

export function LocationPreferencesBootstrap() {
  const [error, setError] = useState("");

  useEffect(() => {
    const current = readLocationPreferences();
    const query = (current.label || [current.city, current.postcode].filter(Boolean).join(" ")).trim();

    if ((current.latitude != null && current.longitude != null) || query.length < 2) {
      return;
    }

    const controller = new AbortController();

    void fetch(`/api/location/suggest?q=${encodeURIComponent(query)}`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (response) => {
        const payload = (await response.json()) as { items?: Suggestion[] };
        if (!response.ok || !payload.items?.length) {
          throw new Error(response.status === 503 ? "mapy_not_configured" : "location_not_found");
        }

        const first = payload.items[0];
        const label = [first.name, first.location].filter(Boolean).join(", ") || query;
        writeLocationPreferences({
          ...current,
          label,
          city: first.city || first.name || current.city,
          postcode: first.postcode || current.postcode,
          latitude: first.latitude,
          longitude: first.longitude,
        });
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        setError(reason instanceof Error && reason.message === "mapy_not_configured"
          ? "Mapy.com API není dostupné. Zkontrolujte MAPY_API_KEY."
          : "Uložené místo se nepodařilo převést na souřadnice. Zadejte místo znovu.");
      });

    return () => controller.abort();
  }, []);

  return (
    <>
      {error && (
        <p role="alert" style={{ margin: "0 0 12px", padding: "10px 12px", borderRadius: 10, background: "#fef2f2", color: "#b91c1c", fontWeight: 700 }}>
          {error}
        </p>
      )}
      <LocationPreferences />
    </>
  );
}
