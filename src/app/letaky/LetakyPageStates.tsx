import Link from "next/link";
import {
  ACTIVE_LEAFLET_READ_LIMIT,
  LEAFLET_CATALOG_PATH,
  selectRenderableHomeLeaflets,
  type ActiveLeaflet,
} from "@/lib/activeLeaflet";
import { LeafletCoverImage } from "@/components/LeafletCoverImage";
import { formatLeafletPageCount } from "./letakyCatalogFilter";
import styles from "./page.module.css";

const CATALOG_DESCRIPTION =
  "Aktuální letáky obchodů. Celé dokumenty, oddělené od produktových nabídek.";

export function LetakyCatalogHero({
  description = CATALOG_DESCRIPTION,
}: {
  description?: string;
}) {
  return (
    <header className={styles.hero}>
      <p className={styles.eyebrow}>Aktuální letáky</p>
      <h1>Letáky</h1>
      <p>{description}</p>
    </header>
  );
}

export function LetakyLoadingState() {
  return (
    <div className={styles.page}>
      <LetakyCatalogHero description="Načítáme platné dokumenty z leaflet_documents." />
      <section
        className={styles.loading}
        role="status"
        aria-live="polite"
        data-testid="letaky-loading-state"
      >
        <h2>Načítáme letáky</h2>
        <p>Chvíli strpení, připravujeme aktuální katalogy obchodů.</p>
      </section>
    </div>
  );
}

export function LetakyErrorState() {
  return (
    <div className={styles.page}>
      <section className={styles.error} role="alert" data-testid="letaky-error-state">
        <h1>Letáky se nepodařilo načíst</h1>
        <p>Zkuste stránku načíst znovu. Chyba není prezentována jako prázdný seznam ani jako nabídky produktů.</p>
        <Link href={LEAFLET_CATALOG_PATH}>Zkusit znovu</Link>
      </section>
    </div>
  );
}

export function LetakyEmptyState() {
  return (
    <section className={styles.empty} data-testid="letaky-empty-state">
      <h2>Teď nemáme žádný aktuálně platný leták</h2>
      <p>
        Až import uloží nový záznam do leaflet_documents s platným obdobím, objeví se tady
        automaticky. Produktové akce zůstávají na stránce Akce.
      </p>
      <Link href="/akce">Přejít na Akce</Link>
    </section>
  );
}

export function LetakyCatalogGrid({ leaflets }: { leaflets: ActiveLeaflet[] }) {
  const cards = selectRenderableHomeLeaflets(leaflets, ACTIVE_LEAFLET_READ_LIMIT);
  if (cards.length === 0) return <LetakyEmptyState />;

  return (
    <section className={styles.grid} aria-label="Aktuální letáky">
      {cards.map((leaflet) => {
        const pageLabel = formatLeafletPageCount(leaflet.pageCount);
        return (
          <Link
            key={leaflet.id}
            href={leaflet.href}
            className={styles.card}
            data-testid="letaky-catalog-card"
          >
            <div className={styles.visual}>
              <LeafletCoverImage
                coverHref={leaflet.coverHref}
                retailerName={leaflet.retailerName}
                imageClassName={styles.image}
                fallbackClassName={styles.fallback}
              />
            </div>
            <div className={styles.body}>
              <strong>{leaflet.retailerName}</strong>
              <span>{leaflet.title}</span>
              <b>{leaflet.validLabel}</b>
              {pageLabel ? <em className={styles.pageCount}>{pageLabel}</em> : null}
            </div>
          </Link>
        );
      })}
    </section>
  );
}
