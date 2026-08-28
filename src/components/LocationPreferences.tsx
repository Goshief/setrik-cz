"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabaseClient";
import { StoreBranchesMap } from "@/components/StoreBranchesMap";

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

type StoreBranch = {
  id: number;
  retailer_id: string;
  branch_name: string;
  address_line: string | null;
  city: string;
  postal_code: string | null;
  latitude: number | null;
  longitude: number | null;
};

export const DEFAULT_LOCATION_PREFERENCES: LocationPreferencesValue = {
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

export function readLocationPreferences(): LocationPreferencesValue {
  if (typeof window === "undefined") return DEFAULT_LOCATION_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(LOCATION_STORAGE_KEY);
    return raw ? { ...DEFAULT_LOCATION_PREFERENCES, ...JSON.parse(raw) } : DEFAULT_LOCATION_PREFERENCES;
  } catch {
    return DEFAULT_LOCATION_PREFERENCES;
  }
}

export function writeLocationPreferences(next: LocationPreferencesValue): LocationPreferencesValue {
  const stamped = { ...next, updatedAt: new Date().toISOString() };
  window.localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(stamped));
  window.dispatchEvent(new CustomEvent("setrik-location-changed", { detail: stamped }));
  return stamped;
}

function formatRetailer(retailerId: string): string {
  return retailerId
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function branchCenter(branches: StoreBranch[]): { latitude: number; longitude: number } | null {
  const positioned = branches.filter(
    (branch): branch is StoreBranch & { latitude: number; longitude: number } =>
      branch.latitude != null && branch.longitude != null,
  );
  if (!positioned.length) return null;
  return {
    latitude: positioned.reduce((sum, branch) => sum + branch.latitude, 0) / positioned.length,
    longitude: positioned.reduce((sum, branch) => sum + branch.longitude, 0) / positioned.length,
  };
}

export function LocationPreferences() {
  const [prefs, setPrefs] = useState<LocationPreferencesValue>(readLocationPreferences);
  const [status, setStatus] = useState("");
  const [branches, setBranches] = useState<StoreBranch[]>([]);
  const [branchesLoading, setBranchesLoading] = useState(false);
  const [branchesError, setBranchesError] = useState("");
  const [loadedCity, setLoadedCity] = useState("");

  const save = (next: LocationPreferencesValue, message = "Nastavení uloženo.") => {
    setPrefs(writeLocationPreferences(next));
    setStatus(message);
  };

  const loadBranchesForCity = async (city: string): Promise<StoreBranch[]> => {
    const normalizedCity = city.trim();
    if (!normalizedCity) {
      setBranches([]);
      setLoadedCity("");
      return [];
    }
    if (!isSupabaseConfigured()) {
      setBranchesError("Databáze poboček není dostupná.");
      return [];
    }

    setBranchesLoading(true);
    setBranchesError("");
    try {
      const { data, error } = await getSupabase()
        .from("store_branches")
        .select("id,retailer_id,branch_name,address_line,city,postal_code,latitude,longitude")
        .eq("is_active", true)
        .ilike("city", normalizedCity)
        .order("retailer_id", { ascending: true })
        .order("branch_name", { ascending: true });
      if (error) throw error;
      const rows = (data ?? []) as StoreBranch[];
      setBranches(rows);
      setLoadedCity(normalizedCity);
      return rows;
    } catch (error) {
      console.error("[location] failed to load store branches", error);
      setBranches([]);
      setLoadedCity(normalizedCity);
      setBranchesError("Pobočky se nepodařilo načíst. Zkuste to znovu.");
      return [];
    } finally {
      setBranchesLoading(false);
    }
  };

  useEffect(() => {
    if (prefs.city.trim()) void loadBranchesForCity(prefs.city);
    // Uložené město načteme jen při prvním otevření stránky.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveManualLocation = async () => {
    const city = prefs.city.trim();
    setStatus("Načítám všechny pobočky v zadaném městě…");
    const rows = await loadBranchesForCity(city);
    const center = branchCenter(rows);
    const next = writeLocationPreferences({
      ...prefs,
      city,
      latitude: center?.latitude ?? null,
      longitude: center?.longitude ?? null,
    });
    setPrefs(next);
    setStatus(
      city
        ? `Místo bylo uloženo. Nalezeno ${rows.length} ${rows.length === 1 ? "pobočka" : rows.length < 5 ? "pobočky" : "poboček"} v ${city}.`
        : "Místo bylo uloženo.",
    );
  };

  const locate = () => {
    if (!navigator.geolocation) {
      setStatus("Prohlížeč neumí určit polohu. Zadejte město nebo PSČ.");
      return;
    }
    setStatus("Zjišťuji vaši polohu…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        save(
          { ...prefs, city: "", postcode: "", latitude: coords.latitude, longitude: coords.longitude },
          "Aktuální poloha byla uložena.",
        );
      },
      () => setStatus("Poloha nebyla povolena. Zadejte město nebo PSČ."),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  };

  const hasLocation = Boolean(
    prefs.city.trim() || prefs.postcode.trim() || (prefs.latitude != null && prefs.longitude != null),
  );
  const locationLabel =
    [prefs.city.trim(), prefs.postcode.trim()].filter(Boolean).join(" · ") ||
    (prefs.latitude != null ? "Aktuální poloha zařízení" : "Zatím není nastavená");

  const pill = (active: boolean) => ({
    minWidth: 62,
    minHeight: 40,
    padding: "8px 13px",
    borderRadius: 999,
    border: active ? "2px solid #15803d" : "1px solid #d1d5db",
    background: active ? "#dcfce7" : "#fff",
    fontWeight: 700,
    cursor: "pointer",
  });

  return (
    <section aria-labelledby="location-settings-title" style={{ width: "100%" }}>
      <div style={{ marginBottom: 16 }}>
        <p style={{ margin: 0, color: "#166534", fontWeight: 800 }}>📍 Tvoje lokace</p>
        <h1 id="location-settings-title" style={{ margin: "6px 0", fontSize: "clamp(28px,5vw,42px)" }}>
          Kde chceš nakupovat?
        </h1>
        <p style={{ margin: 0, color: "#4b5563" }}>
          Zadej město a Šetřík načte všechny aktivní pobočky, které pro něj máme. Uvidíš je rovnou na mapě.
        </p>
      </div>

      <div className="location-map-shell">
        <div className="location-map-controls">
          <button
            type="button"
            onClick={locate}
            style={{ width: "100%", minHeight: 46, border: "1px solid #bbf7d0", borderRadius: 12, background: "#f0fdf4", color: "#166534", fontWeight: 800, cursor: "pointer" }}
          >
            ◎ Použít moji aktuální polohu
          </button>

          <label style={{ display: "block", marginTop: 18 }}>
            <span style={{ display: "block", marginBottom: 7, fontWeight: 800 }}>Hledat město</span>
            <input
              value={prefs.city}
              onChange={(event) => setPrefs({ ...prefs, city: event.target.value })}
              onKeyDown={(event) => {
                if (event.key === "Enter" && prefs.city.trim()) void saveManualLocation();
              }}
              placeholder="Např. Vyškov"
              autoComplete="address-level2"
              style={{ width: "100%", minHeight: 48, border: "1px solid #cfd8d0", borderRadius: 12, padding: "10px 12px", fontSize: 16 }}
            />
          </label>

          <label style={{ display: "block", marginTop: 12 }}>
            <span style={{ display: "block", marginBottom: 7, fontWeight: 700 }}>PSČ (volitelné)</span>
            <input
              value={prefs.postcode}
              onChange={(event) => setPrefs({ ...prefs, postcode: event.target.value })}
              placeholder="682 01"
              inputMode="numeric"
              autoComplete="postal-code"
              style={{ width: "100%", minHeight: 44, border: "1px solid #d1d5db", borderRadius: 10, padding: "9px 12px", fontSize: 15 }}
            />
          </label>

          <button
            type="button"
            onClick={() => void saveManualLocation()}
            disabled={!prefs.city.trim()}
            style={{ marginTop: 12, width: "100%", minHeight: 46, borderRadius: 11, border: 0, background: "#15803d", color: "#fff", fontWeight: 800, cursor: "pointer", opacity: prefs.city.trim() ? 1 : 0.45 }}
          >
            Najít obchody
          </button>

          <div style={{ marginTop: 24 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "baseline" }}>
              <strong>Vzdálenost</strong>
              <strong>{prefs.radiusKm} km</strong>
            </div>
            <input
              aria-label="Vzdálenost"
              type="range"
              min="1"
              max="20"
              step="1"
              value={prefs.radiusKm}
              onChange={(event) => {
                const raw = Number(event.target.value);
                const allowed = radiusOptions.reduce((best, candidate) => Math.abs(candidate - raw) < Math.abs(best - raw) ? candidate : best, radiusOptions[0]);
                save({ ...prefs, radiusKm: allowed }, `Okruh změněn na ${allowed} km.`);
              }}
              style={{ width: "100%", marginTop: 10 }}
            />
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
              {radiusOptions.map((value) => (
                <button key={value} type="button" aria-pressed={prefs.radiusKm === value} onClick={() => save({ ...prefs, radiusKm: value })} style={pill(prefs.radiusKm === value)}>
                  {value} km
                </button>
              ))}
            </div>
          </div>

          <div style={{ marginTop: 24 }}>
            <h2 style={{ margin: 0, fontSize: 19 }}>Obchody v okolí ({branches.length})</h2>
            {branchesLoading ? <p style={{ color: "#6b7280" }}>Načítám pobočky…</p> : null}
            {branchesError ? <p style={{ color: "#b91c1c" }}>{branchesError}</p> : null}
            {!branchesLoading && loadedCity && branches.length === 0 ? (
              <p style={{ color: "#6b7280" }}>Pro {loadedCity} zatím nemáme aktivní pobočky.</p>
            ) : null}
            <div style={{ display: "grid", gap: 8, marginTop: 10, maxHeight: 230, overflowY: "auto" }} data-testid="location-store-branches">
              {branches.map((branch) => (
                <article key={branch.id} style={{ padding: 11, border: "1px solid #e5e7eb", borderRadius: 10 }}>
                  <strong>{branch.branch_name || formatRetailer(branch.retailer_id)}</strong>
                  <div style={{ marginTop: 3, color: "#4b5563", fontSize: 13 }}>
                    {[branch.address_line, branch.city, branch.postal_code].filter(Boolean).join(", ")}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>

        <StoreBranchesMap branches={branches} latitude={prefs.latitude} longitude={prefs.longitude} radiusKm={prefs.radiusKm} />
      </div>

      <div style={{ marginTop: 16, padding: 18, border: "1px solid #bbf7d0", borderRadius: 16, background: "#f0fdf4" }}>
        <strong>{hasLocation ? "✓ Nastavená oblast" : "Nastav svou oblast"}</strong>
        <p style={{ margin: "7px 0 12px" }}>
          {locationLabel} · okruh {prefs.radiusKm} km · nalezeno {branches.length} poboček
        </p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
          <span style={{ fontWeight: 700 }}>Plánovat maximálně:</span>
          {storeOptions.map((value) => (
            <button key={value} type="button" aria-pressed={prefs.maxStores === value} onClick={() => save({ ...prefs, maxStores: value })} style={pill(prefs.maxStores === value)}>
              {value} {value === 1 ? "obchod" : "obchody"}
            </button>
          ))}
          <Link href="/slevy" style={{ marginLeft: "auto", fontWeight: 800 }}>Zobrazit nabídky →</Link>
        </div>
      </div>

      <p style={{ minHeight: 24, marginTop: 10, color: "#166534" }} aria-live="polite">{status}</p>

      <style>{`
        .location-map-shell {
          display: grid;
          grid-template-columns: minmax(300px, .8fr) minmax(420px, 1.6fr);
          border: 1px solid #dfe5df;
          border-radius: 18px;
          overflow: hidden;
          background: #fff;
          min-height: 560px;
        }
        .location-map-controls {
          padding: 20px;
          border-right: 1px solid #e5e7eb;
        }
        @media (max-width: 860px) {
          .location-map-shell { grid-template-columns: 1fr; }
          .location-map-controls { border-right: 0; border-bottom: 1px solid #e5e7eb; }
          [data-testid="location-map"] { min-height: 380px !important; }
        }
      `}</style>
    </section>
  );
}
