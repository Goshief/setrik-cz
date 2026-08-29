import Link from "next/link";
import type { OfferRow } from "@/lib/offerDisplay";
import { buildOfferSlug } from "@/lib/offerSlug";
import { offerCardMapKey } from "@/lib/offerId";
import type { ProductCardData } from "@/components/prehled/types";
import styles from "./HomeCenitoBlocks.module.css";

const categories = [
  ["Ovoce a zelenina", "🥬", "ovoce zelenina"],
  ["Pekárna a cukrárna", "🥐", "pečivo"],
  ["Mléčné a chlazené", "🥛", "mléko"],
  ["Maso a ryby", "🥩", "maso"],
  ["Uzeniny a lahůdky", "🥓", "uzeniny"],
  ["Trvanlivé potraviny", "🍝", "těstoviny"],
  ["Nápoje", "🥤", "nápoje"],
  ["Mražené potraviny", "🧊", "mražené"],
  ["Hotová jídla", "🍲", "hotová jídla"],
  ["Drogerie", "🧴", "drogerie"],
  ["Kosmetika", "🧼", "kosmetika"],
  ["Dítě", "🍼", "dětské"],
  ["Zvířata", "🐾", "zvířata"],
] as const;

function storeName(offer: OfferRow): string {
  return String(
    (offer as unknown as Record<string, unknown>).store_name ??
      (offer as unknown as Record<string, unknown>).store ??
      "Akční nabídka",
  );
}

export function HomeCategoriesBlock() {
  return (
    <section className={styles.section} aria-labelledby="home-categories-heading">
      <div className={styles.sectionHeader}>
        <div>
          <h2 id="home-categories-heading" className={styles.heading}>Procházejte kategorie</h2>
          <p className={styles.lead}>Rychlý vstup do nejčastěji hledaných částí nákupu.</p>
        </div>
      </div>
      <div className={styles.categoryRail}>
        {categories.map(([label, icon, query]) => (
          <Link key={label} href={`/hledani?q=${encodeURIComponent(query)}`} className={styles.categoryCard}>
            <span className={styles.categoryIcon} aria-hidden="true">{icon}</span>
            <span>{label}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

export function HomeLeafletsBlock({ offers }: { offers: OfferRow[] }) {
  const leafletOffers = offers.slice(0, 8);
  return (
    <section className={styles.section} aria-labelledby="home-leaflets-heading">
      <div className={styles.sectionHeader}>
        <div>
          <h2 id="home-leaflets-heading" className={styles.heading}>Akční letáky</h2>
          <p className={styles.lead}>Aktuální akce z obchodů, které má Šetřík právě v nabídce.</p>
        </div>
        <Link href="/akce" className={styles.moreLink}>Všechny akce</Link>
      </div>
      <div className={styles.leafletGrid}>
        {leafletOffers.map((offer, index) => {
          const record = offer as unknown as Record<string, unknown>;
          const image = typeof record.image_url === "string" ? record.image_url : typeof record.image === "string" ? record.image : "";
          const name = String(record.product_name ?? record.name ?? record.extracted_name ?? "Akční nabídka");
          const price = record.price == null ? "" : `${String(record.price).replace(".", ",")} Kč`;
          const href = `/nabidky/${buildOfferSlug(offer)}`;
          return (
            <Link key={`${offerCardMapKey(offer)}-${index}`} href={href} className={styles.leafletCard}>
              <div className={styles.leafletVisual}>
                {image ? <img src={image} alt="" className={styles.leafletImage} loading="lazy" /> : <span className={styles.leafletFallback}>AKCE</span>}
              </div>
              <div className={styles.leafletBody}>
                <strong>{storeName(offer)}</strong>
                <span>{name}</span>
                {price ? <b>{price}</b> : null}
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

export function HomeRecommendedProductsBlock({
  offers,
  productCardsByOfferId,
}: {
  offers: OfferRow[];
  productCardsByOfferId: Record<string, ProductCardData>;
}) {
  const recommended = offers.slice(0, 6);
  return (
    <section className={styles.section} aria-labelledby="home-recommended-heading">
      <div className={styles.sectionHeader}>
        <div>
          <h2 id="home-recommended-heading" className={styles.heading}>Doporučené produkty</h2>
          <p className={styles.lead}>Výběr nabídek, které stojí za rychlou kontrolu.</p>
        </div>
      </div>
      <div className={styles.productGrid}>
        {recommended.map((offer, index) => {
          const record = offer as unknown as Record<string, unknown>;
          const card = productCardsByOfferId[offerCardMapKey(offer)];
          const image = typeof record.image_url === "string" ? record.image_url : typeof record.image === "string" ? record.image : "";
          const name = String(record.product_name ?? record.name ?? record.extracted_name ?? card?.title ?? "Produkt");
          const price = record.price == null ? "" : `${String(record.price).replace(".", ",")} Kč`;
          return (
            <Link key={`${offerCardMapKey(offer)}-recommended-${index}`} href={`/nabidky/${buildOfferSlug(offer)}`} className={styles.productCard}>
              <div className={styles.productVisual}>
                {image ? <img src={image} alt="" className={styles.productImage} loading="lazy" /> : <span className={styles.productFallback}>%</span>}
              </div>
              <strong>{name}</strong>
              <span>{storeName(offer)}</span>
              {price ? <b>{price}</b> : null}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
