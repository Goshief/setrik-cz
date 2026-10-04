"use client";

import { useState } from "react";
import Link from "next/link";
import type { AdminRole } from "@/lib/adminPermissions";
import { ADMIN_ROLE_LABELS } from "@/lib/adminPermissions";
import type { QualityIssue } from "@/lib/offerQualityCheck";
import type { ImportPreviewResult } from "@/lib/importPreview";
import styles from "./AdminCmsPanel.module.css";

type Props = {
  role: AdminRole;
  issues: QualityIssue[];
};

export function AdminP0Desk({ role, issues }: Props) {
  const [raw, setRaw] = useState(`[
  {
    "store_id": "lidl",
    "source_type": "leaflet",
    "currency": "CZK",
    "extracted_name": "Mléko 1 l",
    "price_total": 19.9,
    "valid_from": "2026-10-01",
    "valid_to": "2026-10-06"
  }
]`);
  const [preview, setPreview] = useState<ImportPreviewResult | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const counts = issues.reduce<Record<string, number>>((acc, issue) => {
    acc[issue.code] = (acc[issue.code] ?? 0) + 1;
    return acc;
  }, {});

  async function runPreview() {
    setBusy(true);
    setStatus(null);
    try {
      const products = JSON.parse(raw) as unknown;
      const response = await fetch("/api/admin/import-preview", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ products }),
      });
      const body = await response.json().catch(() => null) as { error?: string; preview?: ImportPreviewResult } | null;
      if (!response.ok || !body?.preview) {
        setPreview(null);
        setStatus(body?.error ?? "Náhled se nepodařilo spočítat.");
        return;
      }
      setPreview(body.preview);
      setStatus("Náhled je jen kontrola. Do databáze se nic nezapsalo.");
    } catch {
      setStatus("JSON se nepodařilo přečíst.");
    } finally {
      setBusy(false);
    }
  }

  async function archiveExpired() {
    if (!window.confirm("Ukončit letáky, kterým už skončila platnost, a přesunout je do archivu?")) return;
    setBusy(true);
    setStatus(null);
    try {
      const response = await fetch("/api/admin/letaky/workflow", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "archive_expired" }),
      });
      const body = await response.json().catch(() => null) as { error?: string; archived?: number } | null;
      if (!response.ok) {
        setStatus(body?.error ?? "Archivaci se nepodařilo spustit.");
        return;
      }
      setStatus(`Do archivu odešlo ${body?.archived ?? 0} letáků.`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.stack}>
      <section className={styles.workspace}>
        <div className={styles.sectionHeading}>
          <div>
            <h2>Provozní stůl</h2>
            <p>Role {ADMIN_ROLE_LABELS[role]}. Zápisy kontroluje server podle modulu, nejen podle toho, že je někdo přihlášený.</p>
          </div>
        </div>
        <div className={styles.quickActions}>
          <Link href="/admin?sekce=letaky">Nahrát a publikovat leták</Link>
          <Link href="/admin?sekce=nabidky">Opravit ceny a obrázky</Link>
          <Link href="/admin?sekce=media">Média</Link>
          <Link href="/admin?sekce=obsah">Texty webu</Link>
          <button type="button" disabled={busy} onClick={() => void archiveExpired()}>Archivovat skončené letáky</button>
        </div>
      </section>

      <section className={styles.workspace}>
        <div className={styles.sectionHeading}>
          <div>
            <h2>Kontrola dat</h2>
            <p>Chybné ceny, chybějící balení nebo obrázek a nabídky po platnosti. Z čísla se jde na konkrétní záznam. Úspora se z podezřelé ceny nepočítá.</p>
          </div>
          <strong>{issues.length}</strong>
        </div>
        {Object.keys(counts).length ? (
          <div className={styles.chips}>
            {Object.entries(counts).map(([code, count]) => <span key={code}>{code}: {count}</span>)}
          </div>
        ) : <div className={styles.empty}>V načteném katalogu není žádný z hlídaných problémů.</div>}
        <div className={styles.historyList}>
          {issues.slice(0, 40).map((issue) => (
            <article key={`${issue.offerId}-${issue.code}`}>
              <strong><Link href={issue.href}>{issue.title}</Link></strong>
              <span>{issue.code}</span>
              <p>{issue.message}</p>
            </article>
          ))}
        </div>
      </section>

      <section className={styles.workspace}>
        <div className={styles.sectionHeading}>
          <div>
            <h2>Náhled importu</h2>
            <p>Validace, karanténa a duplicity před uložením. Ostrý zápis importu tímhle krokem neproběhne.</p>
          </div>
        </div>
        <label className={styles.field}>
          <span>Řádky JSON</span>
          <textarea rows={8} value={raw} onChange={(event) => setRaw(event.target.value)} />
        </label>
        <button type="button" className={styles.primary} disabled={busy} onClick={() => void runPreview()}>Zkontrolovat bez uložení</button>
        {status ? <p className={styles.status} role="status">{status}</p> : null}
        {preview ? (
          <div className={styles.historyList}>
            <article>
              <strong>{preview.accepted} v pořádku</strong>
              <span>{preview.quarantined.length} do karantény · {preview.duplicates.length} duplicit</span>
              <p>Celkem {preview.total} řádků.</p>
            </article>
            {preview.quarantined.slice(0, 20).map((issue) => (
              <article key={`q-${issue.index}`}>
                <strong>{issue.name}</strong>
                <span>řádek {issue.index + 1}</span>
                <p>{issue.message}</p>
              </article>
            ))}
            {preview.duplicates.map((group) => (
              <article key={group.key}>
                <strong>{group.name}</strong>
                <span>duplicita</span>
                <p>Řádky {group.indexes.map((index) => index + 1).join(", ")}.</p>
              </article>
            ))}
          </div>
        ) : null}
      </section>
    </div>
  );
}
