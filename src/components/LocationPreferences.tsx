"use client";

import { useEffect, useState } from "react";

const STORAGE_KEY = "setrik-location-preferences-v1";

type Preferences = {
  latitude: number | null;
  longitude: number | null;
  radiusKm: 1 | 3 | 5 | 10 | 20;
  maxStores: 1 | 2 | 3;
  updatedAt: string | null;
};

const DEFAULTS: Preferences = {
  latitude: null,
  longitude: null,
  radiusKm: 5,
  maxStores: 2,
  updatedAt: null,
};

export function LocationPreferences() {
  const [prefs, setPrefs] = useState<Preferences>(DEFAULTS);
  const [status, setStatus] = useState("");

  useEffect(() => {
    let frame: number | null = null;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const restored = { ...DEFAULTS, ...JSON.parse(raw) } as Preferences;
        frame = window.requestAnimationFrame(() => setPrefs(restored));
      }
    } catch {
      // Ignore invalid local state and keep safe defaults.
    }
    return () => {
      if (frame != null) window.cancelAnimationFrame(frame);
    };
  }, []);

  const save = (next: Preferences) => {
    setPrefs(next);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  };

  const locate = () => {
    if (!navigator.geolocation) {
      setStatus("Tento prohlížeč neumí určit polohu.");
      return;
    }
    setStatus("Zjišťuji polohu…");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const next = {
          ...prefs,
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          updatedAt: new Date().toISOString(),
        };
        save(next);
        setStatus("Poloha uložena. Jakmile budou napojené pobočky, použije se pro reálné vzdálenosti.");
      },
      () => setStatus("Poloha nebyla povolena. Nastavení vzdálenosti můžeš použít později."),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  };

  return (
    <section aria-labelledby="location-settings-title" style={{ maxWidth: 720 }}>
      <h1 id="location-settings-title">Nastavit polohu nákupu</h1>
      <p>
        Šetřík si zapamatuje, jak daleko chceš kvůli nákupu jet a kolik obchodů maximálně navštívit.
      </p>

      <button type="button" onClick={locate}>
        Použít moji aktuální polohu
      </button>

      <div style={{ display: "grid", gap: 16, marginTop: 24 }}>
        <label>
          <span style={{ display: "block", marginBottom: 6 }}>Maximální vzdálenost</span>
          <select
            value={prefs.radiusKm}
            onChange={(event) =>
              save({ ...prefs, radiusKm: Number(event.target.value) as Preferences["radiusKm"] })
            }
          >
            {[1, 3, 5, 10, 20].map((value) => (
              <option key={value} value={value}>
                {value} km
              </option>
            ))}
          </select>
        </label>

        <label>
          <span style={{ display: "block", marginBottom: 6 }}>Maximální počet obchodů</span>
          <select
            value={prefs.maxStores}
            onChange={(event) =>
              save({ ...prefs, maxStores: Number(event.target.value) as Preferences["maxStores"] })
            }
          >
            {[1, 2, 3].map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
      </div>

      <p style={{ marginTop: 20 }} aria-live="polite">
        {status || (prefs.latitude != null ? "Poloha je uložená v tomto zařízení." : "Poloha zatím není uložená.")}
      </p>
    </section>
  );
}
