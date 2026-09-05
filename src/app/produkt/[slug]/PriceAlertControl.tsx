"use client";

import { useEffect, useMemo, useState } from "react";
import styles from "./page.module.css";

type Props = {
  productKey: string;
  productName: string;
  currentPrice: number | null;
};

type StoredAlert = {
  targetPrice: number;
  productName: string;
  updatedAt: string;
  lastNotifiedPrice?: number | null;
};

const STORAGE_PREFIX = "setrik:price-alert:";

function storageKey(productKey: string): string {
  return `${STORAGE_PREFIX}${productKey}`;
}

function formatKc(value: number): string {
  return `${new Intl.NumberFormat("cs-CZ", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)} Kč`;
}

function readStoredAlert(productKey: string): StoredAlert | null {
  try {
    const raw = window.localStorage.getItem(storageKey(productKey));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredAlert;
    if (!Number.isFinite(parsed.targetPrice) || parsed.targetPrice <= 0) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeStoredAlert(productKey: string, alert: StoredAlert): void {
  window.localStorage.setItem(storageKey(productKey), JSON.stringify(alert));
}

export function PriceAlertControl({ productKey, productName, currentPrice }: Props) {
  const [targetPrice, setTargetPrice] = useState<string>("");
  const [savedTarget, setSavedTarget] = useState<number | null>(null);
  const [status, setStatus] = useState<string>("");

  useEffect(() => {
    let cancelled = false;
    const parsed = readStoredAlert(productKey);
    if (!parsed) return;
    queueMicrotask(() => {
      if (cancelled) return;
      setSavedTarget(parsed.targetPrice);
      setTargetPrice(String(parsed.targetPrice));
    });
    return () => {
      cancelled = true;
    };
  }, [productKey]);

  const reached = useMemo(
    () => savedTarget != null && currentPrice != null && currentPrice <= savedTarget,
    [savedTarget, currentPrice],
  );

  useEffect(() => {
    if (!reached || currentPrice == null) return;
    if (!("Notification" in window) || Notification.permission !== "granted") return;

    const stored = readStoredAlert(productKey);
    if (!stored) return;
    if (stored.lastNotifiedPrice != null && Math.abs(stored.lastNotifiedPrice - currentPrice) < 0.01) return;

    try {
      new Notification(`Šetřík: ${productName}`, {
        body: `Cena klesla na ${formatKc(currentPrice)} a dosáhla vašeho limitu ${formatKc(stored.targetPrice)}.`,
        icon: "/pwa-icon.svg",
        tag: `setrik-price-alert-${productKey}`,
      });
      writeStoredAlert(productKey, {
        ...stored,
        lastNotifiedPrice: currentPrice,
      });
    } catch {
      // Notification support differs by browser; inline status remains available.
    }
  }, [currentPrice, productKey, productName, reached]);

  const reachedStatus =
    reached && currentPrice != null
      ? `Cílová cena dosažena: ${formatKc(currentPrice)}.`
      : "";

  function saveAlert() {
    const parsed = Number(String(targetPrice).replace(",", "."));
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setStatus("Zadejte platnou cílovou cenu.");
      return;
    }
    const value = Math.round(parsed * 100) / 100;
    const payload: StoredAlert = {
      targetPrice: value,
      productName,
      updatedAt: new Date().toISOString(),
      lastNotifiedPrice: null,
    };
    writeStoredAlert(productKey, payload);
    setSavedTarget(value);
    setStatus(`Hlídač uložen pro cenu ${formatKc(value)}.`);
  }

  function removeAlert() {
    window.localStorage.removeItem(storageKey(productKey));
    setSavedTarget(null);
    setTargetPrice("");
    setStatus("Hlídač byl zrušen.");
  }

  async function enableBrowserNotification() {
    if (!("Notification" in window)) {
      setStatus("Tento prohlížeč oznámení nepodporuje.");
      return;
    }
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      setStatus("Oznámení nebyla povolena.");
      return;
    }
    setStatus("Oznámení jsou povolena. Šetřík vás upozorní při dosažení cílové ceny během návštěvy webu.");
  }

  return (
    <section className={styles.priceAlertBox} aria-labelledby="price-alert-title" data-testid="price-alert">
      <div>
        <h3 id="price-alert-title">Hlídač ceny</h3>
        <p>Nastavte cenu, při které vás má Šetřík upozornit při další návštěvě produktu.</p>
      </div>
      <div className={styles.priceAlertForm}>
        <label>
          Cílová cena
          <span className={styles.priceAlertInputWrap}>
            <input
              inputMode="decimal"
              value={targetPrice}
              onChange={(event) => setTargetPrice(event.target.value)}
              placeholder={currentPrice != null ? String(Math.max(1, Math.floor(currentPrice * 0.9))) : "49.90"}
              aria-label="Cílová cena v Kč"
            />
            <span>Kč</span>
          </span>
        </label>
        <button type="button" onClick={saveAlert}>Uložit hlídač</button>
        {savedTarget != null ? <button type="button" className={styles.priceAlertSecondary} onClick={removeAlert}>Zrušit</button> : null}
      </div>
      {savedTarget != null ? (
        <p className={reached ? styles.priceAlertReached : styles.priceAlertSaved}>
          {reached
            ? `Cílová cena ${formatKc(savedTarget)} je dosažena.`
            : `Hlídáme pokles na ${formatKc(savedTarget)} nebo níže.`}
        </p>
      ) : null}
      <div className={styles.priceAlertFooter}>
        <button type="button" className={styles.priceAlertLink} onClick={enableBrowserNotification}>Povolit oznámení v prohlížeči</button>
        <small>Bez účtu a bez placené služby. Hlídač je uložen jen v tomto prohlížeči.</small>
      </div>
      {status || reachedStatus ? <p className={styles.priceAlertStatus} role="status">{status || reachedStatus}</p> : null}
    </section>
  );
}
