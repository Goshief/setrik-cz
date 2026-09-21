"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  PRIVACY_CONSENT_EVENT,
  allowsOptionalAnalytics,
  readPrivacyChoice,
  savePrivacyChoice,
  type PrivacyChoice,
} from "@/lib/privacyConsent";

/**
 * Optional client analytics are disabled until affirmative consent.
 * A persistent settings entry is rendered even after the initial decision.
 */
export function PrivacyConsent() {
  const [choice, setChoice] = useState<PrivacyChoice | null>(null);
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    const refresh = () => setChoice(readPrivacyChoice());
    let active = true;
    queueMicrotask(() => {
      if (active) {
        refresh();
        setReady(true);
      }
    });
    window.addEventListener(PRIVACY_CONSENT_EVENT, refresh);
    return () => {
      active = false;
      window.removeEventListener(PRIVACY_CONSENT_EVENT, refresh);
    };
  }, []);

  const change = (next: PrivacyChoice) => {
    if (!savePrivacyChoice(next)) {
      setError(true);
      return;
    }
    setError(false);
    setChoice(next);
    setOpen(false);
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}
        className="fixed bottom-3 left-3 z-40 rounded-lg border border-slate-400 bg-white px-3 py-2 text-sm text-slate-900 shadow-md">
        Nastavení soukromí
      </button>
      {ready && (choice === null || open) ? (
        <section role="region" aria-label="Nastavení soukromí"
          className="fixed bottom-16 left-3 right-3 z-50 mx-auto max-w-xl rounded-xl border border-slate-400 bg-white p-5 text-slate-900 shadow-xl">
          <h2 className="mb-2 text-lg font-bold">Soukromí na Šetříku</h2>
          <p className="mb-3 text-sm">
            Nezbytné uložení pro přihlášení a zvolené funkce funguje bez souhlasu.
            Volitelnou analytiku návštěv a kliknutí nepoužijeme bez vašeho souhlasu.
            Marketingové sledování zde nyní nezapínáme. Svou volbu můžete kdykoli změnit.
            Podrobnosti jsou v <Link className="underline" href="/soukromi">informacích o soukromí</Link> a v <Link className="underline" href="/cookies">zásadách cookies</Link>.
          </p>
          {error && <p role="alert" className="mb-2 text-sm">Volbu se nepodařilo uložit; volitelná analytika zůstává vypnutá.</p>}
          {allowsOptionalAnalytics() === false && choice === "accepted" && (
            <p className="mb-2 text-sm">Prohlížeč požaduje nesledování; volitelná analytika zůstává vypnutá.</p>
          )}
          <div className="flex flex-wrap gap-3">
            <button type="button" className="rounded-lg border border-slate-700 px-4 py-2 font-semibold"
              onClick={() => change("rejected")}>Odmítnout volitelnou analytiku</button>
            <button type="button" className="rounded-lg border border-slate-700 px-4 py-2 font-semibold"
              onClick={() => change("accepted")}>Povolit volitelnou analytiku</button>
            <button type="button" className="rounded-lg px-4 py-2 underline"
              onClick={() => setOpen(false)}>Zavřít bez volby</button>
          </div>
        </section>
      ) : null}
    </>
  );
}
