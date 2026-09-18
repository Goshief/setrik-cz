"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useShoppingList } from "@/hooks/useShoppingList";
import {
  entryIsBuyNow,
  getOffersForShoppingEntry,
  groupLabelCategory,
  groupLabelStore,
} from "@/lib/shoppingListResolveOffers";
import {
  bestOfferForShoppingEntry,
  computeCartScenarios,
  shelfListPriceKc,
} from "@/lib/shoppingListScenarios";
import {
  loadCheckedListKeys,
  saveCheckedListKeys,
} from "@/lib/shoppingListCheckedStorage";
import {
  parseShoppingQuantityInput,
  shoppingListEntryMatchPolicy,
  type ShoppingListEntry,
} from "@/lib/shoppingListTypes";
import type {
  OfferMatchMode,
  OfferMatchPolicy,
} from "@/lib/offerMatchPolicy";
import type { OfferRow } from "@/lib/offerDisplay";
import { mapOfferRowToProductCard } from "@/lib/mapOfferToProductCard";
import type { ProductCardData } from "@/components/prehled/types";
import { OfferCardImageWithFallback } from "@/components/OfferCardImageWithFallback";
import {
  formatOfferNameWithPackaging,
  getOfferPackagingPresentation,
} from "@/lib/offerPackaging";
import { bestPayableOfferKc } from "@/lib/shoppingListOfferBestPrice";
import { NABIDKOVA_KOSIK_PAGE as K } from "../homeCopy";
import styles from "./ShoppingListClient.module.css";
import { NabidkovaKartaPageGoal } from "./NabidkovaKartaPageGoal";
import { CartPageRedBar } from "./CartPageRedBar";
import {
  encodeSharedShoppingList,
  shoppingListCsv,
} from "@/lib/shoppingListExchange";
import { todayYmdInPrague } from "@/lib/pragueDate";
import { formatDateCs } from "@/lib/offerDisplay";
import { getApprovedLogoPath } from "@/lib/retailerBranding";
import { useShoppingListOffers } from "@/hooks/useShoppingListOffers";

type Props = {
  offers: OfferRow[];
  sharedEntries?: ShoppingListEntry[];
};

function formatKc(n: number): string {
  return (
    new Intl.NumberFormat("cs-CZ", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(Math.round(n)) + " Kč"
  );
}

function formatKcDetailed(n: number): string {
  return (
    new Intl.NumberFormat("cs-CZ", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(Math.round(n * 100) / 100) + " Kč"
  );
}

type ViewMode = "categories" | "stores";

export function sumEntryQuantity(entries: ShoppingListEntry[]): number {
  return entries.reduce((sum, entry) => sum + entry.quantity, 0);
}

export function ShoppingListClient({
  offers: initialOffers,
  sharedEntries = [],
}: Props) {
  const offers = useShoppingListOffers(initialOffers);
  const {
    entries,
    addManualEntry,
    renameManualEntry,
    removeEntry,
    restoreEntry,
    importEntries,
    incrementQuantity,
    decrementQuantity,
    setQuantity,
    setMatchPolicy,
  } = useShoppingList();
  const [viewMode, setViewMode] = useState<ViewMode>("categories");
  const [buyOnly, setBuyOnly] = useState(false);
  const [checked, setChecked] = useState<Set<string>>(loadCheckedListKeys);
  const [manualName, setManualName] = useState("");
  const [manualCategory, setManualCategory] = useState("");
  const [manualError, setManualError] = useState("");
  const [lastRemoved, setLastRemoved] = useState<ShoppingListEntry | null>(null);
  const [shareStatus, setShareStatus] = useState("");
  const importedShare = useRef(false);

  useEffect(() => {
    if (importedShare.current || sharedEntries.length === 0) return;
    importedShare.current = true;
    importEntries(sharedEntries);
  }, [importEntries, sharedEntries]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setChecked((prev) => {
        const valid = new Set(entries.map((e) => e.listKey));
        const next = new Set([...prev].filter((k) => valid.has(k)));
        if (next.size === prev.size && [...prev].every((k) => next.has(k))) {
          return prev;
        }
        saveCheckedListKeys(next);
        return next;
      });
    }, 0);
    return () => clearTimeout(timer);
  }, [entries]);

  const toggleChecked = useCallback((listKey: string) => {
    setChecked((prev) => {
      const n = new Set(prev);
      if (n.has(listKey)) n.delete(listKey);
      else n.add(listKey);
      saveCheckedListKeys(n);
      return n;
    });
  }, []);

  const uncheckedEntries = useMemo(
    () => entries.filter((e) => !checked.has(e.listKey)),
    [entries, checked],
  );

  const visibleEntries = useMemo(() => {
    if (!buyOnly) return uncheckedEntries;
    return uncheckedEntries.filter((e) => entryIsBuyNow(e, offers));
  }, [uncheckedEntries, buyOnly, offers]);

  const checkedEntries = useMemo(
    () => entries.filter((e) => checked.has(e.listKey)),
    [entries, checked],
  );

  const cartScenarios = useMemo(
    () => computeCartScenarios(uncheckedEntries, offers),
    [uncheckedEntries, offers],
  );

  const kpiKind = useMemo(
    () => aggregateKpiKind(uncheckedEntries, offers),
    [uncheckedEntries, offers],
  );

  const groupsCategory = useMemo(() => {
    const map = new Map<string, typeof entries>();
    for (const e of visibleEntries) {
      const k = groupLabelCategory(e, offers);
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(e);
    }
    return [...map.entries()].sort((a, b) =>
      a[0].localeCompare(b[0], "cs"),
    );
  }, [visibleEntries, offers]);

  const groupsStore = useMemo(() => {
    const map = new Map<string, typeof entries>();
    for (const e of visibleEntries) {
      const k = groupLabelStore(e, offers);
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(e);
    }
    return [...map.entries()].sort((a, b) =>
      a[0].localeCompare(b[0], "cs"),
    );
  }, [visibleEntries, offers]);

  const copyRichList = useCallback(() => {
    const lines = visibleEntries.map((e) => {
      const best = bestOfferForShoppingEntry(e, offers);
      const title = best ? formatOfferNameWithPackaging(best) : e.label;
      const pay = best ? bestPayableOfferKc(best) : null;
      if (pay == null) return `${e.quantity}× ${title}`;
      if (e.quantity === 1) {
        return `1× ${title} — ${formatKcDetailed(pay)}`;
      }
      return `${e.quantity}× ${title} — ${formatKcDetailed(pay)}/ks — ${formatKcDetailed(pay * e.quantity)}`;
    });
    void navigator.clipboard.writeText(lines.join("\n"));
  }, [visibleEntries, offers]);

  const submitManual = useCallback(
    (event: React.FormEvent) => {
      event.preventDefault();
      if (!addManualEntry(manualName, manualCategory)) {
        setManualError("Zadejte název položky.");
        return;
      }
      setManualName("");
      setManualCategory("");
      setManualError("");
    },
    [addManualEntry, manualCategory, manualName],
  );

  const removeWithUndo = useCallback(
    (entry: ShoppingListEntry) => {
      setLastRemoved(entry);
      removeEntry(entry.listKey);
    },
    [removeEntry],
  );

  const exportCsv = useCallback(() => {
    const csv = shoppingListCsv(entries, offers, todayYmdInPrague());
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "setrik-nakupni-seznam.csv";
    link.click();
    URL.revokeObjectURL(url);
  }, [entries, offers]);

  const shareList = useCallback(async () => {
    const payload = encodeSharedShoppingList(entries);
    const url = `${window.location.origin}/muj-nakupni-seznam?share=${encodeURIComponent(payload)}`;
    await navigator.clipboard.writeText(url);
    setShareStatus("Odkaz zkopírován");
  }, [entries]);

  const showBuyOnlyEmpty =
    buyOnly && uncheckedEntries.length > 0 && visibleEntries.length === 0;

  const nActive = uncheckedEntries.length;
  const kpiStatusLine =
    nActive === 0
      ? K.kpiStatusMix
      : kpiKind === "wait"
        ? K.kpiStatusWait
        : kpiKind === "buy"
          ? K.kpiStatusBuy
          : K.kpiStatusMix;

  const esterkaQuote =
    kpiKind === "wait"
      ? K.esterkaQuoteWait
      : kpiKind === "buy"
        ? K.esterkaQuoteBuy
        : K.esterkaQuoteMix;

  const scenarioItemsLine = K.scenarioItemsLine(nActive);

  const scenarioCLabel =
    cartScenarios.splitStoreLabels.length >= 2
      ? cartScenarios.splitStoreLabels.join(" + ")
      : K.scenarioCStoresFallback;

  const matchedCount = uncheckedEntries.filter(
    (entry) => bestOfferForShoppingEntry(entry, offers) != null,
  ).length;
  const coverage = nActive > 0 ? Math.round((matchedCount / nActive) * 100) : 0;
  const totalQuantity = sumEntryQuantity(uncheckedEntries);
  const topStore = groupsStore
    .map(([label, items]) => ({ label, quantity: sumEntryQuantity(items) }))
    .sort((a, b) => b.quantity - a.quantity || a.label.localeCompare(b.label, "cs"))[0];

  return (
    <div className={styles.page}>
      <CartPageRedBar />

      <div className={styles.layoutShell}>
        <main className={`${styles.layoutPanel} ${styles.mainColumn}`}>

      <p className={styles.shortIntro}>
        Plán nákupu z <Link href="/">domů</Link> a{" "}
        <Link href="/hledani">přehledu</Link>. Po přihlášení se synchronizuje.
        U každé konkrétní položky můžete nastavit bezpečná pravidla alternativ.
      </p>

      <section className={styles.summaryCards} aria-labelledby="cart-kpi-title">
        <h2 id="cart-kpi-title" className={styles.visuallyHidden}>
          Souhrn košíku
        </h2>
        <article className={`${styles.summaryCard} ${styles.summaryBlue}`}>
          <p>Položky v seznamu</p>
          <strong aria-live="polite">{totalQuantity}</strong>
          <span>{nActive > 0 ? `${nActive} různých nabídek` : "Seznam je zatím prázdný"}</span>
        </article>
        <article className={`${styles.summaryCard} ${styles.summaryGreen}`}>
          <p>Pokrytí seznamu</p>
          <strong>{nActive > 0 ? `${coverage} %` : "—"}</strong>
          <span>{matchedCount} nalezeno v aktuálních letácích</span>
        </article>
        <article className={`${styles.summaryCard} ${styles.summaryOrange}`}>
          <p>Doložený rozdíl</p>
          <strong>{cartScenarios.scenarioSavings > 0 ? formatKc(cartScenarios.scenarioSavings) : "—"}</strong>
          <span>{kpiStatusLine}</span>
        </article>
        <article className={`${styles.summaryCard} ${styles.summaryPurple}`}>
          <p>Nejvíc kusů v obchodě</p>
          <strong>{topStore?.label ?? "—"}</strong>
          <span>{topStore ? `${topStore.quantity} ks` : "Po přidání položek"}</span>
        </article>
      </section>

      {nActive > 0 ? (
        <section
          className={styles.scenarioV4Section}
          aria-labelledby="cart-scenarios-title"
        >
          <h2 id="cart-scenarios-title" className={styles.scenarioV4Title}>
            {K.scenariosTitle}
          </h2>
          <div className={styles.scenarioV4Grid}>
            <article className={styles.scenarioV4Card}>
              <p className={styles.scenarioV4Tag}>{K.scenarioATag}</p>
              <h3 className={styles.scenarioV4Name}>{K.scenarioATitle}</h3>
              <p className={styles.scenarioV4Meta}>{scenarioItemsLine}</p>
              <p className={styles.scenarioV4Total}>
                {formatKc(cartScenarios.todayListTotal)}
              </p>
              <p className={styles.scenarioV4Status}>{K.scenarioAStatus}</p>
            </article>
            <article
              className={`${styles.scenarioV4Card} ${styles.scenarioV4CardFeatured}`}
            >
              <p className={styles.scenarioV4Tag}>{K.scenarioBTag}</p>
              <h3 className={styles.scenarioV4Name}>{K.scenarioBTitle}</h3>
              <p className={styles.scenarioV4Meta}>{scenarioItemsLine}</p>
              <p className={styles.scenarioV4Total}>
                {formatKc(cartScenarios.bestPayTotal)}
              </p>
              {cartScenarios.scenarioSavings > 0 ? (
                <p className={styles.scenarioV4Highlight}>
                  {K.scenarioBHighlight(formatKc(cartScenarios.scenarioSavings))}
                </p>
              ) : null}
              <p className={styles.scenarioV4Status}>{K.scenarioBStatus}</p>
            </article>
            <article className={styles.scenarioV4Card}>
              <p className={styles.scenarioV4Tag}>{K.scenarioCTag}</p>
              <h3 className={styles.scenarioV4Name}>{K.scenarioCTitle}</h3>
              <p className={styles.scenarioV4Meta}>
                {cartScenarios.splitTotal != null
                  ? scenarioCLabel
                  : K.scenarioSplitUnavailable}
              </p>
              <p className={styles.scenarioV4Total}>
                {cartScenarios.splitTotal != null
                  ? formatKc(cartScenarios.splitTotal)
                  : "—"}
              </p>
              <p className={styles.scenarioV4Status}>{K.scenarioCStatus}</p>
            </article>
          </div>
        </section>
      ) : null}

      {nActive > 0 ? (
        <section className={styles.cartEsterkaReco} aria-labelledby="cart-esterka-reco">
          <h2 id="cart-esterka-reco" className={styles.cartEsterkaRecoTitle}>
            {K.esterkaLead}
          </h2>
          <p className={styles.cartEsterkaRecoQuote}>{esterkaQuote}</p>
          <Link href="/zrnka" className={styles.cartEsterkaRecoCta}>
            {K.esterkaCta}
          </Link>
          <p className={styles.cartEsterkaRecoMicro}>{K.esterkaMicro}</p>
        </section>
      ) : null}

        </main>

        <aside
          className={`${styles.layoutPanel} ${styles.shoppingColumn}`}
          aria-label="Nákupní seznam"
        >
          <header className={styles.shoppingHeader}>
            <div>
              <p className={styles.shoppingEyebrow}>Můj nákup</p>
              <h1 className={styles.shoppingTitle}>Nákupní seznam</h1>
              <p className={styles.shoppingLead}>
                Přehledně na jednom místě: konkrétní produkt, obchod, platnost akce,
                běžná i akční cena, úspora a množství.
              </p>
            </div>
            <div className={styles.shoppingHeaderActions}>
              <Link href="/hledani" className={styles.shoppingHeaderLink}>+ Přidat z nabídek</Link>
              <Link href="/poloha" className={styles.shoppingHeaderLinkSecondary}>Upravit polohu</Link>
            </div>
          </header>

      <form className={styles.manualForm} onSubmit={submitManual} noValidate>
        <label>
          <span>Vlastní položka</span>
          <input
            value={manualName}
            onChange={(event) => setManualName(event.target.value)}
            placeholder="Například Mléko"
            aria-invalid={manualError ? true : undefined}
          />
        </label>
        <label>
          <span>Kategorie (volitelné)</span>
          <input
            value={manualCategory}
            onChange={(event) => setManualCategory(event.target.value)}
            placeholder="Například Mléčné"
          />
        </label>
        <button type="submit" className={styles.addBtn}>
          Přidat položku
        </button>
        {manualError ? (
          <p className={styles.formError} role="alert">
            {manualError}
          </p>
        ) : null}
      </form>

      {entries.length > 0 ? (
        <div className={styles.controls}>
          <div className={styles.toggleRow}>
            <button
              type="button"
              className={
                buyOnly ? `${styles.pill} ${styles.pillOn}` : styles.pill
              }
              onClick={() => setBuyOnly((v) => !v)}
              aria-pressed={buyOnly}
            >
              Jen „dává smysl řešit“
            </button>
            <div className={styles.segment} role="group" aria-label="Způsob seskupení">
              <button
                type="button"
                className={
                  viewMode === "categories"
                    ? `${styles.segBtn} ${styles.segBtnActive}`
                    : styles.segBtn
                }
                onClick={() => setViewMode("categories")}
                aria-pressed={viewMode === "categories"}
              >
                Kategorie
              </button>
              <button
                type="button"
                className={
                  viewMode === "stores"
                    ? `${styles.segBtn} ${styles.segBtnActive}`
                    : styles.segBtn
                }
                onClick={() => setViewMode("stores")}
                aria-pressed={viewMode === "stores"}
              >
                Obchod
              </button>
            </div>
          </div>
          <button type="button" className={styles.copyBtn} onClick={copyRichList}>
            Kopírovat seznam
          </button>
          <button type="button" className={styles.copyBtn} onClick={exportCsv}>
            Export CSV
          </button>
          <button type="button" className={styles.copyBtn} onClick={shareList}>
            Sdílet
          </button>
          {shareStatus ? <span role="status">{shareStatus}</span> : null}
        </div>
      ) : null}

      {lastRemoved ? (
        <div className={styles.undoBar} role="status">
          Položka „{lastRemoved.label}“ byla odstraněna.
          <button
            type="button"
            onClick={() => {
              restoreEntry(lastRemoved);
              setLastRemoved(null);
            }}
          >
            Vrátit zpět
          </button>
        </div>
      ) : null}

      {buyOnly && entries.length > 0 ? (
        <p className={styles.modeHint}>
          Zobrazuji jen položky ve stavu „dává smysl řešit“ podle databáze.
        </p>
      ) : null}

      {entries.length === 0 ? (
        <p className={styles.empty}>
          Zatím tu nejsou žádné nabídky — přidej je z{" "}
          <Link href="/">domů</Link> nebo z{" "}
          <Link href="/hledani">přehledu</Link>.
        </p>
      ) : showBuyOnlyEmpty ? (
        <div className={styles.emptyState}>
          <p className={styles.emptyTitle}>Žádná položka v tomto stavu</p>
          <p className={styles.emptySub}>
            V aktuálních letácích nemá žádná položka stav „dává smysl řešit“ —
            zkus vypnout filtr.
          </p>
          <button
            type="button"
            className={styles.addBtn}
            onClick={() => setBuyOnly(false)}
          >
            Zobrazit vše
          </button>
        </div>
      ) : visibleEntries.length === 0 && checkedEntries.length === entries.length ? (
        <p className={styles.empty}>Všechny položky jsou hotové — níže je sekce Dokončeno.</p>
      ) : (
        <>
          <h2 className={styles.itemsSectionTitle}>{K.itemsSectionTitle}</h2>
          {viewMode === "categories" ? (
            <div className={styles.groups}>
              {groupsCategory.map(([title, items]) => (
                <details key={title} className={styles.group} open>
                  <summary className={styles.groupSummary}>
                    <span className={styles.groupTitle}>{title}</span>
                    <span className={styles.groupCount}>{sumEntryQuantity(items)} ks</span>
                  </summary>
                  <ul className={styles.groupList}>
                    {items.map((e) => (
                      <ListEntryRow
                        key={`${e.listKey}:${e.quantity}`}
                        entry={e}
                        offers={offers}
                        onToggle={() => toggleChecked(e.listKey)}
                        onRemove={() => removeWithUndo(e)}
                        onIncrement={() => incrementQuantity(e.listKey)}
                        onDecrement={() => decrementQuantity(e.listKey)}
                        onSetQuantity={(quantity) =>
                          setQuantity(e.listKey, quantity)
                        }
                        onRename={(label) =>
                          renameManualEntry(e.listKey, label)
                        }
                        onMatchPolicyChange={(policy) =>
                          setMatchPolicy(e.listKey, policy)
                        }
                      />
                    ))}
                  </ul>
                </details>
              ))}
            </div>
          ) : (
            <div className={styles.groups}>
              {groupsStore.map(([title, items]) => (
                <details key={title} className={styles.group} open>
                  <summary className={styles.groupSummary}>
                    <span className={styles.groupTitle}>{title}</span>
                    <span className={styles.groupCount}>{sumEntryQuantity(items)} ks</span>
                  </summary>
                  <ul className={styles.groupList}>
                    {items.map((e) => (
                      <ListEntryRow
                        key={`${e.listKey}:${e.quantity}`}
                        entry={e}
                        offers={offers}
                        onToggle={() => toggleChecked(e.listKey)}
                        onRemove={() => removeWithUndo(e)}
                        onIncrement={() => incrementQuantity(e.listKey)}
                        onDecrement={() => decrementQuantity(e.listKey)}
                        onSetQuantity={(quantity) =>
                          setQuantity(e.listKey, quantity)
                        }
                        onRename={(label) =>
                          renameManualEntry(e.listKey, label)
                        }
                        onMatchPolicyChange={(policy) =>
                          setMatchPolicy(e.listKey, policy)
                        }
                      />
                    ))}
                  </ul>
                </details>
              ))}
            </div>
          )}
        </>
      )}

      {visibleEntries.length > 0 ? (
        <div className={styles.cartMainCtaRow}>
          <button type="button" className={styles.cartBtnGreen} onClick={copyRichList}>
            {K.ctaCopyAll}
          </button>
          <Link href="/zrnka" className={styles.cartBtnGhostLink}>
            {K.ctaWatchEsterka}
          </Link>
        </div>
      ) : null}

      <section className={styles.bigPremium} aria-labelledby="cart-big-premium">
        <h2 id="cart-big-premium" className={styles.bigPremiumTitle}>
          {K.premiumTitle}
        </h2>
        <ul className={styles.bigPremiumList}>
          {K.premiumBullets.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
        <Link href="/zrnka" className={styles.bigPremiumCta}>
          {K.premiumCta}
        </Link>
      </section>

      {checkedEntries.length > 0 ? (
        <section className={styles.doneSection}>
          <h2 className={styles.doneTitle}>
            Dokončeno ({checkedEntries.length})
          </h2>
          <ul className={styles.doneList}>
            {checkedEntries.map((e) => {
              const best = bestOfferForShoppingEntry(e, offers);
              const presentation = best
                ? getOfferPackagingPresentation(best)
                : { name: e.label, packaging: null };
              return (
                <li key={e.listKey} className={styles.doneItem}>
                  <button
                    type="button"
                    className={styles.checkOn}
                    onClick={() => toggleChecked(e.listKey)}
                    aria-label="Vrátit do rozpracovaných"
                  >
                    ✓
                  </button>
                  <span className={styles.doneLabel}>
                    <span>
                      {e.quantity}× {presentation.name}
                    </span>
                    {presentation.packaging ? (
                      <span className={styles.donePackaging}>
                        {presentation.packaging}
                      </span>
                    ) : null}
                  </span>
                  <button
                    type="button"
                    className={styles.remove}
                    onClick={() => removeWithUndo(e)}
                    aria-label="Odebrat"
                  >
                    ×
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

        </aside>

        <aside className={`${styles.layoutPanel} ${styles.heroColumn}`}>
          <span className={styles.heroBenefit}>Chytrý nákupní plán</span>
          <h1 className={styles.heroTitle}>Nakup s přehledem</h1>
          <p className={styles.heroDescription}>
            Porovnej dostupné nabídky, připrav si seznam a měj množství vždy
            po ruce.
          </p>
          <div className={styles.heroActions}>
            <Link href="/hledani" className={styles.heroPrimaryCta}>
              Procházet nabídky
            </Link>
            <Link href="/jak-pocitame-usporu" className={styles.heroSecondaryCta}>
              Jak počítáme úsporu
            </Link>
          </div>
        </aside>
      </div>

      <p className={styles.kosikDisclaimer}>{K.kosikDisclaimer}</p>

      <details className={styles.goalDetails}>
        <summary>{K.goalDetailsSummary}</summary>
        <NabidkovaKartaPageGoal />
      </details>

      <p className={styles.footer}>
        <Link href="/">← Nabídky</Link>
      </p>
    </div>
  );
}

export function ListEntryRow({
  entry,
  offers,
  onToggle,
  onRemove,
  onIncrement,
  onDecrement,
  onSetQuantity,
  onRename,
  onMatchPolicyChange,
}: {
  entry: ShoppingListEntry;
  offers: OfferRow[];
  onToggle: () => void;
  onRemove: () => void;
  onIncrement: () => void;
  onDecrement: () => void;
  onSetQuantity: (quantity: number) => void;
  onRename: (label: string) => boolean;
  onMatchPolicyChange: (policy: OfferMatchPolicy) => void;
}) {
  const [quantityDraft, setQuantityDraft] = useState(String(entry.quantity));
  const [quantityError, setQuantityError] = useState("");
  const [editing, setEditing] = useState(false);
  const [nameDraft, setNameDraft] = useState(entry.label);
  const [nameError, setNameError] = useState("");
  const matchPolicy = shoppingListEntryMatchPolicy(entry);
  const changeMatchMode = (mode: OfferMatchMode) => {
    onMatchPolicyChange({
      mode,
      allowDifferentBrand:
        mode === "substitute" ? matchPolicy.allowDifferentBrand : false,
      allowDifferentPackage:
        mode === "substitute" ? matchPolicy.allowDifferentPackage : false,
    });
  };
  const commitQuantity = () => {
    const quantity = parseShoppingQuantityInput(quantityDraft);
    if (quantity == null) {
      setQuantityError("Množství musí být celé číslo alespoň 1.");
      return;
    }
    onSetQuantity(quantity);
    setQuantityError("");
    setQuantityDraft(String(quantity));
  };

  const commitName = () => {
    if (!onRename(nameDraft)) {
      setNameError("Název nesmí být prázdný ani duplicitní.");
      return;
    }
    setNameError("");
    setEditing(false);
  };
  const resolved = getOffersForShoppingEntry(entry, offers);
  const best = bestOfferForShoppingEntry(entry, offers);
  const card = best ? mapOfferRowToProductCard(best, 0) : null;
  const status = aggregateEntryStatus(resolved);
  const shortStatus = shortStatusLabel(status);
  const presentation =
    best != null
      ? getOfferPackagingPresentation(best)
      : { name: entry.label, packaging: null };
  const titleLine = presentation.name;
  const shelf = best ? shelfListPriceKc(best) : null;
  const pay = best ? bestPayableOfferKc(best) : null;
  const diff =
    shelf != null && pay != null && shelf > pay ? shelf - pay : null;

  return (
    <li className={styles.itemCard}>
      <div className={styles.itemCardTop}>
        <button
          type="button"
          className={styles.checkOff}
          onClick={onToggle}
          aria-label="Označit jako vyřízené"
        />
        {card ? (
          <OfferCardImageWithFallback
            primary={card.imageUrl}
            fallback={card.imageFallbackUrl}
            alt=""
            className={styles.itemImage}
            placeholder={
              <span className={styles.itemImageFallback} aria-hidden="true">
                {titleLine.slice(0, 1).toUpperCase()}
              </span>
            }
          />
        ) : (
          <span className={styles.itemImageFallback} aria-hidden="true">
            {titleLine.slice(0, 1).toUpperCase()}
          </span>
        )}
        <div className={styles.itemCardHead}>
          <span className={styles.badge}>Položka</span>
          {editing && entry.type === "manual" ? (
            <div>
              <input
                value={nameDraft}
                onChange={(event) => setNameDraft(event.target.value)}
                aria-label={`Přejmenovat: ${titleLine}`}
                onKeyDown={(event) => {
                  if (event.key === "Enter") commitName();
                }}
              />
              <button type="button" onClick={commitName}>
                Uložit
              </button>
              {nameError ? <p role="alert">{nameError}</p> : null}
            </div>
          ) : (
            <h3 className={styles.itemCardTitle}>{titleLine}</h3>
          )}
          {presentation.packaging ? (
            <p className={styles.itemPackaging}>{presentation.packaging}</p>
          ) : null}
        </div>
      </div>
      {best && card ? (
        <div className={styles.offerFacts}>
          <div className={styles.retailerLine}>
            {retailerLogoPath(best, card) ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={retailerLogoPath(best, card) ?? undefined}
                alt=""
                className={styles.retailerLogo}
                aria-hidden="true"
              />
            ) : null}
            <strong>{card.store}</strong>
            <Link href="/poloha" className={styles.mapLink}>Zobrazit na mapě</Link>
          </div>
          <p className={styles.validityLine}>
            Platí {formatDateCs(best.valid_from)}–{formatDateCs(best.valid_to)}
          </p>
          <div className={styles.promoPriceBlock}>
            <span className={styles.promoLabel}>Akční cena</span>
            <strong className={styles.promoPrice}>{pay != null ? formatKcDetailed(pay) : "—"}</strong>
            {shelf != null && pay != null && shelf > pay ? (
              <span className={styles.regularPrice}>Běžně <s>{formatKcDetailed(shelf)}</s></span>
            ) : null}
            {diff != null && diff > 0 && shelf != null ? (
              <strong className={styles.savingsLine}>
                Ušetříte {formatKcDetailed(diff)} ({Math.round((diff / shelf) * 100)} %)
              </strong>
            ) : null}
            {unitPriceText(best) ? (
              <span className={styles.unitPriceLine}>{unitPriceText(best)}</span>
            ) : null}
            {diff != null && diff > 0 && shelf != null ? (
              <span className={styles.discountNote}>
                Sleva {Math.round((diff / shelf) * 100)} % proti běžné ceně v letáku
              </span>
            ) : null}
          </div>
        </div>
      ) : null}
      <div className={styles.itemQuantityRow}>
        <div
          className={styles.quantityControl}
          role="group"
          aria-label={`Množství: ${titleLine}`}
        >
          <button
            type="button"
            className={styles.quantityButton}
            onClick={onDecrement}
            disabled={entry.quantity === 1}
            aria-label={`Snížit množství: ${titleLine}`}
          >
            −
          </button>
          <input
            className={styles.quantityInput}
            value={quantityDraft}
            inputMode="numeric"
            aria-label={`Množství: ${titleLine}`}
            aria-invalid={quantityError ? true : undefined}
            onChange={(event) => setQuantityDraft(event.target.value)}
            onBlur={commitQuantity}
            onKeyDown={(event) => {
              if (event.key === "Enter") commitQuantity();
            }}
          />
          <button
            type="button"
            className={styles.quantityButton}
            onClick={onIncrement}
            aria-label={`Zvýšit množství: ${titleLine}`}
          >
            +
          </button>
        </div>
        {quantityError ? (
          <p className={styles.formError} role="alert">
            {quantityError}
          </p>
        ) : null}
        {pay != null ? (
          <p className={styles.itemRowTotal}>
            {formatKcDetailed(pay)} / ks · {formatKcDetailed(pay * entry.quantity)} celkem
          </p>
        ) : (
          <p className={styles.itemRowTotal}>{entry.quantity} ks</p>
        )}
      </div>
      <p className={`${styles.itemStatus} ${statusClass(status)}`}>
        {shortStatus}
      </p>
      {best && card ? (
        <p className={styles.itemStore}>
          <span>Obchod</span>
          <strong>{storeLocalityLine(best, card)}</strong>
        </p>
      ) : (
        <p className={styles.noMatch}>V aktuálních datech žádná shoda</p>
      )}
      {entry.type === "product" ? (
        <details className={styles.matchPolicy} data-testid="substitution-policy">
          <summary>Jaké alternativy smí Šetřík použít?</summary>
          <fieldset className={styles.matchPolicyFields}>
            <legend>Pravidlo pro tuto položku</legend>
            <label>
              <input
                type="radio"
                name={`match-mode-${entry.listKey}`}
                value="exact"
                checked={matchPolicy.mode === "exact"}
                onChange={() => changeMatchMode("exact")}
              />
              Pouze přesně tento produkt
            </label>
            <label>
              <input
                type="radio"
                name={`match-mode-${entry.listKey}`}
                value="comparable"
                checked={matchPolicy.mode === "comparable"}
                onChange={() => changeMatchMode("comparable")}
              />
              Stejný produkt v jiném obchodě
            </label>
            <label>
              <input
                type="radio"
                name={`match-mode-${entry.listKey}`}
                value="substitute"
                checked={matchPolicy.mode === "substitute"}
                onChange={() => changeMatchMode("substitute")}
              />
              Povolit bezpečnou alternativu
            </label>
            <div className={styles.matchPolicyOptions}>
              <label>
                <input
                  type="checkbox"
                  checked={matchPolicy.allowDifferentBrand}
                  disabled={matchPolicy.mode !== "substitute"}
                  onChange={(event) =>
                    onMatchPolicyChange({
                      ...matchPolicy,
                      mode: "substitute",
                      allowDifferentBrand: event.target.checked,
                    })
                  }
                />
                Může být jiná značka
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={matchPolicy.allowDifferentPackage}
                  disabled={matchPolicy.mode !== "substitute"}
                  onChange={(event) =>
                    onMatchPolicyChange({
                      ...matchPolicy,
                      mode: "substitute",
                      allowDifferentPackage: event.target.checked,
                    })
                  }
                />
                Může být jiné balení
              </label>
            </div>
          </fieldset>
          <p className={styles.matchPolicyHint}>
            Výchozí pravidlo značku ani balení nemění. Každou změnu přihlášeného
            uživatele ukládáme a auditujeme.
          </p>
        </details>
      ) : null}
      <div className={styles.itemActions}>
        {entry.type === "manual" ? (
          <button
            type="button"
            className={styles.itemLinkDetail}
            onClick={() => {
              setNameDraft(entry.label);
              setEditing(true);
            }}
          >
            Přejmenovat
          </button>
        ) : null}
        {best && card?.detailPath ? (
          <Link href={card.detailPath} className={styles.itemLinkDetail}>
            Detail
          </Link>
        ) : null}
        <button
          type="button"
          className={styles.itemBtnRemove}
          onClick={onRemove}
          aria-label={`Odebrat: ${titleLine}`}
        >
          Odebrat
        </button>
      </div>
    </li>
  );
}

function aggregateEntryStatus(
  offerRows: OfferRow[],
): ProductCardData["status"] {
  if (offerRows.length === 0) return "not-worth";
  const statuses = offerRows.map((o) => mapOfferRowToProductCard(o, 0).status);
  if (statuses.includes("buy")) return "buy";
  if (statuses.includes("wait")) return "wait";
  return "not-worth";
}

function aggregateKpiKind(
  entries: ShoppingListEntry[],
  offers: OfferRow[],
): "wait" | "buy" | "mix" {
  if (entries.length === 0) return "mix";
  let w = 0;
  let b = 0;
  let n = 0;
  for (const e of entries) {
    const st = aggregateEntryStatus(getOffersForShoppingEntry(e, offers));
    if (st === "wait") w++;
    else if (st === "buy") b++;
    else n++;
  }
  const max = Math.max(w, b, n);
  if (w === max && w > 0) return "wait";
  if (b === max && b > 0) return "buy";
  return "mix";
}

function shortStatusLabel(status: ProductCardData["status"]): string {
  switch (status) {
    case "buy":
      return "🟢 Kup teď";
    case "wait":
      return "🟡 Počkej";
    default:
      return "🔴 Méně výhodné";
  }
}

function statusClass(status: ProductCardData["status"]): string {
  switch (status) {
    case "buy":
      return styles.statusBuy;
    case "wait":
      return styles.statusWait;
    default:
      return styles.statusNotWorth;
  }
}

function retailerIdFromOffer(offer: OfferRow, card: ProductCardData): string {
  const raw = String(offer.store_id ?? "").trim().toLowerCase();
  if (getApprovedLogoPath(raw)) return raw;
  const name = card.store.toLowerCase();
  for (const id of ["albert", "billa", "lidl", "kaufland", "penny", "tesco", "globus", "dm", "rossmann", "teta"]) {
    if (name.includes(id)) return id;
  }
  return raw;
}

function retailerLogoPath(offer: OfferRow, card: ProductCardData): string | null {
  const retailerId = retailerIdFromOffer(offer, card);
  return getApprovedLogoPath(retailerId);
}

function unitPriceText(offer: OfferRow): string | null {
  const value = Number(offer.unit_price_value);
  const unit = String(offer.unit_price_unit ?? "").trim();
  if (!Number.isFinite(value) || value <= 0 || !unit) return null;
  const normalizedUnit = unit
    .replace(/^kč\s*/i, "")
    .replace(/^\/\s*/, "")
    .trim();
  return `${formatKcDetailed(value)} / ${normalizedUnit || "jednotku"}`;
}

function storeLocalityLine(offer: OfferRow, card: ProductCardData): string {
  const raw = offer as Record<string, unknown>;
  const loc =
    typeof raw.location_label === "string" && raw.location_label.trim() !== ""
      ? raw.location_label.trim()
      : null;
  const store = card.store;
  if (loc) return `${store} · ${loc}`;
  return store;
}

