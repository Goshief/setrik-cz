import Link from "next/link";
import { LEAFLET_CATALOG_PATH } from "@/lib/activeLeaflet";
import styles from "./page.module.css";

export default function LeafletDetailNotFound() {
  return (
    <main className={styles.missingPage} data-testid="leaflet-detail-not-found-state">
      <h1>Leták nebyl nalezen</h1>
      <p>Odkaz je neplatný, nebo dokument právě není v platnosti.</p>
      <Link href={LEAFLET_CATALOG_PATH}>Zpět na všechny letáky</Link>
    </main>
  );
}
