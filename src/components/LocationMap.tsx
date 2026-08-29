"use client";

import { useEffect, useRef, useState } from "react";
import type { StoreBranchRow } from "@/lib/storeBranches";
import styles from "./LocationMap.module.css";

export type NearbyStore = StoreBranchRow & { distanceKm: number };

type Props = {
  latitude: number | null;
  longitude: number | null;
  radiusKm: number;
  stores: NearbyStore[];
  selectedStoreId: string | null;
  onSelectStore: (id: string) => void;
};

export function LocationMap({
  latitude,
  longitude,
  radiusKm,
  stores,
  selectedStoreId,
  onSelectStore,
}: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const selectRef = useRef(onSelectStore);
  const [failed, setFailed] = useState(false);
  selectRef.current = onSelectStore;

  useEffect(() => {
    let disposed = false;
    let map: import("leaflet").Map | null = null;

    void import("leaflet")
      .then((module) => {
        if (disposed || !hostRef.current) return;
        const L = module.default;
        hostRef.current.replaceChildren();
        map = L.map(hostRef.current, {
          zoomControl: true,
          attributionControl: true,
        });
        L.tileLayer("/api/location/tiles/{z}/{x}/{y}", {
          attribution:
            '<a href="https://api.mapy.com/copyright" target="_blank" rel="noopener">© Seznam.cz a.s. a další</a>',
          maxZoom: 19,
        }).addTo(map);

        const points: import("leaflet").LatLngExpression[] = [];
        if (latitude != null && longitude != null) {
          const origin: import("leaflet").LatLngExpression = [
            latitude,
            longitude,
          ];
          points.push(origin);
          L.circle(origin, {
            radius: radiusKm * 1000,
            color: "#15803d",
            weight: 2,
            fillColor: "#22c55e",
            fillOpacity: 0.08,
          }).addTo(map);
          L.marker(origin, {
            icon: L.divIcon({
              className: styles.userMarker,
              html: '<span aria-hidden="true"></span>',
              iconSize: [24, 24],
              iconAnchor: [12, 12],
            }),
            keyboard: false,
          })
            .addTo(map)
            .bindTooltip("Tvoje lokace");
        }

        for (const store of stores) {
          const id = String(store.id);
          const selected = id === selectedStoreId;
          const point: import("leaflet").LatLngExpression = [
            store.latitude,
            store.longitude,
          ];
          points.push(point);
          const marker = L.marker(point, {
            icon: L.divIcon({
              className: selected
                ? `${styles.storeMarker} ${styles.storeMarkerSelected}`
                : styles.storeMarker,
              html: '<span aria-hidden="true"></span>',
              iconSize: selected ? [30, 30] : [24, 24],
              iconAnchor: selected ? [15, 15] : [12, 12],
            }),
            title: store.branch_name || store.retailer_id,
          }).addTo(map);
          marker.on("click", () => selectRef.current(id));
          marker.bindTooltip(store.branch_name || store.retailer_id);
        }

        if (points.length > 1) {
          map.fitBounds(L.latLngBounds(points).pad(0.12), { maxZoom: 15 });
        } else if (points.length === 1) {
          map.setView(points[0], 14);
        } else {
          map.setView([49.8175, 15.473], 7);
        }
        setFailed(false);
      })
      .catch(() => {
        if (!disposed) setFailed(true);
      });

    return () => {
      disposed = true;
      map?.remove();
    };
  }, [latitude, longitude, radiusKm, stores, selectedStoreId]);

  return (
    <div className={styles.wrap}>
      <div
        ref={hostRef}
        className={styles.map}
        aria-label="Mapa obchodů v okolí"
        data-testid="location-map"
      />
      <a
        className={styles.logo}
        href="https://mapy.com/"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Mapové podklady Mapy.com"
      >
        {/* Mapy.com requires its official logo above the map. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="https://api.mapy.com/img/api/logo.svg" alt="Mapy.com" />
      </a>
      {failed ? (
        <p className={styles.error} role="alert">
          Mapu se nepodařilo načíst.
        </p>
      ) : null}
    </div>
  );
}
