"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ADMIN_LEAFLET_RETAILERS } from "@/lib/adminLeafletInput";
import { prepareLeafletCover } from "@/lib/browserLeafletPdf";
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

export function LeafletAdmin() {
  const [leaflets, setLeaflets] = useState<LeafletRow[]>([]);
  const [filter, setFilter] = useState<"all" | Visibility>("all");
  const [editing, setEditing] = useState<LeafletRow | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);

  async function reload() {
    const response = await fetch("/api/admin/letaky", { credentials: "same-origin" });
    const payload = await response.json().catch(() => null) as { leaflets?: LeafletRow[]; error?: string } | null;
    if (!response.ok || !payload?.leaflets) {
      setError(payload?.error ?? "Letáky se nepodařilo načíst.");
      setLoaded(true);
      return;
    }
    setLeaflets(payload.leaflets);
    setLoaded(true);
  }

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/letaky", { credentials: "same-origin" })
      .then(async (response) => {
        const payload = await response.json().catch(() => null) as { leaflets?: LeafletRow[]; error?: string } | null;
        if (cancelled) return;
        if (!response.ok || !payload?.leaflets) {
          setError(payload?.error ?? "Letáky se nepodařilo načíst.");
          setLoaded(true);
          return;
        }
        setLeaflets(payload.leaflets);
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
    const data = new FormData(form);
    const pdf = data.get("pdf");
    const cover = data.get("cover");
    let coverMissing = false;
    if (pdf instanceof File && pdf.size > 0 && pdf.size <= 40 * 1024 * 1024 && !(cover instanceof File && cover.size > 0)) {
      try {
        data.set("cover", await prepareLeafletCover(pdf), "letak-prvni-strana.jpg");
      } catch {
        coverMissing = true;
      }
    }
    let response: Response;
    try {
      response = await fetch("/api/admin/letaky", {
        method: editing ? "PATCH" : "POST",
        body: data,
        credentials: "same-origin",
      });
    } catch {
      setBusy(false);
      setError("Leták se nepodařilo uložit.");
      return;
    }
    const payload = await response.json().catch(() => null) as { error?: string; title?: string; validFrom?: string; validTo?: string } | null;
    setBusy(false);
    if (!response.ok) {
      setError(payload?.error ?? "Leták se nepodařilo uložit.");
      return;
    }
    form.reset();
    setEditing(null);
    setMessage(`${editing ? "Upraveno" : "Uloženo"}: ${payload?.title ?? "leták"}. Na /letaky je vidět ${payload?.validFrom ?? ""}–${payload?.validTo ?? ""}.${coverMissing ? " Náhled se nepodařilo vytvořit. Můžeš doplnit vlastní obrázek." : ""}`);
    await reload();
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
        Tady spravuješ letáky, které vidí lidé na <Link href="/letaky">/letaky</Link>. Vyber obchod, napiš název, nastav platnost a nahraj PDF, nebo vlož přímý odkaz na PDF z Albertu, Lidlu, Kauflandu, Billy nebo Tety. Mimo zadané dny se leták na webu neukáže.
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
                  <span className={`${styles.badge} ${styles[row.visibility]}`}>{VISIBILITY_LABEL[row.visibility]}</span>
                  <p>{row.title}</p>
                  <p>{row.validFrom} – {row.validTo}{row.hasCover ? " · titulka" : ""}{row.hasPdfFile ? " · PDF" : ""}</p>
                </div>
                <div className={styles.actions}>
                  {row.visibility === "live" ? <Link href={`/letaky/${row.id}`}>Otevřít</Link> : null}
                  <button type="button" disabled={busy} onClick={() => { setEditing(row); setMessage(null); setError(null); }}>Upravit</button>
                  <button type="button" disabled={busy} onClick={() => void remove(row)}>Smazat</button>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
