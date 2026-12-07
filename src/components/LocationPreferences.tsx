"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { getRetailerBranding, RETAILER_BRANDING, type RetailerCategory } from "@/lib/retailerBranding";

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

type Suggestion = { name: string; label: string; location: string; city: string; postcode: string; latitude: number; longitude: number };
type NearbyBranch = { id: string | number; retailer_id: string; branch_name: string | null; address_line: string | null; city: string | null; postal_code: string | null; latitude: number; longitude: number; distanceKm: number };
type BranchCluster = { latitude: number; longitude: number; branches: NearbyBranch[] };
type RetailerBranchGroup = { retailerId: string; branches: NearbyBranch[] };
type BranchQuery = { latitude: number; longitude: number; radiusKm: number; key: string };
type RetailerFilter = "all" | Extract<RetailerCategory, "supermarket" | "drogerie">;
type LeafletMarker = { bindPopup(html: string): LeafletMarker; on(event: string, handler: () => void): LeafletMarker; openPopup(): void };
type LeafletLayerGroup = { clearLayers(): void };
type LeafletMap = { setView(center: [number, number], zoom: number): LeafletMap; getZoom(): number; on(event: string, handler: () => void): LeafletMap; off(event: string, handler: () => void): LeafletMap; invalidateSize(): void; remove(): void };
type LeafletApi = {
  map(element: HTMLElement, options?: Record<string, unknown>): LeafletMap;
  tileLayer(url: string, options?: Record<string, unknown>): { addTo(map: LeafletMap): unknown };
  layerGroup(): { addTo(map: LeafletMap): LeafletLayerGroup };
  circle(center: [number, number], options?: Record<string, unknown>): { addTo(group: LeafletLayerGroup): unknown };
  circleMarker(center: [number, number], options?: Record<string, unknown>): { addTo(group: LeafletLayerGroup): LeafletMarker };
  divIcon(options?: Record<string, unknown>): unknown;
  marker(center: [number, number], options?: Record<string, unknown>): { addTo(group: LeafletLayerGroup): LeafletMarker };
};

export const DEFAULT_LOCATION_PREFERENCES: LocationPreferencesValue = { label: "", city: "", postcode: "", latitude: null, longitude: null, radiusKm: 5, maxStores: 2, updatedAt: null };

const storeOptions = [1, 2, 3] as const;
const EMPTY_RADIUS_OPTIONS = [1, 5, 10] as const;
const BRANCH_QUERY_DEBOUNCE_MS = 650;
const BRANCH_CACHE_LIMIT = 24;
const FILTERS: ReadonlyArray<{ id: RetailerFilter; label: string }> = [
  { id: "all", label: "Všechny" },
  { id: "supermarket", label: "Supermarkety" },
  { id: "drogerie", label: "Drogerie" },
];

function clampRadius(value: unknown): number { const parsed = Number(value); if (!Number.isFinite(parsed)) return 5; return Math.min(50, Math.max(0.1, Math.round(parsed * 10) / 10)); }
function parseCoordinate(value: unknown): number | null { if (value == null || value === "") return null; const parsed = Number(value); return Number.isFinite(parsed) ? parsed : null; }
function normalizePreferences(value: Partial<LocationPreferencesValue>): LocationPreferencesValue {
  const city = typeof value.city === "string" ? value.city : "";
  const postcode = typeof value.postcode === "string" ? value.postcode : "";
  const label = typeof value.label === "string" && value.label.trim() ? value.label : [city, postcode].filter(Boolean).join(" ");
  return { ...DEFAULT_LOCATION_PREFERENCES, ...value, label, city, postcode, radiusKm: clampRadius(value.radiusKm), maxStores: value.maxStores === 1 || value.maxStores === 3 ? value.maxStores : 2, latitude: parseCoordinate(value.latitude), longitude: parseCoordinate(value.longitude) };
}
export function readLocationPreferences(): LocationPreferencesValue { if (typeof window === "undefined") return DEFAULT_LOCATION_PREFERENCES; try { const raw = window.localStorage.getItem(LOCATION_STORAGE_KEY); return raw ? normalizePreferences(JSON.parse(raw) as Partial<LocationPreferencesValue>) : DEFAULT_LOCATION_PREFERENCES; } catch { return DEFAULT_LOCATION_PREFERENCES; } }
export function writeLocationPreferences(next: LocationPreferencesValue): LocationPreferencesValue { const stamped = { ...normalizePreferences(next), updatedAt: new Date().toISOString() }; window.localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(stamped)); window.dispatchEvent(new CustomEvent("setrik-location-changed", { detail: stamped })); return stamped; }

function loadLeaflet(): Promise<LeafletApi> {
  const existing = (window as Window & { L?: LeafletApi }).L;
  if (existing) return Promise.resolve(existing);
  if (!document.getElementById("setrik-leaflet-css")) { const link = document.createElement("link"); link.id = "setrik-leaflet-css"; link.rel = "stylesheet"; link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"; document.head.appendChild(link); }
  return new Promise((resolve, reject) => {
    const current = document.getElementById("setrik-leaflet-js") as HTMLScriptElement | null;
    const finish = () => { const api = (window as Window & { L?: LeafletApi }).L; if (api) resolve(api); else reject(new Error("leaflet_not_available")); };
    if (current) { if ((window as Window & { L?: LeafletApi }).L) return finish(); current.addEventListener("load", finish, { once: true }); current.addEventListener("error", () => reject(new Error("leaflet_load_failed")), { once: true }); return; }
    const script = document.createElement("script"); script.id = "setrik-leaflet-js"; script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"; script.async = true; script.onload = finish; script.onerror = () => reject(new Error("leaflet_load_failed")); document.head.appendChild(script);
  });
}

function escapeHtml(value: string) { return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[character] ?? character)); }
function retailerLabel(value: string) { return getRetailerBranding(value).label; }
function retailerMarkerHtml(retailerId: string, selected: boolean) {
  const branding = getRetailerBranding(retailerId);
  return `<div class="setrikBrandMapMarker${selected ? " isSelected" : ""}" style="--setrik-brand:${escapeHtml(branding.color)}" aria-label="${escapeHtml(branding.label)}"><span>${escapeHtml(branding.label)}</span></div>`;
}
function clusterMarkerHtml(count: number) { return `<div class="setrikClusterMapMarker" aria-label="${count} prodejen">${count}</div>`; }
function branchPopupHtml(branch: NearbyBranch) {
  const branding = getRetailerBranding(branch.retailer_id);
  const address = [branch.address_line, branch.city, branch.postal_code].filter(Boolean).join(", ");
  return `<div class="setrikBranchPopup"><div class="setrikPopupBrand" style="--setrik-brand:${escapeHtml(branding.color)}">${escapeHtml(branding.label)}</div><div><strong>${escapeHtml(branding.label)}</strong><div>${escapeHtml(address || branch.branch_name || "Pobočka")}</div><small>${branch.distanceKm.toFixed(1)} km</small></div></div>`;
}
function branchQueryKey(latitude: number, longitude: number, radiusKm: number) { return `${latitude.toFixed(5)}:${longitude.toFixed(5)}:${radiusKm.toFixed(1)}`; }
function formatRadius(radiusKm: number) { if (radiusKm < 1) return `${Math.round(radiusKm * 1000)} m`; return `${Number(radiusKm.toFixed(1))} km`; }
function mapZoom(radiusKm: number) { if (radiusKm <= 0.5) return 15; if (radiusKm <= 2) return 14; if (radiusKm <= 8) return 13; if (radiusKm <= 20) return 11; return 10; }
function brandMarkerSize(zoom: number, selected: boolean) { if (selected) return zoom >= 16 ? 58 : 54; if (zoom >= 16) return 52; if (zoom >= 14) return 48; return 44; }
function clusterCellKm(zoom: number, branchCount: number) { if (branchCount <= 25 || zoom >= 15) return 0; if (zoom >= 14) return 0.22; if (zoom >= 13) return 0.45; if (zoom >= 12) return 0.8; if (zoom >= 11) return 1.35; return 2.25; }
function clusterBranches(branches: NearbyBranch[], zoom: number, centerLatitude: number): BranchCluster[] {
  const cellKm = clusterCellKm(zoom, branches.length); if (!cellKm) return branches.map((branch) => ({ latitude: Number(branch.latitude), longitude: Number(branch.longitude), branches: [branch] }));
  const latCell = cellKm / 111.32; const lonCell = cellKm / Math.max(20, 111.32 * Math.cos((centerLatitude * Math.PI) / 180)); const buckets = new Map<string, NearbyBranch[]>();
  for (const branch of branches) { const lat = Number(branch.latitude); const lon = Number(branch.longitude); const key = `${Math.floor(lat / latCell)}:${Math.floor(lon / lonCell)}`; const bucket = buckets.get(key); if (bucket) bucket.push(branch); else buckets.set(key, [branch]); }
  return [...buckets.values()].map((bucket) => ({ latitude: bucket.reduce((sum, branch) => sum + Number(branch.latitude), 0) / bucket.length, longitude: bucket.reduce((sum, branch) => sum + Number(branch.longitude), 0) / bucket.length, branches: bucket }));
}
function clusterSummary(branches: NearbyBranch[]) { const counts = new Map<string, number>(); for (const branch of branches) counts.set(branch.retailer_id, (counts.get(branch.retailer_id) ?? 0) + 1); return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([retailer, count]) => `${retailerLabel(retailer)} ${count}`).join(" · "); }

export function LocationPreferences() {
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
  const [branchQuery, setBranchQuery] = useState<BranchQuery | null>(null);
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);
  const [expandedRetailers, setExpandedRetailers] = useState<Set<string>>(() => new Set());
  const [retailerFilter, setRetailerFilter] = useState<RetailerFilter>("all");
  const mapElementRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const layersRef = useRef<LeafletLayerGroup | null>(null);
  const branchMarkersRef = useRef(new Map<string, LeafletMarker>());
  const branchCacheRef = useRef(new Map<string, NearbyBranch[]>());
  const branchQueryInitializedRef = useRef(false);

  const filteredBranches = useMemo(() => retailerFilter === "all" ? branches : branches.filter((branch) => getRetailerBranding(branch.retailer_id).category === retailerFilter), [branches, retailerFilter]);
  const retailerGroups = useMemo<RetailerBranchGroup[]>(() => {
    const grouped = new Map<string, NearbyBranch[]>();
    for (const branch of filteredBranches) { const current = grouped.get(branch.retailer_id); if (current) current.push(branch); else grouped.set(branch.retailer_id, [branch]); }
    return [...grouped.entries()].map(([retailerId, rows]) => ({ retailerId, branches: rows })).sort((a, b) => (a.branches[0]?.distanceKm ?? Infinity) - (b.branches[0]?.distanceKm ?? Infinity));
  }, [filteredBranches]);

  useEffect(() => { const applyStored = () => { const stored = readLocationPreferences(); setSavedPrefs(stored); setDraft(stored); setQuery(stored.label); }; applyStored(); window.addEventListener("setrik-location-changed", applyStored); return () => window.removeEventListener("setrik-location-changed", applyStored); }, []);
  useEffect(() => { const text = query.trim(); if (text.length < 2 || text === draft.label.trim()) { setSuggestions([]); setSuggestLoading(false); setSuggestError(""); return; } const controller = new AbortController(); const timer = window.setTimeout(async () => { setSuggestLoading(true); setSuggestError(""); try { const response = await fetch(`/api/location/suggest?q=${encodeURIComponent(text)}`, { signal: controller.signal }); const payload = (await response.json()) as { items?: Suggestion[] }; if (!response.ok) { setSuggestions([]); setSuggestError(response.status === 503 ? "Vyhledávání Mapy.com není v produkci nakonfigurované." : "Místo se nepodařilo vyhledat."); return; } setSuggestions(payload.items ?? []); setActiveSuggestion(-1); } catch { if (!controller.signal.aborted) { setSuggestions([]); setSuggestError("Místo se nepodařilo vyhledat."); } } finally { if (!controller.signal.aborted) setSuggestLoading(false); } }, 300); return () => { controller.abort(); window.clearTimeout(timer); }; }, [query, draft.label]);
  useEffect(() => {
    if (draft.latitude == null || draft.longitude == null) {
      branchQueryInitializedRef.current = false;
      setBranchQuery(null);
      setBranches([]);
      setBranchesLoading(false);
      setBranchesError("");
      return;
    }
    const nextQuery: BranchQuery = { latitude: draft.latitude, longitude: draft.longitude, radiusKm: draft.radiusKm, key: branchQueryKey(draft.latitude, draft.longitude, draft.radiusKm) };
    if (!branchQueryInitializedRef.current) {
      branchQueryInitializedRef.current = true;
      setBranchQuery(nextQuery);
      return;
    }
    const timer = window.setTimeout(() => { setBranchQuery((current) => current?.key === nextQuery.key ? current : nextQuery); }, BRANCH_QUERY_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [draft.latitude, draft.longitude, draft.radiusKm]);
  useEffect(() => { if (!branchQuery) return; const cached = branchCacheRef.current.get(branchQuery.key); if (cached) { setBranches(cached); setBranchesLoading(false); setBranchesError(""); return; } const controller = new AbortController(); setBranchesLoading(true); setBranchesError(""); fetch(`/api/location/branches?lat=${branchQuery.latitude}&lon=${branchQuery.longitude}&radius=${branchQuery.radiusKm}`, { signal: controller.signal }).then(async (response) => { const payload = (await response.json()) as { branches?: NearbyBranch[] }; if (!response.ok) throw new Error("branches_failed"); const rows = payload.branches ?? []; if (branchCacheRef.current.size >= BRANCH_CACHE_LIMIT) { const oldestKey = branchCacheRef.current.keys().next().value as string | undefined; if (oldestKey) branchCacheRef.current.delete(oldestKey); } branchCacheRef.current.set(branchQuery.key, rows); setBranches(rows); }).catch(() => { if (!controller.signal.aborted) { setBranches([]); setBranchesError("Okolní prodejny se teď nepodařilo načíst."); } }).finally(() => { if (!controller.signal.aborted) setBranchesLoading(false); }); return () => controller.abort(); }, [branchQuery]);

  useEffect(() => {
    if (!mapElementRef.current || draft.latitude == null || draft.longitude == null) return; let cancelled = false; let cleanupZoom: (() => void) | null = null;
    void loadLeaflet().then((L) => {
      if (cancelled || !mapElementRef.current) return;
      if (!mapRef.current) { mapRef.current = L.map(mapElementRef.current, { zoomControl: true }).setView([draft.latitude!, draft.longitude!], mapZoom(draft.radiusKm)); L.tileLayer("/api/location/tiles/{z}/{x}/{y}", { minZoom: 0, maxZoom: 19, attribution: '<a href="https://api.mapy.com/copyright" target="_blank" rel="noreferrer">© Seznam.cz a.s. a další</a>' }).addTo(mapRef.current); layersRef.current = L.layerGroup().addTo(mapRef.current); }
      const map = mapRef.current; const group = layersRef.current; if (!map || !group) return;
      const renderMapLayers = () => {
        group.clearLayers(); branchMarkersRef.current.clear();
        L.circle([draft.latitude!, draft.longitude!], { radius: draft.radiusKm * 1000, color: "#16a34a", fillColor: "#86efac", fillOpacity: 0.08, weight: 2 }).addTo(group);
        L.circleMarker([draft.latitude!, draft.longitude!], { radius: 7, color: "#14532d", fillColor: "#22c55e", fillOpacity: 1, weight: 3 }).addTo(group).bindPopup(escapeHtml(draft.label || "Vaše poloha"));
        const zoom = map.getZoom(); const clusters = clusterBranches(filteredBranches, zoom, draft.latitude!);
        for (const cluster of clusters) {
          if (cluster.branches.length === 1) {
            const branch = cluster.branches[0]; const id = String(branch.id); const selected = selectedBranchId === id; const markerSize = brandMarkerSize(zoom, selected); const branding = getRetailerBranding(branch.retailer_id);
            const icon = L.divIcon({ className: "setrikBrandMapIcon", html: retailerMarkerHtml(branch.retailer_id, selected), iconSize: [markerSize, markerSize], iconAnchor: [markerSize / 2, markerSize], popupAnchor: [0, -(markerSize + 4)] });
            const marker = L.marker([Number(branch.latitude), Number(branch.longitude)], { icon, riseOnHover: true, zIndexOffset: selected ? 1200 : 100, title: branding.label, keyboard: true }).addTo(group).bindPopup(branchPopupHtml(branch)).on("click", () => { setSelectedBranchId(id); setExpandedRetailers((current) => new Set(current).add(branch.retailer_id)); });
            branchMarkersRef.current.set(id, marker); continue;
          }
          const clusterCount = cluster.branches.length; const clusterSize = Math.min(50, 30 + Math.sqrt(clusterCount) * 2.2); const icon = L.divIcon({ className: "setrikClusterMapIcon", html: clusterMarkerHtml(clusterCount), iconSize: [clusterSize, clusterSize], iconAnchor: [clusterSize / 2, clusterSize / 2], popupAnchor: [0, -(clusterSize / 2 + 4)] });
          L.marker([cluster.latitude, cluster.longitude], { icon, riseOnHover: true, zIndexOffset: 200, title: `${clusterCount} prodejen`, keyboard: true }).addTo(group).bindPopup(`<strong>${clusterCount} prodejen</strong><br>${escapeHtml(clusterSummary(cluster.branches))}<br><span style="color:#64748b">Kliknutím přiblížit</span>`).on("click", () => map.setView([cluster.latitude, cluster.longitude], Math.min(17, map.getZoom() + 2)));
        }
      };
      map.setView([draft.latitude!, draft.longitude!], mapZoom(draft.radiusKm)); renderMapLayers(); map.on("zoomend", renderMapLayers); cleanupZoom = () => map.off("zoomend", renderMapLayers); window.setTimeout(() => map.invalidateSize(), 0);
    }).catch(() => setStatus("Mapu se nepodařilo načíst."));
    return () => { cancelled = true; cleanupZoom?.(); };
  }, [draft.latitude, draft.longitude, draft.radiusKm, draft.label, filteredBranches, selectedBranchId]);
  useEffect(() => () => { mapRef.current?.remove(); mapRef.current = null; }, []);

  const chooseSuggestion = (suggestion: Suggestion) => { const label = [suggestion.name, suggestion.location].filter(Boolean).join(", "); setDraft((current) => ({ ...current, label, city: suggestion.city || suggestion.name, postcode: suggestion.postcode, latitude: suggestion.latitude, longitude: suggestion.longitude })); setQuery(label); setSuggestions([]); setSuggestError(""); setSelectedBranchId(null); setExpandedRetailers(new Set()); setStatus("Místo vybráno. Zkontrolujte okruh a potvrďte lokaci."); };
  const locate = () => { if (!navigator.geolocation) { setStatus("Prohlížeč neumí určit polohu. Vyhledejte adresu, město nebo PSČ."); return; } setStatus("Zjišťuji vaši polohu…"); navigator.geolocation.getCurrentPosition(({ coords }) => { setDraft((current) => ({ ...current, label: "Aktuální poloha", city: "", postcode: "", latitude: coords.latitude, longitude: coords.longitude })); setQuery("Aktuální poloha"); setSuggestions([]); setSelectedBranchId(null); setExpandedRetailers(new Set()); setStatus("Poloha nalezena. Zkontrolujte okruh a potvrďte lokaci."); }, () => setStatus("Poloha nebyla povolena. Vyhledejte adresu, město nebo PSČ."), { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }); };
  const onQueryKeyDown = (event: KeyboardEvent<HTMLInputElement>) => { if (!suggestions.length) return; if (event.key === "ArrowDown") { event.preventDefault(); setActiveSuggestion((value) => Math.min(value + 1, suggestions.length - 1)); } else if (event.key === "ArrowUp") { event.preventDefault(); setActiveSuggestion((value) => Math.max(value - 1, 0)); } else if (event.key === "Enter" && activeSuggestion >= 0) { event.preventDefault(); chooseSuggestion(suggestions[activeSuggestion]); } else if (event.key === "Escape") { setSuggestions([]); } };
  const confirmLocation = () => { if (draft.latitude == null || draft.longitude == null) return; const saved = writeLocationPreferences(draft); setSavedPrefs(saved); setDraft(saved); setStatus("Lokace byla potvrzena a je dostupná celému Šetříku."); };
  const focusBranch = (branch: NearbyBranch) => { const id = String(branch.id); setSelectedBranchId(id); const existing = branchMarkersRef.current.get(id); if (existing) { existing.openPopup(); return; } const map = mapRef.current; if (!map) return; map.setView([Number(branch.latitude), Number(branch.longitude)], Math.max(15, map.getZoom())); window.setTimeout(() => branchMarkersRef.current.get(id)?.openPopup(), 80); };
  const chooseEmptyRadius = (radiusKm: number) => { setSelectedBranchId(null); setDraft((current) => ({ ...current, radiusKm })); setStatus(`Okruh změněn na ${formatRadius(radiusKm)}. Načítám prodejny v novém okruhu.`); };

  const hasLocation = draft.latitude != null && draft.longitude != null;
  const savedLabel = savedPrefs.label || [savedPrefs.city, savedPrefs.postcode].filter(Boolean).join(" · ") || "nenastaveno";
  const legendBrands = Object.values(RETAILER_BRANDING);
  const branchCountLabel = branchesLoading && branches.length === 0 ? "…" : String(filteredBranches.length);

  return (
    <section aria-labelledby="location-settings-title" className="locationPickerShell">
      <style>{`
        .locationPickerShell{width:100%;font-family:inherit}.locationPickerCard{overflow:hidden;border:1px solid #e2e8f0;border-radius:24px;background:#fff;box-shadow:0 22px 60px rgba(15,23,42,.10)}.locationPickerHeader{padding:22px 24px 18px;border-bottom:1px solid #eef2f7;background:linear-gradient(180deg,#fff,#fbfefc)}.locationPickerGrid{display:grid;grid-template-columns:minmax(330px,420px) minmax(0,1fr);min-height:640px}.locationPickerPanel{padding:20px;border-right:1px solid #e5e7eb;display:flex;flex-direction:column;min-width:0}.locationPickerMap{position:relative;min-height:640px;background:#e5e7eb}.locationPickerFooter{display:flex;gap:14px;align-items:center;justify-content:space-between;padding:16px 20px;border-top:1px solid #e5e7eb;background:#fbfcfd}.locationSearch{position:relative}.locationSuggestionList{position:absolute;z-index:1200;left:0;right:0;top:calc(100% + 4px);max-height:270px;overflow:auto;border:1px solid #d1d5db;border-radius:12px;background:white;box-shadow:0 14px 32px rgba(0,0,0,.15)}.retailerFilters{display:flex;gap:8px;margin:14px 0 12px;flex-wrap:wrap}.retailerFilter{border:0;border-radius:999px;padding:9px 14px;background:#f1f5f9;color:#334155;font-weight:800;cursor:pointer}.retailerFilter[aria-pressed="true"]{background:#16a34a;color:#fff;box-shadow:0 5px 14px rgba(22,163,74,.22)}.branchList{display:grid;gap:8px;max-height:300px;overflow:auto;padding-right:3px}.retailerGroup{border:1px solid #e8edf3;border-radius:14px;background:#fff;overflow:hidden;box-shadow:0 2px 8px rgba(15,23,42,.035)}.retailerGroupToggle{width:100%;display:grid;grid-template-columns:1fr auto;gap:10px;align-items:center;padding:10px 11px;border:0;background:#fff;text-align:left;cursor:pointer}.retailerGroupToggle:hover{background:#fbfcfd}.retailerBrandSummary{display:flex;gap:11px;align-items:center;min-width:0}.retailerBrandBadge{width:46px;height:46px;flex:0 0 46px;display:grid;place-items:center;border-radius:999px;background:var(--retailer-color);color:#fff;font-size:11px;font-weight:900;letter-spacing:-.02em;box-shadow:inset 0 0 0 2px rgba(255,255,255,.24),0 3px 9px rgba(15,23,42,.14);overflow:hidden}.retailerBrandBadge.long{font-size:9px}.retailerBranchRows{display:grid;gap:6px;padding:0 8px 8px}.emptyBranchState{margin-top:9px;padding:12px;border:1px solid #dbe4ea;border-radius:12px;background:#f8fafc}.emptyRadiusActions{display:flex;gap:7px;flex-wrap:wrap;margin-top:10px}.emptyRadiusButton{min-height:36px;padding:7px 12px;border:1px solid #15803d;border-radius:999px;background:#fff;color:#166534;font-weight:800;cursor:pointer}.emptyRadiusButton:hover{background:#f0fdf4}.setrikBrandMapIcon,.setrikClusterMapIcon{background:transparent!important;border:0!important}.setrikBrandMapMarker{width:100%;height:100%;box-sizing:border-box;display:grid;place-items:center;border:3px solid #fff;border-radius:50% 50% 50% 0;background:var(--setrik-brand);color:#fff;box-shadow:0 4px 14px rgba(15,23,42,.30);transform:rotate(-45deg);transition:filter .12s ease,box-shadow .12s ease}.setrikBrandMapMarker>span{display:block;max-width:80%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:900 9px/1 system-ui,sans-serif;letter-spacing:-.03em;transform:rotate(45deg)}.setrikBrandMapMarker:hover{filter:brightness(1.05);box-shadow:0 7px 18px rgba(15,23,42,.38)}.setrikBrandMapMarker.isSelected{border-width:4px;box-shadow:0 0 0 3px rgba(22,163,74,.34),0 7px 20px rgba(15,23,42,.42)}.setrikClusterMapMarker{width:100%;height:100%;display:grid;place-items:center;box-sizing:border-box;border:3px solid #fff;border-radius:999px;background:#2563eb;color:#fff;font:900 13px/1 system-ui,sans-serif;box-shadow:0 2px 10px rgba(30,58,138,.38)}.setrikBranchPopup{display:grid;grid-template-columns:48px 1fr;gap:10px;min-width:190px;align-items:center}.setrikPopupBrand{width:46px;height:46px;border-radius:999px;background:var(--setrik-brand);color:#fff;display:grid;place-items:center;text-align:center;font:900 9px/1 system-ui,sans-serif}.setrikBranchPopup small{display:block;margin-top:5px;color:#166534;font-weight:800}.retailerLegend{margin-top:18px;padding:18px 20px;border:1px solid #e2e8f0;border-radius:20px;background:#fff;box-shadow:0 12px 34px rgba(15,23,42,.07)}.retailerLegendHeader{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px}.retailerLegendGrid{display:grid;grid-template-columns:repeat(10,minmax(72px,1fr));gap:12px}.retailerLegendItem{text-align:center;min-width:0}.retailerLegendPin{width:58px;height:58px;margin:0 auto 10px;display:grid;place-items:center;border:3px solid #fff;border-radius:50% 50% 50% 0;background:var(--retailer-color);color:#fff;box-shadow:0 5px 13px rgba(15,23,42,.18);transform:rotate(-45deg)}.retailerLegendPin>span{max-width:78%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:10px;font-weight:900;transform:rotate(45deg)}.retailerLegendItem>span{font-size:12px;color:#334155}.mapHint{position:absolute;z-index:700;top:14px;right:14px;padding:8px 11px;border-radius:999px;background:rgba(255,255,255,.94);box-shadow:0 5px 18px rgba(15,23,42,.13);font-size:12px;font-weight:800;color:#166534}.leaflet-popup-content-wrapper{border-radius:16px!important}.leaflet-popup-content{margin:14px 16px!important}@media(max-width:1080px){.retailerLegendGrid{grid-template-columns:repeat(5,1fr)}}@media(max-width:820px){.locationPickerGrid{grid-template-columns:1fr}.locationPickerPanel{border-right:0;border-bottom:1px solid #e5e7eb}.locationPickerMap{min-height:470px}.locationPickerFooter{align-items:stretch;flex-direction:column}.retailerLegendGrid{grid-template-columns:repeat(3,1fr)}}
      `}</style>
      <div className="locationPickerCard">
        <header className="locationPickerHeader"><p style={{ margin: 0, color: "#15803d", fontWeight: 900 }}>● Moje nákupní oblast</p><h1 id="location-settings-title" style={{ margin: "5px 0 3px", fontSize: "clamp(27px,4vw,39px)", letterSpacing: "-.03em" }}>Tvoje lokace</h1><p style={{ margin: 0, color: "#64748b" }}>Vyber místo, nastav vzdálenost a zkontroluj skutečné pobočky v okolí.</p></header>
        <div className="locationPickerGrid"><div className="locationPickerPanel">
          <div className="locationSearch"><label htmlFor="location-search" style={{ display: "block", marginBottom: 7, fontWeight: 800 }}>Hledat město nebo adresu…</label><input id="location-search" value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={onQueryKeyDown} placeholder="Brno, Praha nebo konkrétní adresa" autoComplete="off" role="combobox" aria-autocomplete="list" aria-controls="location-suggestions" aria-expanded={suggestions.length > 0} aria-activedescendant={activeSuggestion >= 0 ? `location-option-${activeSuggestion}` : undefined} style={{ width: "100%", minHeight: 48, border: "1px solid #cbd5e1", borderRadius: 12, padding: "10px 12px", fontSize: 16 }} />{suggestLoading && <span style={{ position: "absolute", right: 12, top: 40, fontSize: 13, color: "#64748b" }}>Hledám…</span>}{suggestions.length > 0 && <div id="location-suggestions" role="listbox" className="locationSuggestionList">{suggestions.map((item, index) => <button id={`location-option-${index}`} key={`${item.latitude}-${item.longitude}-${index}`} type="button" role="option" aria-selected={activeSuggestion === index} onMouseDown={(event) => event.preventDefault()} onClick={() => chooseSuggestion(item)} style={{ display: "block", width: "100%", padding: "10px 12px", border: 0, borderBottom: "1px solid #f1f5f9", background: activeSuggestion === index ? "#f0fdf4" : "#fff", textAlign: "left", cursor: "pointer" }}><strong>{item.name}</strong><span style={{ display: "block", marginTop: 2, color: "#64748b", fontSize: 13 }}>{[item.label, item.location].filter(Boolean).join(" · ")}</span></button>)}<a href="https://mapy.com/" target="_blank" rel="noreferrer" style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 6, padding: "6px 10px", color: "#64748b", fontSize: 11, textDecoration: "none" }}><span>Powered by</span>{/* eslint-disable-next-line @next/next/no-img-element */}
<img src="https://api.mapy.com/img/api/logo_green.svg" alt="Mapy.com" style={{ height: 20, width: "auto" }} /></a></div>}</div>
          {suggestError && <p role="alert" style={{ margin: "7px 0 0", color: "#b91c1c", fontSize: 13 }}>{suggestError}</p>}
          <button type="button" onClick={locate} style={{ marginTop: 12, minHeight: 44, border: "1px solid #15803d", borderRadius: 11, background: "#fff", color: "#166534", fontWeight: 800, cursor: "pointer" }}>◎ Použít moji aktuální polohu</button>
          <div style={{ marginTop: 20 }}><div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "baseline" }}><label htmlFor="location-radius" style={{ fontWeight: 800 }}>Vzdálenost</label><strong style={{ color: "#166534" }}>{formatRadius(draft.radiusKm)}</strong></div><input id="location-radius" type="range" min="0.1" max="50" step="0.1" value={draft.radiusKm} onChange={(event) => setDraft((current) => ({ ...current, radiusKm: clampRadius(event.target.value) }))} style={{ width: "100%", marginTop: 10, accentColor: "#16a34a" }} /><div style={{ display: "flex", justifyContent: "space-between", color: "#94a3b8", fontSize: 11 }}><span>100 m</span><span>50 km</span></div></div>
          <div style={{ marginTop: 17 }}><p style={{ margin: "0 0 8px", fontWeight: 800 }}>Do kolika obchodů chcete jet?</p><div style={{ display: "flex", gap: 7 }}>{storeOptions.map((value) => <button key={value} type="button" aria-pressed={draft.maxStores === value} onClick={() => setDraft((current) => ({ ...current, maxStores: value }))} style={{ flex: 1, minHeight: 40, borderRadius: 10, border: draft.maxStores === value ? "2px solid #16a34a" : "1px solid #cbd5e1", background: draft.maxStores === value ? "#dcfce7" : "#fff", fontWeight: 800, cursor: "pointer" }}>{value}</button>)}</div></div>
          <div style={{ marginTop: 20, minHeight: 0 }}><h2 style={{ margin: 0, fontSize: 19 }}>Obchody v okolí ({branchCountLabel})</h2><div className="retailerFilters" aria-label="Filtrovat typ obchodu">{FILTERS.map((filter) => <button key={filter.id} type="button" className="retailerFilter" aria-pressed={retailerFilter === filter.id} onClick={() => { setRetailerFilter(filter.id); setSelectedBranchId(null); }}>{filter.label}</button>)}</div>{branches.length > 25 && <p style={{ margin: "0 0 10px", color: "#64748b", fontSize: 12 }}>Mapa seskupuje blízké pobočky v prohlížeči. Přiblížením se clustery rozbalí bez dalšího dotazu do databáze.</p>}{!hasLocation && <p style={{ color: "#64748b" }}>Vyber svoji polohu, ať uvidíš obchody ve svém okolí.</p>}{hasLocation && branchesLoading && branches.length === 0 && <p style={{ color: "#64748b" }}>Načítám aktivní pobočky…</p>}{hasLocation && branchesLoading && branches.length > 0 && <p style={{ margin: "0 0 8px", color: "#64748b", fontSize: 12 }}>Aktualizuji pobočky…</p>}{branchesError && <p role="alert" style={{ color: "#b91c1c" }}>{branchesError}</p>}{hasLocation && !branchesLoading && !branchesError && branches.length === 0 && <div className="emptyBranchState"><strong>V tomto okruhu nejsou žádné prodejny.</strong><p style={{ margin: "5px 0 0", color: "#64748b", fontSize: 13 }}>Můžeš okruh zvětšit jedním krokem. Šetřík nic automaticky nezkouší na pozadí.</p><div className="emptyRadiusActions" aria-label="Rychle zvětšit okruh">{EMPTY_RADIUS_OPTIONS.filter((radiusKm) => radiusKm > draft.radiusKm).map((radiusKm) => <button key={radiusKm} type="button" className="emptyRadiusButton" onClick={() => chooseEmptyRadius(radiusKm)}>Zkusit {formatRadius(radiusKm)}</button>)}</div></div>}{!branchesLoading && branches.length > 0 && filteredBranches.length === 0 && <p style={{ color: "#64748b", fontSize: 13 }}>V tomto filtru nejsou žádné pobočky. Zkus „Všechny“.</p>}{filteredBranches.length > 0 && <div className="branchList">{retailerGroups.map((group) => { const expanded = expandedRetailers.has(group.retailerId); const nearestBranch = group.branches[0]; const branding = getRetailerBranding(group.retailerId); const address = [nearestBranch?.address_line, nearestBranch?.city].filter(Boolean).join(", "); const badgeClass = branding.label.length > 6 ? "retailerBrandBadge long" : "retailerBrandBadge"; return <div className="retailerGroup" key={group.retailerId}><button type="button" className="retailerGroupToggle" aria-expanded={expanded} onClick={() => setExpandedRetailers((current) => { const next = new Set(current); if (next.has(group.retailerId)) next.delete(group.retailerId); else next.add(group.retailerId); return next; })}><span className="retailerBrandSummary"><span className={badgeClass} style={{ "--retailer-color": branding.color } as React.CSSProperties} aria-hidden="true">{branding.label}</span><span style={{ minWidth: 0 }}><strong>{branding.label}</strong><span style={{ display: "block", marginTop: 2, color: "#64748b", fontSize: 12, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{address || `nejbližší ${nearestBranch?.distanceKm.toFixed(1)} km`}</span></span></span><span style={{ display: "flex", alignItems: "center", gap: 8, color: "#166534", fontWeight: 900 }}><span>{nearestBranch?.distanceKm.toFixed(1)} km</span><span aria-hidden="true">›</span></span></button>{expanded && <div className="retailerBranchRows">{group.branches.map((branch) => { const id = String(branch.id); const branchAddress = [branch.address_line, branch.city, branch.postal_code].filter(Boolean).join(", "); return <button key={id} type="button" onClick={() => focusBranch(branch)} style={{ padding: 9, borderRadius: 9, border: selectedBranchId === id ? "2px solid #16a34a" : "1px solid #e2e8f0", background: selectedBranchId === id ? "#f0fdf4" : "#fff", textAlign: "left", cursor: "pointer" }}>{branch.branch_name && <strong style={{ display: "block", fontSize: 13 }}>{branch.branch_name}</strong>}{branchAddress && <span style={{ display: "block", marginTop: 2, color: "#64748b", fontSize: 12 }}>{branchAddress}</span>}<span style={{ display: "block", marginTop: 4, color: "#166534", fontWeight: 800, fontSize: 12 }}>{branch.distanceKm.toFixed(1)} km</span></button>; })}</div>}</div>; })}</div>}</div>
        </div><div className="locationPickerMap">{hasLocation ? <><div ref={mapElementRef} aria-label="Mapa okolních prodejen" style={{ position: "absolute", inset: 0 }} /><div className="mapHint">Přibliž pro jednotlivé prodejny</div><a href="https://mapy.com/" target="_blank" rel="noreferrer" style={{ position: "absolute", zIndex: 800, left: 12, top: 12, display: "block", padding: "5px 7px", borderRadius: 7, background: "rgba(255,255,255,.94)" }}>{/* eslint-disable-next-line @next/next/no-img-element */}
<img src="https://api.mapy.com/img/api/logo.svg" alt="Mapy.com" style={{ display: "block", height: 30, width: "auto" }} /></a><a href="https://api.mapy.com/copyright" target="_blank" rel="noreferrer" style={{ position: "absolute", zIndex: 800, right: 8, bottom: 8, padding: "3px 6px", borderRadius: 5, background: "rgba(255,255,255,.92)", color: "#334155", fontSize: 11, textDecoration: "none" }}>© Seznam.cz a.s. a další</a></> : <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", padding: 24, textAlign: "center", color: "#475569", background: "linear-gradient(135deg,#e2e8f0,#f8fafc)" }}><div><div style={{ fontSize: 40 }}>●</div><strong>Vyber město, adresu nebo aktuální polohu</strong><p style={{ margin: "6px 0 0" }}>Mapa se vycentruje na zvolené místo a ukáže aktivní pobočky v okruhu.</p></div></div>}</div></div>
        <footer className="locationPickerFooter"><div><strong>{hasLocation ? draft.label || "Vybraná lokace" : "Lokace zatím není vybraná"}</strong><div style={{ marginTop: 3, color: "#64748b", fontSize: 13 }}>Uloženo: {savedLabel} · okruh {formatRadius(savedPrefs.radiusKm)}</div><p style={{ minHeight: 18, margin: "5px 0 0", color: "#166534", fontSize: 13 }} aria-live="polite">{status}</p></div><div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}><Link href="/akce" style={{ fontWeight: 800, color: "#475569" }}>Zrušit</Link><button type="button" onClick={confirmLocation} disabled={!hasLocation} style={{ minHeight: 46, padding: "10px 20px", border: 0, borderRadius: 11, background: hasLocation ? "#16a34a" : "#cbd5e1", color: "white", fontWeight: 900, cursor: hasLocation ? "pointer" : "not-allowed", boxShadow: hasLocation ? "0 6px 16px rgba(22,163,74,.22)" : "none" }}>Potvrdit lokaci</button></div></footer>
      </div>
      <div className="retailerLegend"><div className="retailerLegendHeader"><div><strong style={{ fontSize: 17 }}>Přehled značek a jejich podoba na mapě</strong><div style={{ marginTop: 3, color: "#64748b", fontSize: 12 }}>Vlastní vizuální systém Šetříku — názvy značek bez kopírování oficiálních log.</div></div><span style={{ color: "#15803d", fontWeight: 900, fontSize: 13 }}>Čitelné · moderní · přehledné</span></div><div className="retailerLegendGrid">{legendBrands.map((brand) => <div key={brand.retailerId} className="retailerLegendItem"><div className="retailerLegendPin" style={{ "--retailer-color": brand.color } as React.CSSProperties}><span>{brand.label}</span></div><span>{brand.label}</span></div>)}</div></div>
    </section>
  );
}
