"use client";

import { useEffect, useState, type FormEvent } from "react";
import styles from "./adminCommand.module.css";

const BADGES = [
  { id: "price_based", label: "Cenový odznak" },
  { id: "urgency_based", label: "Odznak konce akce" },
  { id: "popularity_based", label: "Odznak oblíbenosti" },
  { id: "personalization_based", label: "Personalizovaný odznak" },
  { id: "sponsored_based", label: "Sponzorovaný odznak" },
] as const;

type Policy = {
  ai_enabled: boolean;
  disabled_badge_types: string[];
  updated_at: string | null;
  note: string | null;
};

export function AdminMarketingPanel() {
  const [policy, setPolicy] = useState<Policy | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [disabled, setDisabled] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/promo-badges", { credentials: "same-origin" })
      .then(async (response) => {
        const payload = await response.json().catch(() => null) as { ok?: boolean; policy?: Policy; error?: string } | null;
        if (cancelled) return;
        if (!response.ok || !payload?.policy) {
          setError(payload?.error ?? "Odznaky se nepodařilo načíst.");
          return;
        }
        setPolicy(payload.policy);
        setEnabled(payload.policy.ai_enabled !== false);
        setDisabled(Array.isArray(payload.policy.disabled_badge_types) ? payload.policy.disabled_badge_types : []);
      })
      .catch(() => {
        if (!cancelled) setError("Odznaky se nepodařilo načíst.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function toggleType(id: string) {
    setDisabled((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }

  async function savePolicy(event: FormEvent) {
    event.preventDefault();
    setMessage(null);
    setError(null);
    const globalResponse = await fetch("/api/admin/promo-badges", {
      method: "PATCH",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "set_global", aiEnabled: enabled }),
    });
    const typesResponse = await fetch("/api/admin/promo-badges", {
      method: "PATCH",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "set_disabled_types", disabledBadgeTypes: disabled }),
    });
    if (!globalResponse.ok || !typesResponse.ok) {
      setError("Odznaky se nepodařilo uložit.");
      return;
    }
    setMessage("Pravidla odznaků jsou uložená.");
  }

  async function disableOffer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const offerId = String(form.get("offerId") ?? "").trim();
    setMessage(null);
    setError(null);
    const response = await fetch("/api/admin/promo-badges", {
      method: "PATCH",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "set_offer_disabled", offerId, offerDisabled: true }),
    });
    const payload = await response.json().catch(() => null) as { error?: string } | null;
    if (!response.ok) {
      setError(payload?.error ?? "Odznak u nabídky se nepodařilo vypnout.");
      return;
    }
    setMessage("Odznak u této nabídky je vypnutý.");
    event.currentTarget.reset();
  }

  return (
    <div className={styles.desk}>
      <p className={styles.note}>
        Kampaně, rozpočty a dosah na sociálních sítích nemají vlastní zdroj, proto je tady nepočítám. Tady se řídí odznaky akcí, které web skutečně skládá z ceny, platnosti a oblíbenosti.
      </p>
      {message ? <p className={styles.ok}>{message}</p> : null}
      {error ? <p className={styles.error} role="alert">{error}</p> : null}
      {policy ? (
        <form className={styles.card} onSubmit={(event) => void savePolicy(event)}>
          <h2>Odznaky akcí</h2>
          <label><input type="checkbox" checked={enabled} onChange={(event) => setEnabled(event.target.checked)} /> Automatické odznaky jsou zapnuté</label>
          <div className={styles.list}>
            {BADGES.map((badge) => (
              <label key={badge.id} className={styles.row}>
                <input type="checkbox" checked={!disabled.includes(badge.id)} onChange={() => toggleType(badge.id)} /> {badge.label}
              </label>
            ))}
          </div>
          <button className={styles.primary} type="submit">Uložit odznaky</button>
          {policy.updated_at ? <p className={styles.note}>Naposledy {policy.updated_at.slice(0, 16).replace("T", " ")}</p> : null}
        </form>
      ) : null}
      <form className={styles.card} onSubmit={(event) => void disableOffer(event)}>
        <h2>Vypnout odznak u jedné nabídky</h2>
        <label>ID nabídky<input name="offerId" required placeholder="UUID nabídky" /></label>
        <button className={styles.primary} type="submit">Vypnout odznak</button>
      </form>
    </div>
  );
}
