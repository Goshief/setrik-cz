"use client";

import { useEffect, useRef } from "react";

type Branch = {
  id: number;
  branch_name: string;
  address_line: string | null;
  city: string;
  postal_code: string | null;
  latitude: number | null;
  longitude: number | null;
};

type LeafletLayer = { addTo(map: LeafletMap): LeafletLayer; bindPopup?(html: string): LeafletLayer };
type LeafletBounds = { pad(value: number): LeafletBounds };
type LeafletMap = {
  remove(): void;
  fitBounds(bounds: LeafletBounds, options?: { maxZoom?: number }): void;
  setView(center: [number, number], zoom: number): void;
};
type LeafletNamespace = {
  map(element: HTMLElement, options?: { zoomControl?: boolean }): LeafletMap;
  tileLayer(url: string, options: { attribution: string; maxZoom: number }): LeafletLayer;
  marker(coords: [number, number]): LeafletLayer;
  circle(coords: [number, number], options: { radius: number; weight: number; fillOpacity: number }): LeafletLayer;
  latLngBounds(points: [number, number][]): LeafletBounds;
  control: { zoom(options: { position: string }): { addTo(map: LeafletMap): unknown } };
};

declare global {
  interface Window {
    L?: LeafletNamespace;
    __setrikLeafletPromise?: Promise<LeafletNamespace>;
  }
}

function loadLeaflet(): Promise<LeafletNamespace> {
  if (window.L) return Promise.resolve(window.L);
  if (window.__setrikLeafletPromise) return window.__setrikLeafletPromise;

  window.__setrikLeafletPromise = new Promise((resolve, reject) => {
    if (!document.querySelector('link[data-setrik-leaflet="true"]')) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      link.dataset.setrikLeaflet = "true";
      document.head.appendChild(link);
    }

    const existing = document.querySelector<HTMLScriptElement>('script[data-setrik-leaflet="true"]');
    if (existing) {
      existing.addEventListener("load", () => window.L ? resolve(window.L) : reject(new Error("Leaflet se nenačetl.")), { once: true });
      existing.addEventListener("error", () => reject(new Error("Leaflet se nepodařilo načíst.")), { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    script.async = true;
    script.dataset.setrikLeaflet = "true";
    script.onload = () => window.L ? resolve(window.L) : reject(new Error("Leaflet se nenačetl."));
    script.onerror = () => reject(new Error("Leaflet se nepodařilo načíst."));
    document.head.appendChild(script);
  });

  return window.__setrikLeafletPromise;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>'"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[char] ?? char);
}

export function StoreBranchesMap({
  branches,
  latitude,
  longitude,
  radiusKm,
}: {
  branches: Branch[];
  latitude: number | null;
  longitude: number | null;
  radiusKm: number;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let disposed = false;
    let map: LeafletMap | null = null;

    void loadLeaflet().then((L) => {
      if (disposed || !hostRef.current) return;
      hostRef.current.innerHTML = "";
      map = L.map(hostRef.current, { zoomControl: false });
      L.control.zoom({ position: "topleft" }).addTo(map);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap contributors",
        maxZoom: 19,
      }).addTo(map);

      const points = branches
        .filter((branch) => branch.latitude != null && branch.longitude != null)
        .map((branch) => [branch.latitude as number, branch.longitude as number] as [number, number]);

      for (const branch of branches) {
        if (branch.latitude == null || branch.longitude == null) continue;
        const address = [branch.address_line, branch.city, branch.postal_code].filter(Boolean).join(", ");
        L.marker([branch.latitude, branch.longitude])
          .addTo(map)
          .bindPopup?.(`<strong>${escapeHtml(branch.branch_name)}</strong><br>${escapeHtml(address)}`);
      }

      if (latitude != null && longitude != null) {
        L.circle([latitude, longitude], {
          radius: radiusKm * 1000,
          weight: 2,
          fillOpacity: 0.08,
        }).addTo(map);
        points.push([latitude, longitude]);
      }

      if (points.length > 1) {
        map.fitBounds(L.latLngBounds(points).pad(0.18), { maxZoom: 15 });
      } else if (points.length === 1) {
        map.setView(points[0], 14);
      } else {
        map.setView([49.8175, 15.473], 7);
      }
    }).catch((error) => {
      console.error("[location-map] failed to initialize", error);
      if (hostRef.current) hostRef.current.textContent = "Mapu se nepodařilo načíst.";
    });

    return () => {
      disposed = true;
      map?.remove();
    };
  }, [branches, latitude, longitude, radiusKm]);

  return (
    <div
      ref={hostRef}
      data-testid="location-map"
      aria-label="Mapa obchodů v okolí"
      style={{ width: "100%", minHeight: 520, height: "100%", background: "#eef2f0" }}
    />
  );
}
