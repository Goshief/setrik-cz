"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  readLocationPreferences,
  type LocationPreferencesValue,
} from "@/components/LocationPreferences";
import { branchesWithinRadius } from "@/lib/location";
import type { StoreBranchRow } from "@/lib/storeBranches";
import styles from "./page.module.css";

function formatBranchAddress(branch: StoreBranchRow): string {
  return [branch.address_line, branch.postal_code, branch.city]
    .map((value) => String(value ?? "").trim())
    .filter(Boolean)
    .join(", ");
}

export function ProductNearbyBranches({
  branches,
}: {
  branches: StoreBranchRow[];
}) {
  const [preferences, setPreferences] =
    useState<LocationPreferencesValue | null>(null);

  useEffect(() => {
    const refresh = () => setPreferences(readLocationPreferences());
    refresh();
    window.addEventListener("setrik-location-changed", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("setrik-location-changed", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  const nearby = useMemo(() => {
    if (
      preferences?.latitude == null ||
      preferences.longitude == null
    ) {
      return [];
    }
    const rows = branchesWithinRadius(
      branches.map((branch) => ({
        ...branch,
        retailerId: branch.retailer_id,
        active: branch.is_active,
      })),
      {
        latitude: preferences.latitude,
        longitude: preferences.longitude,
        radiusKm: preferences.radiusKm,
      },
    );
    const closest = new Map<string, (typeof rows)[number]>();
    for (const branch of rows) {
      const retailer = String(branch.retailer_id);
      if (!closest.has(retailer)) closest.set(retailer, branch);
    }
    return [...closest.values()];
  }, [branches, preferences]);

  return (
    <section className={styles.panel} aria-labelledby="nearby-branches-title">
      <div className={styles.heading}>
        <div>
          <h2 id="nearby-branches-title">Nejbližší pobočky s nabídkami</h2>
          <p>Vzdálenost počítáme z vaší uložené polohy a nastaveného okruhu.</p>
        </div>
        <Link href="/poloha">Upravit polohu</Link>
      </div>
      {preferences?.latitude == null || preferences.longitude == null ? (
        <p className={styles.empty} data-testid="product-branches-location-empty">
          Nastavte přesnou polohu, abychom ukázali skutečně blízké pobočky.
        </p>
      ) : nearby.length > 0 ? (
        <ul className={styles.branchList}>
          {nearby.map((branch) => (
            <li key={String(branch.id)}>
              <div>
                <strong>{branch.branch_name || branch.retailer_id}</strong>
                <small>{formatBranchAddress(branch)}</small>
              </div>
              <span>{branch.distanceKm.toFixed(branch.distanceKm < 10 ? 1 : 0)} km</span>
              <Link href={`/obchody/${encodeURIComponent(String(branch.retailer_id))}/${encodeURIComponent(String(branch.id))}`}>
                Detail pobočky
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.empty} data-testid="product-branches-radius-empty">
          V nastaveném okruhu nemáme ověřenou aktivní pobočku pro tento produkt.
        </p>
      )}
    </section>
  );
}
