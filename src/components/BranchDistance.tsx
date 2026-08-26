"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { readLocationPreferences } from "@/components/LocationPreferences";
import { distanceKm } from "@/lib/location";

type Props = {
  latitude: number;
  longitude: number;
};

export function BranchDistance({ latitude, longitude }: Props) {
  const [distance, setDistance] = useState<number | null>(null);

  useEffect(() => {
    const refresh = () => {
      const prefs = readLocationPreferences();
      if (prefs.latitude == null || prefs.longitude == null) {
        setDistance(null);
        return;
      }
      setDistance(
        distanceKm(
          { latitude: prefs.latitude, longitude: prefs.longitude },
          { latitude, longitude },
        ),
      );
    };

    refresh();
    window.addEventListener("setrik-location-changed", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("setrik-location-changed", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [latitude, longitude]);

  if (distance == null) {
    return <Link href="/poloha">Nastavit polohu pro výpočet vzdálenosti</Link>;
  }

  return <span>{distance.toFixed(distance < 10 ? 1 : 0)} km od uložené polohy</span>;
}
