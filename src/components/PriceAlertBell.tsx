"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { OfferCardImageWithFallback } from "@/components/OfferCardImageWithFallback";
import { formatDateCs } from "@/lib/offerDisplay";
import { formatStoreDisplayName } from "@/lib/storeDisplayName";
import { Bell } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { PriceAlertPushControls } from "@/components/PriceAlertPushControls";
import { useAuthOptional } from "@/components/AuthProvider";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

type Alert = {
  id: number;
  offer_id: number;
  observed_price: number;
  target_price: number;
  store_id: string | null;
  image_url: string | null;
  valid_to: string | null;
  read_at: string | null;
  price_watches: { product_name: string } | { product_name: string }[] | null;
};

const limit = 20;
const price = new Intl.NumberFormat("cs-CZ", { style: "currency", currency: "CZK" });

export function PriceAlertBell() {
  const user = useAuthOptional()?.user;
  return user ? <AccountPriceAlertBell key={user.id} userId={user.id} /> : null;
}

function AccountPriceAlertBell({ userId }: { userId: string }) {
  const dismissalKey = `setrik:price-alert-dismissed:${userId}`;
  const pathname = usePathname();
  const [dismissed, setDismissed] = useState<number | null>(() => {
    try { return Number(window.sessionStorage.getItem(dismissalKey)) || null; }
    catch { return null; }
  });
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [error, setError] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [marking, setMarking] = useState(false);

  const refresh = useCallback(async () => {
    const { data, error } = await createBrowserSupabaseClient()
      .from("price_watch_inbox")
      .select("id,offer_id,observed_price,target_price,store_id,image_url,valid_to,read_at,price_watches(product_name)")
      .order("read_at", { ascending: false, nullsFirst: true })
      .order("created_at", { ascending: false })
      .limit(limit);
    setError(Boolean(error));
    if (!error) setAlerts((data ?? []) as Alert[]);
    setLoaded(true);
  }, []);

  useEffect(() => {
    const task = window.setTimeout(() => { void refresh(); }, 0);
    return () => window.clearTimeout(task);
  }, [pathname, refresh]);

  const unread = alerts.filter((alert) => alert.read_at == null);
  const newestUnread = unread[0];
  const showHomepageAlerts = pathname === "/" && newestUnread != null && newestUnread.id !== dismissed;

  function dismissHomepageAlerts() {
    if (!newestUnread) return;
    setDismissed(newestUnread.id);
    try { window.sessionStorage.setItem(dismissalKey, String(newestUnread.id)); }
    catch { /* Dismissal still works until reload. */ }
  }

  async function markRead() {
    setMarking(true);
    try {
      const { error } = await createBrowserSupabaseClient()
        .from("price_watch_inbox")
        .update({ read_at: new Date().toISOString() })
        .in("id", unread.map((alert) => alert.id));
      setError(Boolean(error));
      if (!error) await refresh();
    } finally {
      setMarking(false);
    }
  }

  return (
    <>
      {showHomepageAlerts ? (
        <HomepagePriceAlerts alerts={unread} marking={marking} onMarkRead={markRead} onDismiss={dismissHomepageAlerts} />
      ) : null}
    <details className="relative mx-4 my-2 self-end text-sm" onToggle={(event) => {
      if (event.currentTarget.open) void refresh();
    }}>
      <summary className="flex cursor-pointer items-center gap-2 rounded-lg border border-emerald-200 bg-white px-3 py-2 text-emerald-900">
        <Bell size={18} aria-hidden="true" />
        Upozornění na cenu
        {unread.length > 0 && <strong aria-label="Nepřečtená upozornění">{unread.length}</strong>}
      </summary>
      <div className="absolute right-0 z-30 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-emerald-200 bg-white p-4 shadow-lg">
        {error ? <p role="status">Upozornění se nepodařilo načíst nebo uložit.</p> : null}
        <PriceAlertPushControls />
        {!loaded ? <p role="status">Načítám upozornění…</p> : null}
        {loaded && !error && alerts.length === 0 ? <p>Zatím nemáš žádná upozornění.</p> : null}
        {alerts.length > 0 ? (
          <ul className="max-h-80 space-y-2 overflow-y-auto">
            {alerts.map((alert) => {
              const watch = Array.isArray(alert.price_watches) ? alert.price_watches[0] : alert.price_watches;
              return (
                <li key={alert.id} className={alert.read_at ? "px-2 py-1" : "rounded bg-emerald-50 px-2 py-1"}>
                  <Link href={`/nabidka/${encodeURIComponent(String(alert.offer_id))}`} className="font-semibold text-emerald-900 underline">
                    {watch?.product_name ?? "Sledovaná nabídka"}
                  </Link>
                  <p>{price.format(alert.observed_price)} · limit {price.format(alert.target_price)}</p>
                </li>
              );
            })}
          </ul>
        ) : null}
        {unread.length > 0 ? (
          <button type="button" disabled={marking} onClick={markRead} className="mt-3 font-semibold text-emerald-900 underline">
            Označit zobrazená jako přečtená
          </button>
        ) : null}
      </div>
    </details>
    </>
  );
}

export function HomepagePriceAlerts({ alerts, marking, onMarkRead, onDismiss }: {
  alerts: Alert[];
  marking: boolean;
  onMarkRead: () => void;
  onDismiss: () => void;
}) {
  return (
    <aside className="fixed left-4 right-4 top-28 z-40 max-w-sm rounded-2xl border border-emerald-200 bg-white p-4 text-emerald-950 shadow-xl sm:left-auto" aria-label="Upozornění hlídače ceny">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 className="font-bold">
          {alerts.length === 1 ? "Cílová cena dosažena" : `Dosažené cílové ceny (${alerts.length})`}
        </h2>
        <button type="button" onClick={onDismiss} className="rounded px-2 text-xl hover:bg-emerald-50" aria-label="Skrýt upozornění">×</button>
      </div>
      <ul className="max-h-[45vh] divide-y divide-emerald-100 overflow-y-auto">
        {alerts.map((alert) => {
          const watch = Array.isArray(alert.price_watches) ? alert.price_watches[0] : alert.price_watches;
          const store = alert.store_id ? formatStoreDisplayName(alert.store_id) : null;
          return (
            <li key={alert.id} className="flex items-center gap-3 py-2">
              <OfferCardImageWithFallback primary={alert.image_url} alt=""
                placeholder={<Bell size={24} aria-hidden="true" />}
                className="h-14 w-14 shrink-0 rounded-lg object-contain" />
              <div className="min-w-0">
                <p className="font-bold">{watch?.product_name ?? "Sledovaná nabídka"} · {price.format(alert.observed_price)}</p>
                <p className="text-sm">{[store, alert.valid_to ? `Platí do ${formatDateCs(alert.valid_to)}` : null].filter(Boolean).join(" · ")}</p>
                <Link href={`/nabidka/${encodeURIComponent(String(alert.offer_id))}`} className="text-sm font-semibold underline" onClick={onDismiss}>Zobrazit nabídku</Link>
              </div>
            </li>
          );
        })}
      </ul>
      <button type="button" disabled={marking} onClick={onMarkRead} className="mt-3 rounded-lg bg-emerald-100 px-3 py-2 text-sm font-semibold text-emerald-950 hover:bg-emerald-200">
        Označit zobrazená jako přečtená
      </button>
    </aside>
  );
}
