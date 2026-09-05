"use client";

import { useMemo, useState } from "react";
import { Copy, Facebook, Mail, QrCode, Share2 } from "lucide-react";
import { useShoppingList } from "@/hooks/useShoppingList";
import { encodeSharedShoppingList } from "@/lib/shoppingListExchange";

const MAX_QR_URL_LENGTH = 3500;

export function ShoppingListQrShare() {
  const { entries } = useShoppingList();
  const [visible, setVisible] = useState(false);
  const [status, setStatus] = useState("");

  const shareUrl = useMemo(() => {
    if (typeof window === "undefined" || entries.length === 0) return "";
    const payload = encodeSharedShoppingList(entries);
    return `${window.location.origin}/muj-nakupni-seznam?share=${encodeURIComponent(payload)}`;
  }, [entries]);

  const tooLong = shareUrl.length > MAX_QR_URL_LENGTH;
  const qrSrc = visible && shareUrl && !tooLong
    ? `https://quickchart.io/qr?size=280&margin=2&text=${encodeURIComponent(shareUrl)}`
    : "";
  const shareText = "Můj nákupní seznam ze Šetříku";

  async function nativeShare() {
    if (!shareUrl) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: "Šetřík – nákupní seznam",
          text: shareText,
          url: shareUrl,
        });
        setStatus("Sdílení otevřeno.");
        return;
      } catch (error) {
        if ((error as DOMException)?.name === "AbortError") return;
      }
    }
    await copyLink();
  }

  async function copyLink() {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setStatus("Odkaz zkopírován.");
    } catch {
      setStatus("Odkaz se nepodařilo zkopírovat. Zkuste systémové sdílení.");
    }
  }

  function openShare(url: string) {
    window.open(url, "_blank", "noopener,noreferrer");
  }

  if (entries.length === 0) return null;

  return (
    <section className="mx-auto mt-4 w-full max-w-5xl px-4 pb-6" aria-labelledby="shopping-list-qr-title">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="mb-1 text-sm font-semibold uppercase tracking-wide text-emerald-700">Sdílení seznamu</p>
            <h2 id="shopping-list-qr-title" className="text-xl font-bold text-slate-900">Pošlete nákupní seznam dál</h2>
            <p className="mt-1 max-w-2xl text-sm text-slate-600">
              Sdílejte odkaz, e-mail, WhatsApp, Facebook nebo QR kód. Příjemci se otevře stejný seznam v Šetříku.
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

        <div className="mt-4 flex flex-wrap gap-2" aria-label="Možnosti sdílení nákupního seznamu">
          <button
            type="button"
            onClick={() => void nativeShare()}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white"
          >
            <Share2 size={17} aria-hidden="true" />
            Sdílet…
          </button>
          <button
            type="button"
            onClick={() => void copyLink()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800"
          >
            <Copy size={17} aria-hidden="true" />
            Kopírovat odkaz
          </button>
          <a
            href={`mailto:?subject=${encodeURIComponent("Nákupní seznam ze Šetříku")}&body=${encodeURIComponent(`${shareText}\n\n${shareUrl}`)}`}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800"
          >
            <Mail size={17} aria-hidden="true" />
            E-mail
          </a>
          <button
            type="button"
            onClick={() => openShare(`https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800"
          >
            WhatsApp
          </button>
          <button
            type="button"
            onClick={() => openShare(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800"
          >
            <Facebook size={17} aria-hidden="true" />
            Facebook
          </button>
        </div>

        {status ? <p className="mt-3 text-sm font-medium text-emerald-800" role="status">{status}</p> : null}

        {tooLong ? (
          <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900" role="status">
            Tento seznam je pro spolehlivý QR kód příliš dlouhý. Ostatní možnosti sdílení zůstávají dostupné.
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
