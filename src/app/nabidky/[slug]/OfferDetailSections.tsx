import { BeansTaskMarker } from "@/components/BeansTaskMarker";
import {
  BadgeInfo,
  PackageSearch,
  Tag,
} from "lucide-react";
import Link from "next/link";
import { OfferShoppingActions } from "@/components/shopping/OfferShoppingActions";
import type { OfferRow } from "@/lib/offerDisplay";
import { formatDateCs } from "@/lib/offerDisplay";
import type {
  OfferDetailContext,
  OfferDetailContextCard,
} from "@/lib/offerDetailContext";
import type { OfferDetailViewModel } from "@/lib/offerDetailViewModel";
import { buildProductSlug, productDetailPath } from "@/lib/offerSlug";
import styles from "./page.module.css";

type Props = {
  viewModel: OfferDetailViewModel;
  context: OfferDetailContext;
  shoppingOffers?: OfferRow[];
};

function formatKc(value: number, fixedDecimals = false): string {
  return `${new Intl.NumberFormat("cs-CZ", {
    minimumFractionDigits: fixedDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(value)} Kč`;
}

function formatUnitPrice(card: OfferDetailContextCard): string | null {
  if (card.unitPriceKc == null || !card.unitLabel) return null;
  return `${formatKc(card.unitPriceKc, true)} ${card.unitLabel.replace("Kč ", "")}`;
}

export function OfferDetailSections({ viewModel: vm, context, shoppingOffers = [] }: Props) {
  const offersById = new Map(shoppingOffers.map((offer) => [String(offer.id), offer]));
  const hasPriceEvidence =
    vm.pricing.mainPriceKc != null &&
    vm.pricing.referencePriceKc != null &&
    vm.pricing.savingsKc != null;

  return (
    <div className={styles.detailSections}>
      <div className={styles.informationGrid}>
        <section
          className={`${styles.infoPanel} ${styles.priceOverview}`}
          aria-labelledby="price-overview-title"
          data-testid="offer-price-overview"
        >
          <div className={styles.panelHeading}>
            <Tag aria-hidden="true" size={21} />
            <h2 id="price-overview-title">Přehled ceny</h2>
          </div>
          <p className={styles.panelLead}>
            Doložené cenové údaje této konkrétní nabídky.
          </p>
          <dl className={styles.priceFacts}>
            {vm.pricing.mainPriceKc != null ? (
              <div>
                <dt>Akční cena</dt>
                <dd className={styles.redValue}>
                  {formatKc(vm.pricing.mainPriceKc, true)}
                </dd>
              </div>
            ) : null}
            {vm.pricing.referencePriceKc != null ? (
              <div>
                <dt>Běžná cena</dt>
                <dd>{formatKc(vm.pricing.referencePriceKc, true)}</dd>
              </div>
            ) : null}
            {vm.pricing.loyaltyPriceKc != null ? (
              <div>
                <dt>Klubová cena</dt>
                <dd className={styles.blueValue}>
                  {formatKc(vm.pricing.loyaltyPriceKc, true)}
                </dd>
              </div>
            ) : null}
            {vm.pricing.unitPriceKc != null && vm.pricing.unitLabel ? (
              <div>
                <dt>Jednotková cena</dt>
                <dd>
                  {formatKc(vm.pricing.unitPriceKc, true)}{" "}
                  {vm.pricing.unitLabel.replace("Kč ", "")}
                </dd>
              </div>
            ) : null}
          </dl>
          {vm.pricing.savingsKc != null ? (
            <p className={styles.priceSaving}>
              Ušetříte {formatKc(vm.pricing.savingsKc)}
              {vm.pricing.savingsPercent != null
                ? ` (${vm.pricing.savingsPercent} %)`
                : ""}
            </p>
          ) : null}
        </section>

        <section
          className={`${styles.infoPanel} ${styles.comparisonPanel}`}
          aria-labelledby="comparison-title"
          data-testid="offer-comparable-offers"
        >
          <div className={styles.panelHeading}>
            <PackageSearch aria-hidden="true" size={21} />
            <h2 id="comparison-title">Porovnání stejného produktu</h2>
            {context.comparableOffers.length > 0 && <BeansTaskMarker task="compare" />}
          </div>
          <p className={styles.panelLead}>
            Aktuální ceny stejného produktu a srovnatelného balení v jednotlivých
            obchodech.
          </p>
          <p className={styles.panelLead}>
            <Link
              href={productDetailPath(buildProductSlug(vm.shopping.offer))}
              data-testid="canonical-product-link"
            >
              Otevřít samostatné porovnání produktu
            </Link>
          </p>
          {context.comparableOffers.length > 0 ? (
            <div className={styles.comparisonTable} role="table">
              <div
                className={`${styles.comparisonRow} ${styles.comparisonHeader}`}
                role="row"
              >
                <span role="columnheader">Obchod a výrobek</span>
                <span role="columnheader">Cena</span>
                <span role="columnheader">Za jednotku</span>
                <span role="columnheader">Platnost a detail</span>
              </div>
              {context.comparableOffers.map((card) => {
                const shoppingOffer = offersById.get(card.offerId);
                return (
                <div
                  className={styles.comparisonRow}
                  role="row"
                  key={card.offerId}
                >
                  <span className={styles.comparisonIdentity} role="cell">
                    <strong>{card.storeName}</strong>
                    <small>
                      {card.name}
                      {card.packaging ? ` · ${card.packaging}` : ""}
                    </small>
                    {card.promoLabel ? <small>{card.promoLabel}</small> : null}
                  </span>
                  <span className={styles.comparisonPrice} role="cell">
                    <strong>{formatKc(card.mainPriceKc, true)}</strong>
                    {card.referencePriceKc != null ? (
                      <small>Běžně {formatKc(card.referencePriceKc, true)}</small>
                    ) : null}
                    {card.savingsKc != null ? (
                      <small>
                        Úspora {formatKc(card.savingsKc, true)}
                        {card.savingsPercent != null
                          ? ` (${card.savingsPercent} %)`
                          : ""}
                      </small>
                    ) : null}
                    {card.loyaltyPriceKc != null ? (
                      <small>Klubová cena {formatKc(card.loyaltyPriceKc, true)}</small>
                    ) : null}
                  </span>
                  <span role="cell">{formatUnitPrice(card) ?? "—"}</span>
                  <div className={styles.comparisonAction} role="cell">
                    {card.validFrom || card.validTo ? (
                      <small>
                        {card.validFrom ? `Od ${formatDateCs(card.validFrom)}` : ""}
                        {card.validFrom && card.validTo ? " · " : ""}
                        {card.validTo ? `do ${formatDateCs(card.validTo)}` : ""}
                      </small>
                    ) : null}
                    <div className={styles.comparisonButtons}>
                      <Link href={card.canonicalPath}>Zobrazit</Link>
                      {shoppingOffer ? (
                        <OfferShoppingActions offer={shoppingOffer} labelAdd="Přidat" labelInList="V seznamu" />
                      ) : null}
                    </div>
                  </div>
                </div>
                );
              })}
            </div>
          ) : (
            <p className={styles.comparisonEmpty} data-testid="offer-comparison-empty">
              Pro tuto nabídku nyní nemáme jinou aktivní nabídku stejného
              produktu ve srovnatelném balení.
            </p>
          )}
          {context.comparableOffers.length > 0 ? (
            <aside
              className={styles.comparisonPremiumTeaser}
              data-testid="offer-plan-link"
              aria-label="Plán nákupu"
            >
              <p>
                Porovnej doložené možnosti pro položky ve svém nákupním seznamu.
              </p>
              <Link href="/plan-nakupu">Otevřít plán nákupu</Link>
            </aside>
          ) : null}
        </section>

        <section
          className={`${styles.infoPanel} ${styles.detailsPanel}`}
          aria-labelledby="offer-facts-title"
          data-testid="offer-detail-facts"
        >
          <div className={styles.panelHeading}>
            <BadgeInfo aria-hidden="true" size={21} />
            <h2 id="offer-facts-title">Podrobnosti nabídky</h2>
          </div>
          <dl className={styles.offerFacts}>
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
            {vm.identity.packaging ? (
              <div>
                <dt>Balení</dt>
                <dd>{vm.identity.packaging}</dd>
              </div>
            ) : null}
            {vm.pricing.promoLabel ? (
              <div>
                <dt>Typ akce</dt>
                <dd>{vm.pricing.promoLabel}</dd>
              </div>
            ) : null}
            {vm.validity.validFrom ? (
              <div>
                <dt>Platí od</dt>
                <dd>{formatDateCs(vm.validity.validFrom)}</dd>
              </div>
            ) : null}
            {vm.validity.validTo ? (
              <div>
                <dt>Platí do</dt>
                <dd>{formatDateCs(vm.validity.validTo)}</dd>
              </div>
            ) : null}
            <div>
              <dt>Obchod</dt>
              <dd>{vm.identity.storeName}</dd>
            </div>
          </dl>
        </section>
      </div>

      {hasPriceEvidence ? (
        <section
          className={styles.savingsExplanation}
          aria-labelledby="saving-explanation-title"
          data-testid="offer-savings-explanation"
        >
          <span className={styles.explanationIcon} aria-hidden="true">
            <Tag size={28} />
          </span>
          <div>
            <h2 id="saving-explanation-title">Jak je úspora vypočtena</h2>
            <p>
              Akční cena {formatKc(vm.pricing.mainPriceKc!, true)} je o{" "}
              {formatKc(vm.pricing.savingsKc!)} nižší než doložená běžná cena{" "}
              {formatKc(vm.pricing.referencePriceKc!, true)}
              {vm.pricing.savingsPercent != null
                ? `, tedy o ${vm.pricing.savingsPercent} %.`
                : "."}
            </p>
          </div>
        </section>
      ) : null}

    </div>
  );
}
