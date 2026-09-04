"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";

export const LOCATION_STORAGE_KEY = "setrik-location-preferences-v1";

export type LocationPreferencesValue = {
  label: string;
  city: string;
  postcode: string;
  latitude: number | null;
  longitude: number | null;
  radiusKm: number;
  maxStores: 1 | 2 | 3;
  updatedAt: string | null;
};

type Suggestion = {
  name: string;
  label: string;
  location: string;
  city: string;
  postcode: string;
  latitude: number;
  longitude: number;
};

type NearbyBranch = {
  id: string | number;
  retailer_id: string;
  branch_name: string | null;
  address_line: string | null;
  city: string | null;
  postal_code: string | null;
  latitude: number;
  longitude: number;
  distanceKm: number;
};

type LeafletMarker = {
  bindPopup(html: string): LeafletMarker;
  on(event: string, handler: () => void): LeafletMarker;
  openPopup(): void;
};
type LeafletLayerGroup = { clearLayers(): void };
type LeafletMap = {
  setView(center: [number, number], zoom: number): LeafletMap;
  invalidateSize(): void;
  remove(): void;
};
type LeafletApi = {
  map(element: HTMLElement, options?: Record<string, unknown>): LeafletMap;
  tileLayer(url: string, options?: Record<string, unknown>): { addTo(map: LeafletMap): unknown };
  layerGroup(): { addTo(map: LeafletMap): LeafletLayerGroup };
  circle(center: [number, number], options?: Record<string, unknown>): { addTo(group: LeafletLayerGroup): unknown };
  circleMarker(center: [number, number], options?: Record<string, unknown>): { addTo(group: LeafletLayerGroup): LeafletMarker };
};

export const DEFAULT_LOCATION_PREFERENCES: LocationPreferencesValue = {
  label: "",
  city: "",
  postcode: "",
  latitude: null,
  longitude: null,
  radiusKm: 5,
  maxStores: 2,
  updatedAt: null,
};

const storeOptions = [1, 2, 3] as const;

function clampRadius(value: unknown): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 5;
  return Math.min(50, Math.max(0.1, Math.round(parsed * 10) / 10));
}

function parseCoordinate(value: unknown): number | null {
  if (value == null || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function normalizePreferences(value: Partial<LocationPreferencesValue>): LocationPreferencesValue {
  const city = typeof value.city === "string" ? value.city : "";
  const postcode = typeof value.postcode === "string" ? value.postcode : "";
  const label = typeof value.label === "string" && value.label.trim()
    ? value.label
    : [city, postcode].filter(Boolean).join(" ");
  return {
    ...DEFAULT_LOCATION_PREFERENCES,
    ...value,
    label,
    city,
    postcode,
    radiusKm: clampRadius(value.radiusKm),
    maxStores: value.maxStores === 1 || value.maxStores === 3 ? value.maxStores : 2,
    latitude: parseCoordinate(value.latitude),
    longitude: parseCoordinate(value.longitude),
  };
}

export function readLocationPreferences(): LocationPreferencesValue {
  if (typeof window === "undefined") return DEFAULT_LOCATION_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(LOCATION_STORAGE_KEY);
    return raw ? normalizePreferences(JSON.parse(raw) as Partial<LocationPreferencesValue>) : DEFAULT_LOCATION_PREFERENCES;
  } catch {
    return DEFAULT_LOCATION_PREFERENCES;
  }
}

export function writeLocationPreferences(next: LocationPreferencesValue): LocationPreferencesValue {
  const stamped = { ...normalizePreferences(next), updatedAt: new Date().toISOString() };
  window.localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(stamped));
  window.dispatchEvent(new CustomEvent("setrik-location-changed", { detail: stamped }));
  return stamped;
}

function loadLeaflet(): Promise<LeafletApi> {
  const existing = (window as Window & { L?: LeafletApi }).L;
  if (existing) return Promise.resolve(existing);

  if (!document.getElementById("setrik-leaflet-css")) {
    const link = document.createElement("link");
    link.id = "setrik-leaflet-css";
    link.rel = "stylesheet";
    link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
    document.head.appendChild(link);
  }

  return new Promise((resolve, reject) => {
    const current = document.getElementById("setrik-leaflet-js") as HTMLScriptElement | null;
    const finish = () => {
      const api = (window as Window & { L?: LeafletApi }).L;
      if (api) resolve(api);
      else reject(new Error("leaflet_not_available"));
    };
    if (current) {
      if ((window as Window & { L?: LeafletApi }).L) return finish();
      current.addEventListener("load", finish, { once: true });
      current.addEventListener("error", () => reject(new Error("leaflet_load_failed")), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.id = "setrik-leaflet-js";
    script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    script.async = true;
    script.onload = finish;
    script.onerror = () => reject(new Error("leaflet_load_failed"));
    document.head.appendChild(script);
  });
}

function retailerLabel(value: string) {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : "Obchod";
}

function formatRadius(radiusKm: number) {
  if (radiusKm < 1) return `${Math.round(radiusKm * 1000)} m`;
  return `${Number(radiusKm.toFixed(1))} km`;
}

function mapZoom(radiusKm: number) {
  if (radiusKm <= 0.5) return 15;
  if (radiusKm <= 2) return 14;
  if (radiusKm <= 8) return 13;
  if (radiusKm <= 20) return 11;
  return 10;
}

export function LocationPreferences() {
  // Defaults only on first paint so the server HTML and client hydration match.
  // Saved localStorage values are applied after mount.
  const [savedPrefs, setSavedPrefs] = useState<LocationPreferencesValue>(DEFAULT_LOCATION_PREFERENCES);
  const [draft, setDraft] = useState<LocationPreferencesValue>(DEFAULT_LOCATION_PREFERENCES);
  const [status, setStatus] = useState("");
  const [query, setQuery] = useState(DEFAULT_LOCATION_PREFERENCES.label);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [suggestError, setSuggestError] = useState("");
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  const [branches, setBranches] = useState<NearbyBranch[]>([]);
  const [branchesLoading, setBranchesLoading] = useState(false);
  const [branchesError, setBranchesError] = useState("");
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);
  const mapElementRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const layersRef = useRef<LeafletLayerGroup | null>(null);
  const branchMarkersRef = useRef(new Map<string, LeafletMarker>());

  useEffect(() => {
    const applyStored = () => {
      const stored = readLocationPreferences();
      setSavedPrefs(stored);
      setDraft(stored);
      setQuery(stored.label);
    };
    applyStored();
    window.addEventListener("setrik-location-changed", applyStored);
    return () => window.removeEventListener("setrik-location-changed", applyStored);
  }, []);

  useEffect(() => {
    const text = query.trim();
    if (text.length < 2 || text === draft.label.trim()) {
      setSuggestions([]);
      setSuggestLoading(false);
      setSuggestError("");
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSuggestLoading(true);
      setSuggestError("");
      try {
        const response = await fetch(`/api/location/suggest?q=${encodeURIComponent(text)}`, { signal: controller.signal });
        const payload = (await response.json()) as { items?: Suggestion[] };
        if (!response.ok) {
          setSuggestions([]);
          setSuggestError(response.status === 503 ? "Vyhledávání Mapy.com není v produkci nakonfigurované." : "Místo se nepodařilo vyhledat.");
          return;
        }
        setSuggestions(payload.items ?? []);
        setActiveSuggestion(-1);
      } catch {
        if (!controller.signal.aborted) {
          setSuggestions([]);
          setSuggestError("Místo se nepodařilo vyhledat.");
        }
      } finally {
        if (!controller.signal.aborted) setSuggestLoading(false);
      }
    }, 300);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [query, draft.label]);

  useEffect(() => {
    if (draft.latitude == null || draft.longitude == null) {
      setBranches([]);
      setBranchesError("");
      return;
    }

    const controller = new AbortController();
    setBranchesLoading(true);
    setBranchesError("");
    fetch(`/api/location/branches?lat=${draft.latitude}&lon=${draft.longitude}&radius=${draft.radiusKm}`, { signal: controller.signal })
      .then(async (response) => {
        const payload = (await response.json()) as { branches?: NearbyBranch[] };
        if (!response.ok) throw new Error("branches_failed");
        setBranches(payload.branches ?? []);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setBranches([]);
          setBranchesError("Okolní prodejny se teď nepodařilo načíst.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setBranchesLoading(false);
      });

    return () => controller.abort();
  }, [draft.latitude, draft.longitude, draft.radiusKm]);

  useEffect(() => {
    if (!mapElementRef.current || draft.latitude == null || draft.longitude == null) return;
    let cancelled = false;

    void loadLeaflet().then((L) => {
      if (cancelled || !mapElementRef.current) return;
      if (!mapRef.current) {
        mapRef.current = L.map(mapElementRef.current, { zoomControl: true }).setView([draft.latitude!, draft.longitude!], mapZoom(draft.radiusKm));
        L.tileLayer("/api/location/tiles/{z}/{x}/{y}", {
          minZoom: 0,
          maxZoom: 19,
          attribution: '<a href="https://api.mapy.com/copyright" target="_blank" rel="noreferrer">© Seznam.cz a.s. a další</a>',
        }).addTo(mapRef.current);
        layersRef.current = L.layerGroup().addTo(mapRef.current);
      }

      const map = mapRef.current;
      const group = layersRef.current;
      if (!map || !group) return;
      group.clearLayers();
      branchMarkersRef.current.clear();
      map.setView([draft.latitude!, draft.longitude!], mapZoom(draft.radiusKm));
      L.circle([draft.latitude!, draft.longitude!], {
        radius: draft.radiusKm * 1000,
        color: "#15803d",
        fillColor: "#86efac",
        fillOpacity: 0.12,
        weight: 2,
      }).addTo(group);
      L.circleMarker([draft.latitude!, draft.longitude!], {
        radius: 8,
        color: "#166534",
        fillColor: "#22c55e",
        fillOpacity: 1,
        weight: 3,
      }).addTo(group).bindPopup(draft.label || "Vaše poloha");

      for (const branch of branches) {
        const id = String(branch.id);
        const marker = L.circleMarker([Number(branch.latitude), Number(branch.longitude)], {
          radius: selectedBranchId === id ? 9 : 7,
          color: selectedBranchId === id ? "#111827" : "#1d4ed8",
          fillColor: "#60a5fa",
          fillOpacity: 0.95,
          weight: selectedBranchId === id ? 3 : 2,
        })
          .addTo(group)
          .bindPopup(`<strong>${retailerLabel(branch.retailer_id)}</strong><br>${branch.branch_name ?? branch.address_line ?? branch.city ?? "Pobočka"}<br>${branch.distanceKm.toFixed(1)} km`)
          .on("click", () => setSelectedBranchId(id));
        branchMarkersRef.current.set(id, marker);
      }
      window.setTimeout(() => map.invalidateSize(), 0);
    }).catch(() => setStatus("Mapu se nepodařilo načíst."));

    return () => { cancelled = true; };
  }, [draft.latitude, draft.longitude, draft.radiusKm, draft.label, branches, selectedBranchId]);

  useEffect(() => () => {
    mapRef.current?.remove();
    mapRef.current = null;
  }, []);

  const chooseSuggestion = (suggestion: Suggestion) => {
    const label = [suggestion.name, suggestion.location].filter(Boolean).join(", ");
    setDraft((current) => ({
      ...current,
      label,
      city: suggestion.city || suggestion.name,
      postcode: suggestion.postcode,
      latitude: suggestion.latitude,
      longitude: suggestion.longitude,
    }));
    setQuery(label);
    setSuggestions([]);
    setSuggestError("");
    setSelectedBranchId(null);
    setStatus("Místo vybráno. Zkontrolujte okruh a potvrďte lokaci.");
  };

  const locate = () => {
    if (!navigator.geolocation) {
      setStatus("Prohlížeč neumí určit polohu. Vyhledejte adresu, město nebo PSČ.");
      return;
    }
    setStatus("Zjišťuji vaši polohu…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setDraft((current) => ({
          ...current,
          label: "Aktuální poloha",
          city: "",
          postcode: "",
          latitude: coords.latitude,
          longitude: coords.longitude,
        }));
        setQuery("Aktuální poloha");
        setSuggestions([]);
        setSelectedBranchId(null);
        setStatus("Poloha nalezena. Zkontrolujte okruh a potvrďte lokaci.");
      },
      () => setStatus("Poloha nebyla povolena. Vyhledejte adresu, město nebo PSČ."),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  };

  const onQueryKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!suggestions.length) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveSuggestion((value) => Math.min(value + 1, suggestions.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveSuggestion((value) => Math.max(value - 1, 0));
    } else if (event.key === "Enter" && activeSuggestion >= 0) {
      event.preventDefault();
      chooseSuggestion(suggestions[activeSuggestion]);
    } else if (event.key === "Escape") {
      setSuggestions([]);
    }
  };

  const confirmLocation = () => {
    if (draft.latitude == null || draft.longitude == null) return;
    const saved = writeLocationPreferences(draft);
    setSavedPrefs(saved);
    setDraft(saved);
    setStatus("Lokace byla potvrzena a je dostupná celému Šetříku.");
  };

  const hasLocation = draft.latitude != null && draft.longitude != null;
  const savedLabel = savedPrefs.label || [savedPrefs.city, savedPrefs.postcode].filter(Boolean).join(" · ") || "nenastaveno";

  return (
    <section aria-labelledby="location-settings-title" className="locationPickerShell">
      <style>{`
        .locationPickerShell { width: 100%; }
        .locationPickerCard { overflow: hidden; border: 1px solid #d1d5db; border-radius: 22px; background: #fff; box-shadow: 0 20px 55px rgba(15,23,42,.10); }
        .locationPickerHeader { padding: 20px 22px 16px; border-bottom: 1px solid #e5e7eb; }
        .locationPickerGrid { display: grid; grid-template-columns: minmax(320px, 420px) minmax(0, 1fr); min-height: 610px; }
        .locationPickerPanel { padding: 20px; border-right: 1px solid #e5e7eb; display: flex; flex-direction: column; min-width: 0; }
        .locationPickerMap { position: relative; min-height: 610px; background: #e5e7eb; }
        .locationPickerFooter { display: flex; gap: 14px; align-items: center; justify-content: space-between; padding: 16px 20px; border-top: 1px solid #e5e7eb; background: #f8fafc; }
        .locationSearch { position: relative; }
        .locationSuggestionList { position: absolute; z-index: 1200; left: 0; right: 0; top: calc(100% + 4px); max-height: 270px; overflow: auto; border: 1px solid #d1d5db; border-radius: 12px; background: white; box-shadow: 0 14px 32px rgba(0,0,0,.15); }
        .branchList { display: grid; gap: 8px; max-height: 245px; overflow: auto; padding-right: 3px; }
        @media (max-width: 820px) {
          .locationPickerGrid { grid-template-columns: 1fr; }
          .locationPickerPanel { border-right: 0; border-bottom: 1px solid #e5e7eb; }
          .locationPickerMap { min-height: 430px; }
          .locationPickerFooter { align-items: stretch; flex-direction: column; }
        }
      `}</style>

      <div className="locationPickerCard">
        <header className="locationPickerHeader">
          <p style={{ margin: 0, color: "#166534", fontWeight: 800 }}>📍 Moje nákupní oblast</p>
          <h1 id="location-settings-title" style={{ margin: "5px 0 3px", fontSize: "clamp(26px,4vw,38px)" }}>Tvoje lokace</h1>
          <p style={{ margin: 0, color: "#64748b" }}>Vyber místo, nastav vzdálenost a zkontroluj skutečné pobočky v okolí.</p>
        </header>

        <div className="locationPickerGrid">
          <div className="locationPickerPanel">
            <div className="locationSearch">
              <label htmlFor="location-search" style={{ display: "block", marginBottom: 7, fontWeight: 800 }}>Hledat město nebo adresu…</label>
              <input
                id="location-search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={onQueryKeyDown}
                placeholder="Hledat město nebo adresu…"
                autoComplete="off"
                role="combobox"
                aria-autocomplete="list"
                aria-controls="location-suggestions"
                aria-expanded={suggestions.length > 0}
                aria-activedescendant={activeSuggestion >= 0 ? `location-option-${activeSuggestion}` : undefined}
                style={{ width: "100%", minHeight: 48, border: "1px solid #cbd5e1", borderRadius: 11, padding: "10px 12px", fontSize: 16 }}
              />
              {suggestLoading && <span style={{ position: "absolute", right: 12, top: 40, fontSize: 13, color: "#64748b" }}>Hledám…</span>}
              {suggestions.length > 0 && (
                <div id="location-suggestions" role="listbox" className="locationSuggestionList">
                  {suggestions.map((item, index) => (
                    <button
                      id={`location-option-${index}`}
                      key={`${item.latitude}-${item.longitude}-${index}`}
                      type="button"
                      role="option"
                      aria-selected={activeSuggestion === index}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => chooseSuggestion(item)}
                      style={{ display: "block", width: "100%", padding: "10px 12px", border: 0, borderBottom: "1px solid #f1f5f9", background: activeSuggestion === index ? "#f0fdf4" : "#fff", textAlign: "left", cursor: "pointer" }}
                    >
                      <strong>{item.name}</strong>
                      <span style={{ display: "block", marginTop: 2, color: "#64748b", fontSize: 13 }}>{[item.label, item.location].filter(Boolean).join(" · ")}</span>
                    </button>
                  ))}
                  <a href="https://mapy.com/" target="_blank" rel="noreferrer" style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 6, padding: "6px 10px", color: "#64748b", fontSize: 11, textDecoration: "none" }}>
                    <span>Powered by</span><img src="https://api.mapy.com/img/api/logo_green.svg" alt="Mapy.com" style={{ height: 20, width: "auto" }} />
                  </a>
                </div>
              )}
            </div>

            {suggestError && <p role="alert" style={{ margin: "7px 0 0", color: "#b91c1c", fontSize: 13 }}>{suggestError}</p>}

            <button type="button" onClick={locate} style={{ marginTop: 12, minHeight: 44, border: "1px solid #15803d", borderRadius: 11, background: "#fff", color: "#166534", fontWeight: 800, cursor: "pointer" }}>◎ Použít moji aktuální polohu</button>

            <div style={{ marginTop: 22 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "baseline" }}>
                <label htmlFor="location-radius" style={{ fontWeight: 800 }}>Vzdálenost</label>
                <strong style={{ color: "#166534" }}>{formatRadius(draft.radiusKm)}</strong>
              </div>
              <input
                id="location-radius"
                type="range"
                min="0.1"
                max="50"
                step="0.1"
                value={draft.radiusKm}
                onChange={(event) => setDraft((current) => ({ ...current, radiusKm: clampRadius(event.target.value) }))}
                style={{ width: "100%", marginTop: 10, accentColor: "#15803d" }}
              />
              <div style={{ display: "flex", justifyContent: "space-between", color: "#64748b", fontSize: 12 }}><span>100 m</span><span>50 km</span></div>
            </div>

            <div style={{ marginTop: 19 }}>
              <p style={{ margin: "0 0 8px", fontWeight: 800 }}>Do kolika obchodů chcete jet?</p>
              <div style={{ display: "flex", gap: 7 }}>
                {storeOptions.map((value) => (
                  <button key={value} type="button" aria-pressed={draft.maxStores === value} onClick={() => setDraft((current) => ({ ...current, maxStores: value }))} style={{ flex: 1, minHeight: 40, borderRadius: 10, border: draft.maxStores === value ? "2px solid #15803d" : "1px solid #cbd5e1", background: draft.maxStores === value ? "#dcfce7" : "#fff", fontWeight: 800, cursor: "pointer" }}>{value}</button>
                ))}
              </div>
            </div>

            <div style={{ marginTop: 22, minHeight: 0 }}>
              <h2 style={{ margin: 0, fontSize: 19 }}>Obchody v okolí ({branches.length})</h2>
              {!hasLocation && <p style={{ color: "#64748b" }}>Vyber svoji polohu, ať uvidíš obchody ve svém okolí.</p>}
              {hasLocation && branchesLoading && <p style={{ color: "#64748b" }}>Načítám aktivní pobočky…</p>}
              {branchesError && <p role="alert" style={{ color: "#b91c1c" }}>{branchesError}</p>}
              {hasLocation && !branchesLoading && !branchesError && branches.length === 0 && <p style={{ color: "#64748b" }}>V tomto okruhu nejsou žádné prodejny.</p>}
              {branches.length > 0 && (
                <div className="branchList">
                  {branches.map((branch) => {
                    const id = String(branch.id);
                    const address = [branch.address_line, branch.city, branch.postal_code].filter(Boolean).join(", ");
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          setSelectedBranchId(id);
                          branchMarkersRef.current.get(id)?.openPopup();
                        }}
                        style={{ padding: 10, borderRadius: 11, border: selectedBranchId === id ? "2px solid #15803d" : "1px solid #e2e8f0", background: selectedBranchId === id ? "#f0fdf4" : "#fff", textAlign: "left", cursor: "pointer" }}
                      >
                        <strong>{retailerLabel(branch.retailer_id)}</strong>
                        {branch.branch_name && <span style={{ display: "block", marginTop: 2, fontSize: 13 }}>{branch.branch_name}</span>}
                        {address && <span style={{ display: "block", marginTop: 2, color: "#64748b", fontSize: 12 }}>{address}</span>}
                        <span style={{ display: "block", marginTop: 4, color: "#166534", fontWeight: 800, fontSize: 12 }}>{branch.distanceKm.toFixed(1)} km</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="locationPickerMap">
            {hasLocation ? (
              <>
                <div ref={mapElementRef} aria-label="Mapa okolních prodejen" style={{ position: "absolute", inset: 0 }} />
                <a href="https://mapy.com/" target="_blank" rel="noreferrer" style={{ position: "absolute", zIndex: 800, left: 12, top: 12, display: "block", padding: "5px 7px", borderRadius: 7, background: "rgba(255,255,255,.94)" }}>
                  <img src="https://api.mapy.com/img/api/logo.svg" alt="Mapy.com" style={{ display: "block", height: 30, width: "auto" }} />
                </a>
                <a href="https://api.mapy.com/copyright" target="_blank" rel="noreferrer" style={{ position: "absolute", zIndex: 800, right: 8, bottom: 8, padding: "3px 6px", borderRadius: 5, background: "rgba(255,255,255,.92)", color: "#334155", fontSize: 11, textDecoration: "none" }}>© Seznam.cz a.s. a další</a>
              </>
            ) : (
              <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", padding: 24, textAlign: "center", color: "#475569", background: "linear-gradient(135deg,#e2e8f0,#f8fafc)" }}>
                <div><div style={{ fontSize: 40 }}>📍</div><strong>Vyber město, adresu nebo aktuální polohu</strong><p style={{ margin: "6px 0 0" }}>Mapa se vycentruje na zvolené místo a ukáže aktivní pobočky v okruhu.</p></div>
              </div>
            )}
          </div>
        </div>

        <footer className="locationPickerFooter">
          <div>
            <strong>{hasLocation ? draft.label || "Vybraná lokace" : "Lokace zatím není vybraná"}</strong>
            <div style={{ marginTop: 3, color: "#64748b", fontSize: 13 }}>Uloženo: {savedLabel} · okruh {formatRadius(savedPrefs.radiusKm)}</div>
            <p style={{ minHeight: 18, margin: "5px 0 0", color: "#166534", fontSize: 13 }} aria-live="polite">{status}</p>
          </div>
          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <Link href="/akce" style={{ fontWeight: 800, color: "#475569" }}>Zrušit</Link>
            <button type="button" onClick={confirmLocation} disabled={!hasLocation} style={{ minHeight: 46, padding: "10px 20px", border: 0, borderRadius: 11, background: hasLocation ? "#15803d" : "#cbd5e1", color: "white", fontWeight: 900, cursor: hasLocation ? "pointer" : "not-allowed" }}>Potvrdit lokaci</button>
          </div>
        </footer>
      </div>
    </section>
  );
}
