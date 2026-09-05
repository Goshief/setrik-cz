"use client";

import { useMemo, useState } from "react";
import { QrCode } from "lucide-react";
import { useShoppingList } from "@/hooks/useShoppingList";
import { encodeSharedShoppingList } from "@/lib/shoppingListExchange";

const MAX_QR_URL_LENGTH = 3500;

export function ShoppingListQrShare() {
  const { entries } = useShoppingList();
  const [visible, setVisible] = useState(false);

  const shareUrl = useMemo(() => {
    if (typeof window === "undefined" || entries.length === 0) return "";
    const payload = encodeSharedShoppingList(entries);
    return `${window.location.origin}/muj-nakupni-seznam?share=${encodeURIComponent(payload)}`;
  }, [entries]);

  const tooLong = shareUrl.length > MAX_QR_URL_LENGTH;
  const qrSrc = visible && shareUrl && !tooLong
    ? `https://quickchart.io/qr?size=280&margin=2&text=${encodeURIComponent(shareUrl)}`
    : "";

  if (entries.length === 0) return null;

  return (
    <section className="mx-auto mt-4 w-full max-w-5xl px-4 pb-6" aria-labelledby="shopping-list-qr-title">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="mb-1 text-sm font-semibold uppercase tracking-wide text-emerald-700">Sdílení seznamu</p>
            <h2 id="shopping-list-qr-title" className="text-xl font-bold text-slate-900">QR kód nákupního seznamu</h2>
            <p className="mt-1 max-w-2xl text-sm text-slate-600">
              Po naskenování se otevře stejný sdílecí odkaz jako u tlačítka Sdílet. QR se načte až po vašem kliknutí.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setVisible((current) => !current)}
            disabled={tooLong}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            <QrCode size={18} aria-hidden="true" />
            {visible ? "Skrýt QR" : "Zobrazit QR"}
          </button>
        </div>

        {tooLong ? (
          <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900" role="status">
            Tento seznam je pro spolehlivý QR kód příliš dlouhý. Použijte klasické tlačítko Sdílet a pošlete odkaz.
          </p>
        ) : null}

        {visible && qrSrc ? (
          <div className="mt-5 flex flex-col items-center gap-3 rounded-xl bg-slate-50 p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qrSrc}
              width={280}
              height={280}
              alt="QR kód sdíleného nákupního seznamu"
              referrerPolicy="no-referrer"
              className="h-auto w-full max-w-[280px] rounded-lg bg-white"
            />
            <p className="max-w-xl text-center text-xs text-slate-500">
              QR obrázek se generuje přes bezplatnou službu QuickChart až po kliknutí. Obsah seznamu se do Supabase kvůli QR neukládá.
            </p>
          </div>
        ) : null}
      </div>
    </section>
  );
}
