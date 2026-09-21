import {
  CalendarDays,
  ExternalLink,
  FileText,
  RefreshCw,
  Store,
} from "lucide-react";
import Link from "next/link";
import { OfferCardImageWithFallback } from "@/components/OfferCardImageWithFallback";
import { formatDateCs } from "@/lib/offerDisplay";
import type { OfferDetailViewModel } from "@/lib/offerDetailViewModel";
import { OfferDetailShoppingControls } from "./OfferDetailShoppingControls";
import styles from "./page.module.css";

type Props = {
  viewModel: OfferDetailViewModel;
  expired: boolean;
};

function formatKc(value: number, fixedDecimals = false): string {
  return `${new Intl.NumberFormat("cs-CZ", {
    minimumFractionDigits: fixedDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(value)} Kč`;
}

function validityText(viewModel: OfferDetailViewModel): string | null {
  const from = viewModel.validity.validFrom;
  const to = viewModel.validity.validTo;
  if (from && to) return `Platí ${formatDateCs(from)} – ${formatDateCs(to)}`;
  if (to) return `Platí do ${formatDateCs(to)}`;
  if (from) return `Platí od ${formatDateCs(from)}`;
  return null;
}

function sourceBlockAvailable(viewModel: OfferDetailViewModel): boolean {
  return Boolean(
    viewModel.trust.updatedAt ||
      viewModel.trust.sourceLabel ||
      (viewModel.availability.hasTrustedSourceUrl &&
        viewModel.trust.sourceUrl),
  );
}

function safeExternalHttpsUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export function OfferDetailHero({ viewModel: vm, expired }: Props) {
  const validity = validityText(vm);
  const hasTrust = sourceBlockAvailable(vm);
  const trustedSourceUrl =
    vm.availability.hasTrustedSourceUrl && vm.trust.sourceUrl
      ? safeExternalHttpsUrl(vm.trust.sourceUrl)
      : null;

  return (
    <>
      <nav className={styles.breadcrumb} aria-label="Drobečková navigace">
        <Link href="/">Domů</Link>
        <span aria-hidden="true">›</span>
        <Link href="/hledani">Akce dnes</Link>
        <span aria-hidden="true">›</span>
        <span>{vm.identity.storeName}</span>
        <span aria-hidden="true">›</span>
        <span aria-current="page">
          {vm.identity.name}
          {vm.identity.packaging ? ` ${vm.identity.packaging}` : ""}
        </span>
      </nav>

      <article
        className={styles.hero}
        data-testid="offer-detail-hero"
      >
        <section className={styles.visualColumn} aria-label="Obrázek produktu">
          <div className={styles.imageStage}>
            <OfferCardImageWithFallback
              primary={vm.identity.imageUrl}
              fallback={vm.identity.imageFallbackUrl}
              alt={`${vm.identity.name}${vm.identity.packaging ? ` ${vm.identity.packaging}` : ""}`}
              className={styles.productImage}
              loading="eager"
              illustrativeLabel="Ilustrační foto"
              placeholder={
                <div
                  className={styles.imagePlaceholder}
                  data-testid="offer-detail-image-placeholder"
                >
                  <span aria-hidden="true">□</span>
                  Obrázek produktu není k dispozici
                </div>
              }
            />
          </div>
        </section>

        <section className={styles.offerColumn}>
          <div className={styles.storeLine}>
            <span className={styles.storeIcon} aria-hidden="true">
              <Store size={23} strokeWidth={1.9} />
            </span>
            <span>{vm.identity.storeName}</span>
          </div>

          <h1>{vm.identity.name}</h1>
          {vm.identity.packaging ? (
            <p className={styles.packaging}>{vm.identity.packaging}</p>
          ) : null}

          {validity ? (
            <p className={styles.validity}>
              <CalendarDays aria-hidden="true" size={20} />
              <span>{validity}</span>
              {vm.validity.endsToday ? (
                <strong>Končí dnes</strong>
              ) : null}
            </p>
          ) : null}

          <div className={styles.badges}>
            {expired ? (
              <span className={styles.expiredBadge}>Nabídka skončila</span>
            ) : vm.pricing.promoLabel ? (
              <span className={styles.promoBadge}>
                {vm.pricing.promoLabel}
              </span>
            ) : (
              <span className={styles.activeBadge}>Aktivní nabídka</span>
            )}
          </div>

          <section className={styles.priceBlock} aria-label="Cena nabídky">
            {vm.pricing.mainPriceKc != null ? (
              <p className={styles.mainPrice}>
                {formatKc(vm.pricing.mainPriceKc, true)}
              </p>
            ) : (
              <p className={styles.missingPrice}>Cena není doložena</p>
            )}

            {vm.pricing.referencePriceKc != null ? (
              <p className={styles.referencePrice}>
                Běžně{" "}
                <del>{formatKc(vm.pricing.referencePriceKc, true)}</del>
              </p>
            ) : null}

            {vm.pricing.savingsKc != null ? (
              <p className={styles.savings}>
                Orientační rozdíl {formatKc(vm.pricing.savingsKc)}
                {vm.pricing.savingsPercent != null
                  ? ` (${vm.pricing.savingsPercent} %)`
                  : ""}
              </p>
            ) : null}

            {vm.pricing.unitPriceKc != null && vm.pricing.unitLabel ? (
              <p className={styles.unitPrice}>
                {formatKc(vm.pricing.unitPriceKc, true)}{" "}
                {vm.pricing.unitLabel.replace("Kč ", "")}
              </p>
            ) : null}

            {vm.pricing.loyaltyPriceKc != null ? (
              <div className={styles.loyaltyPrice}>
                <span>Klubová cena – platí za podmínek obchodníka</span>
                <strong>{formatKc(vm.pricing.loyaltyPriceKc, true)}</strong>
              </div>
            ) : null}
          </section>

          {vm.identity.brand || vm.identity.category ? (
            <dl className={styles.identityMeta}>
              {vm.identity.brand ? (
                <div>
                  <dt>Značka</dt>
                  <dd>{vm.identity.brand}</dd>
                </div>
              ) : null}
              {vm.identity.category ? (
                <div>
                  <dt>Kategorie</dt>
                  <dd>{vm.identity.category}</dd>
                </div>
              ) : null}
            </dl>
          ) : null}
        </section>

        <aside className={styles.actionColumn} aria-label="Nákupní akce">
          {hasTrust ? (
            <div className={styles.trustBlock}>
              {vm.trust.updatedAt ? (
                <p>
                  <RefreshCw aria-hidden="true" size={18} />
                  Aktualizováno {formatDateCs(vm.trust.updatedAt)}
                </p>
              ) : null}
              {vm.trust.sourceLabel ? (
                <p>
                  <FileText aria-hidden="true" size={18} />
                  Zdroj: {vm.trust.sourceLabel}
                </p>
              ) : null}
            </div>
          ) : null}

          {!expired ? (
            <OfferDetailShoppingControls
              offer={vm.shopping.offer}
              listKey={vm.shopping.listKey}
            />
          ) : (
            <div className={styles.expiredMessage}>
              Tuto ukončenou nabídku nelze přidat jako aktuální nákup.
            </div>
          )}

          {trustedSourceUrl ? (
            <a
              className={styles.sourceLink}
              href={trustedSourceUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Zobrazit leták
              <ExternalLink aria-hidden="true" size={18} />
            </a>
          ) : null}
        </aside>
      </article>
    </>
  );
}
