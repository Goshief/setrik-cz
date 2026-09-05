"use client";

import { useEffect, useState } from "react";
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

export function PriceAlertControl({ productKey, productName, currentPrice }: Props) {
  const [targetPrice, setTargetPrice] = useState<string>("");
  const [savedTarget, setSavedTarget] = useState<number | null>(null);
  const [status, setStatus] = useState<string>("");

  useEffect(() => {
    let parsedTarget: number | null = null;
    try {
      const raw = window.localStorage.getItem(storageKey(productKey));
      if (raw) {
        const parsed = JSON.parse(raw) as StoredAlert;
        if (Number.isFinite(parsed.targetPrice) && parsed.targetPrice > 0) {
          parsedTarget = parsed.targetPrice;
        }
      }
    } catch {
      // Ignore corrupted local data and let the user save a fresh alert.
    }

    const frame = window.requestAnimationFrame(() => {
      setSavedTarget(parsedTarget);
      setTargetPrice(parsedTarget == null ? "" : String(parsedTarget));
      setStatus("");
    });
    return () => window.cancelAnimationFrame(frame);
  }, [productKey]);

  const reached = savedTarget != null && currentPrice != null && currentPrice <= savedTarget;
  const reachedStatus = reached && currentPrice != null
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
    };
    window.localStorage.setItem(storageKey(productKey), JSON.stringify(payload));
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
    setStatus("Oznámení jsou povolena pro tuto návštěvu webu.");
    if (reached && currentPrice != null) {
      new Notification(`Šetřík: ${productName}`, {
        body: `Cena je nyní ${formatKc(currentPrice)}.`,
      });
    }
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
