"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ADMIN_LEAFLET_RETAILERS } from "@/lib/adminLeafletInput";
import { LEAFLET_PUBLICATION_LABELS, type LeafletPublicationState } from "@/lib/leafletPublication";
import styles from "./leafletAdmin.module.css";

type Visibility = "live" | "upcoming" | "expired";

type LeafletRow = {
  id: string;
  retailerId: string;
  title: string;
  validFrom: string;
  validTo: string;
  visibility: Visibility;
  hasCover: boolean;
  hasPdfFile: boolean;
  sourceUrl: string | null;
  publicationStatus: LeafletPublicationState;
  summary: string;
  locationLabel: string;
  linkedOfferIds: string[];
  pageCount: number;
};

type HistoryEntry = {
  id: string;
  field_group: "editorial" | "source_file" | "publication" | "links";
  action: string;
  actor_email: string | null;
  created_at: string;
  previous_payload: Record<string, unknown> | null;
};

const VISIBILITY_LABEL: Record<Visibility, string> = {
  live: "Na webu",
  upcoming: "Čeká",
  expired: "Po platnosti",
};

const RETAILER_LABEL = new Map<string, string>(ADMIN_LEAFLET_RETAILERS);

function retailerLabel(id: string): string {
  return RETAILER_LABEL.get(id) ?? id;
}

function publicationOrLegacy(row: Partial<LeafletRow>): LeafletPublicationState {
  return row.publicationStatus ?? "active";
}

const GROUP_LABEL = {
  editorial: "Text a platnost",
  source_file: "Zdrojový soubor",
  publication: "Publikace",
  links: "Propojené nabídky",
} as const;

export function LeafletAdmin() {
  const [leaflets, setLeaflets] = useState<LeafletRow[]>([]);
  const [filter, setFilter] = useState<"all" | Visibility>("all");
  const [editing, setEditing] = useState<LeafletRow | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [today, setToday] = useState("");

  async function reload() {
    const response = await fetch("/api/admin/letaky", { credentials: "same-origin" });
    const payload = await response.json().catch(() => null) as { leaflets?: LeafletRow[]; error?: string; today?: string } | null;
    if (!response.ok || !payload?.leaflets) {
      setError(payload?.error ?? "Letáky se nepodařilo načíst.");
      setLoaded(true);
      return;
    }
    setLeaflets(payload.leaflets);
    setToday(payload.today ?? "");
    setLoaded(true);
  }

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/letaky", { credentials: "same-origin" })
      .then(async (response) => {
        const payload = await response.json().catch(() => null) as { leaflets?: LeafletRow[]; error?: string; today?: string } | null;
        if (cancelled) return;
        if (!response.ok || !payload?.leaflets) {
          setError(payload?.error ?? "Letáky se nepodařilo načíst.");
          setLoaded(true);
          return;
        }
        setLeaflets(payload.leaflets);
        setToday(payload.today ?? "");
        setLoaded(true);
      })
      .catch(() => {
        if (cancelled) return;
        setError("Letáky se nepodařilo načíst.");
        setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    const form = event.currentTarget;
    const response = await fetch("/api/admin/letaky", {
      method: editing ? "PATCH" : "POST",
      body: new FormData(form),
      credentials: "same-origin",
    });
    const payload = await response.json().catch(() => null) as { error?: string; title?: string; validFrom?: string; validTo?: string } | null;
    setBusy(false);
    if (!response.ok) {
      setError(payload?.error ?? "Leták se nepodařilo uložit.");
      return;
    }
    form.reset();
    setEditing(null);
    const stored = payload as { publicationStatus?: string; auditStored?: boolean; migrationRequired?: boolean } | null;
    const published = stored?.publicationStatus === "active" || stored?.publicationStatus === "scheduled";
    setMessage(
      published
        ? `${editing ? "Upraveno" : "Uloženo"}: ${payload?.title ?? "leták"}. Veřejně je vidět jen v zadané platnosti.`
        : `Koncept „${payload?.title ?? "leták"}“ je uložený a na webu se neukáže, dokud ho nepublikujete.${stored?.migrationRequired ? " Část polí čeká na databázovou migraci P0." : ""}${stored?.auditStored === false ? " Historii autora se nepodařilo zapsat." : ""}`,
    );
    await reload();
  }

  async function loadHistory(id: string) {
    const response = await fetch(`/api/admin/letaky/workflow?id=${encodeURIComponent(id)}`, { credentials: "same-origin" });
    const payload = await response.json().catch(() => null) as { history?: HistoryEntry[] } | null;
    setHistory(Array.isArray(payload?.history) ? payload.history : []);
  }

  async function transition(row: LeafletRow, publicationStatus: LeafletPublicationState) {
    setBusy(true);
    setError(null);
    const response = await fetch("/api/admin/letaky/workflow", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: row.id, action: "transition", publicationStatus }),
    });
    const payload = await response.json().catch(() => null) as { error?: string } | null;
    setBusy(false);
    if (!response.ok) {
      setError(payload?.error ?? "Stav letáku se nepodařilo změnit.");
      return;
    }
    setMessage(`Stav je teď ${LEAFLET_PUBLICATION_LABELS[publicationStatus]}.`);
    await reload();
    await loadHistory(row.id);
  }

  async function restore(row: LeafletRow, auditId: string) {
    setBusy(true);
    setError(null);
    const response = await fetch("/api/admin/letaky/workflow", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: row.id, action: "restore", auditId }),
    });
    const payload = await response.json().catch(() => null) as { error?: string } | null;
    setBusy(false);
    if (!response.ok) {
      setError(payload?.error ?? "Předchozí znění se nepodařilo vrátit.");
      return;
    }
    setMessage("Předchozí text nebo stav je obnovený. Zdrojový soubor obchodu zůstal beze změny.");
    await reload();
    await loadHistory(row.id);
  }

  async function remove(row: LeafletRow) {
    if (!window.confirm(`Smazat leták ${row.title}?`)) return;
    setBusy(true);
    setError(null);
    const response = await fetch(`/api/admin/letaky?id=${encodeURIComponent(row.id)}`, {
      method: "DELETE",
      credentials: "same-origin",
    });
    setBusy(false);
    if (!response.ok) {
      const payload = await response.json().catch(() => null) as { error?: string } | null;
      setError(payload?.error ?? "Leták se nepodařilo smazat.");
      return;
    }
    if (editing?.id === row.id) setEditing(null);
    setMessage("Leták je smazaný.");
    await reload();
  }

  const visible = leaflets.filter((row) => filter === "all" || row.visibility === filter);

  return (
    <div className={styles.desk}>
      <p className={styles.intro}>
        Nový leták se uloží jako koncept a na <Link href="/letaky">/letaky</Link> se objeví až po kontrole a publikaci. Text, platnost a lokalita se upravují odděleně od PDF a obrázků obchodu. Nahrazený zdrojový soubor zůstává v historii.
      </p>
      <div className={styles.layout}>
        <section className={styles.card}>
          <h2>{editing ? "Upravit leták" : "Přidat leták"}</h2>
          <form key={editing?.id ?? "new"} className={styles.form} onSubmit={onSubmit}>
            {editing ? <input type="hidden" name="id" value={editing.id} /> : null}
            <label>
              Obchod
              <select name="retailerId" required defaultValue={editing?.retailerId ?? "lidl"}>
                {ADMIN_LEAFLET_RETAILERS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
            </label>
            <label>
              Název
              <input name="title" required minLength={2} maxLength={140} defaultValue={editing?.title ?? ""} placeholder="Např. Penny 30. 9.–6. 10." />
            </label>
            <div className={styles.dates}>
              <label>Platí od<input name="validFrom" type="date" required defaultValue={editing?.validFrom ?? ""} /></label>
              <label>Platí do<input name="validTo" type="date" required defaultValue={editing?.validTo ?? ""} /></label>
            </div>
            <label>
              Lokalita
              <input name="locationLabel" maxLength={160} defaultValue={editing?.locationLabel ?? "Celá ČR"} placeholder="Celá ČR, kraj, město nebo prodejny" />
            </label>
            <label>
              Popis na webu
              <textarea name="summary" rows={3} maxLength={2000} defaultValue={editing?.summary ?? ""} placeholder="Krátký popis. Není to přepis zdrojového PDF." />
            </label>
            <label>
              Propojené nabídky
              <input name="linkedOfferIds" defaultValue={editing?.linkedOfferIds?.join(", ") ?? ""} placeholder="ID nabídek oddělená čárkou" />
            </label>
            <p className={styles.note}>Zdrojový soubor obchodu. Jeho výměna se zapíše zvlášť a starý soubor se nemaže.</p>
            <label>
              PDF soubor
              <input name="pdf" type="file" accept="application/pdf,.pdf" />
            </label>
            <label>
              Nebo odkaz na PDF obchodu
              <input name="pdfUrl" type="url" placeholder="https://…" defaultValue={editing?.sourceUrl ?? ""} />
            </label>
            <label>
              Titulka (volitelné)
              <input name="cover" type="file" accept="image/jpeg,image/png,image/webp" />
            </label>
            <label>
              Stránky jako obrázky
              <input name="pages" type="file" accept="image/jpeg,image/png,image/webp" multiple />
            </label>
            {editing ? <p className={styles.note}>Když nenahraješ nové PDF ani nezměníš odkaz, zůstane současný soubor.</p> : null}
            <button className={styles.primary} type="submit" disabled={busy}>
              {busy ? "Ukládám…" : editing ? "Uložit úpravu" : "Přidat leták"}
            </button>
            {editing ? <button className={styles.ghost} type="button" onClick={() => setEditing(null)}>Zrušit úpravu</button> : null}
            {message ? <p className={styles.ok} role="status">{message}</p> : null}
            {error ? <p className={styles.error} role="alert">{error}</p> : null}
          </form>
        </section>

        <section className={styles.list}>
          <h2>Všechny letáky</h2>
          <div className={styles.filters}>
            {(["all", "live", "upcoming", "expired"] as const).map((item) => (
              <button key={item} type="button" className={filter === item ? styles.active : undefined} onClick={() => setFilter(item)}>
                {item === "all" ? "Vše" : VISIBILITY_LABEL[item]}
              </button>
            ))}
          </div>
          {!loaded ? <p className={styles.note}>Načítám…</p> : null}
          {loaded && visible.length === 0 ? <p className={styles.note}>V tomhle výběru žádný leták není. Přidej ho formulářem vedle.</p> : null}
          <div className={styles.rows}>
            {visible.map((row) => (
              <article key={row.id} className={styles.row}>
                <div>
                  <strong>{retailerLabel(row.retailerId)}</strong>{" "}
                  <span className={`${styles.badge} ${styles[publicationOrLegacy(row)]}`}>{LEAFLET_PUBLICATION_LABELS[publicationOrLegacy(row)]}</span>{" "}
                  <span className={`${styles.badge} ${styles[row.visibility]}`}>{VISIBILITY_LABEL[row.visibility]}</span>
                  <p>{row.title}</p>
                  <p>{row.validFrom} – {row.validTo} · {row.locationLabel || "Celá ČR"}{row.pageCount ? ` · ${row.pageCount} stránek` : ""}{row.hasCover ? " · titulka" : ""}{row.hasPdfFile ? " · PDF" : ""}</p>
                  {row.linkedOfferIds?.length ? <p>Nabídky: {row.linkedOfferIds.map((offerId) => <Link key={offerId} href={`/admin/editor?offerId=${encodeURIComponent(offerId)}`}>{offerId} </Link>)}</p> : null}
                </div>
                <div className={styles.actions}>
                  {row.visibility === "live" ? <Link href={`/letaky/${row.id}`}>Otevřít</Link> : null}
                  <button type="button" disabled={busy} onClick={() => { setEditing(row); setMessage(null); setError(null); void loadHistory(row.id); }}>Upravit</button>
                  {publicationOrLegacy(row) === "draft" ? <button type="button" disabled={busy} onClick={() => void transition(row, "review")}>Ke kontrole</button> : null}
                  {publicationOrLegacy(row) === "review" ? <button type="button" disabled={busy} onClick={() => void transition(row, today && row.validFrom > today ? "scheduled" : "active")}>Publikovat</button> : null}
                  {publicationOrLegacy(row) === "active" || publicationOrLegacy(row) === "scheduled" ? <button type="button" disabled={busy} onClick={() => void transition(row, "archived")}>Stáhnout z webu</button> : null}
                  {publicationOrLegacy(row) === "archived" ? <button type="button" disabled={busy} onClick={() => void transition(row, "draft")}>Vrátit do konceptu</button> : null}
                  <button type="button" disabled={busy} onClick={() => void remove(row)}>Smazat</button>
                </div>
              </article>
            ))}
          </div>
          {editing && history.length ? (
            <div className={styles.history}>
              <h3>Historie oprav</h3>
              {history.map((entry) => (
                <article key={entry.id}>
                  <strong>{GROUP_LABEL[entry.field_group] ?? entry.field_group}</strong>
                  <span>{entry.actor_email ?? "Systém"} · {new Date(entry.created_at).toLocaleString("cs-CZ")}</span>
                  {entry.field_group === "source_file" ? <p>Nahrazení zdrojového souboru je dohledatelné a samo se nevrací s textem.</p> : (
                    <button type="button" disabled={busy} onClick={() => void restore(editing, entry.id)}>Vrátit tohle znění</button>
                  )}
                </article>
              ))}
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
