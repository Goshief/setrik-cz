import Link from "next/link";
import type { OfferRow } from "@/lib/offerDisplay";
import { buildOfferSlug } from "@/lib/offerSlug";
import { offerCardMapKey } from "@/lib/offerId";
import type { ProductCardData } from "@/components/prehled/types";
import { HomeRecommendedProductsLive } from "./HomeRecommendedProductsLive";
import {
  fetchHomeLeafletPreviews,
  type HomeLeafletPreview,
} from "@/lib/homeLeaflets";
import styles from "./HomeCenitoBlocks.module.css";

const categories = [
  ["Ovoce a zelenina", "produce", "ovoce zelenina"],
  ["Pekárna a cukrárna", "bakery", "pečivo"],
  ["Mléčné a chlazené", "dairy", "mléko"],
  ["Maso a ryby", "meat", "maso"],
  ["Uzeniny a lahůdky", "deli", "uzeniny"],
  ["Trvanlivé potraviny", "pantry", "těstoviny"],
  ["Nápoje", "drinks", "nápoje"],
  ["Mražené potraviny", "frozen", "mražené"],
  ["Hotová jídla", "ready", "hotová jídla"],
  ["Drogerie", "household", "drogerie"],
  ["Kosmetika", "cosmetics", "kosmetika"],
  ["Dítě", "baby", "dětské"],
  ["Zvířata", "pets", "zvířata"],
] as const;

const approvedCategoryImages: Record<string, string> = {
  produce: "/category-images/produce.webp",
  bakery: "/category-images/bakery.webp",
  dairy: "/category-images/dairy.webp",
  meat: "/category-images/meat-fish.webp",
  deli: "/category-images/deli.webp",
  pantry: "/category-images/pantry.webp",
  drinks: "/category-images/drinks.svg",
  frozen: "/category-images/frozen.svg",
  ready: "/category-images/ready.svg",
  household: "/category-images/household.svg",
  cosmetics: "/category-images/cosmetics.svg",
  baby: "/category-images/baby.svg",
  pets: "/category-images/pets.svg",
};

const fallbackLeafletStores = [
  ["Lidl", "lidl"],
  ["Kaufland", "kaufland"],
  ["Billa", "billa"],
  ["Albert", "albert"],
] as const;

function storeName(offer: OfferRow): string {
  return String(
    (offer as unknown as Record<string, unknown>).store_name ??
      (offer as unknown as Record<string, unknown>).store ??
      offer.store_id ??
      "Akční nabídka",
  );
}

function formatLeafletDate(value: string | null): string {
  if (!value) return "";
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return value;
  return `${Number(match[3])}. ${Number(match[2])}. ${match[1]}`;
}

function leafletValidity(preview: HomeLeafletPreview): string {
  if (preview.validFrom && preview.validTo) {
    return `${formatLeafletDate(preview.validFrom)} – ${formatLeafletDate(preview.validTo)}`;
  }
  if (preview.validFrom) return `Od ${formatLeafletDate(preview.validFrom)}`;
  if (preview.validTo) return `Do ${formatLeafletDate(preview.validTo)}`;
  return "Aktuální leták";
}

function LeafletPreviewCard({ preview }: { preview: HomeLeafletPreview }) {
  const content = (
    <>
      <div className={styles.leafletVisual}>
        <img
          src={preview.coverUrl}
          alt={`Náhled letáku ${preview.storeName}`}
          className={styles.leafletImage}
          loading="lazy"
        />
      </div>
      <div className={styles.leafletBody}>
        <strong>{preview.storeName}</strong>
        <span>{preview.title}</span>
        <b>{leafletValidity(preview)}</b>
      </div>
    </>
  );

  if (preview.href.startsWith("/")) {
    return (
      <Link href={preview.href} className={styles.leafletCard}>
        {content}
      </Link>
    );
  }

  return (
    <a
      href={preview.href}
      className={styles.leafletCard}
      target="_blank"
      rel="noreferrer"
    >
      {content}
    </a>
  );
}

export function HomeCategoriesBlock({ embedded = false }: { embedded?: boolean }) {
  if (!embedded) return null;

  return (
    <section className={`${styles.section} ${styles.categoryEmbedded}`} aria-labelledby="home-categories-heading">
      <div className={styles.sectionHeader}>
        <div>
          <h2 id="home-categories-heading" className={styles.heading}>Procházejte kategorie</h2>
          <p className={styles.lead}>Vyberte si část nákupu a rovnou zobrazte odpovídající nabídky.</p>
        </div>
      </div>
      <div className={styles.categoryRail}>
        {categories.map(([label, thumb, query]) => {
          const approvedImage = approvedCategoryImages[thumb];
          return (
            <Link key={label} href={`/hledani?q=${encodeURIComponent(query)}`} className={styles.categoryCard}>
              <span className={styles.categoryVisual} aria-hidden="true">
                {approvedImage ? (
                  <img src={approvedImage} alt="" className={styles.categoryThumb} loading="lazy" />
                ) : (
                  <svg className={styles.categoryThumb} viewBox="0 0 120 88" focusable="false">
                    <use href={`/category-thumbnails.svg#${thumb}`} />
                  </svg>
                )}
              </span>
              <span className={styles.categoryLabel}>{label}</span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

export async function HomeLeafletsBlock({ offers }: { offers: OfferRow[] }) {
  void offers;
  const leafletPreviews = await fetchHomeLeafletPreviews();
  const showFallback = leafletPreviews.length === 0;

  return (
    <section className={styles.section} aria-labelledby="home-leaflets-heading">
      <div className={styles.sectionHeader}>
        <div>
          <h2 id="home-leaflets-heading" className={styles.heading}>Akční letáky</h2>
          <p className={styles.lead}>Aktuální akce z obchodů, které má Šetřík právě v nabídce.</p>
        </div>
        <Link href="/akce" className={styles.moreLink}>Všechny akce</Link>
      </div>
      <div className={styles.leafletGrid} data-home-leaflets-state={showFallback ? "fallback" : "live"}>
        {showFallback ? fallbackLeafletStores.map(([name, slug]) => (
          <Link key={`leaflet-store-${slug}`} href={`/obchody/${slug}`} className={styles.leafletCard}>
            <div className={styles.leafletVisual}>
              <span className={styles.leafletFallback}>{name}</span>
            </div>
            <div className={styles.leafletBody}>
              <strong>{name}</strong>
              <span>Akční nabídky obchodu</span>
              <b>Zobrazit akce</b>
            </div>
          </Link>
        )) : leafletPreviews.map((preview) => (
          <LeafletPreviewCard key={`leaflet-${preview.id}`} preview={preview} />
        ))}
      </div>
    </section>
  );
}

export function HomeRecommendedProductsBlock({
  offers,
}: {
  offers: OfferRow[];
  productCardsByOfferId: Record<string, ProductCardData>;
}) {
  return (
    <section className={styles.section} aria-labelledby="home-recommended-heading">
      <div className={styles.sectionHeader}>
        <div>
          <h2 id="home-recommended-heading" className={styles.heading}>Doporučené produkty</h2>
          <p className={styles.lead}>Výběr aktuálních produktů přímo z databáze nabídek.</p>
        </div>
      </div>
      <HomeRecommendedProductsLive initialOffers={offers.slice(0, 6)} />
    </section>
  );
}
