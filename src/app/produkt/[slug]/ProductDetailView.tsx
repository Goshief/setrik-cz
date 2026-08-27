import Link from "next/link";
import type { OfferDetailContextCard } from "@/lib/offerDetailContext";
import type { OfferDetailViewModel } from "@/lib/offerDetailViewModel";
import styles from "./page.module.css";

type Props = {
  viewModel: OfferDetailViewModel;
  offers: OfferDetailContextCard[];
  concreteOfferPath: string;
};

function kc(value: number): string {
  return `${new Intl.NumberFormat("cs-CZ", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)} Kč`;
}

function unitPrice(card: OfferDetailContextCard): string {
  if (card.unitPriceKc == null || !card.unitLabel) return "—";
  return `${kc(card.unitPriceKc)} ${card.unitLabel.replace("Kč ", "")}`;
}

export function ProductDetailView({
  viewModel: vm,
  offers,
  concreteOfferPath,
}: Props) {
  const best = offers[0] ?? null;
  return (
    <main className={styles.page} data-testid="canonical-product-page">
      <nav className={styles.breadcrumb} aria-label="Drobečková navigace">
        <Link href="/">Domů</Link><span>›</span>
        <Link href="/slevy">Kategorie</Link><span>›</span>
        <span aria-current="page">{vm.identity.name}</span>
      </nav>

      <header className={styles.hero}>
        <p className={styles.eyebrow}>Chytrý produkt</p>
        <h1>{vm.identity.name}</h1>
        {vm.identity.packaging ? <p className={styles.packaging}>{vm.identity.packaging}</p> : null}
        <div className={styles.meta}>
          {vm.identity.brand ? <span>Značka: <strong>{vm.identity.brand}</strong></span> : null}
          {vm.identity.category ? <span>Kategorie: <strong>{vm.identity.category}</strong></span> : null}
        </div>
        {best ? (
          <p className={styles.best}>
            Nejlepší doložená aktuální cena: <strong>{kc(best.mainPriceKc)}</strong>
            {" "}v obchodě <strong>{best.storeName}</strong>
          </p>
        ) : (
          <p className={styles.empty}>Aktuálně nemáme doloženou aktivní cenu.</p>
        )}
      </header>

      <section className={styles.panel} aria-labelledby="product-prices-title">
        <div className={styles.heading}>
          <div>
            <h2 id="product-prices-title">Ceny stejného produktu</h2>
            <p>Jen shodná produktová identita a srovnatelné balení — bez falešných záměn.</p>
          </div>
          <Link href={concreteOfferPath}>Detail výchozí nabídky</Link>
        </div>

        {offers.length > 0 ? (
          <div className={styles.table} role="table">
            <div className={styles.header} role="row">
              <span role="columnheader">Obchod</span>
              <span role="columnheader">Akční cena</span>
              <span role="columnheader">Běžná / klubová</span>
              <span role="columnheader">Jednotková cena</span>
              <span role="columnheader">Detail</span>
            </div>
            {offers.map((offer, index) => (
              <div className={styles.row} role="row" key={offer.offerId}>
                <span role="cell">
                  <strong>{offer.storeName}</strong>
                  {index === 0 ? <small>Nejvýhodnější doložená nabídka</small> : null}
                </span>
                <span role="cell" className={styles.price}>{kc(offer.mainPriceKc)}</span>
                <span role="cell">
                  {offer.referencePriceKc != null ? <small>Běžně {kc(offer.referencePriceKc)}</small> : null}
                  {offer.loyaltyPriceKc != null ? <small>Klubově {kc(offer.loyaltyPriceKc)}</small> : null}
                  {offer.referencePriceKc == null && offer.loyaltyPriceKc == null ? "—" : null}
                </span>
                <span role="cell">{unitPrice(offer)}</span>
                <span role="cell"><Link href={offer.canonicalPath}>Zobrazit nabídku</Link></span>
              </div>
            ))}
          </div>
        ) : (
          <p className={styles.empty} data-testid="product-prices-empty">
            Pro tento produkt nyní nemáme žádnou bezpečně porovnatelnou aktivní nabídku.
          </p>
        )}
      </section>

      <aside className={styles.notice}>
        Podobné alternativy zde nejsou vydávány za stejný produkt. Pravidla značky a balení
        nastavíte u položky v nákupním seznamu.
      </aside>
    </main>
  );
}
