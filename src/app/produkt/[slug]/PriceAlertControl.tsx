"use client";

import { completeBeansTask } from "@/lib/completeBeansTask";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useAuthOptional } from "@/components/AuthProvider";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import { priceAlertNotification } from "@/lib/priceAlertNotification";
import styles from "./page.module.css";

type Props = {
  productKey: string;
  comparisonKey?: string | null;
  productName: string;
  currentPrice: number | null;
  storeName?: string | null;
  imageUrl?: string | null;
  validTo?: string | null;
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

async function showBrowserNotification(title: string, options: NotificationOptions) {
  const registration = await navigator.serviceWorker?.getRegistration();
  if (registration?.active) {
    await registration.showNotification(title, options);
  } else {
    new Notification(title, options);
  }
}

export function PriceAlertControl({ productKey, comparisonKey, productName, currentPrice, storeName, imageUrl, validTo }: Props) {
  const [targetPrice, setTargetPrice] = useState<string>("");
  const [savedTarget, setSavedTarget] = useState<number | null>(null);
  const [status, setStatus] = useState<string>("");
  const [notificationAttempt, setNotificationAttempt] = useState(0);
  const user = useAuthOptional()?.user;
  const accountWatch = user != null && Boolean(comparisonKey);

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

    const price = currentPrice;
    const savedAlert = stored;
    let cancelled = false;
    async function notify() {
      const banner = priceAlertNotification({
        productName, currentPrice: price, targetPrice: savedAlert.targetPrice, storeName, imageUrl, validTo,
      });

      try {
        await showBrowserNotification(banner.title, { ...banner.options, tag: `setrik-price-alert-${productKey}` });
        if (!cancelled) {
          writeStoredAlert(productKey, { ...savedAlert, lastNotifiedPrice: price });
        }
      } catch {
        if (!cancelled) setStatus("Systémové oznámení se nepodařilo zobrazit. Dosažení ceny vidíš zde.");
      }
    }
    void notify();
    return () => { cancelled = true; };
  }, [currentPrice, imageUrl, notificationAttempt, productKey, productName, reached, savedTarget, storeName, validTo]);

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
    if (value <= 0) {
      setStatus("Zadejte cílovou cenu alespoň 0,01 Kč.");
      return;
    }
    try {
      writeStoredAlert(productKey, payload);
    } catch {
      setStatus("Hlídač se nepodařilo uložit. Zkontroluj, jestli prohlížeč dovoluje ukládání dat webu.");
      return;
    }
    setSavedTarget(value);
    setNotificationAttempt((attempt) => attempt + 1);
    setStatus(`Hlídač uložen pro cenu ${formatKc(value)}.`);
  }

  function removeAlert() {
    try {
      window.localStorage.removeItem(storageKey(productKey));
    } catch {
      setStatus("Hlídač se nepodařilo zrušit. Prohlížeč blokuje přístup k uloženým datům.");
      return;
    }
    setSavedTarget(null);
    setTargetPrice("");
    setStatus("Hlídač byl zrušen.");
  }

  async function enableBrowserNotification() {
    if (!("Notification" in window)) {
      setStatus("Tento prohlížeč oznámení nepodporuje.");
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setStatus("Oznámení nejsou povolená. Zkontroluj oprávnění tohoto webu v prohlížeči.");
        return;
      }
      setNotificationAttempt((attempt) => attempt + 1);
      setStatus("Oznámení jsou povolená. Cena se kontroluje při návštěvě detailu.");
    } catch {
      setStatus("Prohlížeč žádost o oznámení nepřijal.");
    }
  }

  async function testBrowserNotification() {
    if (!("Notification" in window)) {
      setStatus("Tento prohlížeč oznámení nepodporuje.");
      return;
    }
    if (Notification.permission !== "granted") {
      setStatus("Nejdřív povol oznámení pro Šetřík.");
      return;
    }
    try {
      const banner = currentPrice != null ? priceAlertNotification({
        productName, currentPrice, targetPrice: savedTarget ?? currentPrice, storeName, imageUrl, validTo,
      }) : null;
      await showBrowserNotification(banner?.title ?? "Šetřík: test upozornění", {
        body: banner?.options.body ?? "Zkušební oznámení hlídače ceny.",
        icon: banner?.options.icon ?? "/setrik-pwa-logo.svg",
        tag: "setrik-price-alert-test",
      });
      setStatus("Prohlížeč test přijal. Pokud se banner neukázal, zkontroluj oznámení pro Chrome ve Windows.");
    } catch {
      setStatus("Prohlížeč testovací oznámení odmítl.");
    }
  }

  return (
    <section className={styles.priceAlertBox} aria-labelledby="price-alert-title" data-testid="price-alert">
      <div>
        <h3 id="price-alert-title">Hlídač ceny</h3>
        <p>{accountWatch ? "Při dosažení limitu dostaneš upozornění pod zvonečkem i na úvodní stránce." : "Nastavte cenu, při které vás má Šetřík upozornit při další návštěvě produktu."}</p>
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
        {user && comparisonKey ? (
          <AccountPriceWatch key={user.id + comparisonKey} comparisonKey={comparisonKey} targetPrice={targetPrice} />
        ) : (
          <>
            <button type="button" onClick={saveAlert}>Uložit hlídač</button>
            {savedTarget != null ? <button type="button" className={styles.priceAlertSecondary} onClick={removeAlert}>Zrušit</button> : null}
          </>
        )}
      </div>
      {!accountWatch && savedTarget != null ? (
        <p className={reached ? styles.priceAlertReached : styles.priceAlertSaved}>
          {reached
            ? `Cílová cena ${formatKc(savedTarget)} je dosažena.`
            : `Hlídáme pokles na ${formatKc(savedTarget)} nebo níže.`}
        </p>
      ) : null}
      {comparisonKey && !user ? <p><Link href="/prihlaseni">Přihlásit se</Link> pro upozornění pod zvonečkem.</p> : null}
      <div className={styles.priceAlertFooter}>
        <button type="button" className={styles.priceAlertLink} onClick={enableBrowserNotification}>Povolit oznámení v prohlížeči</button>
        <button type="button" className={styles.priceAlertLink} onClick={testBrowserNotification}>Otestovat oznámení</button>
        {!accountWatch ? <small>Hlídač je uložen jen v tomto prohlížeči.</small> : null}
      </div>
      {status || reachedStatus ? <p className={styles.priceAlertStatus} role="status">{status || reachedStatus}</p> : null}
    </section>
  );
}

function AccountPriceWatch({ comparisonKey, targetPrice }: { comparisonKey: string; targetPrice: string }) {
  const [saved, setSaved] = useState<number | null>(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const { data, error } = await createBrowserSupabaseClient()
        .from("price_watches").select("target_price").eq("product_key", comparisonKey).maybeSingle();
      if (cancelled) return;
      if (error) setStatus("Limit z účtu se nepodařilo načíst.");
      else if (data) setSaved(Number(data.target_price));
    }
    void load();
    return () => { cancelled = true; };
  }, [comparisonKey]);

  async function save() {
    const value = Math.round(Number(targetPrice.replace(",", ".")) * 100) / 100;
    if (!Number.isFinite(value) || value <= 0 || value > 9999999999.99) {
      setStatus("Zadej platnou cílovou cenu.");
      return;
    }
    setBusy(true);
    try {
      const { error } = await createBrowserSupabaseClient().rpc("save_price_watch", {
        watch_product_key: comparisonKey,
        watch_target: value,
      });
      if (error) {
        setStatus(error.message.includes("Maximum 20") ? "Můžeš sledovat nejvýše 20 produktů." : "Limit se nepodařilo uložit k účtu.");
        return;
      }
      setSaved(value);
      void completeBeansTask("price_watch");
      setStatus("Limit je uložený k účtu. Upozornění najdeš pod zvonečkem.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    try {
      const { error } = await createBrowserSupabaseClient()
        .from("price_watches").delete().eq("product_key", comparisonKey);
      if (error) {
        setStatus("Hlídání u účtu se nepodařilo zrušit.");
        return;
      }
      setSaved(null);
      setStatus("Hlídání u účtu je zrušené.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.priceAlertFooter}>
      <button type="button" disabled={busy} onClick={save}>Uložit hlídač</button>
      {saved != null ? (
        <>
          <span>Limit u účtu: {formatKc(saved)}</span>
          <button type="button" className={styles.priceAlertLink} disabled={busy} onClick={remove}>Zrušit hlídání u účtu</button>
        </>
      ) : null}
      {status ? <span role="status">{status}</span> : null}
    </div>
  );
}
