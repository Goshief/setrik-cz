"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import styles from "./adminP0.module.css";

type Publication = "draft" | "published" | "archived";

type LeafletRow = {
  id: string;
  retailerId: string;
  title: string;
  validFrom: string;
  validTo: string;
  publication: Publication;
  hasCover: boolean;
  hasPdfFile: boolean;
};

type Issue = { id: string; severity: "warning" | "block"; label: string };
type OfferChoice = {
  id: string;
  storeId: string;
  name: string;
  price: string;
  validFrom: string;
  validTo: string;
};

type OfferForm = {
  offerId: string;
  title: string;
  price: string;
  validFrom: string;
  validTo: string;
  description: string;
  imageUrl: string;
};

const EMPTY_OFFER: OfferForm = {
  offerId: "",
  title: "",
  price: "",
  validFrom: "",
  validTo: "",
  description: "",
  imageUrl: "",
};

type Change = {
  id: string;
  actorEmail: string | null;
  entityType: string;
  entityId: string;
  action: string;
  createdAt: string;
  revertedAt: string | null;
};

const PUBLICATION_LABEL: Record<Publication, string> = {
  draft: "Koncept",
  published: "Na webu",
  archived: "Archiv",
};

export function AdminP0Desk() {
  const [leaflets, setLeaflets] = useState<LeafletRow[]>([]);
  const [offers, setOffers] = useState<OfferChoice[]>([]);
  const [offer, setOffer] = useState<OfferForm>(EMPTY_OFFER);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [changes, setChanges] = useState<Change[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function reload() {
    const response = await fetch("/api/admin/provoz", { credentials: "same-origin" });
    const payload = await response.json().catch(() => null) as {
      leaflets?: LeafletRow[];
      offers?: OfferChoice[];
      issues?: Issue[];
      changes?: Change[];
      error?: string;
    } | null;
    if (!response.ok || !payload?.leaflets) {
      setError(payload?.error ?? "Provozní přehled se nepodařilo načíst.");
      return;
    }
    setLeaflets(payload.leaflets);
    setOffers(payload.offers ?? []);
    setIssues(payload.issues ?? []);
    setChanges(payload.changes ?? []);
  }

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/provoz", { credentials: "same-origin" })
      .then(async (response) => {
        const payload = await response.json().catch(() => null) as {
          leaflets?: LeafletRow[];
          offers?: OfferChoice[];
          issues?: Issue[];
          changes?: Change[];
          error?: string;
        } | null;
        if (cancelled) return;
        if (!response.ok || !payload?.leaflets) {
          setError(payload?.error ?? "Provozní přehled se nepodařilo načíst.");
          return;
        }
        setLeaflets(payload.leaflets);
        setOffers(payload.offers ?? []);
        setIssues(payload.issues ?? []);
        setChanges(payload.changes ?? []);
      })
      .catch(() => {
        if (!cancelled) setError("Provozní přehled se nepodařilo načíst.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function post(body: Record<string, unknown>, success: string): Promise<boolean> {
    setBusy(true);
    setError(null);
    setMessage(null);
    const response = await fetch("/api/admin/provoz", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const payload = await response.json().catch(() => null) as { error?: string } | null;
    setBusy(false);
    if (!response.ok) {
      setError(payload?.error ?? "Akci se nepodařilo uložit.");
      return false;
    }
    setMessage(success);
    await reload();
    return true;
  }

  async function onOffer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const saved = await post({
      action: "correct-offer",
      ...offer,
    }, "Název, cena, platnost a případný popis nebo obrázek jsou uložené. Veřejný web je čte z editorské vrstvy.");
    if (saved) setOffer(EMPTY_OFFER);
  }

  return (
    <div className={styles.desk}>
      <p className={styles.intro}>
        Leták nahraješ v sekci Letáky. Tady ho dáš na web nebo do archivu, opravíš název, cenu, platnost, krátký popis a odkaz na obrázek. Prázdný popis nebo obrázek nechá původní hodnotu. Poslední změnu můžeš vrátit. Větší knihovna je v <Link href="/admin?sekce=media">médiích</Link>.
      </p>
      {message ? <p className={styles.ok} role="status">{message}</p> : null}
      {error ? <p className={styles.error} role="alert">{error}</p> : null}
      <div className={styles.grid}>
        <section className={styles.card}>
          <h2>Opravit nabídku</h2>
          <form className={styles.form} onSubmit={(event) => void onOffer(event)}>
            <label>Nedávná nabídka
              <select value={offers.some((item) => item.id === offer.offerId) ? offer.offerId : ""} onChange={(event) => {
                const selected = offers.find((item) => item.id === event.target.value);
                if (!selected) return;
                setOffer({
                  offerId: selected.id,
                  title: selected.name,
                  price: selected.price,
                  validFrom: selected.validFrom,
                  validTo: selected.validTo,
                  description: "",
                  imageUrl: "",
                });
              }}>
                <option value="">Vyber, nebo vyplň ID</option>
                {offers.map((item) => <option key={item.id} value={item.id}>{item.storeId} · {item.name}</option>)}
              </select>
            </label>
            <label>ID nabídky<input value={offer.offerId} required placeholder="např. 12345" onChange={(event) => setOffer({ ...offer, offerId: event.target.value })} /></label>
            <label>Název<input value={offer.title} required minLength={2} maxLength={180} onChange={(event) => setOffer({ ...offer, title: event.target.value })} /></label>
            <label>Cena v Kč<input value={offer.price} required inputMode="decimal" placeholder="24,90" onChange={(event) => setOffer({ ...offer, price: event.target.value })} /></label>
            <div className={styles.dates}>
              <label>Platí od<input value={offer.validFrom} type="date" required onChange={(event) => setOffer({ ...offer, validFrom: event.target.value })} /></label>
              <label>Platí do<input value={offer.validTo} type="date" required onChange={(event) => setOffer({ ...offer, validTo: event.target.value })} /></label>
            </div>
            <label>Krátký popis<input value={offer.description} maxLength={280} placeholder="Nech prázdné, když popis neměníš" onChange={(event) => setOffer({ ...offer, description: event.target.value })} /></label>
            <label>Odkaz na obrázek<input value={offer.imageUrl} placeholder="https://" onChange={(event) => setOffer({ ...offer, imageUrl: event.target.value })} /></label>
            <button className={styles.primary} type="submit" disabled={busy}>Uložit opravu</button>
          </form>
        </section>
        <section className={styles.card}>
          <h2>Kontrola dat</h2>
          {issues.length === 0 ? <p className={styles.note}>Žádné letákové varování. Chybějící PDF, titulka, koncept a konec platnosti do dvou dnů se ukážou tady.</p> : null}
          <div className={styles.list}>
            {issues.map((issue) => (
              <article key={issue.id} className={issue.severity === "block" ? `${styles.issue} ${styles.block}` : styles.issue}>
                {issue.label}
              </article>
            ))}
          </div>
        </section>
      </div>
      <section className={styles.card}>
        <h2>Letáky: publikace a archiv</h2>
        <div className={styles.list}>
          {leaflets.map((leaflet) => (
            <article key={leaflet.id} className={styles.row}>
              <strong>{leaflet.retailerId} · {leaflet.title}</strong>
              <span>{leaflet.validFrom} – {leaflet.validTo} · {PUBLICATION_LABEL[leaflet.publication]}{leaflet.hasCover ? " · titulka" : " · bez titulky"}</span>
              <div className={styles.actions}>
                {(["draft", "published", "archived"] as const).map((publication) => (
                  <button
                    key={publication}
                    type="button"
                    className={publication === leaflet.publication ? undefined : styles.quiet}
                    disabled={busy || publication === leaflet.publication}
                    onClick={() => void post({ action: "set-leaflet-status", id: leaflet.id, publication }, `Leták je ve stavu ${PUBLICATION_LABEL[publication]}.`)}
                  >
                    {PUBLICATION_LABEL[publication]}
                  </button>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>
      <section className={styles.card}>
        <h2>Historie a vrácení</h2>
        {changes.length === 0 ? <p className={styles.note}>Zatím tu není žádná uložená změna.</p> : null}
        <div className={styles.list}>
          {changes.map((change) => (
            <article key={change.id} className={styles.row}>
              <strong>{change.action} · {change.entityType} {change.entityId}</strong>
              <span>{change.actorEmail ?? "Administrátor"} · {change.createdAt.slice(0, 16).replace("T", " ")}{change.revertedAt ? " · vráceno" : ""}</span>
              {change.revertedAt ? null : (
                <button type="button" className={styles.quiet} disabled={busy} onClick={() => void post({ action: "revert", changeId: change.id }, "Změna je vrácená.")}>
                  Vrátit
                </button>
              )}
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
