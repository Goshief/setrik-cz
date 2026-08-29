"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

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
type LeafletMap = { setView(center: [number, number], zoom: number): LeafletMap; invalidateSize(): void; remove(): void };
type LeafletApi = {
  map(element: HTMLElement, options?: Record<string, unknown>): LeafletMap;
  tileLayer(url: string, options?: Record<string, unknown>): { addTo(map: LeafletMap): unknown };
  layerGroup(): { addTo(map: LeafletMap): LeafletLayerGroup };
  circle(center: [number, number], options?: Record<string, unknown>): { addTo(group: LeafletLayerGroup): unknown };
  circleMarker(center: [number, number], options?: Record<string, unknown>): { addTo(group: LeafletLayerGroup): LeafletMarker };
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

export function writeLocationPreferences(next: LocationPreferencesValue): LocationPreferencesValue {
  const stamped = { ...next, updatedAt: new Date().toISOString() };
  window.localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(stamped));
  window.dispatchEvent(new CustomEvent("setrik-location-changed", { detail: stamped }));
  return stamped;
}

function loadLeaflet(): Promise<LeafletApi> {
  const existing = (window as Window & { L?: LeafletApi }).L;
  if (existing) return Promise.resolve(existing);
  const cssId = "setrik-leaflet-css";
  if (!document.getElementById(cssId)) {
    const link = document.createElement("link");
    link.id = cssId;
    link.rel = "stylesheet";
    link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
    document.head.appendChild(link);
  }
  return new Promise((resolve, reject) => {
    const scriptId = "setrik-leaflet-js";
    const current = document.getElementById(scriptId) as HTMLScriptElement | null;
    const finish = () => {
      const api = (window as Window & { L?: LeafletApi }).L;
      if (api) resolve(api); else reject(new Error("leaflet_not_available"));
    };
    if (current) {
      current.addEventListener("load", finish, { once: true });
      current.addEventListener("error", () => reject(new Error("leaflet_load_failed")), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.id = scriptId;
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

export function LocationPreferences() {
  const [prefs, setPrefs] = useState<LocationPreferencesValue>(readLocationPreferences);
  const [status, setStatus] = useState("");
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  const [branches, setBranches] = useState<NearbyBranch[]>([]);
  const [branchesLoading, setBranchesLoading] = useState(false);
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);
  const mapElementRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const layersRef = useRef<LeafletLayerGroup | null>(null);
  const branchMarkersRef = useRef(new Map<string, LeafletMarker>());

  const save = (next: LocationPreferencesValue, message = "Nastavení uloženo.") => {
    setPrefs(writeLocationPreferences(next));
    setStatus(message);
  };

  useEffect(() => {
    if (query.trim().length < 2) {
      setSuggestions([]);
      setSuggestLoading(false);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSuggestLoading(true);
      try {
        const response = await fetch(`/api/location/suggest?q=${encodeURIComponent(query.trim())}`, { signal: controller.signal });
        const payload = (await response.json()) as { items?: Suggestion[] };
        setSuggestions(response.ok ? (payload.items ?? []) : []);
        setActiveSuggestion(-1);
      } catch {
        if (!controller.signal.aborted) setSuggestions([]);
      } finally {
        if (!controller.signal.aborted) setSuggestLoading(false);
      }
    }, 300);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [query]);

  useEffect(() => {
    if (prefs.latitude == null || prefs.longitude == null) {
      setBranches([]);
      return;
    }
    const controller = new AbortController();
    setBranchesLoading(true);
    fetch(`/api/location/branches?lat=${prefs.latitude}&lon=${prefs.longitude}&radius=${prefs.radiusKm}`, { signal: controller.signal })
      .then(async (response) => {
        const payload = (await response.json()) as { branches?: NearbyBranch[] };
        if (!response.ok) throw new Error("branches_failed");
        setBranches(payload.branches ?? []);
      })
      .catch(() => { if (!controller.signal.aborted) setBranches([]); })
      .finally(() => { if (!controller.signal.aborted) setBranchesLoading(false); });
    return () => controller.abort();
  }, [prefs.latitude, prefs.longitude, prefs.radiusKm]);

  useEffect(() => {
    if (!mapElementRef.current || prefs.latitude == null || prefs.longitude == null) return;
    let cancelled = false;
    loadLeaflet().then((L) => {
      if (cancelled || !mapElementRef.current) return;
      if (!mapRef.current) {
        mapRef.current = L.map(mapElementRef.current, { zoomControl: true }).setView([prefs.latitude!, prefs.longitude!], 13);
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
      map.setView([prefs.latitude!, prefs.longitude!], prefs.radiusKm <= 3 ? 14 : prefs.radiusKm <= 10 ? 13 : 12);
      L.circle([prefs.latitude!, prefs.longitude!], { radius: prefs.radiusKm * 1000, color: "#15803d", fillColor: "#86efac", fillOpacity: 0.12, weight: 2 }).addTo(group);
      L.circleMarker([prefs.latitude!, prefs.longitude!], { radius: 8, color: "#166534", fillColor: "#22c55e", fillOpacity: 1, weight: 3 }).addTo(group).bindPopup("Vaše nákupní oblast");
      for (const branch of branches) {
        const id = String(branch.id);
        const marker = L.circleMarker([Number(branch.latitude), Number(branch.longitude)], { radius: selectedBranchId === id ? 9 : 7, color: selectedBranchId === id ? "#111827" : "#1d4ed8", fillColor: "#60a5fa", fillOpacity: 0.95, weight: selectedBranchId === id ? 3 : 2 })
          .addTo(group)
          .bindPopup(`<strong>${retailerLabel(branch.retailer_id)}</strong><br>${branch.branch_name ?? branch.address_line ?? branch.city ?? "Pobočka"}<br>${branch.distanceKm.toFixed(1)} km`)
          .on("click", () => setSelectedBranchId(id));
        branchMarkersRef.current.set(id, marker);
      }
      window.setTimeout(() => map.invalidateSize(), 0);
    }).catch(() => setStatus("Mapu se nepodařilo načíst."));
    return () => { cancelled = true; };
  }, [prefs.latitude, prefs.longitude, prefs.radiusKm, branches, selectedBranchId]);

  useEffect(() => () => { mapRef.current?.remove(); mapRef.current = null; }, []);

  const chooseSuggestion = (suggestion: Suggestion) => {
    const next = {
      ...prefs,
      city: suggestion.city || suggestion.name,
      postcode: suggestion.postcode,
      latitude: suggestion.latitude,
      longitude: suggestion.longitude,
    };
    setQuery([suggestion.name, suggestion.location].filter(Boolean).join(", "));
    setSuggestions([]);
    save(next, "Místo bylo vybráno. Načítám okolní prodejny.");
  };

  const locate = () => {
    if (!navigator.geolocation) return setStatus("Prohlížeč neumí určit polohu. Vyhledejte adresu, město nebo PSČ.");
    setStatus("Zjišťuji vaši polohu…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => save({ ...prefs, latitude: coords.latitude, longitude: coords.longitude }, "Aktuální poloha byla uložena. Načítám okolní prodejny."),
      () => setStatus("Poloha nebyla povolena. Vyhledejte adresu, město nebo PSČ."),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  };

  const onQueryKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (!suggestions.length) return;
    if (event.key === "ArrowDown") { event.preventDefault(); setActiveSuggestion((value) => Math.min(value + 1, suggestions.length - 1)); }
    else if (event.key === "ArrowUp") { event.preventDefault(); setActiveSuggestion((value) => Math.max(value - 1, 0)); }
    else if (event.key === "Enter" && activeSuggestion >= 0) { event.preventDefault(); chooseSuggestion(suggestions[activeSuggestion]); }
    else if (event.key === "Escape") setSuggestions([]);
  };

  const hasLocation = prefs.latitude != null && prefs.longitude != null;
  const locationLabel = [prefs.city.trim(), prefs.postcode.trim()].filter(Boolean).join(" · ") || (hasLocation ? "Aktuální poloha zařízení" : "Zatím není nastavená");
  const pill = (active: boolean) => ({ minWidth: 62, minHeight: 44, padding: "9px 14px", borderRadius: 999, border: active ? "2px solid #15803d" : "1px solid #d1d5db", background: active ? "#dcfce7" : "#fff", fontWeight: 700, cursor: "pointer" });

  return (
    <section aria-labelledby="location-settings-title" style={{ maxWidth: 980 }}>
      <div style={{ padding: "22px 22px 18px", border: "1px solid #dcfce7", borderRadius: 18, background: "linear-gradient(135deg,#f0fdf4,#ffffff)" }}>
        <p style={{ margin: 0, color: "#166534", fontWeight: 800 }}>📍 Moje nákupní oblast</p>
        <h1 id="location-settings-title" style={{ margin: "8px 0 6px", fontSize: "clamp(28px,5vw,42px)" }}>Kde chcete nakupovat?</h1>
        <p style={{ margin: 0, maxWidth: 720, color: "#4b5563" }}>Vyhledejte adresu, město nebo PSČ. Šetřík použije souřadnice pro skutečné pobočky v nastaveném okruhu.</p>
      </div>

      <div style={{ marginTop: 18, padding: 22, border: "1px solid #e5e7eb", borderRadius: 18, background: "#fff" }}>
        <button type="button" onClick={locate} style={{ width: "100%", minHeight: 50, border: 0, borderRadius: 12, background: "#15803d", color: "white", fontWeight: 800, fontSize: 16, cursor: "pointer" }}>◎ Použít moji aktuální polohu</button>
        <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "18px 0", color: "#6b7280", fontSize: 13 }}><span style={{ height: 1, background: "#e5e7eb", flex: 1 }} /><span>nebo vyhledejte místo</span><span style={{ height: 1, background: "#e5e7eb", flex: 1 }} /></div>
        <label style={{ display: "block", position: "relative" }}>
          <span style={{ display: "block", marginBottom: 6, fontWeight: 700 }}>Adresa, město nebo PSČ</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={onQueryKeyDown} placeholder="Např. Brněnská 1, Vyškov nebo 682 01" autoComplete="off" role="combobox" aria-expanded={suggestions.length > 0} aria-autocomplete="list" style={{ width: "100%", minHeight: 48, border: "1px solid #d1d5db", borderRadius: 10, padding: "10px 12px", fontSize: 16 }} />
          {suggestLoading && <span style={{ position: "absolute", right: 12, top: 40, color: "#6b7280", fontSize: 13 }}>Hledám…</span>}
          {suggestions.length > 0 && <div role="listbox" style={{ position: "absolute", zIndex: 1000, left: 0, right: 0, top: "100%", marginTop: 4, border: "1px solid #d1d5db", borderRadius: 12, background: "white", boxShadow: "0 12px 28px rgba(0,0,0,.12)", overflow: "hidden" }}>
            {suggestions.map((item, index) => <button key={`${item.latitude}-${item.longitude}-${index}`} type="button" role="option" aria-selected={activeSuggestion === index} onMouseDown={(event) => event.preventDefault()} onClick={() => chooseSuggestion(item)} style={{ display: "block", width: "100%", padding: "10px 12px", border: 0, borderBottom: index === suggestions.length - 1 ? 0 : "1px solid #f3f4f6", background: activeSuggestion === index ? "#f0fdf4" : "#fff", textAlign: "left", cursor: "pointer" }}><strong>{item.name}</strong><span style={{ display: "block", marginTop: 2, color: "#6b7280", fontSize: 13 }}>{[item.label, item.location].filter(Boolean).join(" · ")}</span></button>)}
            <div style={{ padding: "6px 10px", textAlign: "right", fontSize: 11, color: "#6b7280" }}>Powered by Mapy.com</div>
          </div>}
        </label>
        <div style={{ display: "grid", gap: 12, gridTemplateColumns: "2fr 1fr", marginTop: 14 }}>
          <label><span style={{ display: "block", marginBottom: 6, fontWeight: 700 }}>Město</span><input value={prefs.city} readOnly placeholder="Vybere se z našeptávače" style={{ width: "100%", minHeight: 44, border: "1px solid #e5e7eb", borderRadius: 10, padding: "9px 12px", background: "#f9fafb" }} /></label>
          <label><span style={{ display: "block", marginBottom: 6, fontWeight: 700 }}>PSČ</span><input value={prefs.postcode} readOnly placeholder="PSČ" style={{ width: "100%", minHeight: 44, border: "1px solid #e5e7eb", borderRadius: 10, padding: "9px 12px", background: "#f9fafb" }} /></label>
        </div>
      </div>

      <div style={{ marginTop: 18, padding: 22, border: "1px solid #e5e7eb", borderRadius: 18, background: "#fff" }}>
        <h2 style={{ margin: 0, fontSize: 20 }}>Jak daleko chcete pro nabídky?</h2>
        <p style={{ margin: "5px 0 14px", color: "#6b7280" }}>Okruh se okamžitě promítne do mapy i seznamu aktivních poboček.</p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{radiusOptions.map((value) => <button key={value} type="button" aria-pressed={prefs.radiusKm === value} onClick={() => save({ ...prefs, radiusKm: value })} style={pill(prefs.radiusKm === value)}>{value} km</button>)}</div>
        <h2 style={{ margin: "24px 0 4px", fontSize: 20 }}>Do kolika obchodů chcete jet?</h2>
        <p style={{ margin: "5px 0 14px", color: "#6b7280" }}>Šetřík bude při plánování respektovat tento limit.</p>
        <div style={{ display: "flex", gap: 8 }}>{storeOptions.map((value) => <button key={value} type="button" aria-pressed={prefs.maxStores === value} onClick={() => save({ ...prefs, maxStores: value })} style={pill(prefs.maxStores === value)}>{value} {value === 1 ? "obchod" : "obchody"}</button>)}</div>
      </div>

      {hasLocation && <div style={{ marginTop: 18, display: "grid", gap: 16, gridTemplateColumns: "minmax(0,1.45fr) minmax(280px,.8fr)" }}>
        <div style={{ position: "relative", minHeight: 440, border: "1px solid #d1d5db", borderRadius: 18, overflow: "hidden", background: "#e5e7eb" }}>
          <div ref={mapElementRef} aria-label="Mapa okolních prodejen" style={{ position: "absolute", inset: 0 }} />
          <a href="https://mapy.com/" target="_blank" rel="noreferrer" style={{ position: "absolute", zIndex: 500, left: 10, bottom: 24, padding: "4px 7px", borderRadius: 6, background: "rgba(255,255,255,.92)", fontSize: 12, fontWeight: 800, textDecoration: "none", color: "#111827" }}>Mapy.com</a>
        </div>
        <aside style={{ maxHeight: 440, overflow: "auto", padding: 14, border: "1px solid #e5e7eb", borderRadius: 18, background: "#fff" }}>
          <h2 style={{ margin: "0 0 6px", fontSize: 20 }}>Prodejny v okolí</h2>
          <p style={{ margin: "0 0 12px", color: "#6b7280", fontSize: 14 }}>{branchesLoading ? "Načítám aktivní pobočky…" : `${branches.length} aktivních poboček do ${prefs.radiusKm} km`}</p>
          {!branchesLoading && branches.length === 0 && <p style={{ padding: 12, borderRadius: 10, background: "#f9fafb" }}>V tomto okruhu zatím nemáme ověřenou aktivní pobočku.</p>}
          <div style={{ display: "grid", gap: 8 }}>{branches.map((branch) => {
            const id = String(branch.id);
            return <button key={id} type="button" onClick={() => { setSelectedBranchId(id); branchMarkersRef.current.get(id)?.openPopup(); }} style={{ padding: 11, borderRadius: 11, border: selectedBranchId === id ? "2px solid #15803d" : "1px solid #e5e7eb", background: selectedBranchId === id ? "#f0fdf4" : "#fff", textAlign: "left", cursor: "pointer" }}><strong>{retailerLabel(branch.retailer_id)}</strong><span style={{ display: "block", marginTop: 3, color: "#4b5563", fontSize: 13 }}>{branch.branch_name ?? branch.address_line ?? [branch.city, branch.postal_code].filter(Boolean).join(" ")}</span><span style={{ display: "block", marginTop: 4, color: "#166534", fontWeight: 700, fontSize: 13 }}>{branch.distanceKm.toFixed(1)} km</span></button>;
          })}</div>
        </aside>
      </div>}

      <div style={{ marginTop: 18, padding: 18, border: "1px solid #bbf7d0", borderRadius: 16, background: "#f0fdf4" }}>
        <strong>{hasLocation ? "✓ Nastavená oblast" : "Nastavte svou oblast"}</strong>
        <p style={{ margin: "7px 0 12px" }}>{locationLabel} · okruh {prefs.radiusKm} km · max. {prefs.maxStores} {prefs.maxStores === 1 ? "obchod" : "obchody"}</p>
        <Link href="/slevy" style={{ fontWeight: 800 }}>Zobrazit nabídky →</Link>
      </div>
      <p style={{ minHeight: 24, marginTop: 12, color: "#166534" }} aria-live="polite">{status}</p>
    </section>
  );
}
