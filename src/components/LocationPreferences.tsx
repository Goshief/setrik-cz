"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabaseClient";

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

export const DEFAULT_LOCATION_PREFERENCES: LocationPreferencesValue = { city: "", postcode: "", latitude: null, longitude: null, radiusKm: 5, maxStores: 2, updatedAt: null };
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

export function writeLocationPreferences(
  next: LocationPreferencesValue,
): LocationPreferencesValue {
  const stamped = { ...next, updatedAt: new Date().toISOString() };
  window.localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(stamped));
  window.dispatchEvent(
    new CustomEvent("setrik-location-changed", { detail: stamped }),
  );
  return stamped;
}

function formatRetailer(retailerId: string): string {
  return retailerId
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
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

  const loadBranchesForCity = async (city: string) => {
    const normalizedCity = city.trim();
    if (!normalizedCity) {
      setBranches([]);
      setLoadedCity("");
      return;
    }
    if (!isSupabaseConfigured()) {
      setBranchesError("Databáze poboček není dostupná.");
      return;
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
      setBranches((data ?? []) as StoreBranch[]);
      setLoadedCity(normalizedCity);
    } catch (error) {
      console.error("[location] failed to load store branches", error);
      setBranches([]);
      setLoadedCity(normalizedCity);
      setBranchesError("Pobočky se nepodařilo načíst. Zkuste to znovu.");
    } finally {
      setBranchesLoading(false);
    }
  };

  useEffect(() => {
    if (prefs.city.trim()) void loadBranchesForCity(prefs.city);
    // Načteme uložené město jen při prvním zobrazení stránky.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveManualLocation = async () => {
    const next = writeLocationPreferences(prefs);
    setPrefs(next);
    setStatus("Místo bylo uloženo. Načítám všechny pobočky v zadaném městě…");
    await loadBranchesForCity(next.city);
    setStatus(next.city.trim() ? `Místo bylo uloženo. Pobočky pro ${next.city.trim()} jsou načtené.` : "Místo bylo uloženo.");
  };

  const locate = () => {
    if (!navigator.geolocation) return setStatus("Prohlížeč neumí určit polohu. Zadejte město nebo PSČ.");
    setStatus("Zjišťuji vaši polohu…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => save({ ...prefs, latitude: coords.latitude, longitude: coords.longitude }, "Aktuální poloha byla uložena."),
      () => setStatus("Poloha nebyla povolena. Zadejte město nebo PSČ."),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  };

  const hasLocation = Boolean(prefs.city.trim() || prefs.postcode.trim() || (prefs.latitude != null && prefs.longitude != null));
  const locationLabel = [prefs.city.trim(), prefs.postcode.trim()].filter(Boolean).join(" · ") || (prefs.latitude != null ? "Aktuální poloha zařízení" : "Zatím není nastavená");

  const pill = (active: boolean) => ({ minWidth: 62, minHeight: 44, padding: "9px 14px", borderRadius: 999, border: active ? "2px solid #15803d" : "1px solid #d1d5db", background: active ? "#dcfce7" : "#fff", fontWeight: 700, cursor: "pointer" });

  return (
    <section aria-labelledby="location-settings-title" style={{ maxWidth: 820 }}>
      <div style={{ padding: "22px 22px 18px", border: "1px solid #dcfce7", borderRadius: 18, background: "linear-gradient(135deg,#f0fdf4,#ffffff)" }}>
        <p style={{ margin: 0, color: "#166534", fontWeight: 800 }}>📍 Moje nákupní oblast</p>
        <h1 id="location-settings-title" style={{ margin: "8px 0 6px", fontSize: "clamp(28px,5vw,42px)" }}>Kde chcete nakupovat?</h1>
        <p style={{ margin: 0, maxWidth: 650, color: "#4b5563" }}>Zadejte město a Šetřík načte všechny aktivní pobočky obchodů, které pro něj máme v databázi. Okruh a limit obchodů se potom použijí při plánování nákupu.</p>
      </div>

      <div style={{ marginTop: 18, padding: 22, border: "1px solid #e5e7eb", borderRadius: 18, background: "#fff" }}>
        <button type="button" onClick={locate} style={{ width: "100%", minHeight: 50, border: 0, borderRadius: 12, background: "#15803d", color: "white", fontWeight: 800, fontSize: 16, cursor: "pointer" }}>◎ Použít moji aktuální polohu</button>
        <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "18px 0", color: "#6b7280", fontSize: 13 }}><span style={{ height: 1, background: "#e5e7eb", flex: 1 }} /><span>nebo zadejte místo ručně</span><span style={{ height: 1, background: "#e5e7eb", flex: 1 }} /></div>
        <div style={{ display: "grid", gap: 12, gridTemplateColumns: "2fr 1fr" }}>
          <label><span style={{ display: "block", marginBottom: 6, fontWeight: 700 }}>Město</span><input value={prefs.city} onChange={e => setPrefs({ ...prefs, city: e.target.value })} placeholder="Např. Vyškov" autoComplete="address-level2" style={{ width: "100%", minHeight: 46, border: "1px solid #d1d5db", borderRadius: 10, padding: "9px 12px", fontSize: 16 }} /></label>
          <label><span style={{ display: "block", marginBottom: 6, fontWeight: 700 }}>PSČ</span><input value={prefs.postcode} onChange={e => setPrefs({ ...prefs, postcode: e.target.value })} placeholder="682 01" inputMode="numeric" autoComplete="postal-code" style={{ width: "100%", minHeight: 46, border: "1px solid #d1d5db", borderRadius: 10, padding: "9px 12px", fontSize: 16 }} /></label>
        </div>
        <button type="button" onClick={() => void saveManualLocation()} disabled={!prefs.city.trim() && !prefs.postcode.trim()} style={{ marginTop: 12, minHeight: 44, padding: "8px 18px", borderRadius: 10, border: "1px solid #15803d", background: "#fff", color: "#166534", fontWeight: 800, cursor: "pointer", opacity: !prefs.city.trim() && !prefs.postcode.trim() ? .45 : 1 }}>Uložit místo a načíst obchody</button>
      </div>

      {(loadedCity || branchesLoading || branchesError) ? (
        <div style={{ marginTop: 18, padding: 22, border: "1px solid #e5e7eb", borderRadius: 18, background: "#fff" }} data-testid="location-store-branches">
          <h2 style={{ margin: 0, fontSize: 20 }}>Obchody v {loadedCity || prefs.city.trim()}</h2>
          {branchesLoading ? <p style={{ color: "#6b7280" }}>Načítám všechny aktivní pobočky…</p> : null}
          {branchesError ? <p style={{ color: "#b91c1c" }}>{branchesError}</p> : null}
          {!branchesLoading && !branchesError && loadedCity ? (
            branches.length > 0 ? (
              <>
                <p style={{ color: "#4b5563" }}>Nalezeno {branches.length} {branches.length === 1 ? "aktivní pobočka" : branches.length < 5 ? "aktivní pobočky" : "aktivních poboček"}. Zobrazené jsou všechny pobočky v databázi pro toto město.</p>
                <div style={{ display: "grid", gap: 10 }}>
                  {branches.map((branch) => (
                    <article key={branch.id} style={{ padding: 14, border: "1px solid #e5e7eb", borderRadius: 12 }}>
                      <strong>{branch.branch_name || formatRetailer(branch.retailer_id)}</strong>
                      <div style={{ marginTop: 4, color: "#4b5563" }}>{[branch.address_line, branch.city, branch.postal_code].filter(Boolean).join(", ")}</div>
                      <div style={{ marginTop: 4, color: "#6b7280", fontSize: 13 }}>{formatRetailer(branch.retailer_id)}</div>
                    </article>
                  ))}
                </div>
              </>
            ) : <p style={{ color: "#6b7280" }}>Pro město {loadedCity} zatím nemáme žádnou aktivní pobočku.</p>
          ) : null}
        </div>
      ) : null}

      <div style={{ marginTop: 18, padding: 22, border: "1px solid #e5e7eb", borderRadius: 18, background: "#fff" }}>
        <h2 style={{ margin: 0, fontSize: 20 }}>Jak daleko chcete pro nabídky?</h2>
        <p style={{ margin: "5px 0 14px", color: "#6b7280" }}>Větší okruh znamená více obchodů a větší šanci najít nižší cenu.</p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{radiusOptions.map(value => <button key={value} type="button" aria-pressed={prefs.radiusKm === value} onClick={() => save({ ...prefs, radiusKm: value })} style={pill(prefs.radiusKm === value)}>{value} km</button>)}</div>
        <h2 style={{ margin: "24px 0 4px", fontSize: 20 }}>Do kolika obchodů chcete jet?</h2>
        <p style={{ margin: "5px 0 14px", color: "#6b7280" }}>Šetřík bude při plánování respektovat tento limit. Seznam výše ale vždy ukazuje všechny pobočky nalezené v zadaném městě.</p>
        <div style={{ display: "flex", gap: 8 }}>{storeOptions.map(value => <button key={value} type="button" aria-pressed={prefs.maxStores === value} onClick={() => save({ ...prefs, maxStores: value })} style={pill(prefs.maxStores === value)}>{value} {value === 1 ? "obchod" : "obchody"}</button>)}</div>
      </div>

      <div style={{ marginTop: 18, padding: 18, border: "1px solid #bbf7d0", borderRadius: 16, background: "#f0fdf4" }}>
        <strong>{hasLocation ? "✓ Nastavená oblast" : "Nastavte svou oblast"}</strong>
        <p style={{ margin: "7px 0 12px" }}>{locationLabel} · okruh {prefs.radiusKm} km · max. {prefs.maxStores} {prefs.maxStores === 1 ? "obchod" : "obchody"}</p>
        <Link href="/slevy" style={{ fontWeight: 800 }}>Zobrazit nabídky →</Link>
      </div>
      <p style={{ minHeight: 24, marginTop: 12, color: "#166534" }} aria-live="polite">{status}</p>
    </section>
  );
}
