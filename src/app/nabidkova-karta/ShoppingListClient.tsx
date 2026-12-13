"use client";

import { completeBeansTask } from "@/lib/completeBeansTask";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { SocialLinks } from "@/components/SocialLinks";
import { useShoppingList } from "@/hooks/useShoppingList";
import {
  getOffersForShoppingEntry,
  groupLabelCategory,
} from "@/lib/shoppingListResolveOffers";
import {
  bestOfferForShoppingEntry,
  computeCartScenarios,
  calculateShoppingListSavings,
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
import styles from "./ShoppingListClient.module.css";
import {
  encodeSharedShoppingList,
  shoppingListCsv,
} from "@/lib/shoppingListExchange";
import { todayYmdInPrague } from "@/lib/pragueDate";
import { formatDateCs } from "@/lib/offerDisplay";
import { getApprovedLogoPath } from "@/lib/retailerBranding";
import { getProductTypeImageUrl, inferProductTypeImageKey } from "@/lib/product-types";
import { shoppingListIllustration } from "@/lib/shoppingListIllustration";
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
  const [checked, setChecked] = useState<Set<string>>(loadCheckedListKeys);
  const [manualName, setManualName] = useState("");
  const [manualCategory, setManualCategory] = useState("");
  const [manualError, setManualError] = useState("");
  const [lastRemoved, setLastRemoved] = useState<ShoppingListEntry | null>(null);
  const [shareStatus, setShareStatus] = useState("");
  const importedShare = useRef(false);
  const manualNameRef = useRef<HTMLInputElement>(null);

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
        if (next.size === prev.size && [...prev].every((k) => next.has(k))) return prev;
        saveCheckedListKeys(next);
        return next;
      });
    }, 0);
    return () => clearTimeout(timer);
  }, [entries]);

  const toggleChecked = useCallback((listKey: string) => {
    if (!checked.has(listKey)) void completeBeansTask("shopping_check");
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(listKey)) next.delete(listKey);
      else next.add(listKey);
      saveCheckedListKeys(next);
      return next;
    });
  }, [checked]);

  const uncheckedEntries = useMemo(
    () => entries.filter((entry) => !checked.has(entry.listKey)),
    [entries, checked],
  );
  const visibleEntries = uncheckedEntries;
  const checkedEntries = useMemo(
    () => entries.filter((entry) => checked.has(entry.listKey)),
    [entries, checked],
  );
  const cartScenarios = useMemo(
    () => computeCartScenarios(uncheckedEntries, offers),
    [uncheckedEntries, offers],
  );
  const confirmedSavings = useMemo(
    () => calculateShoppingListSavings(uncheckedEntries, offers),
    [uncheckedEntries, offers],
  );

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

  const focusManualAdd = useCallback(() => {
    document.getElementById("shopping-list-add")?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
    window.setTimeout(() => manualNameRef.current?.focus(), 250);
  }, []);

  const copyRichList = useCallback(async () => {
    const lines = uncheckedEntries.map((entry) => {
      const best = bestOfferForShoppingEntry(entry, offers);
      const title = best ? formatOfferNameWithPackaging(best) : entry.label;
      const pay = best ? bestPayableOfferKc(best) : null;
      return pay == null
        ? `${entry.quantity}× ${title}`
        : `${entry.quantity}× ${title} — ${formatKcDetailed(pay)} / ks`;
    });
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setShareStatus("Seznam zkopírován");
    } catch {
      setShareStatus("Kopírování není v tomto prohlížeči dostupné.");
    }
  }, [uncheckedEntries, offers]);

  const exportCsv = useCallback(() => {
    const csv = shoppingListCsv(entries, offers, todayYmdInPrague());
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "setrik-nakupni-seznam.csv";
    link.click();
    URL.revokeObjectURL(url);
  }, [entries, offers]);

  const clearAll = useCallback(() => {
    if (!window.confirm("Opravdu smazat celý nákupní seznam?")) return;
    entries.forEach((entry) => removeEntry(entry.listKey));
  }, [entries, removeEntry]);

  const matchedCount = uncheckedEntries.filter(
    (entry) => bestOfferForShoppingEntry(entry, offers) != null,
  ).length;
  const coverage = uncheckedEntries.length
    ? Math.round((matchedCount / uncheckedEntries.length) * 100)
    : 0;
  const totalQuantity = sumEntryQuantity(uncheckedEntries);
  const stores = new Map<string, number>();
  let totalPay = 0;
  for (const entry of uncheckedEntries) {
    const best = bestOfferForShoppingEntry(entry, offers);
    const pay = best ? bestPayableOfferKc(best) : null;
    if (pay != null) totalPay += pay * entry.quantity;
    const label = best ? mapOfferRowToProductCard(best, 0).store : entry.storeName || "Bez obchodu";
    stores.set(label, (stores.get(label) ?? 0) + entry.quantity);
  }
  const topStore = [...stores.entries()].sort((a, b) => b[1] - a[1])[0];

  return (
    <div className={`${styles.page} ${styles.shoppingPageExact}`} data-testid="shopping-list-exact-shell">
      <header className={styles.exactTopbar} data-testid="shopping-list-topbar">
        <Link href="/" className={styles.exactBrand} aria-label="Šetřík – domů">
          <img className={styles.exactBrandLogo} src="/setrik-logo.svg" alt="" width="44" height="44" />
          <span><strong>Šetřík</strong><small>Chytré nákupy. Větší úspory.</small></span>
        </Link>
        <form className={styles.exactSearch} action="/akce" method="get" role="search">
          <input name="q" type="search" placeholder="Hledejte produkty, kategorie nebo obchody…" aria-label="Hledat produkty, kategorie nebo obchody" />
          <button type="submit" aria-label="Hledat">⌕</button>
        </form>
        <Link href="/poloha" className={styles.exactLocation}>
          <span className={styles.exactLocationIcon}>●</span>
          <span><strong>Poloha⌄</strong><small>Nastavit polohu</small></span>
        </Link>
        <div className={styles.exactTopLinks}>
          <Link href="/zrnka">♡ Oblíbené</Link>
          <Link href="/muj-nakupni-seznam">☷ Seznamy</Link>
          <SocialLinks compact />
          <Link href="/prihlaseni">◯ Můj účet⌄</Link>
        </div>
      </header>
      <nav className={styles.exactNav} aria-label="Nákupní navigace" data-testid="shopping-list-nav">
        <Link href="/akce">％ Akce</Link>
        <Link href="/letaky">▤ Letáky</Link>
        <Link href="/obchody">⌖ Obchody</Link>
        <Link href="/akce">▦ Kategorie</Link>
        <Link href="/muj-nakupni-seznam" className={styles.exactNavActive}>🛒 Nákupní seznam</Link>
        <Link href="/poloha">⬡ Mapa výhod</Link>
      </nav>
      <div className={styles.exactBody}>
      <section className={styles.mockTitlebar}>
        <div className={styles.mockTitleCopy}>
          <div className={styles.mockTitleLine}>
            <h1>Nákupní seznam</h1>
            <span className={styles.mockCountPill}>{uncheckedEntries.length} položek</span>
          </div>
          <p>Vše na jednom místě. Snadněji, výhodněji, chytře.</p>
        </div>
        <div className={styles.mockTitleActions}>
          <button type="button" className={styles.mockActionPrimary} onClick={focusManualAdd}>＋ Přidat položku</button>
          <button type="button" onClick={copyRichList}>▣ Kopírovat seznam</button>
          <button type="button" onClick={exportCsv}>⇩ Exportovat (CSV)</button>
          <button type="button" className={styles.mockDanger} onClick={clearAll}>Smazat vše</button>
        </div>
        {shareStatus ? <span className={styles.mockInlineStatus} role="status">{shareStatus}</span> : null}
        <div className={styles.mockTotalCard}>
          <span className={styles.mockTotalIcon}>🛒</span>
          <span><small>Celkem (odhad)</small><strong>{formatKcDetailed(totalPay)}</strong></span>
        </div>
      </section>

      {lastRemoved ? (
        <div className={styles.undoBar} role="status">
          Položka „{lastRemoved.label}“ byla odstraněna.
          <button type="button" onClick={() => { restoreEntry(lastRemoved); setLastRemoved(null); }}>
            Vrátit zpět
          </button>
        </div>
      ) : null}

      <div className={styles.mockTableHead} aria-hidden="true" data-testid="shopping-list-columns">
        <span>Produkt</span><span>Obchod</span><span>Akční nabídka</span>
        <span>Množství</span><span>Celkem</span><span />
      </div>

      {entries.length === 0 ? (
        <div className={styles.mockEmpty}>
          Seznam je prázdný. Přidejte první položku z nabídek nebo ručně níže.
        </div>
      ) : visibleEntries.length === 0 ? (
        <div className={styles.mockEmpty}>V tomto filtru nejsou žádné položky.</div>
      ) : (
        <ul className={styles.mockRows}>
          {visibleEntries.map((entry) => (
            <ListEntryRow
              key={`${entry.listKey}:${entry.quantity}`}
              entry={entry}
              offers={offers}
              onToggle={() => toggleChecked(entry.listKey)}
              onRemove={() => removeWithUndo(entry)}
              onIncrement={() => incrementQuantity(entry.listKey)}
              onDecrement={() => decrementQuantity(entry.listKey)}
              onSetQuantity={(quantity) => setQuantity(entry.listKey, quantity)}
              onRename={(label) => renameManualEntry(entry.listKey, label)}
              onMatchPolicyChange={(policy) => setMatchPolicy(entry.listKey, policy)}
            />
          ))}
        </ul>
      )}

      <section className={styles.mockSummary}>
        <div><strong>{uncheckedEntries.length} položek</strong><span>Celkem kusů: {totalQuantity}</span></div>
        <div className={styles.mockSaving}>
          {confirmedSavings.savingsKc > 0
            ? `Doložená úspora u ${confirmedSavings.discountedEntryCount} z ${confirmedSavings.entryCount} položek: ${formatKcDetailed(confirmedSavings.savingsKc)}${confirmedSavings.percent != null ? ` (${confirmedSavings.percent} %)` : ""}`
            : "Doložená úspora: zatím bez ověřitelného cenového rozdílu"}
          {" · "}<Link href="/jak-pocitame-usporu">Jak počítáme úsporu?</Link>
        </div>
        <div className={styles.mockSummaryTotal}>Celková cena (odhad): <strong>{formatKcDetailed(totalPay)}</strong></div>
      </section>

      <form id="shopping-list-add" className={styles.mockAddPanel} onSubmit={submitManual} noValidate>
        <input ref={manualNameRef} value={manualName} onChange={(e) => setManualName(e.target.value)} placeholder="Vlastní položka, např. Mléko" />
        <input value={manualCategory} onChange={(e) => setManualCategory(e.target.value)} placeholder="Kategorie (volitelné)" />
        <button type="submit">Přidat položku</button>
        {manualError ? <p className={styles.formError} role="alert">{manualError}</p> : null}
      </form>

      <section className={styles.mockInsights}>
        <div className={styles.mockInsightHeader}>
          <div><h2>Přehled nákupu</h2><p>Nejdůležitější čísla vidíte hned. Detailní scénáře jsou schované, aby stránka zůstala čistá.</p></div>
        </div>
        <div className={styles.mockMetrics}>
          <article><small>Položky v seznamu</small><strong>{uncheckedEntries.length}</strong><span>{matchedCount} různých nabídek</span></article>
          <article><small>Pokrytí seznamu</small><strong>{coverage} %</strong><span>nabídky nalezené v aktuálních letácích</span></article>
          <article><small>Doložená úspora</small><strong>{confirmedSavings.savingsKc > 0 ? formatKcDetailed(confirmedSavings.savingsKc) : "—"}</strong><span>{confirmedSavings.discountedEntryCount} z {confirmedSavings.entryCount} položek s ověřenou běžnou i akční cenou</span><Link href="/jak-pocitame-usporu">Metodika výpočtu →</Link></article>
          <article><small>Nejvíc kusů v obchodě</small><strong>{topStore?.[0] ?? "—"}</strong><span>{topStore ? `${topStore[1]} ks` : "—"}</span></article>
        </div>
        <details className={styles.mockSmartDetails}>
          <summary>Jak nakoupit nejvýhodněji</summary>
          <div className={styles.mockSmartBody}>
            <div className={styles.mockScenarios}>
              <article><small>Scénář A — dnes</small><b>Nakoupit dnes</b><strong>{formatKc(cartScenarios.todayListTotal)}</strong><span>Rychlé řešení</span></article>
              <article className={styles.mockRecommended}><small>Scénář B — počkat</small><b>Počkat 3–7 dní</b><strong>{formatKc(cartScenarios.bestPayTotal)}</strong><span>Nejvýhodnější</span></article>
              <article><small>Scénář C — rozdělit</small><b>Nakoupit ve 2 obchodech</b><strong>{cartScenarios.splitTotal != null ? formatKc(cartScenarios.splitTotal) : "—"}</strong><span>Kompromis</span></article>
            </div>
            <div className={styles.mockEsterka}><div><b>Esterka doporučuje</b><p>Porovnejte dnešní nabídky a nejlevnější variantu. Doporučení vychází jen z aktuálně dostupných dat Šetříku.</p></div><Link href="/zrnka">Optimalizovat s Esterkou</Link></div>
            <div className={styles.mockPremium}><div><b>Esterka vám ušetří víc na celém nákupu</b><p>Hlídání cen, lepší nabídky a doporučený čas nákupu.</p></div><Link href="/zrnka">Vyzkoušet Premium</Link></div>
          </div>
        </details>
      </section>

      {checkedEntries.length > 0 ? (
        <details className={styles.mockDone}>
          <summary>Dokončeno ({checkedEntries.length})</summary>
          <ul>
            {checkedEntries.map((entry) => (
              <li key={entry.listKey}>
                <button type="button" onClick={() => toggleChecked(entry.listKey)}>✓</button>
                <span>{entry.quantity}× {entry.label}</span>
                <button type="button" onClick={() => removeWithUndo(entry)}>Odebrat</button>
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      <p className={styles.mockFineprint}>
        Údaje vycházejí z dostupných letákových dat a podmínek akcí. Mohou se lišit podle konkrétní prodejny, času nákupu, věrnostních programů a dostupnosti. U konkrétních položek zůstávají bezpečná pravidla alternativ.
      </p>
      <div className={styles.exactFooterLine}>
        <SocialLinks />
        <b>Podmínky užívání</b><br />
        Služba Šetřík zobrazuje orientační přehledy z letákových dat. Úplné znění práv a povinností je v dokumentu <Link href="/podminky">Podmínky užívání</Link>.
      </div>
      </div>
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
  const inferredImageKey = inferProductTypeImageKey(
    entry.label,
    null,
    titleLine,
    null,
    null,
    entry.category ?? null,
  );
  // A manually entered item can still show a clearly illustrative product
  // type, even when there is no live offer or the offer API is unavailable.
  const illustrativeImageUrl = inferredImageKey
    ? getProductTypeImageUrl(inferredImageKey)
    : null;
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
        <OfferCardImageWithFallback
          primary={card?.imageUrl}
          fallback={card?.imageFallbackUrl ?? illustrativeImageUrl}
          lastResort={shoppingListIllustration(entry.label, entry.category)}
          alt={titleLine}
          className={styles.itemImage}
          illustrativeLabel="Ilustrační foto"
          placeholder={
            <span className={styles.itemImageFallback} aria-label="Obrázek není k dispozici">
              {titleLine.slice(0, 1).toUpperCase()}
            </span>
          }
        />
        <div className={styles.itemCardHead}>
          <span className={styles.badge}>{entry.category || groupLabelCategory(entry, offers)}</span>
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
          {entry.type === "product" ? (
            <details className={styles.matchPolicy} data-testid="substitution-policy">
              <summary aria-label="Jaké alternativy smí Šetřík použít?">Alternativy</summary>
              <fieldset className={styles.matchPolicyFields}>
                <legend>Pravidlo pro tuto položku</legend>
                <label>
                  <input type="radio" name={`match-mode-${entry.listKey}`} value="exact" checked={matchPolicy.mode === "exact"} onChange={() => changeMatchMode("exact")} />
                  Pouze přesně tento produkt
                </label>
                <label>
                  <input type="radio" name={`match-mode-${entry.listKey}`} value="comparable" checked={matchPolicy.mode === "comparable"} onChange={() => changeMatchMode("comparable")} />
                  Stejný produkt v jiném obchodě
                </label>
                <label>
                  <input type="radio" name={`match-mode-${entry.listKey}`} value="substitute" checked={matchPolicy.mode === "substitute"} onChange={() => changeMatchMode("substitute")} />
                  Povolit bezpečnou alternativu
                </label>
                <div className={styles.matchPolicyOptions}>
                  <label>
                    <input type="checkbox" checked={matchPolicy.allowDifferentBrand} disabled={matchPolicy.mode !== "substitute"} onChange={(event) => onMatchPolicyChange({ ...matchPolicy, mode: "substitute", allowDifferentBrand: event.target.checked })} />
                    Může být jiná značka
                  </label>
                  <label>
                    <input type="checkbox" checked={matchPolicy.allowDifferentPackage} disabled={matchPolicy.mode !== "substitute"} onChange={(event) => onMatchPolicyChange({ ...matchPolicy, mode: "substitute", allowDifferentPackage: event.target.checked })} />
                    Může být jiné balení
                  </label>
                </div>
              </fieldset>
              <p className={styles.matchPolicyHint}>Výchozí pravidlo značku ani balení nemění.</p>
            </details>
          ) : null}
        </div>
      </div>
      <div className={styles.offerFacts}>
        <div className={styles.retailerLine}>
          {best && card && retailerLogoPath(best, card) ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={retailerLogoPath(best, card) ?? undefined}
              alt=""
              className={styles.retailerLogo}
              aria-hidden="true"
            />
          ) : (
            <span className={styles.retailerLogoFallback} aria-hidden="true">—</span>
          )}
          <strong>{best && card ? card.store : entry.storeName || "Nabídka nenalezena"}</strong>
          {best && card ? (
            <Link href="/poloha" className={styles.mapLink}>Zobrazit na mapě</Link>
          ) : (
            <Link href={`/hledani?q=${encodeURIComponent(entry.label)}`} className={styles.mapLink}>Najít nabídku</Link>
          )}
        </div>
        <p className={styles.validityLine}>
          {best ? `Platí ${formatDateCs(best.valid_from)}–${formatDateCs(best.valid_to)}` : "V aktuálních datech není doložená nabídka"}
        </p>
        <div className={best && card ? styles.promoPriceBlock : `${styles.promoPriceBlock} ${styles.promoPriceEmpty}`}>
          {best && card ? (
            <>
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
            </>
          ) : (
            <>
              <span className={styles.promoLabelMuted}>Bez aktivní akce</span>
              <strong className={styles.promoPriceMuted}>—</strong>
              <span className={styles.offerEmptyNote}>Šetřík zatím nenašel bezpečně odpovídající aktivní nabídku.</span>
            </>
          )}
        </div>
      </div>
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
            <span className={styles.itemUnitMini}>{formatKcDetailed(pay)} / ks</span>
            <strong>{formatKcDetailed(pay * entry.quantity)} celkem</strong>
          </p>
        ) : (
          <p className={styles.itemRowTotal}><strong>{entry.quantity} ks</strong></p>
        )}
      </div>
      <p className={`${styles.itemStatus} ${statusClass(status)}`}>
        {shortStatus}
      </p>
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
          🗑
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

