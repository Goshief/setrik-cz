"use client";

import Link from "next/link";
import { LEAFLET_CATALOG_PATH } from "@/lib/activeLeaflet";
import styles from "./page.module.css";

export default function LeafletDetailError({ reset }: { reset: () => void }) {
  return (
    <main className={styles.error} role="alert" data-testid="leaflet-detail-error-state">
      <h1>Leták se nepodařilo načíst</h1>
      <p>Dokument teď nelze bezpečně otevřít. Zkuste to znovu, nebo se vraťte do katalogu letáků.</p>
      <button type="button" onClick={() => reset()}>
        Zkusit znovu
      </button>{" "}
      <Link href={LEAFLET_CATALOG_PATH}>Všechny letáky</Link>
    </main>
  );
}
