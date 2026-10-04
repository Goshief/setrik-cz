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
  const [issues, setIssues] = useState<Issue[]>([]);
  const [changes, setChanges] = useState<Change[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function reload() {
    const response = await fetch("/api/admin/provoz", { credentials: "same-origin" });
    const payload = await response.json().catch(() => null) as {
      leaflets?: LeafletRow[];
      issues?: Issue[];
      changes?: Change[];
      error?: string;
    } | null;
    if (!response.ok || !payload?.leaflets) {
      setError(payload?.error ?? "Provozní přehled se nepodařilo načíst.");
      return;
    }
    setLeaflets(payload.leaflets);
    setIssues(payload.issues ?? []);
    setChanges(payload.changes ?? []);
  }

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/provoz", { credentials: "same-origin" })
      .then(async (response) => {
        const payload = await response.json().catch(() => null) as {
          leaflets?: LeafletRow[];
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
    const form = event.currentTarget;
    const data = new FormData(form);
    const saved = await post({
      action: "correct-offer",
      offerId: String(data.get("offerId") ?? ""),
      title: String(data.get("title") ?? ""),
      price: String(data.get("price") ?? ""),
      validFrom: String(data.get("validFrom") ?? ""),
      validTo: String(data.get("validTo") ?? ""),
    }, "Cena a název nabídky jsou uložené. Veřejný web čte tuhle opravu přes editorskou vrstvu.");
    if (saved) form.reset();
  }

  return (
    <div className={styles.desk}>
      <p className={styles.intro}>
        Tohle je první provozní celek. Leták nahraješ v sekci Letáky, tady ho dáš na web nebo do archivu, opravíš název a cenu nabídky, uvidíš chybějící soubory a můžeš poslední změnu vrátit. Obrázky nabídek se mění v <Link href="/admin/images">knihovně médií</Link>.
      </p>
      {message ? <p className={styles.ok} role="status">{message}</p> : null}
      {error ? <p className={styles.error} role="alert">{error}</p> : null}
      <div className={styles.grid}>
        <section className={styles.card}>
          <h2>Opravit nabídku</h2>
          <form className={styles.form} onSubmit={(event) => void onOffer(event)}>
            <label>ID nabídky<input name="offerId" required placeholder="např. 12345" /></label>
            <label>Název<input name="title" required minLength={2} maxLength={180} /></label>
            <label>Cena v Kč<input name="price" required inputMode="decimal" placeholder="24,90" /></label>
            <div className={styles.dates}>
              <label>Platí od<input name="validFrom" type="date" required /></label>
              <label>Platí do<input name="validTo" type="date" required /></label>
            </div>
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
