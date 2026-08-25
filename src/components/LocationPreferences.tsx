"use client";

import { useEffect, useState } from "react";

export const LOCATION_STORAGE_KEY = "setrik-location-preferences-v1";

export type LocationPreferencesValue = {
  city: string;
  postcode: string;
  latitude: number | null;
  longitude: number | null;
  radiusKm: 1 | 3 | 5 | 10 | 20;
  maxStores: 1 | 2 | 3;
  updatedAt: string | null;
};

const DEFAULTS: LocationPreferencesValue = {
  city: "",
  postcode: "",
  latitude: null,
  longitude: null,
  radiusKm: 5,
  maxStores: 2,
  updatedAt: null,
};

const radiusOptions = [1, 3, 5, 10, 20] as const;
const storeOptions = [1, 2, 3] as const;

export function LocationPreferences() {
  const [prefs, setPrefs] = useState<LocationPreferencesValue>(DEFAULTS);
  const [status, setStatus] = useState("");

  useEffect(() => {
    let frame: number | null = null;
    try {
      const raw = window.localStorage.getItem(LOCATION_STORAGE_KEY);
      if (raw) {
        const restored = { ...DEFAULTS, ...JSON.parse(raw) } as LocationPreferencesValue;
        frame = window.requestAnimationFrame(() => setPrefs(restored));
      }
    } catch {
      // Invalid local state must never break the page.
    }
    return () => {
      if (frame != null) window.cancelAnimationFrame(frame);
    };
  }, []);

  const save = (next: LocationPreferencesValue, message = "Nastavení uloženo v tomto zařízení.") => {
    const stamped = { ...next, updatedAt: new Date().toISOString() };
    setPrefs(stamped);
    window.localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(stamped));
    setStatus(message);
  };

  const locate = () => {
    if (!navigator.geolocation) {
      setStatus("Tento prohlížeč neumí určit polohu. Zadejte město nebo PSČ.");
      return;
    }
    setStatus("Zjišťuji polohu…");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        save(
          {
            ...prefs,
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          },
          "Aktuální poloha uložena.",
        );
      },
      () => setStatus("Poloha nebyla povolena. Zadejte město nebo PSČ."),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  };

  const locationLabel =
    [prefs.city.trim(), prefs.postcode.trim()].filter(Boolean).join(" · ") ||
    (prefs.latitude != null && prefs.longitude != null ? "Aktuální poloha zařízení" : "Poloha nezadaná");

  return (
    <section aria-labelledby="location-settings-title" style={{ maxWidth: 760 }}>
      <p style={{ margin: 0, color: "#166534", fontWeight: 700 }}>📍 Nákup podle okolí</p>
      <h1 id="location-settings-title" style={{ marginTop: 8 }}>Nastavit polohu</h1>
      <p>
        Vyberte odkud nakupujete, jak daleko chcete jet a mezi kolik obchodů smí Šetřík nákup rozdělit.
      </p>

      <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", marginTop: 24 }}>
        <label>
          <span style={{ display: "block", marginBottom: 6, fontWeight: 650 }}>Město</span>
          <input
            value={prefs.city}
            onChange={(event) => setPrefs({ ...prefs, city: event.target.value })}
            onBlur={() => prefs.city.trim() && save(prefs)}
            placeholder="např. Vyškov"
            autoComplete="address-level2"
            style={{ width: "100%", minHeight: 42, padding: "8px 10px" }}
          />
        </label>
        <label>
          <span style={{ display: "block", marginBottom: 6, fontWeight: 650 }}>PSČ</span>
          <input
            value={prefs.postcode}
            onChange={(event) => setPrefs({ ...prefs, postcode: event.target.value })}
            onBlur={() => prefs.postcode.trim() && save(prefs)}
            placeholder="např. 682 01"
            inputMode="numeric"
            autoComplete="postal-code"
            style={{ width: "100%", minHeight: 42, padding: "8px 10px" }}
          />
        </label>
      </div>

      <button type="button" onClick={locate} style={{ marginTop: 14, minHeight: 42, padding: "8px 14px" }}>
        Použít moji aktuální polohu
      </button>

      <fieldset style={{ border: 0, padding: 0, margin: "26px 0 0" }}>
        <legend style={{ fontWeight: 700, marginBottom: 8 }}>Maximální vzdálenost</legend>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {radiusOptions.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={prefs.radiusKm === value}
              onClick={() => save({ ...prefs, radiusKm: value })}
              style={{
                minWidth: 58,
                padding: "8px 12px",
                borderRadius: 999,
                border: prefs.radiusKm === value ? "2px solid #16a34a" : "1px solid #d1d5db",
                background: prefs.radiusKm === value ? "#dcfce7" : "transparent",
                fontWeight: 650,
              }}
            >
              {value} km
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset style={{ border: 0, padding: 0, margin: "24px 0 0" }}>
        <legend style={{ fontWeight: 700, marginBottom: 8 }}>Maximální počet obchodů</legend>
        <div style={{ display: "flex", gap: 8 }}>
          {storeOptions.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={prefs.maxStores === value}
              onClick={() => save({ ...prefs, maxStores: value })}
              style={{
                minWidth: 48,
                padding: "8px 12px",
                borderRadius: 999,
                border: prefs.maxStores === value ? "2px solid #16a34a" : "1px solid #d1d5db",
                background: prefs.maxStores === value ? "#dcfce7" : "transparent",
                fontWeight: 650,
              }}
            >
              {value}
            </button>
          ))}
        </div>
      </fieldset>

      <div style={{ marginTop: 28, padding: 16, border: "1px solid #bbf7d0", borderRadius: 12, background: "#f0fdf4" }}>
        <strong>Aktuální nastavení</strong>
        <p style={{ margin: "8px 0 0" }}>
          {locationLabel} · do {prefs.radiusKm} km · maximálně {prefs.maxStores} {prefs.maxStores === 1 ? "obchod" : "obchody"}
        </p>
      </div>

      <p style={{ marginTop: 16 }} aria-live="polite">
        {status || "Nastavení se ukládá do tohoto zařízení."}
      </p>
    </section>
  );
}
